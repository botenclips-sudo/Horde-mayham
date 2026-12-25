// Sound test: renders every sound effect offline, first synthesized (what plays until the recordings are here), then
// recorded, and checks that it is audible, never clips, and has no NaN.
// Also checks that heavy rapid fire stays under the voice cap, that a gun never plays the same take twice in a row, that
// the loops start, change over to the recording and stop, and that every map has a background of its own.
// Then the soundtrack: the sheet music has no holes, every song plays clean and as loud as the others, and the band
// follows the fight.
// Usage: npm run test:audio. TABLE=1 prints the loudness of every sound and song (for balancing the mix).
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
// The recordings wait at the door until the synthesized sounds have been measured: a slow connection.
let open;
const door = new Promise((r) => (open = r));
await page.exposeFunction('openDoor', () => open());
await page.route('**/sfx/kit.mp3*', async (route) => {
  if (route.request().resourceType() === 'fetch') await door;
  await route.continue();
});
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
    s.setMusic({ mood: 'off', place: 'lot', phase: 0, heat: 0, streak: 0 });
    ctx.suspend(WARM).then(async () => {
      await fn(s, ctx);
      ctx.resume();
    });
    return { buf: await ctx.startRendering(), s };
  };
  const all = async (bugs) => {
    const out = [];
    for (const k of kinds) {
      const { buf } = await render(k === 'wind' || k === 'nuke' ? 3.2 : 2.2, (s) => {
        s.bugs = bugs;
        s.play(k);
      });
      out.push({ k, ...measure(buf) });
    }
    return out;
  };
  const { loadKit, kitReady, takeOf } = await import('/src/sfx/kit.ts');
  const { RECORDED } = await import('/src/sfx/recorded.ts');
  const { BANK } = await import('/src/sfx/bank.ts');
  const standIns = await all(true);
  const early = kitReady();
  // They arrive while two loops are running: both change over.
  let kit = false;
  let taped = [];
  const { buf: change } = await render(1, (s, ctx) => {
    const both = () => ['rotor', 'flame'].forEach((l) => s.loop(l, 1));
    both();
    for (let t = 0.05; t < 0.95; t += 0.05)
      ctx.suspend(WARM + t).then(async () => {
        if (t > 0.45 && !kit) {
          await window.openDoor();
          kit = await loadKit();
        }
        both();
        taped = Object.values(s.loops).map((l) => !!l.taped);
        ctx.resume();
      });
  });
  const changed = { ...measure(change), taped };
  const out = await all(true);
  const classic = (await all(false)).filter((r) => r.k === 'death' || r.k === 'mutter');
  const recorded = Object.keys(RECORDED);
  // Every take lies inside the file, and starts with sound.
  const holes = [];
  const again = [];
  for (const [name, takes] of Object.entries(BANK)) {
    let last = -1;
    for (let i = 0; i < 12; i++) {
      const { buf, start, length } = takeOf(name);
      const d = buf.getChannelData(0).subarray(Math.floor(start * buf.sampleRate), Math.floor((start + length) * buf.sampleRate));
      let top = 0;
      for (const v of d) top = Math.max(top, Math.abs(v));
      if (d.length < length * buf.sampleRate - 2 || top < 0.4) holes.push(name);
      if (takes.length > 1 && start === last) again.push(name);
      last = start;
    }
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
  // Loops: on while refreshed, gone soon after.
  const loops = {};
  for (const l of ['rotor', 'spin', 'flame', 'frost', 'rumble']) {
    const { buf } = await render(2, (s, ctx) => {
      s.loop(l, 1);
      for (let t = 0.05; t < 1.9; t += 0.05)
        ctx.suspend(WARM + t).then(() => {
          if (t < 1) s.loop(l, 1);
          s.schedule();
          ctx.resume();
        });
    });
    const x = buf.getChannelData(0);
    const rms = (a, b) => Math.sqrt(x.subarray((WARM + a) * SR, (WARM + b) * SR).reduce((n, v) => n + v * v, 0) / ((b - a) * SR));
    loops[l] = { on: rms(0.4, 1), off: rms(1.8, 2) };
  }
  // The background of every map: there, but far below the guns.
  const { SCENES } = await import('/src/sfx/ambience.ts');
  const { MAPS } = await import('/src/maps.ts');
  const places = {};
  for (const id of [...MAPS.map((m) => m.id), 'nowhere']) {
    const { buf } = await render(3, (s) => s.setPlace(id));
    places[id] = { ...measure(buf), known: id in SCENES };
  }
  // ---- the soundtrack
  const { loadBand } = await import('/src/music/band.ts');
  const { SONGS, BEATS, FILLS, BOSS_SONG } = await import('/src/music/songs.ts');
  const { barsOf } = await import('/src/music/conductor.ts');
  const band = await loadBand();
  // The sheet music: sixteen signs to a bar, tunes that fill their part, parts that exist.
  const slips = [];
  for (const [name, beat] of [...Object.entries(BEATS), ...FILLS.map((f, i) => [`fill ${i}`, f])]) for (const [drum, line] of Object.entries(beat)) if (!/^[Xxo.]{16}$/.test(line)) slips.push(`beat ${name}, ${drum}`);
  for (const [id, song] of Object.entries(SONGS)) {
    for (const form of Object.values(song.forms)) for (const p of form.split(' ')) if (!song.parts[p]) slips.push(`${id} has no part ${p}`);
    for (const [p, part] of Object.entries(song.parts)) {
      const bars = part.chords.split(' ').length;
      for (const c of part.chords.split(' ')) if (!/^[mM5s]-?\d+$/.test(c)) slips.push(`${id} ${p}: chord ${c}`);
      for (const line of ['gtr', 'bass', 'arp']) {
        if (!part[line] || part[line] === 'gtr') continue;
        const own = part[line].replace(/^#/, '').split(' ').map((w) => w.replace('^', ''));
        if (own.some((w) => w.length !== 16) || bars % own.length) slips.push(`${id} ${p}: ${line}`);
      }
      if (part.tune && part.tune.split(' ').reduce((n, w) => n + Number(w.split(':')[1]), 0) !== bars * 16) slips.push(`${id} ${p}: tune`);
      if (barsOf(part).some((b) => [...b.gtr, ...b.bass].some((h) => h && !Number.isFinite(h.n)))) slips.push(`${id} ${p}: notes`);
    }
  }
  // Each cue has to change what you hear. Loudness above 350 Hz over a few bars, and in the first moments.
  const music = async (cue, then, secs = 4) => {
    let voices = 0;
    const { buf } = await render(secs, async (s, ctx) => {
      await s.loadMusic();
      s.setMusic({ mood: 'fight', place: 'lot', phase: 0, heat: 0.5, streak: 0, ...cue });
      then?.(s);
      for (let t = 0.08; t < secs - 0.1; t += 0.08)
        ctx.suspend(WARM + t).then(() => {
          s.schedule();
          voices = Math.max(voices, s.voices + s.conductor.notes);
          ctx.resume();
        });
      s.schedule();
    });
    const x = hp(buf.getChannelData(0).subarray((WARM + 1) * SR));
    return { ...measure(buf), body: Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length), voices };
  };
  const streaks = [];
  for (const streak of [0, 1, 2, 3, 4]) streaks.push(await music({ streak }));
  const gears = [];
  for (const phase of [-1, 0, 1, 2]) gears.push(await music({ mood: 'boss', boss: 'boss', phase }));
  const slowed = await music({ mood: 'boss', boss: 'boss', phase: 2 }, (s) => s.slowMotion(true));
  const hushed = await music({}, (s) => s.hush(true));
  const stopped = await music({}, (s) => s.setMusic({ mood: 'off', place: 'lot', phase: 0, heat: 0, streak: 0 }));
  const songs = {};
  for (const place of Object.keys(SONGS).filter((id) => SONGS[id].forms.fight && id !== 'title')) {
    songs[`${place}, a wave`] = await music({ place }, null, 6);
    songs[`${place}, the break`] = await music({ mood: 'calm', place }, null, 6);
  }
  for (const boss of ['juggernaut', 'reaper']) for (const phase of [0, 1, 2]) songs[`boss (${BOSS_SONG[boss]}), gear ${phase}`] = await music({ mood: 'boss', boss, phase }, null, 6);
  for (const mood of ['menu', 'win', 'lose']) songs[mood] = await music({ mood }, null, 6);
  return { early, kit, changed, out, standIns, classic, recorded, holes, again, places, fire: { ...fireM, maxVoices }, loops, band, slips, streaks, gears, slowed, hushed, stopped, songs };
}, KINDS);

await browser.close();
await server.close();

const fails = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
  if (!ok || process.env.TABLE) console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};
const db = (x) => (20 * Math.log10(Math.max(x, 1e-6))).toFixed(1);
/** Meant to be heard only when it is quiet: brass on the ground, a step, a growl somewhere. */
const SOFT = new Set(['casing', 'step', 'mutter']);
check(!res.early, 'the synthesized ones were measured before the recordings came');
check(res.kit, 'the recordings load');
for (const [which, list] of [['synthesized', res.standIns], ['recorded', res.out], ['classic look', res.classic]])
  for (const r of list) {
    if (which === 'recorded' && !res.recorded.includes(r.k)) continue; // the same as before
    check(!r.bad, `${r.k}, ${which}: no NaN`);
    check(r.peak <= 1.0, `${r.k}, ${which}: no clipping (peak ${db(r.peak)} dB)`);
    check(r.phone > (SOFT.has(r.k) ? 0.004 : 0.02), `${r.k}, ${which}: audible on a phone (loudest 50ms ${db(r.loud)} dB, phone ${db(r.phone)} dB)`);
  }
console.log(`ok   ${res.out.length} sounds rendered, ${res.recorded.length} of them recorded`);
check(res.changed.taped.join() === 'true,true' && !res.changed.bad && res.changed.peak <= 1, `running loops change over to their recordings (${res.changed.taped})`);
check(!res.holes.length, `every take of every recording is there ${res.holes.join(' ')}`);
check(!res.again.length, `no take plays twice in a row ${res.again.join(' ')}`);
for (const [id, m] of Object.entries(res.places)) {
  if (id === 'nowhere') check(m.loud < 1e-4, `nowhere is silent (${db(m.loud)} dB)`);
  else check(m.known && m.phone > 0.002 && m.loud < 0.12, `${id} has a background (${db(m.loud)} dB, phone ${db(m.phone)} dB)`);
}
check(!res.fire.bad && res.fire.peak <= 1.0, `rapid fire: no clipping (peak ${db(res.fire.peak)} dB)`);
check(res.fire.maxVoices < 140, `rapid fire: voices stay bounded (${res.fire.maxVoices})`);
console.log(`ok   rapid fire peak ${db(res.fire.peak)} dB, loudest ${db(res.fire.loud)} dB, max voices ${res.fire.maxVoices}`);
check(res.band, 'the instruments load');
check(!res.slips.length, `the sheet music has no holes ${res.slips.join(' | ')}`);
for (const [what, m] of [...res.streaks.map((m, i) => [`streak ${i}`, m]), ...res.gears.map((m, i) => [`boss gear ${i - 1}`, m]), ...Object.entries(res.songs)]) {
  check(!m.bad && m.peak <= 1.0, `music, ${what}: clean (peak ${db(m.peak)} dB)`);
  check(m.voices < 60, `music, ${what}: leaves voices for the fight (${m.voices})`);
  if (process.env.TABLE) console.log(`     ${what}: ${db(m.body)} dB on a phone, ${m.voices} voices`);
}
const { streaks, gears } = res;
check(streaks[4].body > streaks[0].body * 1.15, `music grows with a killing streak (${streaks.map((m) => db(m.body)).join(' ')} dB)`);
check(gears[1].body > gears[0].body * 2, `the beat waits until the boss has arrived (${gears.map((m) => db(m.body)).join(' ')} dB)`);
check(res.slowed.body < gears[3].body * 0.5, `music sinks in slow motion (${db(res.slowed.body)} dB)`);
check(res.hushed.body < streaks[0].body * 0.6, `music steps back behind a menu (${db(res.hushed.body)} dB)`);
check(res.stopped.body < 0.002, `music stops when told to (${db(res.stopped.body)} dB)`);
const waves = Object.entries(res.songs).filter(([k]) => /wave|gear/.test(k));
const breaks = Object.entries(res.songs).filter(([k]) => /break/.test(k));
const spread = (l) => Math.max(...l.map(([, m]) => m.body)) / Math.min(...l.map(([, m]) => m.body));
check(spread(waves) < 2.2, `no fight song drowns another (${db(spread(waves))} dB apart)`);
check(spread(breaks) < 2.5, `nor one break another (${db(spread(breaks))} dB apart)`);
check(Math.min(...waves.map(([, m]) => m.body)) > Math.min(...breaks.map(([, m]) => m.body)) * 1.3, 'breaks are quieter than waves');
for (const list of [res.standIns, res.out]) {
  const loud = (k) => list.find((r) => r.k === k).loud;
  check(loud('shotgun') > loud('smg') * 1.4 && loud('sniper') > loud('pistol'), `big guns land harder than small ones (${['shotgun', 'smg', 'sniper', 'pistol'].map((k) => `${k} ${db(loud(k))}`).join(', ')} dB)`);
}
for (const [l, v] of Object.entries(res.loops)) check(v.on > 0.01 && v.off < v.on * 0.05, `loop ${l} starts and stops (${db(v.on)}, then ${db(v.off)} dB)`);
check(errors.length === 0, `no page errors ${errors.join(' | ')}`);
if (fails.length) {
  console.log(`\n${fails.length} audio checks failed`);
  process.exit(1);
}
console.log('audio: all checks passed');
