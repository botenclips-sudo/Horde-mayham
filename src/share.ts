// The picture to share after a run, and how it leaves the phone: through its share sheet, or as a
// download where that isn't available.

import { drawIcon } from './icons';
import { drawMedal } from './medals';
import { backdrop, type Mood } from './results';
import { logoImage } from './title';
import type { RunSummary } from './game';
import type { BadgeDef } from './achievements';
import { MAPS } from './maps';
import { MODES, MUTATORS, type Challenge } from './meta';

/** Where the game lives when it is played inside the Claude artifact viewer. */
export const ARTIFACT_URL = 'https://claude.ai/artifact/Pdt7kjzTHAMnc3K6SJsWJU';

const DISPLAY = "'Black Ops One', 'Arial Black', system-ui, sans-serif";
const BODY = "'Chakra Petch', system-ui, sans-serif";

/** What the picture to share tells. */
export interface CardFacts {
  run: RunSummary;
  /** The last moment, without the HUD. */
  scene: HTMLCanvasElement;
  mood: Mood;
  /** Who stands in the light: the killer or the player's soldier. */
  who: HTMLElement | null;
  /** Who did it, for a death. */
  by?: string;
  level: number;
  newBest: boolean;
  /** How far: "wave 12", "boss 3". */
  far: string;
  /** Mode and map. */
  label: string;
  badges: BadgeDef[];
  /** The run was a story mission: then the card is about that, not about waves. */
  op?: { name: string; won: boolean; stars: number };
}

const LIGHT: Record<Mood, string> = { death: '214,40,24', lost: '214,40,24', out: '40,214,130', won: '255,176,40' };

/** The picture to share: a poster of the run, 1200x630. */
export function makeShareCard(f: CardFacts): HTMLCanvasElement {
  const { run, op } = f;
  const W = 1200;
  const H = 630;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  const rgb = LIGHT[f.mood];

  // The last moment, out of focus.
  const back = document.createElement('canvas');
  backdrop(back, f.scene, f.mood, H / W, 0.76);
  x.drawImage(back, 0, 0, W, H);
  const wash = x.createRadialGradient(890, 330, 0, 890, 330, 470);
  wash.addColorStop(0, `rgba(${rgb},0.5)`);
  wash.addColorStop(0.5, `rgba(${rgb},0.16)`);
  wash.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = wash;
  x.fillRect(0, 0, W, H);

  const text = (t: string, px: number, py: number, size: number, color: string, font = DISPLAY, room = 0) => {
    x.font = `${size}px ${font}`;
    const wide = room && x.measureText(t).width;
    if (wide > room) x.font = `${Math.floor((size * room) / wide)}px ${font}`;
    x.shadowColor = 'rgba(0,0,0,0.85)';
    x.shadowBlur = size * 0.16;
    x.shadowOffsetY = size * 0.05;
    x.fillStyle = color;
    x.fillText(t, px, py);
    x.shadowColor = 'transparent';
  };

  drawWho(x, f.who);

  x.textBaseline = 'alphabetic';
  x.textAlign = 'left';
  if (logoImage.complete && logoImage.naturalWidth) x.drawImage(logoImage, 40, 24, 300, (300 * logoImage.naturalHeight) / logoImage.naturalWidth);
  else text('HORDE MAYHEM', 52, 90, 40, '#f0b429');

  // The one line you share it for.
  text(f.label.toUpperCase(), 52, 196, 22, '#9fb6c3', BODY);
  const win = '#ffffff';
  if (op) {
    text(op.won ? 'MISSION COMPLETE' : 'I FELL IN', 52, 236, 30, '#d5e0e6');
    text(op.name.toUpperCase(), 52, 326, 84, win, DISPLAY, 560);
    for (let i = 0; i < 3 && op.won; i++) drawMedal(x, i < op.stars ? 'star' : 'noStar', 92 + i * 84, 376, 92);
  } else {
    text(run.report.extracted ? 'I GOT OUT AT' : 'I SURVIVED TO', 52, 236, 30, '#d5e0e6');
    text(f.far.toUpperCase(), 52, 344, 124, win, DISPLAY, 560);
    if (f.newBest) stamp(x, 'NEW BEST', 52, 362);
  }

  // The run in numbers.
  const nums: [string, string, string][] = [
    ['💀', `${run.kills}`, 'Kills'],
    ['⛓', `x${run.bestCombo}`, 'Combo'],
    ...(run.report.bosses ? ([['👑', `${run.report.bosses}`, run.report.bosses === 1 ? 'Boss' : 'Bosses']] as [string, string, string][]) : []),
    ['⭐', `${f.level}`, 'Level'],
  ];
  nums.forEach(([icon, n, label], i) => {
    const px = 52 + i * 148;
    x.fillStyle = 'rgba(8,14,21,0.8)';
    x.fillRect(px, 424, 140, 62);
    x.fillStyle = `rgb(${rgb})`;
    x.fillRect(px, 483, 140, 3);
    drawIcon(x, icon, px + 28, 454, 40);
    text(n, px + 54, 456, 30, '#ffffff', DISPLAY, 82);
    text(label, px + 54, 476, 16, '#9fb6c3', BODY);
  });

  // What it earned; without medals, the build it was done with.
  if (f.badges.length)
    f.badges.slice(0, 3).forEach((b, i) => {
      const px = 52 + i * 190;
      drawMedal(x, 'medal', px + 38, 548, 84, b.icon);
      x.font = `19px ${BODY}`;
      const lines = wrap(x, b.name, 100);
      lines.forEach((l, k) => text(l, px + 84, 556 + (k - (lines.length - 1) / 2) * 21, 19, '#ffffff', BODY, 104));
    });
  else run.perks.slice(0, 16).forEach((p, i) => drawIcon(x, p, 72 + i * 37, 546, 36));

  x.textAlign = 'right';
  if (f.by) {
    text('KILLED BY', W - 48, 66, 22, '#ff6a58', BODY);
    text(f.by.toUpperCase(), W - 48, 108, 42, '#ffffff', DISPLAY, 480);
  }
  dare(x, W - 40, H - 40);

  x.strokeStyle = '#f0b429';
  x.lineWidth = 8;
  x.strokeRect(4, 4, W - 8, H - 8);
  return c;
}

/** The killer or the soldier, as big as the card allows, with a shadow. */
function drawWho(x: CanvasRenderingContext2D, who: HTMLElement | null) {
  const art = who as HTMLImageElement | HTMLCanvasElement | null;
  if (!art) return;
  const w = art instanceof HTMLImageElement ? (art.complete ? art.naturalWidth : 0) : art.width;
  const h = art instanceof HTMLImageElement ? art.naturalHeight : art.height;
  if (!w || !h) return;
  // The soldier is cut off at the legs, so they stand on the edge of the card.
  const soldier = art.classList.contains('portrait');
  const k = soldier ? 640 / h : Math.min(600 / w, 450 / h);
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.8)';
  x.shadowBlur = 40;
  x.shadowOffsetY = 22;
  x.drawImage(art, (soldier ? 850 : 880) - (w * k) / 2, soldier ? 96 : 345 - (h * k) / 2, w * k, h * k);
  x.restore();
}

/** Text over at most two lines. */
function wrap(x: CanvasRenderingContext2D, t: string, room: number): string[] {
  const words = t.split(' ');
  let first = words.shift()!;
  while (words.length && x.measureText(`${first} ${words[0]}`).width <= room) first += ` ${words.shift()}`;
  return words.length ? [first, words.join(' ')] : [first];
}

/** A gold rubber stamp, a little crooked. */
function stamp(x: CanvasRenderingContext2D, t: string, px: number, py: number) {
  x.save();
  x.translate(px, py);
  x.rotate(-0.035);
  x.font = `27px ${DISPLAY}`;
  const w = x.measureText(t).width + 28;
  x.fillStyle = '#f5b32c';
  x.fillRect(0, 0, w, 38);
  x.fillStyle = '#171004';
  x.fillText(t, 14, 29);
  x.restore();
}

/** The dare in the corner, on a plate like the game's own big button. */
function dare(x: CanvasRenderingContext2D, right: number, bottom: number) {
  const t = 'CAN YOU BEAT IT?';
  x.font = `30px ${DISPLAY}`;
  const w = x.measureText(t).width + 52;
  const [l, t0, cut] = [right - w, bottom - 58, 16];
  x.beginPath();
  x.moveTo(l + cut, t0);
  x.lineTo(right, t0);
  x.lineTo(right, bottom - cut);
  x.lineTo(right - cut, bottom);
  x.lineTo(l, bottom);
  x.lineTo(l, t0 + cut);
  x.closePath();
  const g = x.createLinearGradient(0, t0, 0, bottom);
  g.addColorStop(0, '#ffcb52');
  g.addColorStop(1, '#ee9f1e');
  x.fillStyle = g;
  x.fill();
  x.fillStyle = '#171004';
  x.textAlign = 'center';
  x.fillText(t, l + w / 2, bottom - 18);
}

/** Opens the share sheet with the card image; falls back to downloading the PNG. Returns what happened. */
export async function shareCard(card: HTMLCanvasElement, boast: string): Promise<SaveOutcome> {
  const blob: Blob | null = await new Promise((res) => card.toBlob(res, 'image/png'));
  if (!blob) return 'failed';
  return shareFile(blob, 'horde-mayhem.png', `${boast} in Horde Mayhem. Can you beat it?`);
}

export type SaveOutcome = 'shared' | 'saved' | 'downloaded' | 'declined' | 'failed';

interface DownloadsCap {
  save(r: { filename: string; data: Blob }): Promise<unknown>;
}

let downloadsCap: Promise<DownloadsCap | null> | null = null;
/** The artifact viewer's save prompt, when the game runs inside it. */
export function downloads(): Promise<DownloadsCap | null> {
  if (!downloadsCap) downloadsCap = window.claude ? (window.claude.use('downloads') as Promise<DownloadsCap | null>).catch(() => null) : Promise.resolve(null);
  return downloadsCap;
}

/** Share sheet first (phones), then the artifact viewer's save prompt, then a plain download link. */
export async function shareFile(blob: Blob, filename: string, text: string): Promise<SaveOutcome> {
  const file = new File([blob], filename, { type: blob.type });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'shared';
  }
  const dl = await downloads();
  if (dl) {
    try {
      await dl.save({ filename, data: blob });
      return 'saved';
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'declined' || code === 'rate_limited') return 'declined';
    }
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

// ------------------------------------------------------------------ challenges

const b64 = (t: string) => btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (t: string) => atob(t.replace(/-/g, '+').replace(/_/g, '/'));

/** A short code that carries the mode, map, mutators and wave to beat. */
export function challengeCode(c: Challenge) {
  return 'HM' + b64([c.mode, c.map, c.muts.join('+'), c.wave, c.kills].join('|'));
}

export function parseChallenge(code: string): Challenge | null {
  const m = code.trim().match(/HM([A-Za-z0-9_-]{6,})/);
  if (!m) return null;
  try {
    const [mode, map, muts, wave, kills] = unb64(m[1]).split('|');
    // A Daily Challenge from another day is replayed as an endless run with that day's setup.
    const md = mode === 'daily' ? 'endless' : mode;
    if (!MODES.some((x) => x.id === md && !x.hidden) || !MAPS.some((x) => x.id === map)) return null;
    const w = Number(wave);
    if (!(w >= 1 && w < 1000)) return null;
    return { mode: md, map, muts: (muts ? muts.split('+') : []).filter((id) => MUTATORS.some((x) => x.id === id)), wave: w, kills: Number(kills) || 0 };
  } catch {
    return null;
  }
}

/** A link that opens the game; outside the artifact viewer it also carries the challenge. */
/** Where the game is hosted for real (co-op and leaderboards need it). */
export const LIVE_URL = 'https://botenclips-sudo.github.io/Horde-mayham/';

/** True inside an embed (like the Claude artifact viewer), where some features are blocked. */
export function isFramed() {
  try {
    return window.top !== window;
  } catch {
    return true;
  }
}

export function challengeLink(code: string) {
  if (!isFramed() && /^https?:$/.test(location.protocol)) return `${location.origin}${location.pathname}#c=${code}`;
  return ARTIFACT_URL;
}
