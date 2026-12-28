// Walls hold, however slow the phone: nobody dashes through one, and nobody ends up outside of the map. A picture that
// came late used to carry you past the middle of the outer wall, and the game put you down behind it: nothing could
// reach you there, you could hit nothing, and the wave never ended.
// Usage: npm run test:walls   (MAPS=graveyard,lab for some of them)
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
    const { mapById, BORDER, WORLD_W, WORLD_H } = await import('/src/maps.ts');
    const g = window.game;
    window.requestAnimationFrame = () => 0;
    g.sfx.play = g.sfx.loop = () => {};
    g.configure('endless');
    g.setMap(id);
    g.newRun();
    g.wave = 3;
    g.startWave();
    g.entrance = null;
    g.drop.phase = '';
    g.barrels = [];
    const R = 16;
    const { walls } = mapById(id);
    const room = (x, y) => Math.min(...walls.map((w) => Math.hypot(Math.max(w.x - x, 0, x - w.x - w.w), Math.max(w.y - y, 0, y - w.y - w.h))));
    const inside = (x, y) => x >= BORDER + R - 0.5 && y >= BORDER + R - 0.5 && x <= WORLD_W - BORDER - R + 0.5 && y <= WORLD_H - BORDER - R + 0.5;

    /** Dashes, or is thrown, from here in this direction. */
    const go = (x, y, dx, dy, fps, how) => {
      Object.assign(g.p, { x, y, vx: 0, vy: 0, hp: 999 });
      g.stats.speed = 1.75;
      g.state = 'playing';
      g.input.touchMode = true;
      g.input.aim = null;
      g.input.move = { id: 1, ox: 0, oy: 0, x: dx * 60, y: dy * 60 };
      g.dashCd = g.dashT = 0;
      g.flung = { x: dx, y: dy, t: how === 'thrown' ? 0.3 : 0 };
      if (how === 'dash') g.input.press('dash');
      for (let t = 0; t < 0.3; t += 1 / fps) {
        g.zombies.length = 0;
        g.toSpawn = 1;
        g.spawnT = 9;
        g.blizzard = { phase: 'calm', t: 9, dir: 0 };
        g.updatePlayer(1 / fps);
      }
      return { x: g.p.x, y: g.p.y };
    };

    const out = { tries: 0, outside: 0, through: 0, stuck: 0, first: '' };
    for (const fps of [20, 25, 30, 60])
      for (const how of ['dash', 'thrown']) {
        // From everywhere along the edge, straight at it and into the corners.
        for (let i = 0; i <= 12; i++)
          for (const gap of [1, 9])
            for (const slant of [0, 0.5]) {
              const x = BORDER + R + (i / 12) * (WORLD_W - 2 * (BORDER + R));
              const y = BORDER + R + (i / 12) * (WORLD_H - 2 * (BORDER + R));
              for (const [px, py, dx, dy] of [[x, BORDER + R + gap, slant, -1], [x, WORLD_H - BORDER - R - gap, slant, 1], [BORDER + R + gap, y, -1, slant], [WORLD_W - BORDER - R - gap, y, 1, slant]]) {
                if (room(px, py) < R) continue;
                const p = go(px, py, dx, dy, fps, how);
                out.tries++;
                if (inside(p.x, p.y)) continue;
                out.outside++;
                out.first ||= `${how} at ${fps}: from ${Math.round(px)},${Math.round(py)} to ${Math.round(p.x)},${Math.round(p.y)}`;
              }
            }
        // Straight at the middle of every wall, from all four sides.
        for (const w of walls) {
          if (w.kind === 'border') continue;
          const cx = w.x + w.w / 2;
          const cy = w.y + w.h / 2;
          for (const [px, py, dx, dy] of [[w.x - R - 3, cy, 1, 0], [w.x + w.w + R + 3, cy, -1, 0], [cx, w.y - R - 3, 0, 1], [cx, w.y + w.h + R + 3, 0, -1]]) {
            if (!inside(px, py) || room(px, py) < R) continue;
            const p = go(px, py, dx, dy, fps, how);
            out.tries++;
            // The far side counts as through, sliding around a round end does not.
            const past = dx ? (p.x - cx) * dx > w.w / 2 && Math.abs(p.y - cy) < w.h / 2 : (p.y - cy) * dy > w.h / 2 && Math.abs(p.x - cx) < w.w / 2;
            if (past) out.through++;
            if (room(p.x, p.y) < 1) out.stuck++;
            if (past || room(p.x, p.y) < 1) out.first ||= `${how} at ${fps} at a ${w.kind} ${Math.round(w.w)}x${Math.round(w.h)}: from ${Math.round(px)},${Math.round(py)} to ${Math.round(p.x)},${Math.round(p.y)}`;
          }
        }
      }
    return out;
  }, map);
  check(!r.outside && !r.through && !r.stuck, `${map}: ${r.tries} dashes and throws at walls, at 20 to 60 pictures a second: ${r.outside} ended outside of the map, ${r.through} behind a wall, ${r.stuck} in one${r.first ? ` (${r.first})` : ''}`);
}
check(!errors.length, `no page errors${errors.length ? `: ${errors.slice(0, 2).join(' | ')}` : ''}`);
await browser.close();
await server.close();
process.exitCode = fails.length ? 1 : 0;
