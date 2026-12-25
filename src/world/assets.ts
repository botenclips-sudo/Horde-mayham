/**
 * World art rendered in Blender and baked with numpy (see art/world/ for the build scripts):
 * atlases of props and floor details, plus tileable ground materials.
 *
 * Everything loads lazily, one atlas per map. Until a map's art is in, the game keeps drawing
 * the old painted map, so a slow connection never blocks a run.
 */
import { loaded, picture, release, RUN } from '../load';
import { ATLAS } from './atlas';

const urls = import.meta.glob('../assets/world/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Where a picture sits in its atlas, and its size and offset from the prop's centre in world units. */
export type Rect = [sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number];

export interface AtlasLayer {
  r: Rect;
  /** Height of the layer's top and bottom above the floor, in world units. */
  t: number;
  b: number;
  /** Color of its vertical sides. */
  c: string;
}

export interface AtlasEntry {
  /** Atlas name. */
  s: string;
  /** A flat floor detail. */
  f?: Rect;
  /** A solid prop: one picture per layer, lowest first. */
  l?: AtlasLayer[];
  /** The shadow it throws. */
  h?: Rect;
}

export const entry = (name: string): AtlasEntry | undefined => ATLAS[name];

const sheets = new Map<string, { img: HTMLImageElement; ready: boolean }>();
const waiting: { names: string[]; go: () => void }[] = [];

function load(name: string) {
  let s = sheets.get(name);
  if (s) return s;
  const url = urls[`../assets/world/${name}.webp`];
  s = { img: new Image(), ready: false };
  sheets.set(name, s);
  if (!url) return s;
  s.img = picture(url, RUN);
  picture(url, RUN, () => {
    s.ready = true;
    for (const w of waiting.splice(0)) if (w.names.every(ready)) w.go(); else waiting.push(w);
  });
  // The loading card may have fetched it a moment ago.
  s.ready = loaded(url);
  return s;
}

/** The addresses of these pictures, for the loading screen. */
export const pictures = (names: string[]) => names.map((n) => urls[`../assets/world/${n}.webp`]).filter(Boolean);

const ready = (name: string) => !!sheets.get(name)?.ready;

/** Starts loading these pictures. True once they are all in; `go` runs when the last one lands. */
export function need(names: string[], go?: () => void): boolean {
  if (typeof Image === 'undefined') return false;
  for (const n of names) load(n);
  if (names.every(ready)) return true;
  if (go) waiting.push({ names, go });
  return false;
}

export const sheet = (name: string) => sheets.get(name)!.img;

/** Lets go of these pictures and of what was made from them: another map is on. Phones are short on memory. */
export function drop(names: string[]) {
  for (const n of names) {
    if (!ready(n)) continue;
    sheets.delete(n);
    release(urls[`../assets/world/${n}.webp`]);
    for (const key of tints.keys()) if (key.startsWith(`${n}|`)) tints.delete(key);
  }
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

const tints = new Map<string, HTMLCanvasElement>();

/** A picture from an atlas painted over with a color (its own shading still shows through at `a` < 1). */
export function tinted(s: string, r: Rect, color: string, a: number): HTMLCanvasElement {
  const key = `${s}|${r[0]}|${r[1]}|${color}|${a}`;
  let c = tints.get(key);
  if (c) return c;
  const [cv, x] = canvas(r[2], r[3]);
  c = cv;
  x.drawImage(sheet(s), r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  x.globalCompositeOperation = 'source-atop';
  x.globalAlpha = a;
  x.fillStyle = color;
  x.fillRect(0, 0, r[2], r[3]);
  tints.set(key, c);
  return c;
}

let blobCv: HTMLCanvasElement | null = null;
/** A soft white blob whose edge fades to nothing: the brush for light, dirt and fog. */
export function blob(): HTMLCanvasElement {
  if (blobCv) return blobCv;
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    g.addColorStop(t, `rgba(255,255,255,${(Math.cos(t * Math.PI) * 0.5 + 0.5).toFixed(3)})`);
  }
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return (blobCv = c);
}

const blobTints = new Map<string, HTMLCanvasElement>();
export function colorBlob(rgb: string): HTMLCanvasElement {
  let c = blobTints.get(rgb);
  if (c) return c;
  const [cv, x] = canvas(128, 128);
  c = cv;
  x.drawImage(blob(), 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = `rgb(${rgb})`;
  x.fillRect(0, 0, 128, 128);
  blobTints.set(rgb, c);
  return c;
}
