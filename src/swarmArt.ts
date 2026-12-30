/**
 * The normal enemies, sculpted and rendered in Blender (art/swarm/drones.py). Bosses are put together from parts: bossRig.ts.
 *
 * Every enemy kind has one strip: 6 walk frames then 1 attack frame, rendered straight down
 * with the creature facing +x. A frame covers `span` R units (R = the enemy's radius), so it
 * fits any radius. Strips load lazily the first time a kind is needed; until a strip is ready
 * (or if the player picks the classic look) the game falls back to the painted zombies.
 *
 * Recoloured copies (hit flash, frozen, burning...), the three look variants (small hue
 * shifts) and the wounded look (cracks and ichor) are made once per frame and kept, so
 * drawing a bug is always a single drawImage. `wantSwarm` makes them ahead of time.
 */
import { bake, type Recipe, unbake } from './bakery';
import { type Bit, drawBit } from './bugBits';
import { ZOMBIES, type ZombieKind } from './data';
import { drawFiltered, glow } from './filter';
import { LATER, picture, RUN, type Stage } from './load';
import { SWARM_EYES, SWARM_FRAMES, SWARM_META, SWARM_WOUNDS } from './swarmMeta';
import { outline, rimOf, threatOf } from './readability';
import { shape } from './world/cast';
import { paintWounds, woundsReady } from './wounds';
import { Tint, TINTS } from './zombieArt';

const urls = import.meta.glob('./assets/swarm/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const SWARM_WALK = SWARM_FRAMES - 1;
const STORE = 'horde-enemystyle';

interface Strip {
  img: HTMLImageElement;
  ready: boolean;
  /** What glows on it, as its own strip. */
  glow?: { img: HTMLImageElement; ready: boolean };
}

const strips = new Map<string, Strip>();

let on = true;
try {
  on = localStorage.getItem(STORE) !== 'classic';
} catch {
  /* storage blocked: default to the swarm */
}

/** These are beetles in the classic look too. */
const ALWAYS = new Set(['goldback']);

/** True when enemies (or just this kind) should be drawn as the Blender bug swarm. */
export function swarmOn(kind = '') {
  return on || ALWAYS.has(kind);
}

export function setSwarm(v: boolean) {
  on = v;
  try {
    localStorage.setItem(STORE, v ? 'swarm' : 'classic');
  } catch {
    /* storage blocked */
  }
  if (v) for (const k of Object.keys(SWARM_META)) loadSwarm(k, LATER);
}

export function hasSwarm(kind: string) {
  return !!SWARM_META[kind] && !!urls[`./assets/swarm/${kind}.webp`];
}

/** The pictures of these kinds, for the loading screen. */
export function swarmPictures(kinds: string[]): string[] {
  return kinds.flatMap((k) => [urls[`./assets/swarm/${k}.webp`], urls[`./assets/swarm/${k}_glow.webp`]]).filter(Boolean);
}

/** Starts loading a kind's strip (no-op if already loading or missing). */
export function loadSwarm(kind: string, stage: Stage = RUN) {
  if (!hasSwarm(kind)) return;
  const [body, glow] = [urls[`./assets/swarm/${kind}.webp`], urls[`./assets/swarm/${kind}_glow.webp`]];
  if (strips.has(kind)) {
    // Asked for again, sooner: move it up the line.
    if (stage < LATER && !strips.get(kind)!.ready) for (const u of [body, glow]) if (u) picture(u, stage);
    return;
  }
  const strip = (url: string): Strip => {
    const s: Strip = {
      ready: false,
      img: picture(url, stage, () => {
        s.ready = true;
        if (wanted.has(kind)) wantSwarm(kind);
      }),
    };
    return s;
  };
  const s = strip(body);
  if (glow) s.glow = strip(glow);
  strips.set(kind, s);
}

// ------------------------------------------------------------------ the pictures made from the strips

/** Bytes of finished pictures to keep, past which the ones not seen for longest go. Phones are short on memory. */
const ROOM = (((navigator as { deviceMemory?: number }).deviceMemory ?? 4) >= 8 ? 192 : 96) * 1024 * 1024;

interface Sprite {
  c: HTMLCanvasElement;
  /** When it was last asked for: higher is later. */
  used: number;
}

/** Finished pictures of a kind, by slot. */
const made = new Map<string, (Sprite | undefined)[]>();
let asks = 0;
let bytes = 0;

// Three looks per kind: as rendered, a touch warmer, a touch cooler. All get a small lift so
// the bugs still read under the game's darkness pass.
const LIFT = 'brightness(1.12) saturate(1.1)';
const LOOKS = [LIFT, `${LIFT} hue-rotate(-14deg)`, `${LIFT} hue-rotate(15deg)`];

const BODIES = SWARM_FRAMES * LOOKS.length * 7 * 3;
/** Which slot a picture lives in: bodies first (frame, look, tint, how hurt), then the shared parts per frame. */
const bodySlot = (f: number, v: number, tint: Tint, hurt: number) => f + SWARM_FRAMES * (v + LOOKS.length * (tint + 7 * hurt));
const RAW = BODIES;
const RIM = RAW + SWARM_FRAMES;
const GLOW = RIM + SWARM_FRAMES;
const ICY_GLOW = GLOW + SWARM_FRAMES;
const EYE = ICY_GLOW + SWARM_FRAMES;
const WORN = EYE + 2;
/** What one can wear on the outside of its body. */
const WEAR: Bit[] = ['shield0', 'shield1', 'shield2'];

function kept(kind: string, slot: number): HTMLCanvasElement | null {
  const s = made.get(kind)?.[slot];
  if (!s) return null;
  s.used = ++asks;
  return s.c;
}

function keep(kind: string, slot: number, c: HTMLCanvasElement): HTMLCanvasElement {
  let row = made.get(kind);
  if (!row) made.set(kind, (row = []));
  row[slot] = { c, used: ++asks };
  bytes += c.width * c.height * 4;
  if (bytes > ROOM) tidy();
  return c;
}

/** Canvas pixels per world unit the pictures are made for. */
let detail = 0;
/** How many pixels wide each kind's pictures are. */
const sizes = new Map<string, number>();

/**
 * Tells how sharp this screen is, in canvas pixels per world unit. Pictures are made for that and no
 * bigger: that would cost memory and time, and legs shimmer when a big picture is drawn small.
 */
export function swarmDetail(d: number) {
  if (d < detail * 1.15) return;
  detail = d;
  sizes.clear();
  repaintSwarm();
}

/** Throws all pictures out, so they are made again the way they have to look now. */
export function repaintSwarm() {
  for (const kind of made.keys()) forget(kind);
  made.clear();
  bytes = 0;
}

function sizeOf(kind: string): number {
  let n = sizes.get(kind);
  if (!n) {
    const onScreen = swarmSpan(kind) * ZOMBIES[kind as ZombieKind].radius * detail;
    // A quarter more keeps it crisp while it turns and when the camera leans in.
    n = Math.min(SWARM_META[kind][1], Math.ceil((onScreen * 1.25) / 8) * 8);
    sizes.set(kind, n);
  }
  return n;
}

const forget = (kind: string) => {
  unbake(kind);
  unbake(`${kind} hurt`);
};

/** Throws out the pictures nobody has asked for the longest, down to four fifths of the room. */
function tidy() {
  const all: { row: (Sprite | undefined)[]; slot: number; kind: string; s: Sprite }[] = [];
  for (const [kind, row] of made) row.forEach((s, slot) => s && all.push({ row, slot, kind, s }));
  all.sort((a, b) => a.s.used - b.s.used);
  for (const { row, slot, kind, s } of all) {
    if (bytes < ROOM * 0.8) break;
    bytes -= s.c.width * s.c.height * 4;
    row[slot] = undefined;
    forget(kind);
  }
}

/** Kinds that should be made as soon as their strips are in. */
const wanted = new Set<string>();

/** A kind is about to show up: gets its pictures ready in quiet moments, so its entrance doesn't cost a frame. */
export function wantSwarm(kind: string) {
  if (!hasSwarm(kind)) return;
  loadSwarm(kind);
  const s = strips.get(kind)!;
  if (!s.ready || (s.glow && !s.glow.ready)) return void wanted.add(kind);
  wanted.delete(kind);
  bake(kind, () => walking(kind));
  bake(`${kind} hurt`, () => wounded(kind), true);
}

/** What a healthy one needs first, then the flash when it is hit, then its wounds. */
function* walking(kind: string): Recipe {
  const looks = BOSSES.has(kind) ? 1 : LOOKS.length;
  for (let f = 0; f < SWARM_FRAMES; f++) {
    yield rawFrame(kind, f);
    yield swarmGlow(kind, f, false);
    yield swarmShade(kind, f);
    for (let v = 0; v < looks; v++) yield swarmFrame(kind, f, v, Tint.None);
  }
}

function* wounded(kind: string): Recipe {
  const looks = BOSSES.has(kind) ? 1 : LOOKS.length;
  for (let f = 0; f < SWARM_FRAMES; f++) yield swarmFrame(kind, f, 0, Tint.Hit);
  for (const hurt of [1, 2])
    for (let f = 0; f < SWARM_FRAMES; f++)
      for (let v = 0; v < looks; v++) {
        // With the room nearly full they would only push each other out.
        if (bytes > ROOM * 0.75) return;
        yield swarmFrame(kind, f, v, Tint.None, hurt);
      }
}

/** The color of its eyes; pale blue while time is frozen. */
const eyeColor = (kind: string, icy: boolean) => (icy ? '#9fe8ff' : SWARM_EYES[kind].color);

/**
 * Emission-only frame (glowing sacs, bio-light markings, crystals, eyes) for the additive glow pass,
 * so the swarm stays readable inside the flashlight darkness. Null until it has loaded.
 * `worn` = the shield it carries, which the outline goes around.
 */
export function swarmGlow(kind: string, f: number, icy: boolean, worn?: Bit): HTMLCanvasElement | null {
  const slot = worn ? WORN + f + SWARM_FRAMES * WEAR.indexOf(worn) : (icy ? ICY_GLOW : GLOW) + f;
  const done = kept(kind, slot);
  if (done) return done;
  const strip = strips.get(kind);
  if (!strip) return null;
  const body = rawFrame(kind, f);
  const g = strip.glow;
  if (!body || (g && !g.ready)) return null;
  // Rim light: baked into the same sprite, so an outline costs no extra draw per enemy.
  const special = !!threatOf(kind);
  const c = canvas(body.width);
  const x = c.getContext('2d')!;
  x.globalAlpha = special ? 1 : 0.2;
  x.drawImage(worn ? outlined(kind, wearing(kind, f, worn)) : rimFrame(kind, f), 0, 0);
  x.globalAlpha = 1;
  if (g) x.drawImage(g.img, f * g.img.height, 0, g.img.height, g.img.height, 0, 0, c.width, c.height);
  x.translate(c.width / 2, c.height / 2);
  x.scale(c.width / SWARM_META[kind][0], c.width / SWARM_META[kind][0]);
  paintEyes(x, kind, f, eyeColor(kind, icy));
  return keep(kind, slot, c);
}

/** How far a glowing eye's halo reaches, in R units. */
export const EYE_HALO = 0.9;

/** The middle between its eyes in this frame, in R units. The Bomber has only one. */
function between(kind: string, f: number): [number, number] {
  const [a, b = a] = SWARM_EYES[kind].at[f];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

/** A hot spot on each eye and the halo around them. The canvas works in R units from the middle of the body. */
function paintEyes(x: CanvasRenderingContext2D, kind: string, f: number, eye: string) {
  const [mx, my] = between(kind, f);
  const spot = (px: number, py: number, r: number, stops: [number, string][], alpha: number) => {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    for (const [at, c] of stops) g.addColorStop(at, c);
    x.globalAlpha = alpha;
    x.fillStyle = g;
    x.fillRect(px - r, py - r, r * 2, r * 2);
  };
  x.globalCompositeOperation = 'lighter';
  // Never past the edge of the picture, where it would be cut off in a straight line.
  spot(mx, my, Math.min(EYE_HALO, SWARM_META[kind][0] / 2 - mx), [[0, eye], [0.5, `${eye}99`], [1, `${eye}00`]], 0.2);
  // Wide enough to find on a phone, however small the bug.
  const s = Math.max(0.15, 2.2 / ZOMBIES[kind as ZombieKind].radius);
  for (const [px, py] of SWARM_EYES[kind].at[f]) spot(px, py, s, [[0, eye], [0.35, `${eye}cc`], [1, `${eye}00`]], 0.75);
}

/** The shape of its shadow in this frame (see world/cast.ts), or -1 until it has loaded. */
export function swarmShade(kind: string, f: number): number {
  const s = strips.get(kind);
  if (!s?.ready) return -1;
  const cell = SWARM_META[kind][1];
  return shape(kind + f, (c, wide) => c.drawImage(s.img, f * cell, 0, cell, cell, -wide / 2, -wide / 2, wide, wide));
}

/** Only the glowing eyes, for weak phones: a picture EYE_HALO R units around the point between them. */
export function swarmEyes(kind: string, icy: boolean): HTMLCanvasElement {
  const slot = EYE + (icy ? 1 : 0);
  const done = kept(kind, slot);
  if (done) return done;
  const c = canvas(48);
  const x = c.getContext('2d')!;
  x.scale(24 / EYE_HALO, 24 / EYE_HALO);
  x.translate(EYE_HALO - swarmEyeSpot(kind)![0], EYE_HALO);
  paintEyes(x, kind, 0, eyeColor(kind, icy));
  return keep(kind, slot, c);
}

const outlined = (kind: string, body: HTMLCanvasElement) => outline(body, rimOf(kind), Math.max(1, sizeOf(kind) / (threatOf(kind) ? 62 : 90)), 1);

/** The bare outline of one frame, made once and shared by the body and glow sprites. */
function rimFrame(kind: string, f: number) {
  return kept(kind, RIM + f) ?? keep(kind, RIM + f, outlined(kind, cut(kind, f)));
}

/** One frame with what it wears on top. */
function wearing(kind: string, f: number, worn: Bit): HTMLCanvasElement {
  const c = cut(kind, f);
  const g = c.getContext('2d')!;
  g.translate(c.width / 2, c.height / 2);
  drawBit(g, worn, c.width / SWARM_META[kind][0]);
  return c;
}

function canvas(n: number) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
}

/**
 * A soft rim (the enemy's threat color) around the body (not the baked shadow), like the player's, so dark shells
 * still separate from dark floors under the flashlight darkness.
 */
export function rimmed(src: HTMLCanvasElement, rgb = '196,214,255', blur = Math.max(1, src.width / 110), strength = 0.8): HTMLCanvasElement {
  const [cr, cg, cb] = rgb.split(',').map(Number);
  const n = src.width;
  const out = canvas(n);
  out.height = src.height;
  const g = out.getContext('2d')!;
  try {
    const d = src.getContext('2d')!.getImageData(0, 0, n, src.height);
    const px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      const solid = px[i + 3] > 175;
      px[i] = cr;
      px[i + 1] = cg;
      px[i + 2] = cb;
      px[i + 3] = solid ? 255 : 0;
    }
    const m = canvas(n);
    m.height = src.height;
    m.getContext('2d')!.putImageData(d, 0, 0);
    g.globalAlpha = strength;
    glow(g, m, rgb, blur);
    g.globalAlpha = 1;
  } catch {
    /* tainted or no pixel access: skip the rim */
  }
  g.drawImage(src, 0, 0);
  return out;
}

/** One frame, straight from the strip, at the size it is needed. */
function cut(kind: string, f: number): HTMLCanvasElement {
  const cell = SWARM_META[kind][1];
  const c = canvas(sizeOf(kind));
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(strips.get(kind)!.img, f * cell, 0, cell, cell, 0, 0, c.width, c.width);
  return c;
}

/** The body in one frame, without wounds, tints or anything of the floor. */
export function rawFrame(kind: string, f: number): HTMLCanvasElement | null {
  if (!strips.get(kind)?.ready) return null;
  return kept(kind, RAW + f) ?? keep(kind, RAW + f, rimmed(cut(kind, f), rimOf(kind), sizeOf(kind) / 110));
}

/**
 * One drawable frame. f = 0..SWARM_WALK-1 walk, SWARM_WALK = attack. Returns null until the
 * strip is loaded (caller then draws the classic art).
 */
export function swarmFrame(kind: string, f: number, variant: number, tint: Tint, hurt = 0): HTMLCanvasElement | null {
  // A tint drowns out the small differences between the looks, so tinted copies share one.
  const v = tint !== Tint.None || BOSSES.has(kind) ? 0 : variant % LOOKS.length;
  const h = tint === Tint.None && woundsReady() ? hurt : 0;
  const slot = bodySlot(f, v, tint, h);
  const done = kept(kind, slot);
  if (done) return done;
  const base = tint !== Tint.None || h > 0 ? swarmFrame(kind, f, v, Tint.None) : rawFrame(kind, f);
  if (!base) return null;
  const out = canvas(base.width);
  const g = out.getContext('2d')!;
  if (tint !== Tint.None) {
    const [color, alpha] = TINTS[tint];
    g.drawImage(base, 0, 0);
    // Only the body takes the color, not the dark on the floor around it.
    const skin = canvas(base.width);
    const x = skin.getContext('2d')!;
    x.drawImage(rawFrame(kind, f)!, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, out.width, out.height);
    g.globalAlpha = alpha;
    g.drawImage(skin, 0, 0);
  } else if (h > 0) {
    g.drawImage(base, 0, 0);
    const k = out.width / SWARM_META[kind][0];
    paintWounds(out, kind, kind.length * 3 + kind.charCodeAt(0), (SWARM_WOUNDS[kind] ?? []).map(([x, y, size]) => [out.width / 2 + x * k, out.width / 2 + y * k, size * k]), h);
  } else {
    drawFiltered(g, LOOKS[v], base, 0, 0);
    // Specials keep a hard outline even on low graphics, where the glow pass is skipped. Drawn after
    // the look filter, which would shift the danger color.
    if (threatOf(kind)) g.drawImage(rimFrame(kind, f), 0, 0);
    // The floor right around its feet is dark, or it would float.
    g.globalCompositeOperation = 'destination-over';
    g.globalAlpha = 0.7;
    glow(g, base, '0,0,0', out.width * 0.035);
  }
  return keep(kind, slot, out);
}

/**
 * Bosses are drawn 20% larger than their hit circle: their legs, claws and scythes already
 * reach past it, and it makes them read as true giants next to the regular swarm.
 */
const BOSSES = new Set(['boss', 'juggernaut', 'brood', 'reaper', 'sludge', 'titan', 'zero']);
export function swarmVis(kind: string) {
  return BOSSES.has(kind) ? 1.2 : 1;
}

/** The width of a frame in R units (including the boss scale-up). */
export function swarmSpan(kind: string) {
  return SWARM_META[kind][0] * swarmVis(kind);
}

/** Walk frame for a zombie's stride phase (2π per stride). */
export function swarmWalk(phase: number) {
  const t = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
  return Math.floor(t * SWARM_WALK) % SWARM_WALK;
}

// Where the eyes of a boss sit (forward, sideways) in R units while its parts are not in yet.
const BOSS_EYES: Record<string, [number, number]> = {
  boss: [0.74, 0.16], juggernaut: [1.0, 0.13], brood: [0.72, 0.12], reaper: [0.85, 0.13], sludge: [0.78, 0.11], titan: [0.7, 0.13], zero: [0.73, 0.13],
};

/** Where the eyes are when it stands straight: how far forward, how far to each side, in units of its radius. */
export function swarmEyeSpot(kind: string): [number, number] | null {
  const k = swarmVis(kind);
  const boss = BOSS_EYES[kind];
  if (boss) return [boss[0] * k, boss[1] * k];
  if (!SWARM_EYES[kind]) return null;
  return [between(kind, 0)[0], Math.abs(SWARM_EYES[kind].at[0][0][1])];
}
