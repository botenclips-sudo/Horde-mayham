// The people of the story (src/radio.ts, src/ending.ts): everybody who talks has a face and a voice that fit the words,
// they tell a mission before it and say something after it, and the story ends once and for all. SHOTS=dir saves pictures.
// Usage: npm run test:story
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { tap } from './tap.mjs';

const { SHOTS } = process.env;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const errors = [];
const fails = [];
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) fails.push(what);
};

/** A game somebody has played for a while. It writes down who is told to talk, and with what. */
async function open(context) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { polling: 100 });
  await page.evaluate(async () => {
    const { meta } = await import('/src/meta.ts');
    const { OPS, WELCOME } = await import('/src/campaign.ts');
    const radio = await import('/src/radio.ts');
    Object.assign(window, { meta, OPS, WELCOME, radio });
    Object.assign(meta.data, { level: 12, tutorial: 99, mode: 'campaign' });
    // What the voices get to say: [who, what], or [null] for "be quiet".
    window.talk = [];
    const texts = new Map();
    const lines = [...WELCOME.map((w) => w[1]), ...OPS.flatMap((op) => [op.brief, op.won[1], ...op.radio.map((r) => r[2])])];
    for (const t of lines) texts.set(radio.speech(t), t);
    const { sfx } = window.game;
    const say = sfx.say.bind(sfx);
    sfx.say = (who, said, ...more) => {
      window.talk.push(who ? [who, texts.get(said) ?? `${said.words.length} words`] : [null]);
      say(who, said, ...more);
    };
    /** Wins or loses the mission that runs, now. */
    window.over = (won) => {
      const g = window.game;
      if (won) g.winOp();
      else g.finishOp(false);
    };
    window.up = () => [...document.querySelectorAll('.overlay')].filter((e) => !e.classList.contains('hidden')).map((e) => e.id).join();
  });
  return page;
}
const context = await browser.newContext({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
await context.addInitScript(() => (Element.prototype.requestFullscreen = undefined));
const page = await open(context);
const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const up = (id, timeout = 20000) => page.waitForFunction((id) => window.up() === id, id, { polling: 50, timeout }).then(() => true, () => page.evaluate(() => window.up()));
const said = () => page.evaluate(() => window.talk.splice(0));

// ------------------------------------------------------------------ what they say
// The surprises say one of three things each, on a line of their own.
const calls = readdirSync('src/events').flatMap((f) => [...readFileSync(`src/events/${f}`, 'utf8').matchAll(/\[(HALE|OKAFOR), (?:'([^']+)'|"([^"]+)"|`([^`]+)`)\]/g)].map((m) => [m[1], (m[2] ?? m[3] ?? m[4]).replace(/\$\{\w+\}/g, 'The Butcher of Block Nine')]));
const lines = await page.evaluate((calls) => {
  const { OPS, radio } = window;
  const { speech, mouthAt } = radio;
  const odd = [];
  const all = [];
  const add = (where, who, text, secs) => {
    if (!/^(CMDR\. HALE|DR\. OKAFOR|HALE|OKAFOR)$/.test(who)) odd.push([where, 'nobody knows', who]);
    const s = speech(text);
    all.push(s.len);
    if (s.words.length !== text.split(' ').length) odd.push([where, 'words', s.words.length]);
    if (s.sounds.some((x, i) => x.at + x.len > (s.sounds[i + 1]?.at ?? 1e9) + 1e-6) || s.words.some((t, i) => t > (s.words[i + 1] ?? 1e9))) odd.push([where, 'out of order']);
    if (mouthAt(text, 0) || mouthAt(text, s.len + 0.01) || mouthAt(text, 99)) odd.push([where, 'mouth open in silence']);
    const mouths = new Set();
    for (let t = 0; t < s.len; t += 0.02) mouths.add(mouthAt(text, t));
    if (mouths.size < 3) odd.push([where, 'hardly moves', [...mouths]]);
    // It has to be over before they are gone, but not long before: nobody stares at you in silence.
    if (secs && s.len > secs - 0.2) odd.push([where, `${s.len.toFixed(1)} s to say, ${secs} s to see`]);
  };
  for (const op of OPS) {
    add(`${op.id} brief`, op.by, op.brief);
    add(`${op.id} won`, ...op.won);
    op.radio.forEach(([at, who, text], i) => {
      add(`${op.id} at ${at}`, who, text, 5.5);
      const next = op.radio[i + 1]?.[0];
      if (next < at + 5) odd.push([op.id, `${at} s is cut off by ${next} s`]);
    });
  }
  for (const [who, text] of calls) add(text, who, text, 4);
  for (const [who, text] of window.WELCOME) add(text, who, text, 3.6);
  return { odd, n: all.length, longest: Math.max(...all) };
}, calls);
check(calls.length >= 17 && lines.n > 50 && !lines.odd.length, `all ${lines.n} lines have a speaker, lips that move and stop, and enough time (the longest takes ${lines.longest.toFixed(1)} s)`, lines.odd);

const faces = await page.evaluate(async () => {
  const { drawFace, speech, mouthAt } = window.radio;
  await new Promise((ok) => {
    const c = document.createElement('canvas').getContext('2d');
    const look = () => (drawFace(c, 0, 0, 20, 1, { who: 'hale', text: '', t: 9, clock: 1.5 }) ? ok() : setTimeout(look, 50));
    look();
  });
  const paint = (who, text, t, clock) => {
    const c = Object.assign(document.createElement('canvas'), { width: 120, height: 120 }).getContext('2d', { willReadFrequently: true });
    drawFace(c, 0, 0, 120, 1, { who, text, t, clock });
    return c.getImageData(0, 0, 120, 120).data;
  };
  const diff = (a, b) => {
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
    return n;
  };
  const text = 'Maybe a cold moon over the open road, Sweeper.';
  const when = [1, 2, 3].map((m) => {
    for (let t = 0.5; t < speech(text).len; t += 0.01) if (mouthAt(text, t) === m) return t;
  });
  const out = {};
  for (const who of ['hale', 'okafor']) {
    const shut = paint(who, text, 9, 1.5);
    out[who] = { mouths: when.map((t) => diff(shut, paint(who, text, t, 1.5))), blink: diff(shut, paint(who, text, 9, 0.06)), solid: shut.filter((v, i) => i % 4 === 3 && v < 255).length };
  }
  out.two = diff(paint('hale', text, 9, 1.5), paint('okafor', text, 9, 1.5));
  return out;
});
check(['hale', 'okafor'].every((w) => faces[w].mouths.every((n) => n > 40) && faces[w].blink > 25 && !faces[w].solid) && faces.two > 6000, 'two faces, each with three open mouths and eyes that shut', faces);

// ------------------------------------------------------------------ the very first run
const drop = (runs) =>
  page.evaluate((runs) => {
    const g = window.game;
    window.talk.length = 0;
    window.meta.data.totals.runs = runs;
    g.configure('endless');
    g.setMap('lot');
    g.newRun();
    window.ui.show(null);
    window.talk.length = 0;
    g.startWave();
    return [g.drop.phase, window.talk.map((t) => t[1]).join(), window.WELCOME[runs]?.[1] ?? ''];
  }, runs);
for (const runs of [0, 1, 2]) {
  const [phase, heard, line] = await drop(runs);
  check(phase === 'heli' && heard === line && line, `drop ${runs + 1}: "${line}"`, heard);
}
await page.evaluate(() => window.game.landDrop());
check((await said()).at(-1)?.[0] === null && (await page.evaluate(() => window.game.subtitle.t <= 0)), 'a tap to skip the drop skips what they say');
check((await drop(3))[1] === '', 'from the fourth run on nobody holds you up');
await page.evaluate(() => {
  window.meta.data.totals.runs = 9;
  window.game.endRun();
});
await up('over');

// ------------------------------------------------------------------ before a mission
await said();
await page.evaluate(() => window.ui.openModes());
await page.waitForTimeout(300);
const first = await said();
check(first.at(-1)?.[1] === (await page.evaluate(() => window.OPS[0].brief)), 'the briefing is told the moment the page is open', first);
await shot('1-briefing');
const moved = await page.evaluate(async () => {
  const c = document.querySelector('.ms-brief canvas');
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    await new Promise((ok) => setTimeout(ok, 50));
    seen.add(c.toDataURL().length);
  }
  return seen.size;
});
check(moved > 2, 'their lips move on the page', moved);
await page.evaluate(() => (window.meta.data.campaign = { op1: 3 }));
await page.evaluate(() => window.ui.openModes());
await said();
await page.evaluate(() => document.querySelectorAll('.ms-map.op')[0].click());
const again = await said();
await page.evaluate(() => document.querySelectorAll('.ms-map.op')[1].click());
const other = await said();
check(!again.some((t) => t[0]) && other.at(-1)?.[0] === 'okafor', 'a briefing is told once, the next mission by whoever sends you', { again, other });
await tap(page, '#modes .back-btn');
check((await said()).at(-1)?.[0] === null, 'and it stops when you leave');

// ------------------------------------------------------------------ after a mission
const play = async (n) => {
  await page.evaluate((n) => {
    window.ui.openModes();
    document.querySelectorAll('.ms-map.op')[n - 1].click();
    document.getElementById('start').click();
  }, n);
  await page.waitForFunction((n) => window.game.state === 'playing' && window.game.op === window.OPS[n - 1] && window.up() === '', n, { timeout: 60000, polling: 50 });
};
await play(2);
await page.waitForFunction(() => window.game.opS.radio > 0, null, { timeout: 20000, polling: 50 });
const onAir = await page.evaluate(() => [window.talk.at(-1), window.OPS[1].radio[0][2], window.game.subtitle.text]);
check(onAir[0]?.[1] === onAir[1] && onAir[2] === onAir[1], 'in a fight they are heard and seen with the same line', onAir);
await said();
await page.evaluate(() => window.game.pause());
check((await said()).at(-1)?.[0] === null, 'a pause cuts them off');
await page.evaluate(() => document.getElementById('resume').click());
await page.waitForFunction(() => window.game.state === 'playing');
await said();
await page.evaluate(() => window.over(true));
const word = await page.waitForFunction(() => window.game.subtitle.t > 0 && window.game.subtitle.text === window.OPS[1].won[1] && window.up() === '', null, { timeout: 20000, polling: 50 }).then(() => true, () => false);
check(word && (await said()).some((t) => t[0] === 'hale'), 'a mission won for the first time gets a last word');
await shot('2-last-word');
check((await up('over')) === true, 'and then come the results');
check((await said()).at(-1)?.[0] === null, 'without somebody talking over them');
await tap(page, '#again');
const nextOne = await page.evaluate(() => [window.up(), document.getElementById('ms-name').textContent, window.OPS[2].name]);
check(nextOne[0] === 'modes' && nextOne[1] === nextOne[2], '"Next mission" opens the next briefing', nextOne);

await play(2);
await page.evaluate(() => {
  window.talk.length = 0;
  window.over(true);
});
const quiet = await page.evaluate(() => window.game.opS.last);
await up('over');
check(quiet === 0 && !(await said()).some((t) => t[1] === 'All five drives. Good work, Sweeper. Now we need a way out of this city.'), 'won again, nobody repeats themselves', quiet);

await play(3);
await page.evaluate(() => window.over(false));
await up('over');
await tap(page, '#again');
await page.waitForFunction(() => window.game.state === 'playing', null, { timeout: 30000, polling: 50 }).catch(() => {});
check(await page.evaluate(() => window.game.state === 'playing' && window.game.op === window.OPS[2]), 'lost, "Try again" goes straight back in');
await page.evaluate(() => window.over(false));
await up('over');

// ------------------------------------------------------------------ the end
const ending = () => page.evaluate(() => ({ up: window.up(), text: document.querySelector('.en-say p')?.textContent ?? '', end: !!document.querySelector('.en-end'), pics: document.querySelectorAll('.en-pic img, .en-pic canvas').length, epilogue: window.game.epilogue }));
await page.evaluate(() => {
  window.OPS.slice(0, 7).forEach((op) => (window.meta.data.campaign[op.id] = 2));
  window.ui.openModes();
});
check((await page.locator('.ms-end').count()) === 0, 'nobody is told how it ends before it has');
await play(8);
await page.evaluate(() => window.over(true));
check((await up('ending')) === true, 'after the last mission the story ends');
await page.waitForSelector('.en-say');
await page.waitForFunction(() => document.querySelectorAll('.en-pic img, .en-pic canvas').length === 3, null, { timeout: 20000 });
const one = await ending();
const saying = await said();
check(/cure works/.test(one.text) && one.epilogue && saying.at(-1)?.[0] === 'okafor', 'the morning after, and what became of the cure', { one, saying });
await page.waitForTimeout(1500);
const spoken = await page.evaluate(() => [...document.querySelectorAll('.en-say p i')].map((i) => +getComputedStyle(i).opacity));
check(spoken[0] === 1 && spoken.at(-1) === 0, 'the words come as they are said', spoken);
await shot('3-ending');
await tap(page, '#ending');
const two = await ending();
check(two.text && two.text !== one.text, 'a tap goes on', two.text);
await page.waitForFunction((was) => document.querySelector('.en-say p')?.textContent !== was, two.text, { timeout: 15000 });
check((await ending()).text !== two.text, 'and it goes on by itself');
await page.waitForSelector('.en-end', { timeout: 15000 });
await page.waitForTimeout(600);
await shot('4-the-end');
await tap(page, '#ending');
check((await ending()).up === 'ending', 'the last picture stays until you press the button');
await tap(page, '.en-end .big');
check((await up('over')) === true, 'then come the results');
const gone = await ending();
check(!gone.epilogue && !gone.pics && (await said()).at(-1)?.[0] === null, 'and nothing of it is left behind', gone);

await play(8);
await page.evaluate(() => window.over(true));
check((await up('over')) === true, 'the second time it is only a mission');

await page.evaluate(() => window.ui.openModes());
await tap(page, '.ms-end');
await page.waitForSelector('.en-say');
await tap(page, '#ending .back-btn');
check((await up('modes')) === true && !(await ending()).epilogue, 'the mission list shows it again, and Back leaves it');

// ------------------------------------------------------------------ on another day, with pictures that take their time
await page.close();
await context.route(/dawn-/, async (r) => {
  if (r.request().resourceType() === 'image') await new Promise((ok) => setTimeout(ok, 2500));
  await r.continue().catch(() => {});
});
const slow = await open(context);
await slow.evaluate(() => {
  window.OPS.forEach((op) => (window.meta.data.campaign[op.id] = 1));
  window.ui.openModes();
});
await tap(slow, '.ms-end');
await tap(slow, '#ending .back-btn');
await slow.waitForTimeout(4000);
check((await slow.evaluate(() => [window.up(), document.querySelector('.en-pic').childElementCount]).then(String)) === 'modes,0', 'left before its pictures were in, they stay away');
await slow.close();
await context.unroute(/dawn-/);

// ------------------------------------------------------------------ and without them
await context.route(/dawn-/, (r) => (r.request().resourceType() === 'image' ? r.abort() : r.continue()));
const late = await open(context);
await late.evaluate(() => {
  window.OPS.forEach((op) => (window.meta.data.campaign[op.id] = 1));
  window.ui.openModes();
});
await tap(late, '.ms-end');
await late.waitForSelector('.en-end', { timeout: 40000 });
await tap(late, '.en-end .big');
check((await late.evaluate(() => window.up())) === 'modes', 'without its pictures it is told all the same');
check(await late.evaluate(async () => !(await import('/src/ending.ts')).endingDue()), 'and it is remembered that you have seen it');

check(!errors.length, 'no errors on the page', errors);
await browser.close();
await server.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nAll good.');
process.exit(fails.length ? 1 : 0);
