// Sound test: renders every sound effect offline and checks it is audible, never clips, and has no NaN.
// Also checks heavy rapid fire stays under the voice cap and the loops start and stop.
// Usage: npm run test:audio. TABLE=1 prints the loudness of every sound (for balancing the mix).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

// Every SfxKind, read from the type in the source.
const src = readFileSync(new URL('../src/audio.ts', import.meta.url), 'utf8');
const KINDS = [...src.slice(src.indexOf('export type SfxKind'), src.indexOf('export type LoopKind')).matchAll(/'([a-z]+)'/g)].map((m) => m[1]);

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto(url);
await page.waitForFunction(() => window.ui);

const res = await page.evaluate(async (kinds) => {
  const { Sfx } = await import('/src/audio.ts');
  const SR = 22050;
  const WARM = 0.5;
  // A phone speaker plays almost nothing under ~350 Hz, so "phone" loudness is measured through a
  // 2nd-order highpass there. Both are the loudest 50 ms window.
  const hp = (x) => {
    const w = (2 * Math.PI * 350) / SR;
    const al = Math.sin(w) / (2 * 0.707);
    const c = Math.cos(w);
    const a0 = 1 + al;
    const [b0, b1, b2, a1, a2] = [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0];
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  };
  const measure = (buf) => {
    let peak = 0;
    let bad = false;
    let loud = 0;
    let phone = 0;
    const win = Math.floor(SR * 0.05);
    // Skip the warm-up (the compressors start out clamped in an offline render).
    const L = buf.getChannelData(0).subarray(WARM * SR);
    const R = buf.getChannelData(1).subarray(WARM * SR);
    const P = hp(L);
    for (let i = 0; i < L.length; i += win) {
      let sum = 0;
      let ps = 0;
      for (let j = i; j < Math.min(L.length, i + win); j++) {
        const a = L[j];
        const b = R[j];
        if (!Number.isFinite(a) || !Number.isFinite(b)) bad = true;
        peak = Math.max(peak, Math.abs(a), Math.abs(b));
        sum += a * a + b * b;
        ps += P[j] * P[j];
      }
      loud = Math.max(loud, Math.sqrt(sum / (2 * win)));
      phone = Math.max(phone, Math.sqrt(ps / win));
    }
    return { peak, loud, phone, bad };
  };
  const render = async (secs, fn) => {
    const ctx = new OfflineAudioContext(2, Math.floor(SR * (secs + WARM)), SR);
    const s = new Sfx();
    s.muted = false;
    s.unlock(ctx);
    s.setMusic('off');
    ctx.suspend(WARM).then(() => {
      fn(s, ctx);
      ctx.resume();
    });
    return { buf: await ctx.startRendering(), s };
  };
  const out = [];
  for (const k of kinds) {
    const { buf } = await render(k === 'wind' || k === 'nuke' ? 3.2 : 2.2, (s) => s.play(k));
    out.push({ k, ...measure(buf) });
  }
  // Rapid fire: 3 seconds of minigun plus hits and deaths, like a real fight.
  let maxVoices = 0;
  const { buf: fire } = await render(3, (s, ctx) => {
    for (let i = 0; i < 70; i++) {
      ctx.suspend(WARM + (i + 1) / 24).then(() => {
        s.play('minigun');
        s.play('hit');
        if (i % 3 === 0) s.play('death');
        if (i % 5 === 0) s.play('gem');
        maxVoices = Math.max(maxVoices, s.voices);
        ctx.resume();
      });
    }
  });
  const fireM = measure(fire);
  // Loops: on while refreshed.
  const loops = {};
  for (const l of ['rotor', 'spin', 'flame', 'frost']) {
    const { buf } = await render(1, (s) => s.loop(l, 1));
    loops[l] = measure(buf).loud;
  }
  // Music: each cue has to change what you hear. Loudness above 350 Hz over a few bars, and in the first moments.
  const music = async (mood, cues, slow) => {
    let voices = 0;
    const { buf } = await render(4, (s, ctx) => {
      s.setMusic(mood, 0.5, cues);
      if (slow) s.slowMotion(true);
      for (let t = 0.08; t < 3.9; t += 0.08)
        ctx.suspend(WARM + t).then(() => {
          s.schedule();
          voices = Math.max(voices, s.voices);
          ctx.resume();
        });
    });
    const x = hp(buf.getChannelData(0).subarray((WARM + 1) * SR));
    return { ...measure(buf), body: Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length), voices };
  };
  const streaks = [];
  for (const streak of [0, 1, 2, 3, 4]) streaks.push(await music('fight', { streak }));
  const gears = [];
  for (const phase of [-1, 0, 1, 2]) gears.push(await music('boss', { phase }));
  const slowed = await music('boss', { phase: 2 }, true);
  return { out, fire: { ...fireM, maxVoices }, loops, streaks, gears, slowed };
}, KINDS);

await browser.close();
await server.close();

const fails = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
  if (!ok || process.env.TABLE) console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};
const db = (x) => (20 * Math.log10(Math.max(x, 1e-6))).toFixed(1);
for (const r of res.out) {
  check(!r.bad, `${r.k}: no NaN`);
  check(r.peak <= 1.0, `${r.k}: no clipping (peak ${db(r.peak)} dB)`);
  check(r.phone > 0.02, `${r.k}: audible on a phone (loudest 50ms ${db(r.loud)} dB, phone ${db(r.phone)} dB)`);
}
console.log(`ok   ${res.out.length} sounds rendered`);
check(!res.fire.bad && res.fire.peak <= 1.0, `rapid fire: no clipping (peak ${db(res.fire.peak)} dB)`);
check(res.fire.maxVoices < 140, `rapid fire: voices stay bounded (${res.fire.maxVoices})`);
console.log(`ok   rapid fire peak ${db(res.fire.peak)} dB, loudest ${db(res.fire.loud)} dB, max voices ${res.fire.maxVoices}`);
for (const [what, m] of [...res.streaks.map((m, i) => [`streak ${i}`, m]), ...res.gears.map((m, i) => [`boss gear ${i}`, m])]) {
  check(!m.bad && m.peak <= 1.0, `music, ${what}: clean (peak ${db(m.peak)} dB)`);
  check(m.voices < 60, `music, ${what}: leaves voices for the fight (${m.voices})`);
  if (process.env.TABLE) console.log(`     ${what}: ${db(m.body)} dB on a phone, ${m.voices} voices`);
}
check(res.streaks[4].body > res.streaks[0].body * 1.4, 'music grows with a killing streak');
check(res.gears[1].body > res.gears[0].body * 1.25, 'the beat waits until the boss has arrived');
check(res.slowed.body < res.gears[3].body * 0.7, `music sinks in slow motion (${db(res.slowed.body)} dB)`);
const loud = (k) => res.out.find((r) => r.k === k).loud;
check(loud('shotgun') > loud('smg') * 1.5 && loud('sniper') > loud('pistol'), 'big guns land harder than small ones');
for (const [l, v] of Object.entries(res.loops)) check(v > 0.01, `loop ${l} audible (${db(v)} dB)`);
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
if (fails.length) {
  console.log(`\n${fails.length} audio checks failed`);
  process.exit(1);
}
console.log('audio: all checks passed');
