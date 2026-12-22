/**
 * The HD world: one object the game asks to bake a map's floor and draw everything solid on it.
 * `hd` stays false until the map's art has loaded (or if the map has none); the game then uses
 * its old painted map instead.
 */
import { BORDER, isInnerGate, type MapDef, WORLD_H, WORLD_W } from '../maps';
import { canvas, colorBlob, entry, need, sheet } from './assets';
import { dressFor, type Dress } from './dress';
import { carLights, carPools, drawMist, wreckSmoke } from './fx';
import { bakeGround, Painter } from './ground';
import { borderRuns, drawBorder, drawLamp, drawPiece, drawShadow, type Lamp, lampFoot, lampHead, type Piece, type View } from './scene';

/** How far past the walls the world goes on, in world units. */
const OUT = 420;

export class World {
  hd = false;
  private map: MapDef | null = null;
  private dress: Dress | undefined;
  private pieces: Piece[] = [];
  private runs: ReturnType<typeof borderRuns> = [];
  private outside: HTMLCanvasElement | null = null;
  private floorCv: HTMLCanvasElement | null = null;
  private floorOf = '';

  /** `changed` runs when art that was still loading is in, so the game can swap the floor. */
  constructor(private changed: () => void) {}

  /** Switches to a map. Returns its HD floor, or null while the art is loading or if there is none. */
  floor(map: MapDef, res: number): HTMLCanvasElement | null {
    if (this.map !== map) {
      this.map = map;
      this.dress = dressFor(map);
      this.pieces = [];
      this.runs = borderRuns(map);
      if (this.dress) {
        const d = this.dress;
        map.walls.forEach((w, i) => {
          const p = w.kind === 'border' ? null : d.solid(w, i);
          if (p) this.pieces.push(p);
        });
      }
    }
    const d = this.dress;
    this.hd = !!d && need(d.art, () => this.map === map && this.changed());
    if (!d || !this.hd) return null;
    const key = `${map.id}@${res}`;
    if (this.floorCv && this.floorOf === key) return this.floorCv;
    // Free the old one first: a floor is a big canvas and phones are short on memory.
    if (this.floorCv) this.floorCv.width = this.floorCv.height = 0;
    this.floorCv = bakeGround(map, res, (p) => this.paint(p, d));
    this.floorOf = key;
    this.outside = this.bakeOutside(map, d);
    return this.floorCv;
  }

  private paint(p: Painter, d: Dress) {
    const { c, map } = p;
    d.floor(p);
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
    for (const w of map.walls) if (w.kind !== 'border') p.contact(w, 14, 0.55);
    for (const q of [...d.loose, ...this.pieces]) drawShadow(c, q);
    for (const l of map.lamps) {
      const f = lampFoot(l);
      p.put('lamp_base', f.x, f.y);
    }
  }

  /** Broken gaps the horde comes through: churned dirt, rubble on both sides, darkness beyond. */
  private paintGates(p: Painter) {
    const { c, map } = p;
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
      c.drawImage(colorBlob('14,11,9'), -84, -60, 168, 210);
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

  /** What you see over the wall: more of the same ground, sinking into the dark. */
  private bakeOutside(map: MapDef, d: Dress): HTMLCanvasElement {
    const res = 0.5;
    const [cv, c] = canvas((WORLD_W + OUT * 2) * res, (WORLD_H + OUT * 2) * res);
    c.scale(res, res);
    c.translate(OUT, OUT);
    const p = new Painter(c, map, 77);
    d.outside(p, OUT);
    // Fade to nothing with distance from the wall.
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
    return cv;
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
    for (const q of this.dress!.loose) drawPiece(c, v, q);
    for (const q of this.pieces) drawPiece(c, v, q);
  }

  /** Everything that towers over the fight: the perimeter wall and the street lamps. */
  drawTall(c: CanvasRenderingContext2D, v: View, t: number) {
    drawBorder(c, v, this.runs, this.dress!.wall);
    for (const l of this.map!.lamps) drawLamp(c, v, l);
    for (const q of this.pieces) wreckSmoke(c, v, q, t);
  }

  /**
   * Colored light and mist, painted over the darkness layer after its holes are cut. That layer is
   * small and drawn once anyway, so a whole screen of light costs no extra full screen pass.
   */
  drawLightMap(c: CanvasRenderingContext2D, v: View, t: number, lamp: (l: Lamp) => number) {
    c.globalCompositeOperation = 'source-over';
    for (const l of this.map!.lamps) {
      const a = lamp(l);
      if (a <= 0 || Math.abs(l.x - v.x) > v.hw + 290 || Math.abs(l.y - v.y) > v.hh + 290) continue;
      c.globalAlpha = 0.24 * a;
      c.drawImage(colorBlob('255,166,80'), l.x - 285, l.y - 285, 570, 570);
    }
    for (const q of this.pieces) carPools(c, v, q, t);
    const m = this.dress!.mist;
    if (m && !v.lite) drawMist(c, v, t, m.rgb, m.a);
    c.globalAlpha = 1;
  }

  /** Lamps and sparks bright enough to see in the dark, drawn additively at the end. */
  drawLights(c: CanvasRenderingContext2D, v: View, t: number, lamp: (l: Lamp) => number) {
    for (const l of this.map!.lamps) {
      const a = lamp(l);
      if (a <= 0 || Math.abs(l.x - v.x) > v.hw + 90 || Math.abs(l.y - v.y) > v.hh + 90) continue;
      const h = lampHead(l, v);
      c.globalAlpha = 0.24 * a;
      c.drawImage(colorBlob('255,190,110'), h.x - 78, h.y - 78, 156, 156);
      // The bulb peeks out under the housing, never over the metal.
      c.globalAlpha = 0.8 * a;
      c.drawImage(colorBlob('255,226,170'), h.x - 26, h.y - 4, 52, 24);
    }
    for (const q of this.pieces) carLights(c, v, q, t);
    c.globalAlpha = 1;
  }

  /** A drum that can blow up. `hot` = flashing just before it does. */
  drawBarrel(c: CanvasRenderingContext2D, v: View, x: number, y: number, hot: boolean) {
    const q: Piece = { name: 'barrel', x, y, s: 0.92 };
    drawShadow(c, q);
    drawPiece(c, v, q, hot);
  }

  /** Something to pick up, `h` units off the floor. */
  drawItem(c: CanvasRenderingContext2D, v: View, name: string, x: number, y: number, s = 1, h = 0) {
    const e = entry(name);
    if (!e?.l || Math.abs(x - v.x) > v.hw + 20 || Math.abs(y - v.y) > v.hh + 20) return;
    const img = sheet(e.s);
    const r = e.l[0].r;
    if (e.h && !v.lite) {
      c.globalAlpha = 0.8;
      c.drawImage(img, e.h[0], e.h[1], e.h[2], e.h[3], x + h * 0.6 + (e.h[4] - e.h[6] / 2) * s, y + h * 0.7 + (e.h[5] - e.h[7] / 2) * s, e.h[6] * s, e.h[7] * s);
      c.globalAlpha = 1;
    }
    c.drawImage(img, r[0], r[1], r[2], r[3], x + (r[4] - r[6] / 2) * s, y - h + (r[5] - r[7] / 2) * s, r[6] * s, r[7] * s);
  }
}
