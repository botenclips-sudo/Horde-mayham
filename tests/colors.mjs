// One man in twelve can't tell red from green and sees red on a dark floor as nearly black. With Settings > Color-blind
// mode every warning has to stand out for them at least as well as the usual one does for everybody else, on dark maps and
// on snow, and a place to go to must not look like one to get out of: only goals are blue.
// Usage: npm run test:colors. ONLY=lot-charge,... runs some of the scenes, SHOTS=dir saves what each kind of eye sees.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tap } from './tap.mjs';

const SHOTS = process.env.SHOTS;
const ONLY = process.env.ONLY?.split(',');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 100 });

await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  const { settings } = await import('/src/settings.ts');
  const { repaintRigs } = await import('/src/bossRig.ts');
  meta.data.totals.runs = 9;
  meta.data.tutorial = 99;
  /** How the light of a red, green and blue screen reaches the eye: everybody's, without red cones, without green cones (Machado 2009). */
  const EYES = {
    everybody: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    'no red cones': [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
    'no green cones': [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  };
  const LIN = Float64Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const clip = (v) => Math.max(0, Math.min(1, v));
  /** What these eyes make of a color, as [r, g, b] of light. */
  const seen = (m, r, g, b) => [0, 3, 6].map((i) => clip(m[i] * LIN[r] + m[i + 1] * LIN[g] + m[i + 2] * LIN[b]));
  /** OKLab: the same distance looks the same everywhere. */
  const lab = ([r, g, b]) => {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const [W, H] = [422, 195];
  const small = document.createElement('canvas');
  [small.width, small.height] = [W, H];
  const x = small.getContext('2d', { willReadFrequently: true });
  const main = document.querySelector('canvas#game');
  const photo = () => {
    window.game.render(0);
    x.drawImage(main, 0, 0, W, H);
    return x.getImageData(0, 0, W, H).data;
  };
  const gap = (m, a, b, i) => {
    const p = lab(seen(m, a[i], a[i + 1], a[i + 2]));
    const q = lab(seen(m, b[i], b[i + 1], b[i + 2]));
    return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  };
  window.eyes = {
    /** The scene as each kind of eye sees it, as pictures. */
    shots(d) {
      return Object.values(EYES).map((m) => {
        const out = x.createImageData(W, H);
        for (let i = 0; i < d.length; i += 4) {
          seen(m, d[i], d[i + 1], d[i + 2]).forEach((v, k) => (out.data[i + k] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
          out.data[i + 3] = 255;
        }
        x.putImageData(out, 0, 0);
        return small.toDataURL('image/jpeg', 0.9).split(',')[1];
      });
    },
    /** How far two colors ("r,g,b") are apart for each kind of eye, by what color they are and not by how bright. */
    hues(a, b) {
      return Object.fromEntries(Object.entries(EYES).map(([name, m]) => {
        const [p, q] = [a, b].map((c) => lab(seen(m, ...c.split(',').map(Number))));
        return [name, Math.round(100 * Math.hypot(p[1] - q[1], p[2] - q[2]))];
      }));
    },
    /** How much a warning stands out from the floor, for each kind of eye. `off` takes it away and gives back how to put it on again. */
    measure(off) {
      const on = off();
      const floor = photo();
      on();
      const pics = [false, true].map((mode) => ((settings.colorBlind = mode), repaintRigs(), photo()));
      settings.colorBlind = false;
      repaintRigs();
      // The warning is where either of them changed the picture. Not the readouts at the top.
      const where = [];
      for (let i = W * 40 * 4; i < floor.length; i += 4) if (pics.some((d) => gap(EYES.everybody, d, floor, i) > 5)) where.push(i);
      const mean = (m, d) => where.reduce((n, i) => n + gap(m, d, floor, i), 0) / where.length;
      /** The way it turns the picture: above 0 to yellow, below to blue. */
      const warmth = (m, d) => {
        const at = (q, i) => lab(seen(m, q[i], q[i + 1], q[i + 2]))[2];
        return where.reduce((n, i) => n + 100 * (at(d, i) - at(floor, i)), 0) / where.length;
      };
      const [usual, mode] = pics.map((d) => Object.fromEntries(Object.entries(EYES).map(([name, m]) => [name, Math.round(10 * mean(m, d)) / 10])));
      const yellow = Math.round(10 * Math.min(...Object.values(EYES).map((m) => warmth(m, pics[1])))) / 10;
      return { size: where.length, usual, mode, yellow, pics };
    },
  };
});

/** Puts one warning on the floor around you and stops the clock. */
const stage = (map, scene) =>
  page.evaluate(
    ([map, scene]) => {
      const g = window.game;
      const p = g.p;
      delete g.update;
      g.configure('endless');
      g.setMap(map);
      g.newRun();
      g.drop.phase = 'done';
      g.returnBorrowed();
      g.wave = 7;
      g.state = 'between';
      g.startWave();
      g.entrance = null;
      window.ui.show(null);
      g.nextUp = null;
      g.toSpawn = 40;
      const run = (seconds, until = () => false) => {
        for (let k = 0; k < seconds * 60 && !until(); k++) {
          g.spawnT = 99;
          g.zombies = [];
          g.p.hp = 100;
          g.update(1 / 60);
        }
      };
      run(1.5);
      g.banner.t = 0;
      const boss = (dx, dy) => Object.assign(g.spawnZombie('juggernaut', g.p.x + dx, g.p.y + dy), { face: 0 });
      let off;
      const swap = (o, k, without) => () => {
        const had = o[k];
        o[k] = without;
        return () => (o[k] = had);
      };
      if (scene === 'charge') {
        const z = boss(-260, 0);
        Object.assign(z.boss, { state: 'windup', t: 0.45, dx: 1, dy: 0 });
        off = swap(z.boss, 'state', 'walk');
      } else if (scene === 'slam') {
        const z = boss(-150, -10);
        z.jug.windup = 0.4;
        off = swap(z.jug, 'windup', 0);
      } else if (scene === 'leap') {
        const z = g.spawnZombie('roller', g.p.x - 230, g.p.y + 20);
        z.leap = { state: 'crouch', t: 0.3, dx: 1, dy: 0 };
        off = swap(z.leap, 'state', 'walk');
      } else if (scene === 'stampede') {
        g.startEvent('stampede');
        run(1.2);
        g.banner.t = 0;
        off = swap(g, 'event', null);
      } else if (scene === 'train') {
        g.trains[0].phase = 'warn';
        g.p.y = g.cam.y = g.trains[0].y - 70;
        off = swap(g.trains[0], 'phase', 'idle');
      } else if (scene === 'laser' || scene === 'beam') {
        const c = g.consoles.find((c) => c.axis === 'x');
        Object.assign(c, { phase: scene === 'laser' ? 'warn' : 'sweep', pos: g.p.x - 120 });
        off = swap(c, 'phase', 'idle');
      } else if (scene === 'nova') {
        const z = Object.assign(g.spawnZombie('titan', g.p.x - 170, g.p.y - 20), { face: 0 });
        z.titan.windup = 0.45;
        off = swap(z.titan, 'windup', 0);
      } else if (scene === 'boulder' || scene === 'glob') {
        for (const [dx, dy] of [[-120, 20], [30, -90], [90, 60]]) g.mortars.push({ x: g.p.x + dx, y: g.p.y + dy, sx: g.p.x - 700, sy: g.p.y - 500, t: 0.4, max: 1.2, ice: scene === 'boulder', soft: 1 });
        off = swap(g, 'mortars', []);
      } else if (scene === 'call') {
        const z = Object.assign(g.spawnZombie('boss', g.p.x - 200, g.p.y - 20), { face: 0 });
        z.boss.summon = 0.2;
        z.boss.holes = [0, 1, 2, 3].map((k) => ({ x: z.x + 150 * Math.cos(k * 1.57 + 0.6), y: z.y + 130 * Math.sin(k * 1.57 + 0.6) }));
        off = swap(z.boss, 'holes', undefined);
      } else if (scene === 'tendrils') {
        for (let k = 0; k < 4; k++) g.spikes.push({ x1: g.p.x - 260 + k * 60, y1: g.p.y - 150, x2: g.p.x - 200 + k * 130, y2: g.p.y + 160, t: 0.3, hit: [], soft: 1 });
        off = swap(g, 'spikes', []);
      }
      g.radio = [];
      g.clock = 3.05;
      g.update = () => {};
      window.off = off;
    },
    [map, scene],
  );

const SCENES = ['lot-charge', 'lot-stampede', 'lot-leap', 'gas-slam', 'graveyard-slam', 'refinery-charge', 'subway-train', 'lab-tendrils', 'lab-laser', 'lab-beam', 'outpost-charge', 'outpost-slam', 'outpost-stampede',
  // These have a color of their own that tells what they do. In the mode only goals may be blue.
  'outpost-nova', 'outpost-boulder', 'gas-nova', 'gas-boulder', 'refinery-glob', 'outpost-glob', 'lot-call', 'outpost-call'];
for (const name of ONLY ?? SCENES) {
  await stage(...name.split('-'));
  // The pictures of attacks come in while you fight.
  await page.waitForTimeout(250);
  const got = await page.evaluate((shots) => {
    const { pics, ...seen } = window.eyes.measure(window.off);
    return { ...seen, shots: shots ? pics.map((d) => window.eyes.shots(d)) : [] };
  }, !!SHOTS);
  got.shots.forEach((three, i) => three.forEach((b64, k) => writeFileSync(`${SHOTS}/${name}-${i ? 'mode' : 'usual'}-${k}.jpg`, Buffer.from(b64, 'base64'))));
  const need = got.usual.everybody;
  const least = Math.min(...Object.values(got.mode));
  const { size, usual, mode, yellow } = got;
  // Poison keeps its green: it is as bright for every eye.
  const share = name.endsWith('glob') ? 0.9 : 1;
  check(size > 150 && need > 5 && least >= need * share && yellow > 1, `${name}: stands out by ${need} as usual, by ${least} or more in the mode, and never in blue`, { size, usual, mode, yellow });
}

if (!ONLY) {
  // A place to go to and a place to get out of.
  const hues = await page.evaluate(async () => {
    const { DANGER, floorRgb, goalRgb } = await import('/src/readability.ts');
    const { settings } = await import('/src/settings.ts');
    settings.colorBlind = true;
    const all = Object.keys(DANGER).map((d) => [d, Math.min(...Object.values(window.eyes.hues(goalRgb(), floorRgb(d))))]);
    settings.colorBlind = false;
    return Object.fromEntries(all);
  });
  check(Object.values(hues).every((n) => n >= 15), 'goals and every kind of danger have two different colors for every eye', hues);

  // Enemies wear the color of what they do in their outline: it changes with the switch, at once, and back again.
  await page.evaluate(() => {
    delete window.game.update;
    window.ui.show('menu');
    document.querySelector('#settings-btn').click();
  });
  const rims = () =>
    page.evaluate(async () => {
      const { swarmFrame } = await import('/src/swarmArt.ts');
      const { bodySprite, Tint } = await import('/src/zombieArt.ts');
      const { ZOMBIES } = await import('/src/data.ts');
      /** How yellow the picture is: 0 for pure red, 1 for as much green as red. */
      const yellow = (c) => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let [r, g] = [0, 0];
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && d[i] > 150 && d[i + 2] < d[i] * 0.6) (r += d[i]), (g += d[i + 1]);
        return g / r;
      };
      return { swarm: yellow(swarmFrame('tank', 0, 0, Tint.None)), classic: yellow(bodySprite(ZOMBIES.tank, 0, Tint.None).c), windup: yellow(swarmFrame('tank', 0, 0, Tint.Windup)) };
    });
  const row = '.sg-row:has(.sg-name b:text-is("Color-blind mode"))';
  const before = await rims();
  await tap(page, row);
  const during = await rims();
  await tap(page, row);
  const after = await rims();
  check(Object.keys(before).every((k) => during[k] > before[k] + 0.15 && Math.abs(after[k] - before[k]) < 0.01), 'the outlines of enemies change with the switch, and back', { before, during, after });
}
check(!errors.length, 'no errors', errors);
await browser.close();
await server.close();
console.log(bad ? `\n${bad} problem(s)` : '\nEvery danger can be seen by every eye.');
process.exit(bad ? 1 : 0);
