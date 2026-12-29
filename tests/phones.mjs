// What phones do that a computer doesn't: a notch over the corners, an iPhone without canvas filters, sound that a
// call cuts off, a battery saver that draws half as often. Runs in Chrome, made to behave like them.
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) fails.push(what);
};
async function open(size, insets) {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  const cdp = await page.context().newCDPSession(page);
  const tilt = (left, right, bottom = 21) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left, right, bottom, top: 0, leftMax: left, rightMax: right, bottomMax: bottom, topMax: 0 } });
  if (insets) await tilt(...insets);
  await page.goto(url);
  await page.waitForFunction(() => window.ui);
  await page.evaluate(async () => {
    const { meta } = await import('/src/meta.ts');
    Object.assign(meta.data, { tutorial: 99, level: 14, brains: 98765, diamonds: 4321 });
    meta.data.totals.runs = 9;
    const g = window.game;
    g.gameOver = () => {};
    window.clean = () => document.querySelectorAll('.overlay, #breather').forEach((o) => o.classList.add('hidden'));
    window.fight = (wave = 9) => {
      g.configure('endless');
      g.setMap('lot');
      g.newRun();
      g.wave = wave;
      g.state = 'between';
      g.startWave();
      window.clean();
      Object.assign(g, { state: 'playing', entrance: null, combo: 34, comboT: 3, kit: ['turret'] });
      g.input.touchMode = true;
    };
  });
  return { page, tilt };
}

// ---------------------------------------------------------------- the notch
const { page, tilt } = await open([852, 393], [59, 59]); // an iPhone 15, held sideways
/** Everything readable during a fight that lies where the notch, the round corners or the home bar are. */
const under = () =>
  page.evaluate(async () => {
    const { safeArea } = await import('/src/safeArea.ts');
    const g = window.game;
    g.update(1 / 60);
    const { ctx, canvas, dpr } = g;
    const out = [];
    for (const b of g.input.buttons) if (b.x - b.r < safeArea.left || b.x + b.r > g.w - safeArea.right || b.y + b.r > g.h - safeArea.bottom) out.push(b.id);
    // The readouts alone, on nothing: whatever is bright at the edges is one of them.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawHud();
    const bright = (x, w) => {
      if (w < 1) return 0;
      const { data } = ctx.getImageData(x, 0, w, canvas.height);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 60 && data[i] + data[i + 1] + data[i + 2] > 150) n++;
      return n;
    };
    const [l, r] = [Math.floor(safeArea.left * dpr), Math.floor(safeArea.right * dpr)];
    if (bright(0, l) > 4) out.push('readouts on the left');
    if (bright(canvas.width - r, r) > 4) out.push('readouts on the right');
    return { out, safe: { ...safeArea } };
  });
await page.evaluate(() => window.fight());
let u = await under();
check(u.safe.left === 59 && u.safe.bottom === 21 && !u.out.length, `in a fight nothing is under the notch ${u.out}`);
await tilt(0, 40, 0);
await page.waitForTimeout(200);
u = await under();
check(u.safe.left === 0 && u.safe.right === 40 && !u.out.length, `turned around the notch is on the other side, and so is the room for it ${u.out}`);
await tilt(59, 59);
await page.waitForTimeout(200);

const screens = {
  title: () => ((window.game.state = 'menu'), window.ui.show('menu')),
  modes: () => window.ui.openModes(),
  coop: () => window.ui.openCoop(),
  ...Object.fromEntries(['armory', 'training', 'missions', 'gear', 'store', 'badges'].map((t) => [t, `window.ui.openBase('${t}')`])),
  settings: () => document.querySelector('#menu [id*=settings]').click(),
  perks: () => (window.fight(), window.ui.showPerks('LEVEL 5')),
  shop: () => (window.fight(), (window.game.state = 'between'), window.ui.showShop()),
  pause: () => (window.fight(), window.game.pause()),
};
const bad = [];
for (const [name, go] of Object.entries(screens)) {
  await page.evaluate(() => window.clean());
  await page.evaluate(go);
  await page.waitForTimeout(700);
  const found = await page.evaluate(() => {
    const top = [...document.querySelectorAll('.overlay')].find((o) => !o.classList.contains('hidden'));
    const out = [];
    for (const el of top.querySelectorAll('button, a, input, b, p, h2, span')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !el.textContent.trim() || getComputedStyle(el).visibility === 'hidden') continue;
      if (r.left < 55 || r.right > innerWidth - 55) out.push(`${el.textContent.trim().slice(0, 20)} at ${Math.round(r.left)} to ${Math.round(r.right)}`);
      // Cut off: wider than the box that hides what sticks out.
      const box = el.closest('button, .card, section') ?? el;
      if (el.children.length === 0 && getComputedStyle(box).overflowX === 'hidden' && r.right > box.getBoundingClientRect().right + 1) out.push(`${el.textContent.trim().slice(0, 20)} is cut off`);
    }
    return out;
  });
  if (found.length) bad.push(`${name}: ${found.slice(0, 3).join(', ')}`);
}
check(!bad.length, `no menu has anything under the notch or cut off ${bad.join(' | ')}`);

// An arrow to a boss may not hide under a button.
const hidden = await page.evaluate(() => {
  const g = window.game;
  window.fight();
  const out = [];
  for (const [touch, w, h] of [[true, g.w, g.h], [false, g.w, g.h]]) {
    g.input.touchMode = touch;
    g.updateButtons();
    for (let y = 86; y <= h - 67; y += 3)
      for (const x of [105, w - 105]) {
        const at = g.clearY(x, y);
        const hit = g.input.buttons.find((b) => !b.hidden && Math.hypot(b.x - x, b.y - at) < b.r + 12);
        if (hit || at > h - 20 || at < 70) out.push(`${touch ? 'touch' : 'mouse'} ${Math.round(x)},${y} at ${Math.round(at)} ${hit?.id ?? 'off the screen'}`);
      }
  }
  return out;
});
check(!hidden.length, `arrows at the edge are never under a button ${hidden.slice(0, 3)}`);

// ---------------------------------------------------------------- menus cost next to nothing
const rate = await page.evaluate(async () => {
  const g = window.game;
  window.fight();
  const count = async (ms) => {
    let n = 0;
    const { render } = g;
    g.render = function (dt) {
      n++;
      return render.call(this, dt);
    };
    await new Promise((ok) => setTimeout(ok, ms));
    delete g.render;
    return n / (ms / 1000);
  };
  const fight = await count(700);
  g.pause();
  await new Promise((ok) => setTimeout(ok, 200));
  return { fight, paused: await count(1200) };
});
check(rate.paused <= 11 && rate.paused >= 3 && rate.fight > 11, `the fight behind the pause menu is drawn ten times a second, not ${Math.round(rate.fight)} (${Math.round(rate.paused)})`);

// ---------------------------------------------------------------- power saving
const power = await page.evaluate(async () => {
  const { Sharpness } = await import('/src/sharpness.ts');
  const at = (menu, fight) => {
    localStorage.removeItem('horde-sharpness');
    const s = new Sharpness();
    s.at = s.top = 4;
    for (let i = 0; i < 90; i++) s.idle(typeof menu === 'number' ? 1 / menu : menu[i % menu.length]);
    const told = [];
    const pace = [fight].flat();
    for (let i = 0; i < 300; i++) told.push(s.watch(1 / pace[i % pace.length], 60));
    localStorage.removeItem('horde-sharpness');
    return told.filter(Boolean).length;
  };
  // `weak`: a phone that can't even do the menus at full speed is not one that saves power.
  return { saving: at(30, 30), slower: at(30, 18), lag: at(60, 30), rough: at([1 / 60, 1 / 30], 30), weak: at(30, [60, 30, 30]) };
});
check(power.saving === 0, 'a phone that saves power (30 pictures a second, also in the menus) keeps its sharp picture');
check(power.slower > 0 && power.lag > 0 && power.rough > 0 && power.weak > 0, `real lag still costs sharpness (${JSON.stringify(power)})`);

// ---------------------------------------------------------------- a thumb from the edge
const edge = await page.evaluate(() => {
  const e = new TouchEvent('touchstart', { bubbles: true, cancelable: true });
  window.game.canvas.dispatchEvent(e);
  return e.defaultPrevented;
});
check(edge, 'a thumb that comes in from the edge steers, and is not "back to the last page"');

// ---------------------------------------------------------------- the phone's own back button
{
  const { page } = await open([740, 360]);
  // Somewhere to go back to, and out of the game.
  await page.goto('about:blank');
  await page.goto(url);
  await page.waitForFunction(() => window.ui);
  const on = () =>
    page.url() === 'about:blank' ? 'left' : page.evaluate(() => `${[...document.querySelectorAll('.overlay')].find((o) => !o.classList.contains('hidden'))?.id ?? 'fight'}${window.same ? '' : ', loaded again'}`);
  const press = async () => {
    await page.goBack();
    await page.waitForTimeout(150);
    return on();
  };
  // Until the browser knows of the steps that the game puts on the history for it: on a busy machine a press right after
  // the touch would be faster than those, and leave.
  const touch = async () => {
    await page.touchscreen.tap(370, 5);
    await page.waitForFunction(() => history.state?.back === 5);
    await page.waitForTimeout(100);
  };
  const start = () =>
    page.evaluate(() => {
      window.same = true;
      const g = window.game;
      g.gameOver = () => {};
      g.configure('endless');
      g.setMap('lot');
      g.newRun();
      g.startWave();
      window.ui.show(null);
      g.state = 'playing';
      g.input.touchMode = true;
    });
  await start();
  await touch();
  const fight = [await press(), await press()];
  // An update loads the page again in the middle of all that.
  await page.reload();
  await page.waitForFunction(() => window.ui);
  await start();
  const after = [await press()];
  await page.evaluate(() => ((window.game.state = 'menu'), window.ui.openBase('armory')));
  await touch();
  const menus = [await press(), await press()];
  const told = await page.isVisible('#notice');
  await touch();
  menus.push(await press(), await press());
  check(fight.join() === 'pause,fight' && after.join() === 'pause', `the phone's back button pauses a fight, and goes on with it (${[...fight, ...after].join(' / ')})`);
  check(menus.join() === 'menu,menu,menu,left' && told, `in the menus it goes one screen back, and leaves the game only when pressed twice on the title (${menus.join(' / ')})`);
  await page.close();
}
await page.evaluate(() => {
  window.fight();
  window.ui.show(null);
});
const full = await page.evaluate(async () => {
  const g = window.game;
  await document.documentElement.requestFullscreen();
  await document.exitFullscreen();
  await new Promise((ok) => setTimeout(ok, 100));
  return g.state;
});
check(full === 'paused', `in full screen it ends that first, and the fight waits (${full})`);

// ---------------------------------------------------------------- a link while the game is open
// The game on the home screen gets every link to it. When it is running already, only the end of its address changes.
{
  const { page } = await open([740, 360]);
  const follow = async (end) => {
    await page.touchscreen.tap(370, 5);
    await page.evaluate(() => (window.same = true));
    await page.goto(url + end);
    await page.waitForFunction(() => !window.same && window.ui && !document.getElementById('boot'), null, { polling: 100, timeout: 8000 }).catch(() => {});
    return page.evaluate(async () => {
      const { meta } = await import('/src/meta.ts');
      const screen = [...document.querySelectorAll('.overlay')].find((o) => !o.classList.contains('hidden'))?.id ?? 'fight';
      return [screen, { coop: document.getElementById('co-code').value, modes: meta.data.mode }[screen] ?? '', location.hash, !!localStorage.getItem('horde-run-save')].join(' ').trim();
    });
  };
  // A friend calls in the middle of a run: it waits on the title.
  await page.evaluate(() => {
    const g = window.game;
    window.fight(6);
    window.ui.show(null);
    g.state = 'playing';
  });
  const joined = await follow('#join=WXYZ');
  check(joined === 'coop WXYZ  true', `an invite works in a game that is open, and the run is kept (${joined})`);
  const went = [];
  for (const to of ['daily', 'campaign', 'coop']) went.push(await follow(`#go=${to}`));
  check(went.join() === 'modes daily  true,modes campaign  true,coop   true', `and so do the shortcuts of its icon (${went})`);
  // The window that asks whether to install: Chrome leaves out pictures that are not what they say they are.
  const cdp = await page.context().newCDPSession(page);
  const said = (await cdp.send('Page.getAppManifest')).errors.map((e) => e.message);
  said.push(
    ...(await page.evaluate(async () => {
      const m = await (await fetch('manifest.webmanifest')).json();
      const wrong = [];
      for (const p of [...m.icons, ...m.screenshots, ...m.shortcuts.flatMap((s) => s.icons)]) {
        const { width, height } = await createImageBitmap(await (await fetch(p.src)).blob());
        const [short, long] = [Math.min(width, height), Math.max(width, height)];
        if (p.sizes !== `${width}x${height}`) wrong.push(`${p.src} is ${width}x${height}`);
        if (m.screenshots.includes(p) && (short < 320 || long > 3840 || long > short * 2.3)) wrong.push(`${p.src} has a shape that Chrome doesn't show`);
      }
      return wrong;
    })),
  );
  check(!said.length, `the install window gets its pictures and shortcuts (${said})`);
  await page.close();
}

// ---------------------------------------------------------------- large letters
// Chrome zooms the page by the phone's font size: at 150% this phone has 533 x 240 pixels, and its notch 40.
{
  const { page: big } = await open([533, 240], [40, 0, 0]);
  const at = await big.evaluate(async () => {
    const g = window.game;
    window.fight();
    Object.assign(g, { grenadeCount: 2, zombies: [], toSpawn: 40 });
    g.update(1 / 60);
    const k = g.input.unit;
    const { x, y, r } = g.input.buttons.find((b) => b.id === 'nade');
    return { k, w: g.w, h: g.h, left: g.edge.l, nade: [(x - r * 0.6) * k, (y + r * 0.6) * k] };
  });
  check(at.h >= 359 && at.w >= 639 && Math.abs(at.left * at.k - 40) < 1.5, `with large letters a fight still has the room of a usual phone (${Math.round(at.w)} x ${Math.round(at.h)}), and the notch its own size`);
  // A touch on the lower left edge of the button as it is drawn, and a thumb that walks 40 of the page's pixels to the right.
  await big.touchscreen.tap(...at.nade);
  const cdp = await big.context().newCDPSession(big);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 120, y: 150 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 160, y: 150 }] });
  const got = await big.evaluate(() => {
    const g = window.game;
    const { move } = g.input;
    const from = g.p.x;
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    return { thrown: 2 - g.grenadeCount, stick: move && [move.ox * g.input.unit, (move.x - move.ox) * g.input.unit].map(Math.round), walked: g.p.x > from + 5 };
  });
  check(got.thrown === 1 && got.stick?.join() === '120,40' && got.walked, `and thumbs hit what they see ${JSON.stringify(got)}`);
  await big.close();
}

// ---------------------------------------------------------------- sound after a call
await page.evaluate(() => window.clean());
await page.evaluate(() => ((window.game.state = 'menu'), window.ui.show('menu')));
await page.touchscreen.tap(400, 60);
const woken = await page.evaluate(async () => {
  const { sfx } = await import('/src/audio.ts').then((m) => ('sfx' in m ? m : { sfx: window.game.sfx }));
  const ctx = sfx.ctx;
  window.calls = 0;
  const { resume } = ctx;
  ctx.resume = function () {
    window.calls++;
    return resume.call(this);
  };
  Object.defineProperty(ctx, 'state', { configurable: true, get: () => 'interrupted' });
  window.free = () => delete ctx.state;
  return ctx instanceof AudioContext;
});
await page.touchscreen.tap(420, 60);
const calls = await page.evaluate(() => {
  window.free();
  const n = window.calls;
  window.calls = 0;
  return n;
});
await page.touchscreen.tap(430, 60);
const later = await page.evaluate(() => window.calls);
check(woken && calls > 0 && later === 0, `after a call the next touch brings the sound back, and then it is left alone (${calls}, ${later})`);

// ---------------------------------------------------------------- filters by hand
const far = await page.evaluate(async () => {
  const { byHand, glow } = await import('/src/filter.ts');
  // Something with soft edges, all hues, black and white.
  const src = document.createElement('canvas');
  src.width = 90;
  src.height = 60;
  const c = src.getContext('2d');
  for (let i = 0; i < 9; i++) {
    c.fillStyle = `hsl(${i * 40} ${i % 2 ? 90 : 45}% ${20 + i * 8}%)`;
    c.beginPath();
    c.arc(12 + (i % 5) * 16, 18 + Math.floor(i / 5) * 22, 11, 0, 7);
    c.fill();
  }
  const paint = (draw) => {
    const cv = document.createElement('canvas');
    cv.width = 120;
    cv.height = 90;
    const g = cv.getContext('2d', { willReadFrequently: true });
    draw(g);
    return g.getImageData(0, 0, 120, 90).data;
  };
  // One color, hard edges: what the glow around an enemy is made of.
  const mask = document.createElement('canvas');
  mask.width = 90;
  mask.height = 60;
  const m = mask.getContext('2d');
  m.fillStyle = 'rgb(255, 90, 60)';
  m.fillRect(20, 15, 30, 25);
  m.fillRect(40, 30, 4, 20);
  const worst = {};
  for (const how of ['brightness(1.5)', 'grayscale(1) brightness(1.5)', 'saturate(1.35) contrast(1.1)', 'hue-rotate(-14deg) brightness(1.08)', 'hue-rotate(200deg) saturate(0.6)', 'blur(2px)', 'saturate(0.5) brightness(0.8) blur(1.4px)', 'glow 1.5', 'glow 4']) {
    const [soft] = how.match(/(?<=glow ).*/) ?? [];
    const a = paint((g) => {
      g.filter = soft ? `blur(${soft}px)` : how;
      g.drawImage(soft ? mask : src, 15, 15);
    });
    const b = paint((g) => {
      if (!soft) return byHand(g, how, src, 15, 15);
      const c = document.createElement('canvas');
      [c.width, c.height] = [120, 90];
      const at = c.getContext('2d');
      const big = document.createElement('canvas');
      [big.width, big.height] = [120, 90];
      big.getContext('2d').drawImage(mask, 15, 15);
      glow(at, big, '255, 90, 60', Number(soft));
      g.drawImage(c, 0, 0);
    });
    let sum = 0;
    let n = 0;
    // What it looks like on a dark floor: colors count as much as they cover.
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3] && !b[i + 3]) continue;
      n++;
      for (let k = 0; k < 3; k++) sum += Math.abs((a[i + k] * a[i + 3] - b[i + k] * b[i + 3]) / 255);
    }
    worst[how] = Math.round((sum / n / 3) * 10) / 10;
  }
  return worst;
});
check(Object.values(far).every((d) => d < 2.5), `an iPhone gets the same colors and glow without the browser's filters ${JSON.stringify(far)}`);

// ---------------------------------------------------------------- an old browser
// An iPhone 7 stops at iOS 15. What its Safari lacks the game brings along (src/old.ts). How its menus look: tests/screens.mjs.
const old = await browser.newPage({ viewport: { width: 667, height: 331 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
old.on('pageerror', (e) => errors.push(`old browser: ${e.stack || e}`));
await old.addInitScript(() => {
  window.ownRoundRect = CanvasRenderingContext2D.prototype.roundRect;
  delete CanvasRenderingContext2D.prototype.roundRect;
  delete AbortSignal.timeout;
});
await old.goto(url);
await old.waitForFunction(() => window.ui);
const corners = await old.evaluate(() => {
  const paint = (draw) => {
    const g = Object.assign(document.createElement('canvas'), { width: 300, height: 120 }).getContext('2d');
    for (const [x, ...rest] of [[10, 10, 80, 100, 36], [110, 10, 30, 100, [15, 15, 2, 2]], [150, 10, 100, 30, 80], [150, 60, 100, 50, 0]]) {
      g.beginPath();
      draw.call(g, x, ...rest);
      g.fill();
    }
    return g.getImageData(0, 0, 300, 120).data;
  };
  const [a, b] = [window.ownRoundRect, CanvasRenderingContext2D.prototype.roundRect].map(paint);
  return { filled: a.filter((v) => v > 128).length, off: a.filter((v, i) => Math.abs(v - b[i]) > 40).length };
});
check(corners.filled > 15000 && corners.off < 12, `an old browser gets the same round corners ${JSON.stringify(corners)}`);
const played = await old.evaluate(async () => {
  const { MAPS } = await import('/src/maps.ts');
  const g = window.game;
  g.gameOver = () => {};
  for (const map of MAPS) {
    g.configure('endless');
    g.setMap(map.id);
    g.newRun();
    g.stats.maxHp = g.p.hp = 9999;
    g.xpNeed = () => 1e9;
    g.wave = 9;
    g.state = 'between';
    g.startWave();
    window.ui.show(null);
    for (let i = 0; i < 300; i++) {
      Object.assign(g.input.mouse, { down: true });
      g.update(1 / 60);
      if (i % 30 === 0) g.render(1 / 60);
    }
  }
  return MAPS.length;
});
check(played === 7 && !errors.length, `an old browser plays a boss wave on ${played} maps`);
await old.close();

check(errors.length === 0, `no page errors ${errors[0] ?? ''}`);
await browser.close();
await server.close();
process.exit(fails.length ? 1 : 0);
