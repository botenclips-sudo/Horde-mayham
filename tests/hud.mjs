// HUD layout check: loads the screen with the busiest moments of a run at several phone sizes, reads the box
// of every text the game draws, and fails when two overlap or one runs off the screen.
// SHOTS=dir also saves a screenshot of each scene. REPORT=1 lists problems without failing.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
let problems = 0;

// The last two are a phone with large letters: Chrome zooms the page by the phone's font size.
const SIZES = [[740, 360], [640, 320], [640, 360], [667, 375], [915, 412], [1280, 720], [615, 277], [533, 240]];
const SCENES = process.env.ONLY?.split(',') ?? ['fight', 'boss', 'shout', 'warning', 'banner', 'hotdrop', 'story', 'coop', 'down', 'guide', 'guide-lefty', 'manual', 'tutorial', 'tutorial-dash', 'tutorial-nade', 'lefty', 'between', 'between-cast', 'between-boss', 'between-cast-large', 'between-boss-large', 'event-supply', 'event-stampede', 'event-bounty', 'mouse', 'pad'];

// One page per screen size, all at once.
await Promise.all(SIZES.map(async ([width, height]) => {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.ui);
  await page.evaluate(() => document.fonts.ready);
  for (const scene of SCENES) {
    const found = await page.evaluate(async (scene) => {
      const { meta } = await import('/src/meta.ts');
      const { settings } = await import('/src/settings.ts');
      const { OPS } = await import('/src/campaign.ts');
      const { PERKS, WEAPONS } = await import('/src/data.ts');
      const { Coach } = await import('/src/coach.ts');
      const { castById } = await import('/src/casts.ts');
      meta.data.totals.runs = 5;
      meta.data.tutorial = 99;
      settings.leftHanded = scene.endsWith('lefty');
      settings.autoFire = scene !== 'manual' && !scene.startsWith('guide');
      settings.buttonSize = scene.endsWith('-large') ? 'large' : 'normal';
      const g = window.game;
      g.gameOver = () => {};
      g.allies = [];
      if (scene === 'story') g.configureOp(OPS[OPS.length - 1]);
      else g.configure('endless');
      g.setMap('lot');
      g.newRun();
      if (scene === 'story') g.startOp?.();
      else {
        g.wave = 24;
        g.state = 'between';
        g.startWave();
      }
      for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
      document.getElementById('breather').classList.add('hidden');
      g.state = 'playing';
      // A computer and a controller have no thumb buttons, but small ones that name the key.
      g.input.touchMode = scene !== 'mouse' && scene !== 'pad';
      g.input.pad = scene === 'pad' ? { move: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, fire: false, key: (what) => ({ dash: 'A', nade: 'RB', deploy: 'START' })[what] ?? 'BACK' } : null;
      g.drop.phase = 'off';
      g.entrance = null; // a small boss walks in at wave 25, and nothing else is drawn meanwhile
      g.banner.t = g.shout.t = g.subtitle.t = 0;
      g.coach = null;
      g.news.clear();
      g.texts = [];
      g.zombies = [];
      g.toSpawn = 40;
      // A rich late-run player: long gun name, two guns, deployables, lots of perks, cash and a combo.
      const long = [...WEAPONS].sort((a, b) => b.name.length - a.name.length)[0];
      const gun = g.makeWeapon(long);
      if (gun?.def) {
        gun.level = 3;
        g.weapons.push(gun);
        g.wi = g.weapons.length - 1;
      }
      g.cash = 12840;
      g.report.brains = 1240;
      g.stats.maxHp = 240;
      g.p.hp = 188;
      g.armor = 0.32;
      g.combo = 128;
      g.comboT = 2;
      g.kit = ['turret', 'mine'];
      for (const p of PERKS.slice(0, 14)) g.perkCounts.set(p.id, 2);
      const boss = (kind) => {
        const z = g.spawnZombie(kind, g.p.x + 110, g.p.y - 60);
        z.hp = z.maxHp * 0.6;
        z.mini = true;
        return z;
      };
      const pow = () => Object.keys(g.active).slice(0, 4).forEach((k) => (g.active[k] = 5));
      if (scene === 'boss' || scene === 'shout' || scene === 'warning') {
        const z = boss(scene === 'boss' ? 'zero' : 'brood');
        g.spawnZombie('egg', g.p.x + 40, g.p.y - 80);
        pow();
        for (let i = 0; i < 8; i++) g.addText(z.x + (i % 3) * 6, g.p.y - 60 - i * 18, i % 3 ? '22' : 'WEAK SPOT!', '#ffd23f', 14);
      }
      if (scene === 'shout' || scene === 'lefty') g.showShout('BLIZZARD: THE WIND WILL PUSH YOU', '#e8f4ff', false, scene === 'shout');
      if (scene === 'warning') {
        g.showShout('LASER GRID! DASH THROUGH THE BEAM', '#ff3a5a', false, true);
        const z = g.spawnZombie('parasite', g.p.x, g.p.y);
        z.latch = 6;
        z.latchA = 0;
      }
      if (scene === 'banner') {
        g.showBanner('IT EVOLVES', 'PATIENT ZERO TEARS OFF ITS RESTRAINTS', '#ff5adc');
        g.showShout('MONSTER KILL!', '#ff3bd0');
        g.award({ on: 'plate', icon: '🦺', what: 'epic gear', name: 'Tactical Vest', gain: '+20% armor and a very long description', color: '#c065ff' });
        g.toast('🎬 Clip saved');
      }
      if (scene === 'hotdrop') {
        g.weapons[g.wi].loaner = 'heat';
        g.drop.borrowed = { weapons: g.weapons, wi: g.wi };
        g.drop.heat = 0.9;
        g.toast('🔥 Minigun overheated: sidearm out!');
      }
      if (scene === 'story') {
        g.subtitle = { who: 'DR. OKAFOR', text: 'The generator is the only thing keeping the lab doors shut. Keep them off it until the chopper lands, soldier.', t: 4, all: 5.5 };
        g.showShout('THE GENERATOR IS FAILING!', '#ff5a4a', false, true);
        g.map = { ...g.map, powercut: true };
        g.power.out = 8;
      }
      if (scene === 'coop' || scene === 'down') {
        ['Maximilian', 'Rook', 'Bee'].forEach((name, i) =>
          g.allies.push(Object.assign(g.ally({ id: `a${i}`, slot: i + 1, name }, g.p.x + 90 * (i - 1), g.p.y + 70), { hp: 60, down: i === 1, revive: 0.4 })));
      }
      if (scene === 'down') Object.assign(g, { down: true, reviveProg: 0.4 });
      if (scene.startsWith('tutorial')) {
        const tip = scene.split('-')[1] ?? 'fire';
        const text = { fire: 'YOUR GUN FIRES BY ITSELF: JUST MOVE', dash: 'SWARMED? TAP DASH', nade: 'BIG CROWD: TAP NADE' }[tip];
        g.coach = Object.assign(new Coach(), { tip, text, t: 1, update() {} });
      }
      if (scene.startsWith('event')) {
        // What is going on at the top, who says so on the radio, and the shout or banner of the moment.
        g.nextUp = '';
        const e = g.startEvent(scene.split('-')[1]);
        g.stripIs = e.strip().title;
        g.stripAt = -1;
        g.toast('🎬 Clip saved');
        if (scene === 'event-bounty') g.showShout('MONSTER KILL!', '#ff3bd0');
        if (scene === 'event-supply') g.showBanner('AUTO SHOTGUN', 'HEAVY GUN · FIRE IT UNTIL IT RUNS DRY', '#ffc84a');
      }
      if (scene === 'mouse' || scene === 'pad') {
        const tip = 'dash';
        g.coach = Object.assign(new Coach(), { tip, text: scene === 'pad' ? 'SWARMED? PRESS A TO DASH' : 'SWARMED? PRESS SPACE TO DASH', t: 1, update() {} });
        g.toast('🎬 Clip saved');
      }
      if (scene.startsWith('guide')) {
        // Both thumbs shown, as with auto-fire off.
        g.coach = Object.assign(new Coach(), { teach() {}, update() {} });
        g.coach.guide.move.shown = g.coach.guide.aim.shown = 1;
      }
      if (scene.startsWith('between')) {
        window.game.state = 'between';
        g.award({ on: 'medal', icon: '🐣', what: 'Badge earned', name: 'Warm-Up Lap', gain: '+15 🧠', color: '#ffc95a' });
        g.toast('🎬 Clip saved');
        // Who comes next: nobody special, three faces with the longest words, or a boss.
        const kind = scene.split('-')[1];
        const next = { wave: 26, kind: '', boss: '', mini: false, cast: null, faces: [] };
        if (kind === 'cast') Object.assign(next, { cast: castById('swarm', 26), faces: ['screamer', 'necro', 'medic'] });
        if (kind === 'boss') Object.assign(next, { kind: 'boss', boss: 'THE ABOMINATION', faces: ['boss'] });
        g.ahead = () => next;
        window.ui.showBreather();
        delete g.ahead;
      }
      // On the radio at the worst moment: friends down, left-handed, with a mouse, with the longest line of a surprise.
      if (['coop', 'down', 'lefty', 'manual', 'mouse', 'pad', 'boss', 'banner'].includes(scene) || scene.startsWith('tutorial')) {
        g.subtitle = { who: 'CMDR. HALE', text: 'Supply bird overhead. Hold the ground it marks.', t: 3, all: 4 };
      }
      // Past the pop-in, when the text has its reading size.
      if (g.banner.t > 0) g.banner.t = 2;
      if (g.shout.t > 0) g.shout.t = 1.2;
      for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish();
      // Watch what gets drawn.
      const ctx = g.ctx;
      const seen = [];
      let hud = false;
      const real = ctx.fillText;
      const world = new Set(g.texts.map((t) => t.text));
      ctx.fillText = function (text, x, y, max) {
        real.apply(ctx, max === undefined ? [text, x, y] : [text, x, y, max]);
        const s = String(text);
        if (ctx.globalAlpha < 0.08 || !s.trim() || (!hud && !world.has(s))) return;
        const m = ctx.measureText(s);
        const f = max && m.width > max ? max / m.width : 1;
        const T = ctx.getTransform();
        const a = T.transformPoint(new DOMPoint(x - m.actualBoundingBoxLeft * f, y - m.actualBoundingBoxAscent));
        const b = T.transformPoint(new DOMPoint(x + m.actualBoundingBoxRight * f, y + m.actualBoundingBoxDescent));
        const k = g.canvas.width / g.w;
        const r = { s, hud, x0: Math.min(a.x, b.x) / k, y0: Math.min(a.y, b.y) / k, x1: Math.max(a.x, b.x) / k, y1: Math.max(a.y, b.y) / k };
        // A drop shadow is the same text again, a few pixels away.
        const twin = seen.find((q) => q.s === s && Math.abs(q.x0 - r.x0) < 5 && Math.abs(q.y0 - r.y0) < 5);
        if (!twin) seen.push(r);
      };
      const wrap = (k) => {
        const f = g[k];
        g[k] = (...a) => {
          hud = true;
          f.apply(g, a);
          hud = false;
        };
      };
      wrap('drawHud');
      wrap('drawCoach');
      g.clock = 1;
      g.updateButtons();
      g.render(1 / 60);
      g.updateButtons(); // the gun label's size is known after one frame
      seen.length = 0;
      g.render(1 / 60);
      delete g.drawHud;
      delete g.drawCoach;
      delete ctx.fillText;
      for (const el of document.querySelectorAll('#breather:not(.hidden) button, #breather:not(.hidden) .breather-title')) {
        const q = el.getBoundingClientRect();
        const u = g.input.unit; // the game's pixels are larger than the page's on big screens
        seen.push({ s: `<${el.textContent.trim().replace(/\s+/g, ' ')}>`, hud: true, x0: q.left / u, y0: q.top / u, x1: q.right / u, y1: q.bottom / u });
      }
      const out = [];
      if (!seen.some((r) => r.s === '12840' || r.s.startsWith('KILL PATIENT'))) out.push('the display was not drawn, so nothing was checked');
      for (const r of seen) if (r.hud && (r.x0 < 0 || r.y0 < 0 || r.x1 > g.w || r.y1 > g.h)) out.push(`off screen: "${r.s}"`);
      for (let i = 0; i < seen.length; i++)
        for (let j = i + 1; j < seen.length; j++) {
          const a = seen[i];
          const b = seen[j];
          const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
          const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
          if (ox > 1.5 && oy > 1.5) out.push(`overlap: "${a.s}" / "${b.s}"`);
        }
      // Text under a thumb button.
      for (const r of seen)
        for (const b of g.input.buttons) {
          if (b.hidden || !r.hud) continue;
          const dx = Math.max(r.x0 - b.x, 0, b.x - r.x1);
          const dy = Math.max(r.y0 - b.y, 0, b.y - r.y1);
          const inside = r.x0 > b.x - b.r - 14 && r.x1 < b.x + b.r + 14 && r.y0 > b.y - b.r - 14 && r.y1 < b.y + b.r + 14;
          if (!inside && Math.hypot(dx, dy) < b.r - 2) out.push(`under ${b.id} button: "${r.s}"`);
        }
      // Whoever is on the radio must not hide you, wherever you aim, nor your thumb and its buttons.
      const talk = g.radioBox;
      if (g.subtitle.t > 0 && !talk) out.push('somebody talks and nobody sees who');
      if (talk && g.subtitle.t > 0) {
        const far = (x, y) => Math.hypot(Math.max(talk.x - x, 0, x - talk.x - talk.w), Math.max(talk.y - y, 0, y - talk.y - talk.h));
        for (let a = 0; a < 6.28; a += 0.1) {
          const near = far(g.w / 2 + Math.cos(a) * g.w * 0.135, g.h / 2 + Math.sin(a) * g.h * 0.15) - 28;
          if (near < 0) {
            out.push(`the radio lies on you by ${Math.round(-near)} when you aim at ${a.toFixed(1)}`);
            break;
          }
        }
        for (const b of g.input.buttons) if (!b.hidden && far(b.x, b.y) < b.r) out.push(`the radio lies on the ${b.id} button`);
        if (g.input.touchMode && far(g.thumbX('move'), g.h * 0.68) < 45) out.push('the radio lies under the thumb you move with');
        if (g.input.touchMode && !settings.autoFire && far(g.thumbX('aim'), g.h * 0.68) < 8) out.push('the radio lies under the thumb you aim with');
        if (talk.x < 0 || talk.y < 0 || talk.x + talk.w > g.w || talk.y + talk.h > g.h) out.push('the radio runs off the screen');
      }
      // The faces of who comes next, next to a thumb button.
      const plate = document.querySelector('#breather.led:not(.hidden) .breather-next')?.getBoundingClientRect();
      if (plate)
        for (const b of g.input.buttons) {
          const u = g.input.unit;
          const dx = Math.max(plate.left / u - b.x, 0, b.x - plate.right / u);
          const dy = Math.max(plate.top / u - b.y, 0, b.y - plate.bottom / u);
          if (!b.hidden && Math.hypot(dx, dy) < b.r) out.push(`${b.id} button under the next wave's faces`);
        }
      return out;
    }, scene);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/hud-${width}-${scene}.png` });
    await page.evaluate(() => document.getElementById('breather').classList.add('hidden'));
    problems += found.length;
    for (const f of found) console.log(`${width}x${height} ${scene}: ${f}`);
  }
  await page.close();
}));
console.log(`${problems} HUD problems, ${errors.length} errors`);
errors.slice(0, 5).forEach((e) => console.log(e));
await browser.close();
await server.close();
process.exit(!process.env.REPORT && (problems || errors.length) ? 1 : 0);
