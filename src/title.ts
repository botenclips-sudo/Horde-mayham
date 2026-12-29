/**
 * The picture behind the title and the HQ screens: a scene rendered in Blender (art/keyart), in two
 * layers that drift against each other and lean with the phone. The soldier wears the player's skin.
 */
import bgUrl from './assets/title-bg.webp?url';
import heroUrl from './assets/title-hero.webp?url';
import jacketUrl from './assets/title-jacket.webp?url';
import logoUrl from './assets/logo.webp?url';
import frontUrl from './assets/soldier.webp?url';
import frontJacketUrl from './assets/soldier-jacket.webp?url';
import { LATER, picture, type Stage, TITLE } from './load';

/** Where the soldier's layer sits in the picture (left, top, right, bottom), from art/keyart/pack.py. */
const HERO_BOX = [0.35, 0.18889, 1, 1];
const LOGO_SHAPE = '821 / 360';

/** The logo as a picture, for the share card. */
export const logoImage = picture(logoUrl, TITLE);

/** The pictures the title is made of, for the loading screen. */
export const titlePictures = [logoUrl, bgUrl, heroUrl, jacketUrl];

/** Never settles if the picture can't be loaded: the live game then stays visible behind the menu. */
const load = (url: string, stage: Stage = TITLE) => new Promise<HTMLImageElement>((ok) => picture(url, stage, () => ok(picture(url, stage))));

/** Draws the soldier with the jacket in `tint`; '' keeps the white it was rendered in. */
function dress(c: HTMLCanvasElement, im: HTMLImageElement, jacket: HTMLImageElement, tint: string) {
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const [w, h] = [im.naturalWidth, im.naturalHeight];
  const g = c.getContext('2d')!;
  g.drawImage(im, 0, 0, w, h);
  if (!tint) return;
  const m = document.createElement('canvas');
  m.width = c.width;
  m.height = c.height;
  const q = m.getContext('2d')!;
  q.drawImage(jacket, 0, 0, w, h);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = tint;
  q.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(m, 0, 0);
  // Multiply also fills see-through edges: cut back to the soldier's own outline.
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(im, 0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}

const el = (cls: string, ...kids: Node[]) => {
  const d = document.createElement('div');
  d.className = cls;
  d.append(...kids);
  return d;
};

/** The two layers of a scene on top of each other. `box`: where the soldier sits in the picture, as a share of it. */
function layered(bg: HTMLImageElement, hero: HTMLCanvasElement, [l, t, r, b]: readonly number[], between: Node[] = []) {
  bg.className = 'ka-bg';
  bg.alt = '';
  hero.className = 'ka-hero';
  hero.style.cssText = `left:${l * 100}%;top:${t * 100}%;width:${(r - l) * 100}%;height:${(b - t) * 100}%`;
  return el('ka-stage', el('ka-tilt ka-back', bg), ...between, el('ka-tilt ka-front', hero));
}

/** Another scene made the same way, once its pictures are in: what is behind, the soldier, their jacket. `between`: see layered. */
export async function sceneOf(urls: string[], box: readonly number[], tint: string, between: Node[]): Promise<HTMLElement> {
  const [bg, im, jacket] = await Promise.all(urls.map((u) => load(u)));
  const hero = document.createElement('canvas');
  if (im) dress(hero, im, jacket, tint);
  const behind = new Image();
  behind.src = bg.src;
  return layered(behind, hero, box, between);
}

export class TitleArt {
  private ready: Promise<HTMLImageElement[]>;
  private root = document.createElement('div');
  private hero = document.createElement('canvas');
  private layers: HTMLImageElement[] | null = null;
  private tint = '';
  private lean = { x: 0, y: 0, tx: 0, ty: 0 };
  /** The picture is on screen, so nothing under it needs drawing. */
  covers = false;
  private since = 0;

  constructor(before: HTMLElement) {
    document.documentElement.style.setProperty('--logo', `url("${logoUrl}")`);
    document.documentElement.style.setProperty('--logo-shape', LOGO_SHAPE);
    this.root.id = 'key-art';
    this.root.setAttribute('aria-hidden', 'true');
    before.before(this.root);
    this.ready = Promise.all([bgUrl, heroUrl, jacketUrl].map((u) => load(u)));
    void this.front(LATER);
    void this.ready.then((l) => {
      this.layers = l;
      this.build(l[0]);
      this.paint();
    });
    addEventListener('deviceorientation', (e) => {
      if (!this.covers || e.beta === null || e.gamma === null) return;
      // Held sideways, tipping the phone left or right changes beta.
      const flip = (screen.orientation?.angle ?? 90) === 270 ? -1 : 1;
      this.lean.tx = Math.max(-1, Math.min(1, (e.beta * flip) / 22));
      this.lean.ty = Math.max(-1, Math.min(1, (Math.abs(e.gamma) - 45) / 30));
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !this.covers) return;
      this.lean.tx = (e.clientX / innerWidth) * 2 - 1;
      this.lean.ty = (e.clientY / innerHeight) * 2 - 1;
    });
  }

  private build(bg: HTMLImageElement) {
    const embers = Array.from({ length: 18 }, (_, i) => {
      const e = el('ka-ember');
      const left = i % 3 ? Math.random() * 26 : 70 + Math.random() * 28;
      e.style.cssText = `left:${left}%;--dx:${3 + Math.random() * 12}vw;animation-duration:${5 + Math.random() * 6}s;animation-delay:${-Math.random() * 11}s`;
      return e;
    });
    const stage = layered(bg, this.hero, HERO_BOX, [el('ka-fog')]);
    stage.append(...embers);
    this.root.append(stage);
  }

  /** Colors the soldier's jacket. '' keeps the white it was rendered in. */
  wear(color: string) {
    if (color === this.tint) return;
    this.tint = color;
    this.paint();
  }

  private paint() {
    if (!this.layers) return;
    const [, im, jacket] = this.layers;
    dress(this.hero, im, jacket, this.tint);
  }

  private front = (stage: Stage) => Promise.all([frontUrl, frontJacketUrl].map((u) => load(u, stage)));

  /** The soldier from the front in a jacket of this color: for the skin cards, and when you make it out. */
  portrait(tint: string) {
    const c = document.createElement('canvas');
    c.className = 'portrait';
    // Somebody is looking at it, so it goes first.
    void this.front(TITLE).then(([im, jacket]) => dress(c, im, jacket, tint));
    return c;
  }

  /** Once a frame. Returns true while the picture hides the game. */
  frame(atMenu: boolean, dt: number) {
    const on = atMenu && !!this.layers;
    this.root.classList.toggle('on', on);
    this.since = on ? this.since + dt : 0;
    this.covers = this.since > 0.6; // after the fade
    if (on) {
      const l = this.lean;
      const k = Math.min(1, dt * 5);
      const x = l.x + (l.tx - l.x) * k;
      const y = l.y + (l.ty - l.y) * k;
      if (Math.abs(x - l.x) + Math.abs(y - l.y) > 0.0008) {
        l.x = x;
        l.y = y;
        this.root.style.setProperty('--tx', x.toFixed(4));
        this.root.style.setProperty('--ty', y.toFixed(4));
      }
    }
    return this.covers;
  }
}
