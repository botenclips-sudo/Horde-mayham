/**
 * The HD world: one object the game asks to bake a map's floor and draw everything solid on it.
 * `hd` stays false until the map's art has loaded (or if the map has none); the game then uses
 * its old painted map instead.
 */
import { bake, type Recipe, unbake } from '../bakery';
import { BORDER, isInnerGate, type MapDef, type Wall, WORLD_H, WORLD_W } from '../maps';
import { canvas, colorBlob, drop, entry, need, sheet } from './assets';
import type { Dress } from './dress';
import { carLights, carPools, chimney, drawMist, drawSteam, isCar, isLit, isSmoky, sparkLights, sparkPools, type Vent, ventGlow } from './fx';
import { groundPainter, Painter } from './ground';
import { dressFor } from './places';
import { borderRuns, drawBorder, drawLamp, drawMasonry, drawPiece, drawShadow, type Lamp, lampFoot, lampHead, type Piece, STREET_LAMP, topOf, type View } from './scene';

/** How far past the walls the world goes on, in world units. */
const OUT = 420;
/** Anything higher than this hides what walks behind it. */
const TALL = 62;

/** A canvas for what you see over the wall, at half a pixel per unit, and who paints it. */
function outsidePainter(map: MapDef): [HTMLCanvasElement, Painter] {
  const [cv, c] = canvas((WORLD_W + OUT * 2) / 2, (WORLD_H + OUT * 2) / 2);
  c.scale(0.5, 0.5);
  c.translate(OUT, OUT);
  return [cv, new Painter(c, map, 77)];
}

/** More of the same ground, sinking into the dark. */
function* paintOutside(p: Painter, d: Dress): Recipe {
  yield* d.outside(p, OUT);
  // Fades to nothing with distance from the wall.
  const { c } = p;
  const fade = (x0: number, y0: number, x1: number, y1: number, x: number, y: number, w: number, h: number) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(7,8,10,0.35)');
    g.addColorStop(0.85, 'rgba(7,8,10,1)');
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  };
  const W = WORLD_W;
  const H = WORLD_H;
  fade(0, 0, 0, -OUT, -OUT, -OUT, W + OUT * 2, OUT);
  fade(0, H, 0, H + OUT, -OUT, H, W + OUT * 2, OUT);
  fade(0, 0, -OUT, 0, -OUT, 0, OUT, H);
  fade(W, 0, W + OUT, 0, W, 0, OUT, H);
}

/** A floor in the making. */
interface Job {
  key: string;
  steps: Recipe;
}

export class World {
  hd = false;
  private map: MapDef | null = null;
  private dress: Dress | undefined;
  private pieces: Piece[] = [];
  private low: Piece[] = [];
  private tall: Piece[] = [];
  /** Pieces with lights of their own, cars with theirs on, and things that smoke. */
  private lit: Piece[] = [];
  private cars: Piece[] = [];
  private smoky: Piece[] = [];
  /** Walls drawn as masonry instead of a model. */
  private masonry: Wall[] = [];
  private runs: ReturnType<typeof borderRuns> = [];
  private outside: HTMLCanvasElement | null = null;
  private floorCv: HTMLCanvasElement | null = null;
  /** Which floor that is, and the one that is being painted. */
  private floorOf = '';
  private job: Job | null = null;

  /** Is a floor in the making? */
  get painting() {
    return !!this.job;
  }

  /** How much of a bright light this ground takes: 1, less where it is pale. */
  get takes() {
    return 1 - ((this.hd && this.dress?.pale) || 0);
  }

  private look(l: Lamp) {
    const k = this.dress!.lamp ?? STREET_LAMP;
    return typeof k === 'function' ? k(l) : k;
  }

  /** `changed` runs when art that was still loading is in, and again when the floor is painted, so the game can swap it. */
  constructor(private changed: () => void) {}

  /**
   * Switches to a map. Returns its HD floor, or null if there is none or its art is still loading. With `later` it is
   * painted in small steps in quiet moments, and null until then: all at once is a jolt you can see.
   */
  floor(map: MapDef, res: number, later = false): HTMLCanvasElement | null {
    if (this.map !== map) {
      const old = this.dress?.art ?? [];
      // The floor of the old map may still be in the making, from pictures that are gone in a moment.
      this.job = null;
      this.map = map;
      this.dress = dressFor(map);
      drop(old.filter((n) => !this.dress?.art.includes(n)));
      this.pieces = [];
      this.masonry = [];
      this.runs = borderRuns(map);
      if (this.dress) {
        const d = this.dress;
        map.walls.forEach((w, i) => {
          if (w.kind === 'border') return;
          const p = d.solid(w, i);
          if (p) this.pieces.push(p);
          else this.masonry.push(w);
        });
        this.tall = this.pieces.filter((q) => topOf(q) > TALL);
        this.low = [...d.loose, ...this.pieces.filter((q) => topOf(q) <= TALL)];
        const all = [...this.low, ...this.tall];
        this.lit = [...all, ...(d.glow ?? [])].filter(isLit);
        this.cars = all.filter(isCar);
        this.smoky = all.filter(isSmoky);
      }
    }
    const d = this.dress;
    const key = `${map.id}@${res}`;
    if (d && need(d.art, () => this.map === map && this.changed()) && this.floorOf !== key) {
      if (this.job?.key !== key) {
        // Free the old one first: a floor is a big canvas and phones are short on memory.
        if (this.floorCv) this.floorCv.width = this.floorCv.height = 0;
        this.floorOf = '';
        const job: Job = { key, steps: this.paintAll(map, d, res, () => this.job === job, key) };
        this.job = job;
        unbake('floor');
        bake('floor', () => job.steps);
      }
      if (!later) while (!this.job.steps.next().done);
    }
    this.hd = !!d && this.floorOf === key;
    return this.hd ? this.floorCv : null;
  }

  /** Paints a map's floor and what lies around it. Gives up as soon as it is no longer `wanted`. */
  private *paintAll(map: MapDef, d: Dress, res: number, wanted: () => boolean, key: string): Recipe {
    // It may have waited in line for a while.
    if (!wanted()) return;
    const [cv, p] = groundPainter(map, res);
    const [around, q] = outsidePainter(map);
    for (const steps of [this.paint(p, d), paintOutside(q, d)])
      for (const _ of steps) {
        yield;
        if (wanted()) continue;
        cv.width = around.width = 0;
        return;
      }
    this.floorCv = cv;
    this.outside = around;
    this.floorOf = key;
    this.job = null;
    this.changed();
  }

  private *paint(p: Painter, d: Dress): Recipe {
    const { c, map } = p;
    yield* d.floor(p);
    yield;
    this.paintGates(p);
    // Wall shadows fall away from the moon (upper left), so the top and left walls throw long ones.
    for (const r of this.runs) {
      const long = r.o === 0;
      const depth = long ? 52 : 16;
      const s = r.i > r.o ? 1 : -1;
      const g = r.hor ? c.createLinearGradient(0, r.i, 0, r.i + depth * s) : c.createLinearGradient(r.i, 0, r.i + depth * s, 0);
      g.addColorStop(0, `rgba(0,0,0,${long ? 0.72 : 0.55})`);
      g.addColorStop(long ? 0.6 : 0.4, `rgba(0,0,0,${long ? 0.5 : 0.22})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      const lo = Math.min(r.i, r.i + depth * s);
      if (r.hor) c.fillRect(r.a, lo, r.b - r.a, depth);
      else c.fillRect(lo, r.a, depth, r.b - r.a);
      c.fillStyle = '#0c0b0b';
      if (r.hor) c.fillRect(r.a, Math.min(r.o, r.i), r.b - r.a, BORDER);
      else c.fillRect(Math.min(r.o, r.i), r.a, BORDER, r.b - r.a);
    }
    yield;
    for (const w of map.walls) if (w.kind !== 'border') p.contact(w, 14, 0.55);
    yield;
    for (const q of [...d.loose, ...this.pieces]) drawShadow(c, q);
    for (const w of this.masonry) this.masonryShadow(c, w);
    for (const l of map.lamps) {
      const look = this.look(l);
      const f = lampFoot(l, look);
      if (look.stand !== 'hung') p.put('lamp_base', f.x, f.y, 0, look.stand === 'post' ? 0.6 : 1);
    }
    yield;
  }

  /** The shadow of a high wall inside the map: its outline dragged down and to the right. */
  private masonryShadow(c: CanvasRenderingContext2D, w: Wall) {
    c.fillStyle = 'rgba(0,0,0,0.1)';
    for (let i = 1; i <= 9; i++) {
      const d = i * 5;
      c.beginPath();
      for (const [x, y] of [[w.x, w.y + w.h], [w.x + d, w.y + w.h + d * 0.9], [w.x + w.w + d, w.y + w.h + d * 0.9], [w.x + w.w + d, w.y + d * 0.9], [w.x + w.w, w.y], [w.x + w.w, w.y + w.h]]) c.lineTo(x, y);
      c.fill();
    }
  }

  /** Broken gaps the horde comes through: churned dirt, rubble on both sides, darkness beyond. */
  private paintGates(p: Painter) {
    const { c, map } = p;
    const dirt = this.dress!.gate ?? '14,11,9';
    for (const g of map.gates) {
      if (isInnerGate(g)) continue;
      const hor = g.y < BORDER * 2 || g.y > WORLD_H - BORDER * 2;
      const inward = hor ? (g.y < WORLD_H / 2 ? 0 : Math.PI) : g.x < WORLD_W / 2 ? -Math.PI / 2 : Math.PI / 2;
      const ox = hor ? g.x : g.x < WORLD_W / 2 ? 0 : WORLD_W;
      const oy = hor ? (g.y < WORLD_H / 2 ? 0 : WORLD_H) : g.y;
      c.save();
      c.translate(ox, oy);
      c.rotate(inward);
      // y now points into the arena; the gap runs from x -50 to 50.
      c.globalAlpha = 0.8;
      c.drawImage(colorBlob(dirt), -84, -60, 168, 210);
      const dark = c.createLinearGradient(0, 0, 0, 74);
      dark.addColorStop(0, 'rgba(0,0,0,0.95)');
      dark.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 1;
      c.fillStyle = dark;
      c.fillRect(-50, 0, 100, 74);
      c.restore();
      const at = (u: number, v: number): [number, number] => [ox + u * Math.cos(inward) - v * Math.sin(inward), oy + u * Math.sin(inward) + v * Math.cos(inward)];
      p.put('rubble_a', ...at(-54, 42), 0, 0.8);
      p.put('rubble_b', ...at(52, 34), 0, 0.95, 1, true);
      p.put('rubble_b', ...at(34, 64), 0, 0.5);
      p.put('gravel_a', ...at(-10, 70), 1, 1.1);
    }
  }

  drawOutside(c: CanvasRenderingContext2D, v: View) {
    if (!this.outside) return;
    const strip = (x: number, y: number, w: number, h: number) => {
      if (x > v.x + v.hw || x + w < v.x - v.hw || y > v.y + v.hh || y + h < v.y - v.hh) return;
      c.drawImage(this.outside!, (x + OUT) / 2, (y + OUT) / 2, w / 2, h / 2, x, y, w, h);
    };
    strip(-OUT, -OUT, WORLD_W + OUT * 2, OUT);
    strip(-OUT, WORLD_H, WORLD_W + OUT * 2, OUT);
    strip(-OUT, 0, OUT, WORLD_H);
    strip(WORLD_W, 0, OUT, WORLD_H);
  }

  /** Everything the horde can stand in front of: cars, crates, barriers, clutter. */
  drawLow(c: CanvasRenderingContext2D, v: View) {
    for (const q of this.low) drawPiece(c, v, q);
  }

  /** Everything that towers over the fight: walls, buildings, lamps, trees, smoke. */
  drawTall(c: CanvasRenderingContext2D, v: View, t: number) {
    const d = this.dress!;
    for (const w of this.masonry) drawMasonry(c, v, w, d.wall);
    for (const q of this.tall) drawPiece(c, v, q);
    drawBorder(c, v, this.runs, d.wall);
    for (const q of d.over ?? []) drawPiece(c, v, q);
    for (const l of this.map!.lamps) drawLamp(c, v, l, this.look(l));
    if (!v.lite) for (const q of this.smoky) chimney(c, v, q, t);
  }

  /** Steam bursting out of the refinery's floor vents. */
  drawSteam(c: CanvasRenderingContext2D, v: View, vents: Vent[], t: number) {
    for (const q of vents) drawSteam(c, v, q, t);
  }

  /** A vent's warning ring. The grate itself is baked into the floor. */
  drawVents(c: CanvasRenderingContext2D, v: View, vents: Vent[], t: number) {
    for (const q of vents) ventGlow(c, v, q, t);
  }

  /** A train of `cars` carriages with its rear end at `x`. */
  drawTrain(c: CanvasRenderingContext2D, v: View, x: number, y: number, len: number, cars: number) {
    const l = len / cars;
    for (let i = 0; i < cars; i++) {
      const q: Piece = { name: 'metro', x: x + (i + 0.5) * l - 5, y, s: (l - 6) / 264 };
      drawShadow(c, q);
      drawPiece(c, v, q);
    }
  }

  /** A laser console; `screen` is the color its display glows in. */
  drawConsole(c: CanvasRenderingContext2D, v: View, x: number, y: number, screen: string) {
    const q: Piece = { name: 'console', x, y, s: 1.1 };
    drawShadow(c, q);
    drawPiece(c, v, q);
    const k = v.lite ? 1 : 1150 / (1150 - 28);
    const sx = v.x + (x - v.x) * k;
    const sy = v.y + (y - 4 - v.y) * k;
    c.fillStyle = screen;
    c.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) c.fillRect(sx - 13.5, sy - 5.6 + i * 3.1, 27 - ((i * 7) % 11), 1.8);
    c.globalAlpha = 1;
  }

  /**
   * Colored light and mist, painted over the darkness layer after its holes are cut. That layer is
   * small and drawn once anyway, so a whole screen of light costs no extra full screen pass.
   */
  drawLightMap(c: CanvasRenderingContext2D, v: View, t: number, lamp: (l: Lamp) => number) {
    c.globalCompositeOperation = 'source-over';
    let power = 0;
    for (const l of this.map!.lamps) {
      const a = lamp(l);
      power = Math.max(power, a);
      if (a <= 0 || Math.abs(l.x - v.x) > v.hw + 290 || Math.abs(l.y - v.y) > v.hh + 290) continue;
      const look = this.look(l);
      c.globalAlpha = look.a * a;
      c.drawImage(colorBlob(look.pool), l.x - 285, l.y - 285, 570, 570);
    }
    for (const q of this.cars) carPools(c, v, q, t);
    // A power cut takes the machines down with the lamps.
    if (power > 0) for (const q of this.lit) sparkPools(c, v, q, t);
    const m = this.dress!.mist;
    if (m && !v.lite) drawMist(c, v, t, m.rgb, m.a);
    c.globalAlpha = 1;
  }

  /** Lamps and sparks bright enough to see in the dark, drawn additively at the end. */
  drawLights(c: CanvasRenderingContext2D, v: View, t: number, lamp: (l: Lamp) => number) {
    let power = 0;
    for (const l of this.map!.lamps) {
      const a = lamp(l);
      power = Math.max(power, a);
      if (a <= 0 || Math.abs(l.x - v.x) > v.hw + 90 || Math.abs(l.y - v.y) > v.hh + 90) continue;
      const look = this.look(l);
      const h = lampHead(l, v, look);
      c.globalAlpha = 0.24 * a;
      c.drawImage(colorBlob(look.halo), h.x - 78, h.y - 78, 156, 156);
      // The bulb peeks out under the housing, never over the metal.
      c.globalAlpha = 0.8 * a;
      if (look.stand === 'hung') c.drawImage(colorBlob(look.bulb), h.x - 44, h.y + 2, 88, 18);
      else c.drawImage(colorBlob(look.bulb), h.x - 26, h.y - 4, 52, 24);
    }
    for (const q of this.cars) carLights(c, v, q, t);
    if (power > 0) for (const q of this.lit) sparkLights(c, v, q, t);
    c.globalAlpha = 1;
  }

  /** A drum that can blow up. `hot` = flashing just before it does. */
  drawBarrel(c: CanvasRenderingContext2D, v: View, x: number, y: number, hot: boolean, big: boolean) {
    if (Math.abs(x - v.x) > v.hw + 70 || Math.abs(y - v.y) > v.hh + 70) return;
    const q: Piece = big ? { name: this.dress!.drum ?? 'barrel', x, y } : { name: 'barrel', x, y, s: 0.92 };
    drawShadow(c, q);
    drawPiece(c, v, q, hot);
  }

  /** A patch of ice left on the floor. */
  drawFrost(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): boolean {
    const e = entry('frost');
    if (!e?.f || !need([e.s])) return false;
    const [sx, sy, sw, sh] = e.f;
    c.globalAlpha = a;
    c.drawImage(sheet(e.s), sx, sy, sw, sh, x - r * 1.12, y - r * 1.12, r * 2.24, r * 2.24);
    c.globalAlpha = 1;
    return true;
  }
}
