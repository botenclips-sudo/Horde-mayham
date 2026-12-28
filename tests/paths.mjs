// Can the horde get to you? On every map, from everywhere: no spot without a way to it, and the biggest boss
// arrives from every gate. It used to push against a tomb for the rest of the fight.
// Usage: npm run test:paths   (MAPS=graveyard,lab for some of them)
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.ui);

const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};
const all = await page.evaluate(async () => (await import('/src/maps.ts')).MAPS.map((m) => m.id));
for (const map of process.env.MAPS?.split(',') ?? all) {
  const r = await page.evaluate(async (id) => {
    const { Paths } = await import('/src/paths.ts');
    const { mapById, BORDER, WORLD_W, WORLD_H } = await import('/src/maps.ts');
    const g = window.game;
    const m = mapById(id);
    const room = (x, y) => Math.min(...m.walls.map((w) => Math.hypot(Math.max(w.x - x, 0, x - w.x - w.w), Math.max(w.y - y, 0, y - w.y - w.h))));

    // Every spot a player can stand on.
    const walkers = new Paths(m);
    const bosses = new Paths(m, 44);
    const lost = [];
    let spots = 0;
    for (let x = BORDER + 20; x < WORLD_W - BORDER - 16; x += 25)
      for (let y = BORDER + 20; y < WORLD_H - BORDER - 16; y += 25) {
        if (room(x, y) < 16) continue;
        spots++;
        walkers.spread([{ x, y }]);
        bosses.spread([{ x, y }], walkers);
        // Most of the floor has to lead there.
        for (const p of [walkers, bosses]) {
          let open = 0;
          let way = 0;
          for (let cx = 100; cx < WORLD_W - 80; cx += 200)
            for (let cy = 100; cy < WORLD_H - 80; cy += 200)
              if (p.open(cx, cy)) {
                open++;
                if (p.far(cx, cy) >= 0) way++;
              }
          if (way < open) lost.push([x, y]);
        }
      }

    // The biggest of them walks in from every gate.
    g.sfx.play = () => {};
    g.configure('endless');
    g.setMap(id);
    g.newRun();
    g.wave = 9;
    g.startWave();
    const late = [];
    let walks = 0;
    let slow = 0;
    for (let x = 200; x <= WORLD_W - 200; x += 450)
      for (let y = 200; y <= WORLD_H - 200; y += 300)
        for (const gate of m.gates) {
          const d = Math.hypot(gate.x - x, gate.y - y);
          if (d < 500 || room(x, y) < 16) continue;
          g.zombies.length = 0;
          const b = g.spawnZombie('juggernaut', gate.x, gate.y);
          let t = 0;
          const there = () => Math.abs(b.x - x) < 440 && Math.abs(b.y - y) < 205;
          for (; t < 20 && !there(); t += 1 / 60) {
            Object.assign(g.p, { x, y, vx: 0, vy: 0, hp: 9999 });
            Object.assign(g.cam, { x, y });
            g.state = 'playing';
            Object.assign(b.boss, { state: 'walk', t: 9 });
            g.updateZombies(1 / 60);
          }
          walks++;
          slow = Math.max(slow, t);
          if (t > 6 + d / 190) late.push(`${gate.x},${gate.y} to ${x},${y}`);
        }
    return { spots, lost, walks, late, slow };
  }, map);
  check(!r.lost.length, `${map}: a way to all ${r.spots} spots${r.lost.length ? `, but not ${r.lost.slice(0, 4).join(' | ')}` : ''}`);
  check(!r.late.length, `${map}: a boss arrives in all ${r.walks} walks, ${r.slow.toFixed(1)} s at most${r.late.length ? `, but not ${r.late.slice(0, 4).join(' | ')}` : ''}`);
}
check(!errors.length, `no page errors ${errors.slice(0, 2).join(' | ')}`);
await browser.close();
await server.close();
process.exitCode = fails.length ? 1 : 0;
