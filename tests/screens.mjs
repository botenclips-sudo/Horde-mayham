// Every menu on every kind of phone: reads the box of every text and fails when one lies on another or under a button,
// is cut, or runs off the screen, and when a page that should fit on one screen has to be scrolled.
// Chrome on Android zooms the page by the phone's font size, so large letters look to the game like a tiny screen.
// HINT=none for letters as phones set them, ONLY=modes,perks picks screens, WIDTHS=640,400 sizes, SHOTS=dir also saves a picture of each, REPORT=1 lists problems without failing.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const { SHOTS, REPORT } = process.env;
const ONLY = process.env.ONLY?.split(',');
const WIDTHS = process.env.WIDTHS?.split(',').map(Number);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const SIZES = [
  [740, 360, 'a usual phone'],
  [640, 360, 'a small one'],
  [915, 412, 'a large one'],
  [904, 344, 'a very long one'],
  [800, 280, "with the browser's bar"],
  [615, 277, 'letters at 130%'],
  [400, 180, 'letters at 200%'],
  [841, 701, 'an open foldable'],
  [1024, 768, 'a tablet'],
  [1920, 1080, 'a computer'],
  [667, 331, 'an iPhone 7 with its last browser', true],
].filter(([w]) => !WIDTHS || WIDTHS.includes(w));
/** Nothing on these has to be scrolled for. */
const ONE_SCREEN = ['modes', 'story', 'op1', 'op2', 'op3', 'op4', 'op5', 'op6', 'op7', 'op8', 'words', 'ending', 'daily', 'roulette', 'parade', 'giants', 'double', 'saws', 'tiny', 'blood', 'pinball', 'whatsnew', 'coop', 'room', 'crate', 'bench', 'training', 'missions', 'guide', 'shadow', 'perks', 'full', 'evolutions', 'extract', 'revive'];

const SCREENS = {
  title: () => window.ui.show('menu'),
  // For somebody who has played for a while: the longest thing there is to aim for.
  aim: async () => {
    const { meta } = await import('/src/meta.ts');
    const { level, brains } = meta.data;
    meta.data.brains = 0;
    const long = Array.from({ length: 30 }, (_, i) => i + 5).sort((a, b) => text(b) - text(a))[0];
    function text(n) {
      meta.data.level = n;
      return meta.nextGoal().text.length;
    }
    meta.data.level = long;
    window.home();
    Object.assign(meta.data, { level, brains });
  },
  modes: () => window.ui.openModes(),
  story: () => {
    window.ui.openModes();
    [...document.querySelectorAll('.ms-mode')].find((b) => /story/i.test(b.textContent)).click();
  },
  // Every briefing with all there can be on it: what the first win pays, a better vest after a loss, and the button for the ending.
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`op${n}`, (id) => window.told(Number(id.slice(2)))])),
  daily: () => {
    window.ui.openModes();
    document.querySelector('.ms-mode[data-mode=daily]').click();
  },
  // The weekly run, with each of its rules.
  ...Object.fromEntries(['roulette', 'parade', 'giants', 'double', 'saws', 'tiny', 'blood', 'pinball'].map((id) => [id, (id) => window.week(id)])),
  coop: () => {
    window.ui.show('menu');
    window.ui.openCoop();
  },
  room: () => document.getElementById('co-host').click(),
  armory: () => window.ui.openBase('armory'),
  bench: () => {
    window.ui.openBase('armory');
    document.querySelector('.up-open').click();
  },
  gear: () => window.ui.openBase('gear'),
  crate: async () => {
    document.getElementById('crate-open').click();
    await new Promise((ok) => setTimeout(ok, 500));
    // A tap skips to what was in it.
    document.getElementById('crate-show').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.getElementById('crate-show').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  },
  training: () => window.ui.openBase('training'),
  missions: () => window.ui.openBase('missions'),
  // The one there is the most to say about, on the way to the last rank, and one nobody has met.
  guide: async () => {
    const { FOES, goalsOf, guide, KINDS } = await import('/src/guide.ts');
    const long = (k) => FOES[k].join('').length;
    const kind = KINDS.filter((k) => goalsOf(k)[1] > 5).sort((a, b) => long(b) - long(a))[0];
    if (!guide.killed('walker')) guide.add({ walker: 6789, runner: 8000, boss: 2, juggernaut: 5, [kind]: goalsOf(kind)[1] }, window.past);
    window.ui.openBase('guide');
    document.querySelector(`.gd-tile[data-kind=${kind}]`).click();
  },
  shadow: () => {
    window.ui.openBase('guide');
    document.querySelector('.gd-tile[data-kind=zero]').click();
  },
  // World ranks from a stand-in: full boards with long names, no connection, and no table for players yet.
  ranks: () => window.world('open'),
  away: () => window.world('away'),
  shut: () => window.world('shut'),
  // As players see it: without the packs, as long as there is no real shop behind them.
  store: async () => {
    window.ui.openBase('store');
    const packs = document.querySelector('.packs');
    packs.previousElementSibling.remove();
    packs.remove();
    await new Promise((ok) => setTimeout(ok, 500));
  },
  badges: () => window.ui.openBase('badges'),
  save: () => window.ui.openBase('save'),
  settings: () => {
    window.ui.show('menu');
    document.getElementById('settings-btn').click();
  },
  whatsnew: async () => {
    window.ui.openNew();
    // Faces come in through static, and pictures one after the other.
    await new Promise((ok) => setTimeout(ok, 700));
  },
  // The cards with the most to say, first the ones that lead to an evolution.
  perks: () => {
    window.rest(9);
    window.deal('pierce', 'scavenger', 'frost');
    window.ui.showPerks();
  },
  // With no room for a new one.
  full: () => {
    window.rest(9);
    for (const id of ['hollow', 'trigger', 'hands', 'mags', 'sprint', 'tough', 'pierce', 'ricochet', 'vampire', 'crit', 'multi', 'blades']) window.game.perkCounts.set(id, 2);
    window.deal('hollow', 'vampire', 'multi');
    window.ui.showPerks('Perk 2 of 2');
  },
  evolutions: () => {
    window.rest(9);
    window.deal('railstorm', 'icehalo', 'midas');
    window.ui.showPerks();
  },
  shop: () => {
    window.rest(9);
    window.ui.showShop();
  },
  // Gun Roulette has a shop of its own.
  wheel: () => {
    window.week('roulette');
    window.rest(9, 'weekly');
    window.game.luck = 3;
    // The wheel over your head has just stopped, and says what it stopped at.
    window.game.rollGun(10);
    window.game.banner.t = 0;
    for (let i = 0; i < 110; i++) window.game.turnWheel(1 / 60);
    window.ui.showShop();
  },
  // The end of the story: the longest thing anybody says in it, and its last picture.
  words: async () => {
    window.told(8);
    document.querySelector('.ms-end').click();
    await window.line(2);
  },
  ending: async () => {
    window.told(8);
    document.querySelector('.ms-end').click();
    await window.line(4);
  },
  pause: () => {
    window.fight(9);
    window.own('railstorm', 'icehalo', 'midas', 'pierce', 'scavenger', 'frost', 'ricochet', 'crit', 'blades', 'greed');
    window.game.pause();
  },
  extract: () => {
    window.rest(5);
    window.game.report.brains = 1240;
    window.game.hooks.onWaveCleared();
  },
  revive: () => {
    window.fight(9);
    window.game.hooks.onReviveOffer();
  },
  over: () => {
    window.table = 'open';
    window.fight(9);
    window.game.kills = 321;
    window.game.report.brains = 80;
    window.game.report.killsByKind = { soldier: 99, electric: 400, burrower: 9, psyker: 1 };
    window.game.endRun();
  },
  // The same page once the run is posted.
  posted: () => {
    document.getElementById('lb-name').value = 'Ann';
    document.getElementById('lb-post').click();
  },
  // The title again, with all there can be on it: a gun to buy, a run to go on with, a daily run, and the game as an app.
  back: () => {
    window.fight(9);
    window.game.pause();
    document.getElementById('save-exit').click();
    window.home();
    for (const id of ['install-btn', 'whatsnew-btn']) document.getElementById(id).classList.remove('hidden');
  },
};

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
// Letters set to whole pixels are the widest there are. Every machine measures the same this way, and phones have some room to spare.
const browser = await chromium.launch({ args: [`--font-render-hinting=${process.env.HINT ?? 'full'}`] });
const errors = [];
let problems = 0;

/** What Safari 15 does not know: its style sheets lose every line with it, and the functions are missing. */
const age = async (page) => {
  await page.route(/\.css/, async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    const body = css.replace(/(\d)cq([wh])/g, '$1xq$2').replace(/color-mix\(|@container|container(-type)?:|subgrid|text-wrap:/g, (w) => w.replace(/[a-z]/, 'x'));
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() => {
    delete CanvasRenderingContext2D.prototype.roundRect;
    delete AbortSignal.timeout;
    for (const f of ['toSorted', 'toReversed', 'toSpliced', 'with', 'findLast', 'findLastIndex']) delete Array.prototype[f];
    delete Object.groupBy;
    delete window.requestIdleCallback;
  });
};
const boot = async (page) => {
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.goto(`${server.resolvedUrls.local[0]}?local`);
  await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 100 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const { meta } = await import('/src/meta.ts');
    const { GEAR } = await import('/src/gear.ts');
    const { PERKS, WEAPONS } = await import('/src/data.ts');
    const perks = (ids) => ids.map((id) => PERKS.find((p) => p.id === id));
    // Somebody who has played for a while: long numbers, full lists.
    Object.assign(meta.data, { tutorial: 99, level: 14, brains: 98765, diamonds: 4321, best: 17, unlocked: ['pistol', 'rifle', 'smg', 'tesla'], loadout: ['rifle', 'smg'] });
    meta.data.totals.runs = 12;
    window.past = meta.data;
    meta.data.gear = ['legendary', 'epic', 'rare', 'rare', 'common'].map((rarity, i) => ({ uid: `u${i}`, id: GEAR[i % GEAR.length].id, rarity }));
    window.fight = (wave, mode = 'endless') => {
      const g = window.game;
      g.configure(mode);
      g.setMap('lot');
      g.newRun();
      g.wave = wave - 1;
      g.state = 'between';
      g.startWave();
      for (const o of document.querySelectorAll('.overlay, #breather')) o.classList.add('hidden');
      g.entrance = null;
      g.drop.phase = 'done';
      g.state = 'playing';
      g.cash = 12840;
      // What the cards say goes by the gun you hold.
      g.weapons[g.wi].def = WEAPONS.find((w) => w.id === 'sniper');
    };
    const { tryRule } = await import('/src/weekly.ts');
    window.week = (rule) => {
      tryRule(rule);
      window.ui.openModes();
      document.querySelector('.ms-mode[data-mode=daily]').click();
      document.querySelector('.ms-map.event[data-event=weekly]').click();
    };
    const { OPS } = await import('/src/campaign.ts');
    window.told = (n) => {
      meta.data.mode = 'campaign';
      OPS.forEach((op, i) => {
        meta.data.campaign[op.id] = 1 + (i % 3);
        window.ui.losses.set(op.id, 2);
      });
      if (n < 8) delete meta.data.campaign[OPS[n - 1].id];
      window.ui.openModes();
      document.querySelectorAll('.ms-map.op')[n - 1].click();
    };
    /** Taps on to the nth thing the ending has to say. */
    window.line = async (n) => {
      for (let i = 0; i < n; i++) {
        await new Promise((ok) => setTimeout(ok, 450));
        document.getElementById('ending').click();
      }
      await new Promise((ok) => setTimeout(ok, 200));
    };
    window.table = 'open';
    const real = window.fetch;
    window.fetch = async (url, init) => {
      if (!String(url).includes('/rest/v1/scores')) return real(url, init);
      if (window.table === 'away') throw new TypeError('no connection');
      if (window.table === 'shut') return new Response('{"code":"PGRST205"}', { status: 404 });
      if (init.method === 'POST') return new Response(null, { status: 201 });
      return new Response(JSON.stringify(Array.from({ length: 188 }, (_, i) => ({ name: i === 187 ? 'Ann' : `Commander Hal ${i}`, wave: 188 - i, kills: 45678 - i, map: 'gas' }))));
    };
    window.world = (how) => {
      window.table = how;
      meta.data.player = 'Ann';
      meta.data.records = Array.from({ length: 10 }, (_, i) => ({ wave: 128 - i, kills: 12345 - i, mode: ['bossrush', 'endless', 'daily'][i % 3], map: ['gas', 'graveyard', 'outpost'][i % 3], day: '' }));
      window.ui.openBase('ranks');
    };
    /** The title, fresh. */
    window.home = () => {
      window.ui.openBase('armory');
      document.getElementById('base-back').click();
    };
    window.deal = (...ids) => (window.game.rollPerks = () => perks(ids));
    window.own = (...ids) => {
      for (const p of perks(ids)) window.game.perkCounts.set(p.id, p.max);
    };
    window.rest = (wave, mode) => {
      window.fight(wave, mode);
      window.game.zombies = [];
      window.game.toSpawn = 0;
      window.game.state = 'between';
    };
  });
};

/** Runs in the page: what is wrong with the screen that is open. */
const inspect = (fits) => {
  for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish();
  const root = [...document.querySelectorAll('.overlay')].find((o) => !o.classList.contains('hidden'));
  const out = [];
  if (root.scrollWidth > root.clientWidth + 1) out.push('can be scrolled sideways');
  // An icon at the end of a line and its number on the next.
  for (const icon of root.querySelectorAll('x-icon')) {
    const text = icon.nextSibling;
    const [start] = /^\s?\S*\d/.exec(text?.nodeType === 3 ? text.nodeValue : '') ?? [];
    if (!start) continue;
    const number = document.createRange();
    number.setStart(text, start.length - 1);
    number.setEnd(text, start.length);
    const [a, b] = [icon.getBoundingClientRect(), number.getBoundingClientRect()];
    if (a.width && b.width && b.top > a.bottom - 2) out.push(`an icon torn from its number: "${text.nodeValue.trim()}"`);
  }
  // And the other way round: a price at the end of a line and its coin on the next.
  const block = (e) => {
    while (/^(inline|contents)$/.test(getComputedStyle(e).display)) e = e.parentElement;
    return e;
  };
  for (const icon of root.querySelectorAll('x-icon')) {
    if (!icon.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const back = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    back.currentNode = icon;
    let n = back.previousNode();
    while (n && !n.nodeValue.trim()) n = back.previousNode();
    const number = n && /\d[\d,.%]*\s*$/.exec(n.nodeValue);
    if (!number || block(n.parentElement) !== block(icon.parentElement)) continue;
    const range = document.createRange();
    range.setStart(n, number.index);
    range.setEnd(n, number.index + number[0].trim().length);
    if (icon.getBoundingClientRect().top > range.getBoundingClientRect().bottom - 2) out.push(`"${number[0].trim()}" is torn from its picture in "${n.nodeValue.trim()}"`);
  }
  // The fight behind it has nothing to read: big words would shine through.
  const g = window.game;
  const words = [];
  g.showBanner('WAVE CLEARED', '+100 CLEAR BONUS', '#5dff7a');
  g.ctx.fillText = (t) => words.push(t);
  g.render(0);
  delete g.ctx.fillText;
  words.splice(0, words.length, ...words.filter((w) => w !== 'FUEL')); // painted on the barrels of the Gas Station, today's map now and then
  for (const w of new Set(words)) if (w.trim().length > 1) out.push(`the fight's "${w}" shines through it`);
  const k = Math.min(1, innerWidth / 640, innerHeight / 360);
  const scrolls = getComputedStyle(root).overflowY !== 'hidden';
  // On the tiniest page the heights of the lines, rounded up, add up to a little more.
  if (fits && scrolls && root.scrollHeight > root.clientHeight + (k < 0.6 ? 6 : 1)) out.push(`needs ${root.scrollHeight - root.clientHeight} pixels more than there are`);
  const box = (r) => ({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom });
  const over = (a, b) => [Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)];
  for (const el of root.querySelectorAll('*'))
    // What a run brought is a row to push along with a finger.
    if (el !== root && !el.matches('.rs-cards') && /auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1 && el.checkVisibility()) out.push(`.${el.className || el.id} can be scrolled sideways`);
  // A picture nobody can see, and one that leaves a part of its stage empty.
  for (const pic of root.querySelectorAll('img, canvas')) {
    if (!pic.checkVisibility()) continue;
    const { left, top, right, bottom, width, height } = pic.getBoundingClientRect();
    if (Math.min(width, height) < 12 * k) out.push(`a picture of ${width.toFixed()}x${height.toFixed()} pixels in .${pic.parentElement.className || pic.parentElement.id}`);
    const stage = pic.closest('.ms-pics')?.getBoundingClientRect();
    // A briefing hides where its picture begins: the left of the stage is solid.
    const from = pic.closest('.told') ? stage?.width * 0.24 : 0;
    if (stage && (left > stage.left + from + 1 || top > stage.top + 1 || right < stage.right - 1 || bottom < stage.bottom - 1)) out.push('the picture of the map does not fill its stage');
  }
  // Buttons and framed faces next to each other, never on each other.
  const solid = [...root.querySelectorAll('button, .foe-tile')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => ({ e, q: box(e.getBoundingClientRect()) }));
  for (const [i, a] of solid.entries())
    for (const b of solid.slice(i + 1)) {
      const [ox, oy] = over(a.q, b.q);
      if (ox > 3 * k && oy > 3 * k && !a.e.contains(b.e) && !b.e.contains(a.e)) out.push(`.${a.e.className} covers .${b.e.className} by ${ox.toFixed()}x${oy.toFixed()}`);
    }
  const texts = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode()); ) {
    const s = n.nodeValue.trim().replace(/\s+/g, ' ');
    const el = n.parentElement;
    // Your save as a code is a line without end: it only shows its beginning.
    if (!s || el.closest('.sv-code') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      // The letters themselves, without the air above and below them.
      const air = (r.height - Math.min(r.height, parseFloat(getComputedStyle(el).fontSize) * 0.74 * (el.currentCSSZoom ?? 1))) / 2;
      const q = { ...box(r), s, el, node: n };
      q.y0 += air;
      q.y1 -= air;
      if (!scrolls && q.y1 > innerHeight + 1) out.push(`below the screen, with no way to get there: "${s}"`);
      if (q.y0 >= innerHeight || q.y1 <= 0 || q.x1 - q.x0 < 2) continue;
      if (q.x0 < -1 || q.x1 > innerWidth + 1) out.push(`off the screen: "${s}"`);
      // Cut by a box that hides what does not fit. What has to be scrolled to does not count.
      let floats = false;
      for (let p = el; p && p !== root; p = p.parentElement) {
        const { overflowX, overflowY, position, textOverflow } = getComputedStyle(p);
        // A box only holds what is placed inside of it.
        if (floats && position === 'static') continue;
        floats = position === 'absolute';
        const c = p.getBoundingClientRect();
        const wide = Math.max(c.left - q.x0, q.x1 - c.right);
        const high = Math.max(c.top - q.y0, q.y1 - c.bottom);
        if ((/hidden|clip/.test(overflowX) && wide > 1.5 * k) || (/hidden|clip/.test(overflowY) && high > 1.5 * k)) {
          // Players may call themselves what they like: long names end in "...".
          if (!el.matches('.rk-list b[translate]')) out.push(`cut: "${s}"`);
          if (textOverflow === 'ellipsis') q.x1 = Math.min(q.x1, c.right);
        }
        if (/auto|scroll/.test(overflowX + overflowY)) break;
      }
      // Out of its own box, on the next one or on nothing.
      for (let p = el; p && p !== root; p = p.parentElement) {
        const { borderRightWidth, borderRightColor, borderRightStyle, display, overflowX } = getComputedStyle(p);
        if (/auto|scroll|hidden|clip/.test(overflowX)) break;
        if (display === 'inline' || borderRightStyle === 'none' || !parseFloat(borderRightWidth) || /, 0\)$/.test(borderRightColor)) continue;
        const c = p.getBoundingClientRect();
        if (Math.max(c.left - q.x0, q.x1 - c.right) > 1.5 * k) out.push(`sticks out of its box: "${s}"`);
        break;
      }
      texts.push(q);
    }
  }
  // Next to each other means next to each other: a picture too large for its place runs into the words beside it.
  // What is laid over a picture on purpose has a position of its own.
  const placed = (el, up) => {
    for (; el && el !== up; el = el.parentElement) if (/absolute|fixed/.test(getComputedStyle(el).position)) return true;
    return false;
  };
  for (const pic of root.querySelectorAll('img, canvas, svg, x-icon, .gunpic, .pk-pic')) {
    if (!pic.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const p = box(pic.getBoundingClientRect());
    // Only what is left of it after its frame has cut it.
    for (let f = pic.parentElement; f && f !== root; f = f.parentElement) {
      if (!/hidden|clip|auto|scroll/.test(getComputedStyle(f).overflowX)) continue;
      const c = f.getBoundingClientRect();
      Object.assign(p, { x0: Math.max(p.x0, c.left), y0: Math.max(p.y0, c.top), x1: Math.min(p.x1, c.right), y1: Math.min(p.y1, c.bottom) });
    }
    for (const t of texts) {
      const [ox, oy] = over(p, t);
      if (ox <= 2 * k || oy <= 2 * k) continue;
      let both = pic.parentElement;
      while (!both.contains(t.el)) both = both.parentElement;
      if (!placed(pic, both) && !placed(t.el, both)) out.push(`a picture (${pic.className || pic.tagName}) runs ${ox.toFixed()} pixels into "${t.s}"`);
    }
  }
  // One word on a button is one word.
  for (const [i, t] of texts.entries())
    if (!/\s/.test(t.s) && t.el.closest('button.big') && texts[i + 1]?.node === t.node && texts[i + 1].y0 > t.y0 + 2) out.push(`"${t.s}" is broken in two`);
  const top = (el, p) => {
    const e = document.elementFromPoint(p[0], p[1]);
    return !e || el.contains(e) || e.contains(el);
  };
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      // A line that ends in "..." has two boxes, with and without what was left out.
      if (texts[i].node === texts[j].node) continue;
      const [ox, oy] = over(texts[i], texts[j]);
      if (ox > 2 * k && oy > 2 * k) out.push(`"${texts[i].s}" on "${texts[j].s}"`);
    }
  for (const b of root.querySelectorAll('button')) {
    if (!b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const q = box(b.getBoundingClientRect());
    for (const t of texts) {
      if (b.contains(t.el) || t.el.contains(b)) continue;
      const [ox, oy] = over(q, t);
      if (ox > 3 * k && oy > 3 * k && !top(t.el, [(Math.max(q.x0, t.x0) + Math.min(q.x1, t.x1)) / 2, (Math.max(q.y0, t.y0) + Math.min(q.y1, t.y1)) / 2])) out.push(`"${t.s}" under the button "${b.textContent.trim().replace(/\s+/g, ' ')}"`);
    }
  }
  return [...new Set(out)];
};

const runs = SIZES.map(([width, height, what, old]) => async () => {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: height < 500, hasTouch: height < 800, deviceScaleFactor: height < 500 ? 2 : 1 });
  if (old) await age(page);
  await boot(page);
  for (const [name, open] of Object.entries(SCREENS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    await page.evaluate(open, name);
    await page.waitForTimeout({ over: 1500, crate: 900, room: 900 }[name] ?? 120);
    // On a busy machine the results take longer to come up.
    await page.waitForFunction(() => [...document.querySelectorAll('.overlay')].some((o) => !o.classList.contains('hidden')), null, { polling: 100 });
    await page.waitForFunction(() => [...document.querySelectorAll('.ms-pics')].every((s) => !s.checkVisibility() || s.querySelector('img')), null, { polling: 100 });
    const found = await page.evaluate(inspect, ONE_SCREEN.includes(name));
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}x${height}.png` });
    problems += found.length;
    for (const f of found) console.log(`${width}x${height} (${what}), ${name}: ${f}`);
  }
  await page.close();
});

/** Phones can darken every website. The game is dark already: black letters on yellow have to stay black. */
runs.push(async () => {
  const page = await browser.newPage({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setAutoDarkModeOverride', { enabled: true });
  await boot(page);
  await page.evaluate(() => window.ui.show('menu'));
  await page.waitForTimeout(300);
  const png = await page.locator('#play').screenshot({ animations: 'disabled' });
  const dark = await page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d');
    c.drawImage(img, 0, 0);
    // A line through the middle of the word.
    const { data } = c.getImageData(0, Math.round(img.height * 0.45), img.width, 1);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 160) n++;
    return n / img.width;
  }, png.toString('base64'));
  if (dark < 0.12) {
    problems++;
    console.log(`A phone that darkens websites paints the letters of PLAY white (dark part of the button: ${(dark * 100).toFixed(0)}%)`);
  }
  await page.close();
});

// Three at a time: more would only wait for each other.
const wait = [...runs];
await Promise.all([0, 1, 2].map(async () => {
  for (let next; (next = wait.shift()); ) await next();
}));
console.log(`${problems} problems on ${SIZES.length} sizes, ${errors.length} errors`);
errors.slice(0, 5).forEach((e) => console.log(e));
await browser.close();
await server.close();
process.exit(!REPORT && (problems || errors.length) ? 1 : 0);
