// Whoever stands in a light throws a shadow away from it: in your torch away from you, next to a blast away from the
// blast. Shadows lie on the floor, so nobody gets harder to see, and a slow phone gives them up before the picture gets worse.
// Usage: npm run test:shadows. SHOTS=dir saves what was looked at, with and without shadows.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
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
  meta.data.totals.runs = 9;
  meta.data.tutorial = 99;
  const g = window.game;
  const lamps = g.lampLevel;
  const main = document.querySelector('canvas#game');
  const look = document.createElement('canvas');
  const x = look.getContext('2d', { willReadFrequently: true });
  const photo = () => {
    g.render(0);
    [look.width, look.height] = [main.width, main.height];
    x.drawImage(main, 0, 0);
    return x.getImageData(0, 0, look.width, look.height);
  };
  /** How bright it is around a spot of the world. */
  const bright = (pic, wx, wy, r = 5) => {
    const { k, e, f } = g.base;
    const [cx, cy, n] = [Math.round(wx * k + e), Math.round(wy * k + f), Math.round(r * k)];
    let sum = 0;
    for (let py = cy - n; py <= cy + n; py++)
      for (let px = cx - n; px <= cx + n; px++) {
        const i = (py * pic.width + px) * 4;
        sum += pic.data[i] + pic.data[i + 1] + pic.data[i + 2];
      }
    return sum / (2 * n + 1) ** 2;
  };
  window.dusk = {
    /** An empty arena with you in the middle, looking right, and nothing moving. The street lamps are off unless `lit`. */
    clear(lit = false) {
      delete g.update;
      if (g.map.id !== 'lab') {
        g.configure('endless');
        g.setMap('lab');
      }
      g.newRun();
      g.drop.phase = 'done';
      g.returnBorrowed();
      g.wave = 7;
      g.state = 'between';
      g.startWave();
      g.entrance = null;
      g.nextUp = null;
      g.update = () => {};
      window.ui.show(null);
      Object.assign(g, { zombies: [], lights: [], radio: [], event: null, clock: 3.05 });
      g.banner.t = 0;
      Object.assign(g.p, { angle: 0, hp: 100 });
      Object.assign(g.cam, { x: g.p.x + 60, y: g.p.y });
      g.lampLevel = lit ? lamps : () => 0;
    },
    put: (kind, dx, dy = 0) => Object.assign(g.spawnZombie(kind, g.p.x + dx, g.p.y + dy), { face: Math.PI }),
    /** How much darker these spots (away from you) get by the shadows, in percent. Also the two pictures. */
    darker(spots) {
      g.render(0);
      const on = photo();
      g.drawCast = () => {};
      const off = photo();
      delete g.drawCast;
      window.pics = [on, off];
      return spots.map(([dx, dy]) => Math.round(100 * (1 - bright(on, g.p.x + dx, g.p.y + dy) / bright(off, g.p.x + dx, g.p.y + dy))));
    },
    pics: () =>
      window.pics.map((p) => {
        x.putImageData(p, 0, 0);
        return look.toDataURL('image/jpeg', 0.92).split(',')[1];
      }),
  };
});
const save = async (name) => {
  if (!SHOTS) return;
  (await page.evaluate(() => window.dusk.pics())).forEach((b, i) => writeFileSync(`${SHOTS}/${name}-${i ? 'without' : 'with'}.jpg`, Buffer.from(b, 'base64')));
};

// The pictures first: the map, and everybody who stands model here.
await page.evaluate(async () => {
  const { loadSwarm, swarmShade } = await import('/src/swarmArt.ts');
  const { loadRig, rigReady } = await import('/src/bossRig.ts');
  const g = window.game;
  window.dusk.clear();
  for (const k of ['walker', 'tank', 'mimic', 'burrower']) loadSwarm(k);
  loadRig('boss');
  const until = performance.now() + 30000;
  const all = () => g.world.hd && ['walker', 'tank', 'mimic', 'burrower'].every((k) => swarmShade(k, 0) >= 0) && rigReady('boss');
  while (!all()) {
    if (performance.now() > until) throw new Error('the pictures did not come in');
    if (!g.world.hd) g.ground = g.buildGround(g.map);
    await new Promise((ok) => setTimeout(ok, 50));
  }
});

const torch = await page.evaluate(() => {
  window.dusk.clear();
  window.dusk.put('walker', 150);
  return window.dusk.darker([[182, 0], [118, 0], [150, 60]]);
});
await save('torch');
check(torch[0] >= 15 && Math.abs(torch[1]) <= 1 && Math.abs(torch[2]) <= 1, `in your torch it falls away from you: ${torch[0]}% darker behind, ${torch[1]}% in front`, torch);

const back = await page.evaluate(() => {
  window.dusk.clear();
  window.dusk.put('walker', -120);
  return window.dusk.darker([[-152, 0], [-88, 0]]);
});
check(back.every((v) => Math.abs(v) <= 4), 'behind your back is no torch, so no shadow of it', back);

const lamp = await page.evaluate(() => {
  const g = window.game;
  window.dusk.clear(true);
  // One that does not stutter, with room to its right.
  const l = g.map.lamps.find((l) => !l.flicker && !g.map.walls.some((w) => w.x < l.x + 130 && w.x + w.w > l.x && w.y < l.y + 60 && w.y + w.h > l.y - 60));
  Object.assign(g.p, { x: l.x - 40, y: l.y + 170, angle: Math.PI / 2 });
  Object.assign(g.cam, { x: l.x, y: l.y + 60 });
  window.dusk.put('walker', 100, -170);
  return window.dusk.darker([[125, -170], [74, -170]]);
});
await save('lamp');
check(lamp[0] >= 10 && Math.abs(lamp[1]) <= 1, `next to a street lamp away from the lamp (${lamp[0]}%, ${lamp[1]}% on the other side)`, lamp);

const blast = await page.evaluate(() => {
  window.dusk.clear();
  window.dusk.put('walker', 150);
  window.game.lights = [{ x: window.game.p.x + 260, y: window.game.p.y, r: 300, life: 1, max: 1, color: '#ff9a3a' }];
  return window.dusk.darker([[182, 0], [118, 0]]);
});
await save('blast');
check(blast[1] >= 10, `a blast on its other side throws one toward you as well (${blast[1]}%)`, blast);

const crowd = await page.evaluate(() => {
  window.dusk.clear();
  window.dusk.put('tank', 130);
  const z = window.dusk.put('walker', 185);
  const near = window.dusk.darker([[185, 0], [185, 24]]);
  return { near, face: z.face };
});
await save('crowd');
check(crowd.near[0] === 0, `who stands in somebody's shadow does not get darker (${crowd.near[0]}%)`, crowd);

const boss = await page.evaluate(async () => {
  const g = window.game;
  window.dusk.clear();
  const z = window.dusk.put('boss', 190);
  // It takes a frame until its limbs are where they belong.
  g.render(0);
  const { rigShade } = await import('/src/bossRig.ts');
  const [pic] = rigShade(z.rig);
  const d = pic.getContext('2d').getImageData(0, 0, pic.width, pic.height).data;
  let full = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 60) full++;
  return { rigged: z.rigOn, full: full / (pic.width * pic.height), dark: Math.max(...window.dusk.darker([1.4, 1.6, 1.8, 2, 2.2].map((n) => [190 + z.r * n, 0]))) };
});
await save('boss');
check(boss.rigged && boss.full > 0.12 && boss.full < 0.7 && boss.dark >= 8, `a boss throws one with all its limbs (${Math.round(boss.full * 100)}% of the picture, ${boss.dark}% darker behind it)`, boss);

const none = await page.evaluate(() => {
  const g = window.game;
  const behind = (change) => {
    window.dusk.clear();
    change(window.dusk.put('walker', 150));
    return window.dusk.darker([[182, 0]])[0];
  };
  const crate = behind((z) => (z.lurk = true));
  const deep = behind((z) => (z.dig = { state: 'under', t: 9 }));
  return { crate, deep, up: behind(() => {}), clock: g.clock };
});
check(!none.crate && !none.deep && none.up >= 15, 'none for what hides under the floor or pretends to be a crate', none);

const feet = await page.evaluate(async () => {
  const g = window.game;
  const { drawWreck } = await import('/src/gore.ts');
  const { rawFrame, swarmFrame, swarmSpan } = await import('/src/swarmArt.ts');
  window.dusk.clear();
  const z = Object.assign(window.dusk.put('walker', 150), { bugF: 0 });
  const size = swarmSpan('walker') * z.r;
  const N = 200;
  const pixels = (paint) => {
    const c = Object.assign(document.createElement('canvas'), { width: N, height: N }).getContext('2d');
    const k = N / (size * 1.5);
    c.setTransform(k, 0, 0, k, N / 2, N / 2);
    paint(c);
    return c.getImageData(0, 0, N, N).data;
  };
  const whole = (im) => pixels((c) => c.drawImage(im, -size / 2, -size / 2, size, size));
  const body = whole(rawFrame('walker', 0));
  /** How much there is around the body, in percent of the body. */
  const around = (d) => {
    let [out, all] = [0, 0];
    for (let i = 3; i < d.length; i += 4) {
      out += Math.max(0, d[i] - body[i]);
      all += body[i];
    }
    return Math.round((100 * out) / all);
  };
  g.wrecks = [];
  g.addWreck(z, 'drop', 0);
  const w = Object.assign(g.wrecks.pop(), { x: 0, y: 0, face: 0 });
  return { alive: around(whole(swarmFrame('walker', 0, 0, 0))), dead: around(pixels((c) => drawWreck(c, w))) };
});
check(feet.alive >= 8 && feet.dead <= 1, `the floor around their feet is dark (${feet.alive}% of the body), and a dying body leaves that behind (${feet.dead}%)`, feet);

const phones = await page.evaluate(async () => {
  const { settings } = await import('/src/settings.ts');
  const g = window.game;
  window.dusk.clear();
  window.dusk.put('walker', 150);
  const out = {};
  const see = () => window.dusk.darker([[182, 0]])[0];
  const had = [settings.quality, g.sharp.flat, g.liteZombies];
  settings.quality = 'low';
  out.low = see();
  settings.quality = 'auto';
  g.sharp.flat = true;
  out.lagged = see();
  settings.quality = 'high';
  out.high = see();
  [settings.quality, g.sharp.flat, g.liteZombies] = had;
  return out;
});
check(!phones.low && !phones.lagged && phones.high >= 15, 'none on Low and where they lagged, always on High', phones);

const cost = await page.evaluate(() => {
  const g = window.game;
  window.dusk.clear(true);
  let n = 0;
  for (let i = 0; i < 90; i++) window.dusk.put(['walker', 'tank'][i % 9 === 0 ? 1 : 0], -330 + (i % 15) * 50, -150 + Math.floor(i / 15) * 60);
  g.lights = [0, 1, 2, 3, 4, 5].map((i) => ({ x: g.p.x - 200 + i * 90, y: g.p.y + (i % 2 ? 90 : -90), r: 260, life: 1, max: 1, color: '#ffffff' }));
  const P = CanvasRenderingContext2D.prototype;
  const own = P.drawImage;
  P.drawImage = function (...a) {
    n++;
    return own.apply(this, a);
  };
  // The first time a picture is needed it is made, which takes some drawing too.
  const count = () => (g.render(0), (n = 0), g.render(0), n);
  /** So many pictures more than without shadows. */
  const more = () => {
    const on = count();
    g.drawCast = () => {};
    const off = count();
    delete g.drawCast;
    return on - off;
  };
  // Everybody a shadow could reach into the screen from, and you.
  const seen = g.zombies.filter((z) => g.sees(z.x, z.y, z.r * 4)).length + 1;
  const blasts = more();
  g.lights = [];
  const usual = more();
  P.drawImage = own;
  return { seen, blasts, usual };
});
check(cost.seen > 60 && cost.usual > 20 && cost.usual <= cost.seen * 1.5 && cost.blasts <= cost.seen * 3, `a crowd costs ${cost.usual} pictures more for ${cost.seen} of them, and with blasts everywhere no more than three each (${cost.blasts})`, cost);
check(errors.length === 0, 'no page errors', errors.slice(0, 2));
await browser.close();
await server.close();
console.log(bad ? `SHADOWS FAILED (${bad})` : 'SHADOWS PASSED');
process.exit(bad ? 1 : 0);
