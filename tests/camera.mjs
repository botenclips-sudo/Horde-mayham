// Camera and vibration test: the camera leans toward your aim and never loses you, only big explosions shake,
// and hits, kills and damage each feel different in the hand. Usage: npm run test:camera
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.addInitScript(() => {
  window.__buzz = [];
  navigator.vibrate = (p) => (window.__buzz.push([p].flat().join(',')), true);
});
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.game);
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};

await page.evaluate(async () => {
  const { meta } = await import('/src/meta.ts');
  meta.data.totals.runs = 5;
  meta.data.tutorial = 99;
  const g = window.game;
  g.configure('endless');
  g.setMap('lot');
  g.newRun();
  g.gameOver = () => {};
  g.wave = 1;
  g.state = 'between';
  g.startWave();
  for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
  g.input.touchMode = true;
  // Only this test moves time forward.
  const up = g.update.bind(g);
  const re = g.render.bind(g);
  g.update = g.render = () => {};
  window.__step = (n, each) => {
    for (let i = 0; i < n; i++) {
      g.state = 'playing';
      g.toSpawn = 5;
      g.xp = 0;
      each?.(i);
      up(1 / 60);
      re(1 / 60);
    }
  };
  window.__clean = () => {
    g.zombies = [];
    g.barrels = [];
    g.bullets = [];
    g.pickups = [];
    g.powers = [];
    g.p.x = 900;
    g.p.y = 900;
    g.p.vx = g.p.vy = 0;
    g.p.hp = g.stats.maxHp;
    g.invT = 0;
    window.__step(60, () => (g.zombies = []));
    window.__buzz = [];
  };
});

const cam = await page.evaluate(() => {
  const g = window.game;
  const off = () => ({ x: (g.p.x - g.cam.x) * g.zoom, y: (g.p.y - g.cam.y) * g.zoom });
  const hold = (angle, n) => {
    let jump = 0;
    let last = { ...g.cam };
    window.__step(n, () => {
      g.zombies = [];
      g.p.x = 900;
      g.p.y = 900;
      g.input.touchMode = false;
      const s = g.toScreen(900, 900);
      g.input.mouse.x = s.x + Math.cos(angle) * 120;
      g.input.mouse.y = s.y + Math.sin(angle) * 120;
      g.input.mouse.down = true;
      jump = Math.max(jump, Math.hypot(g.cam.x - last.x, g.cam.y - last.y));
      last = { ...g.cam };
    });
    return { ...off(), jump };
  };
  const right = hold(0, 120);
  const down = hold(Math.PI / 2, 120);
  const flip = hold(-Math.PI / 2, 120);
  g.input.mouse.down = false;
  g.input.touchMode = true;
  return { right, down, flip, w: g.w, h: g.h };
});
check(cam.right.x < -cam.w * 0.1 && cam.right.x > -cam.w * 0.2, `leans right: you sit ${Math.round(-cam.right.x)} px left of center`);
check(cam.down.y < -cam.h * 0.1 && cam.down.y > -cam.h * 0.2, `leans down: you sit ${Math.round(-cam.down.y)} px above center`);
check(cam.flip.y > cam.h * 0.1 && cam.flip.jump < 9, `a half-turn swings over smoothly (fastest step ${cam.flip.jump.toFixed(1)} units)`);

const shake = await page.evaluate(() => {
  const g = window.game;
  const measure = (fn) => {
    window.__clean();
    g.rig.reset();
    fn();
    let peak = 0;
    let last = 0;
    window.__step(60, (i) => {
      g.zombies = [];
      const o = g.rig.offset();
      const d = Math.hypot(o.x, o.y);
      peak = Math.max(peak, d);
      if (d > 1) last = i / 60;
    });
    return { peak: +peak.toFixed(1), secs: +last.toFixed(2) };
  };
  const chain = () => {
    for (let i = 0; i < 8; i++) g.explode(g.p.x + 150, g.p.y, 0, 135, 0);
  };
  return {
    kill: measure(() => g.damageZombie(g.spawnZombie('tank', g.p.x + 200, g.p.y), 1e6, 0, true, 0)),
    pop: measure(() => g.explode(g.p.x + 150, g.p.y, 0, 80, 0)),
    grenade: measure(() => g.explode(g.p.x + 150, g.p.y, 0, 135, 0)),
    barrel: measure(() => g.explode(g.p.x + 150, g.p.y, 0, 230, 0, true)),
    chain: measure(chain),
    far: measure(() => g.explode(g.p.x + 1100, g.p.y, 0, 230, 0)),
  };
});
check(shake.kill.peak === 0 && shake.pop.peak === 0 && shake.far.peak === 0, `kills, small pops and far blasts don't shake`);
check(shake.grenade.peak > 3 && shake.barrel.peak > shake.grenade.peak && shake.barrel.peak < 16, `bigger blast, bigger shake (${shake.grenade.peak} and ${shake.barrel.peak} px)`);
check(shake.barrel.secs < 0.4 && shake.chain.secs < 0.4 && shake.chain.peak < 16, `shakes are short, also in a chain (${shake.barrel.secs}s, ${shake.chain.secs}s)`);

const feel = await page.evaluate(async () => {
  const { FEEL } = await import('/src/haptics.ts');
  const { settings } = await import('/src/settings.ts');
  const g = window.game;
  const key = (k) => FEEL[k].pattern.join(',');
  const run = (fn, n = 40) => {
    window.__clean();
    fn();
    window.__step(n);
    return [...window.__buzz];
  };
  const z = () => {
    const o = g.spawnZombie('walker', g.p.x + 250, g.p.y);
    o.elite = undefined;
    o.hp = o.maxHp = 1e5;
    return o;
  };
  const hit = run(() => g.damageZombie(z(), 10, 0, false, 0), 5);
  const kill = run(() => g.damageZombie(z(), 1e6, 0, false, 0), 5);
  const hurt = run(() => g.hurtPlayer(6, { x: g.p.x + 20, y: g.p.y }), 5);
  // Damage comes through in the middle of a stream of hits and kills, and nothing talks over it.
  window.__clean();
  let mixed = [];
  let t = z();
  window.__step(60, (i) => {
    g.damageZombie(t, i % 10 === 9 ? 1e6 : 5, 0, false, 0);
    if (i % 10 === 9) t = z();
    if (i === 30) g.hurtPlayer(6, { x: g.p.x + 20, y: g.p.y });
  });
  mixed = [...window.__buzz];
  // Ten seconds of minigun into a tank: the motor must rest most of the time.
  window.__clean();
  t = z();
  window.__step(600, () => {
    g.zombies = [t];
    t.x = g.p.x + 250;
    t.y = g.p.y;
    t.hp = 1e5;
    g.damageZombie(t, 5, 0, false, 0);
  });
  const onMs = window.__buzz.flatMap((p) => p.split(',').filter((_, i) => i % 2 === 0)).reduce((a, b) => a + +b, 0);
  settings.haptics = false;
  const off = run(() => {
    g.damageZombie(z(), 1e6, 0, false, 0);
    g.hurtPlayer(6, { x: g.p.x + 20, y: g.p.y });
  });
  settings.haptics = true;
  return { hit, kill, hurt, want: { hit: key('hit'), kill: key('kill'), hurt: key('hurt') }, mixed, onMs, off: off.length };
});
check(feel.hit[0] === feel.want.hit && feel.kill[0] === feel.want.kill && feel.hurt[0] === feel.want.hurt, `hit, kill and damage each have their own feel (${feel.hit} / ${feel.kill} / ${feel.hurt})`);
check(feel.mixed.includes(feel.want.hurt) && feel.mixed.includes(feel.want.kill) && feel.mixed.includes(feel.want.hit), `damage is felt in the middle of a fight (${feel.mixed.length} buzzes in 1 s)`);
check(feel.onMs < 600, `holding the trigger doesn't drone (${feel.onMs} ms of buzz in 10 s)`);
check(feel.off === 0, 'the Vibration setting turns all of it off');
check(errors.length === 0, `no page errors ${errors.slice(0, 2).join(' | ')}`);
await browser.close();
await server.close();
process.exit(fails.length ? 1 : 0);
