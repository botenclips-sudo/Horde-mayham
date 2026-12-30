// Co-op between two real phones: they meet through a stand-in for the server (Supabase Realtime), and everything goes
// wrong that goes wrong in real life. The host leaves for a chat app to send the code, the network drops, the direct
// link dies, one of them gets a call, a phone closes the game to save memory. Nobody may lose the game over it.
// Usage: npm run test:link. ONLY=2,5 (some of the stories) LOG=1 (what goes over the server)
import { createHash } from 'node:crypto';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { thumb } from './aim.mjs';

const ONLY = process.env.ONLY?.split(',').map(Number);
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
let bad = 0;
const check = (ok, what, more) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === undefined ? '' : `: ${JSON.stringify(more)}`}`);
  if (!ok) bad++;
};
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** The meeting server: passes on what one phone says in a room to the others in it. */
const rooms = new Map();
const phones = [];
const leave = (line) => {
  for (const t of line.topics) rooms.get(t)?.delete(line);
  line.me.sockets.delete(line);
};
function heard(line, raw) {
  const { me } = line;
  if (me.offline) return;
  const m = JSON.parse(raw);
  const reply = () => line.send(JSON.stringify({ topic: m.topic, event: 'phx_reply', ref: m.ref, payload: { status: 'ok', response: {} } }));
  if (m.event === 'phx_join') {
    line.topics.add(m.topic);
    if (!rooms.has(m.topic)) rooms.set(m.topic, new Set());
    rooms.get(m.topic).add(line);
    reply();
  } else if (m.event === 'heartbeat') reply();
  else if (m.event === 'broadcast') {
    me.said.push([Date.now(), m.payload.payload.k, raw.length]);
    if (process.env.LOG) console.log(`   ${me.name}: ${raw.slice(0, 160)}`);
    for (const o of rooms.get(m.topic) ?? []) if (o !== line && !o.me.offline) o.send(JSON.stringify({ topic: m.topic, event: 'broadcast', payload: m.payload }));
  }
}
/** A real web socket, or a goodbye from a page that is closing would never arrive. */
server.httpServer.on('upgrade', (req, socket) => {
  // The page has a line to the dev server as well.
  if (!req.url.startsWith('/realtime')) return;
  const me = phones[Number(new URL(req.url, 'http://x').searchParams.get('phone'))];
  if (!me || me.offline) return void socket.destroy();
  const key = createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`);
  const line = {
    me,
    topics: new Set(),
    send(text) {
      const body = Buffer.from(text);
      const n = body.length;
      const head = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : Buffer.from([0x81, 127, 0, 0, 0, 0, (n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255]);
      socket.write(Buffer.concat([head, body]));
    },
    hangUp: () => socket.destroy(),
  };
  me.sockets.add(line);
  let buf = Buffer.alloc(0);
  let parts = [];
  socket.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 2) {
      let n = buf[1] & 127;
      let at = 2;
      if (n === 126) [n, at] = [buf.length < 4 ? Infinity : buf.readUInt16BE(2), 4];
      else if (n === 127) [n, at] = [buf.length < 10 ? Infinity : buf.readUInt32BE(6), 10];
      if (buf.length < at + 4 + n) return;
      const mask = buf.subarray(at, at + 4);
      const op = buf[0] & 15;
      if (op < 3) parts.push(Buffer.from(buf.subarray(at + 4, at + 4 + n)).map((b, i) => b ^ mask[i & 3]));
      const last = buf[0] & 128;
      buf = buf.subarray(at + 4 + n);
      if (op === 8) return void socket.end();
      if (op > 2 || !last) continue;
      const text = Buffer.concat(parts).toString();
      parts = [];
      heard(line, text);
    }
  });
  socket.on('error', () => {});
  socket.on('close', () => leave(line));
});

/** One phone with the game open. `join`: opened from an invite with this code. */
async function phone(name, { join = '', direct = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true });
  const me = { name, ctx, sockets: new Set(), offline: false, said: [] };
  const id = phones.push(me) - 1;
  await ctx.addInitScript(thumb);
  await ctx.addInitScript(({ id, direct }) => {
    // Its line to the server ends here instead.
    const Socket = window.WebSocket;
    window.WebSocket = class extends Socket {
      constructor(url, ...more) {
        super(String(url).includes('/realtime/v1/websocket') ? `ws://${location.host}/realtime?phone=${id}` : url, ...more);
      }
    };
    // The direct link can be cut: what goes in never comes out.
    const send = RTCDataChannel.prototype.send;
    window.direct = 0;
    RTCDataChannel.prototype.send = function (d) {
      if (!String(d).startsWith('{"t":"ping"')) window.direct++;
      if (!window.cut) send.call(this, d);
    };
    if (!direct) window.RTCPeerConnection.prototype.setRemoteDescription = () => Promise.reject(new Error('no way through'));
    // A hidden page draws no frames.
    const raf = window.requestAnimationFrame.bind(window);
    let hidden = false;
    const held = [];
    window.requestAnimationFrame = (f) => (hidden ? held.push(f) : raf(f));
    Object.defineProperty(document, 'hidden', { get: () => hidden, configurable: true });
    Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible'), configurable: true });
    window.hide = (on) => {
      hidden = on;
      document.dispatchEvent(new Event('visibilitychange'));
      if (!on) for (const f of held.splice(0)) raf(f);
    };
  }, { id, direct });
  /** Opens the game, for the first time or again. */
  me.open = async (join = '') => {
    const page = (me.page = await ctx.newPage());
    page.on('pageerror', (e) => errors.push(`${name}: ${String(e.stack || e).split('\n').slice(0, 4).join(' <- ')}`));
    await page.goto(join ? `${url}#join=${join}` : url);
    await page.waitForFunction(() => window.ui && !document.getElementById('boot'), null, { timeout: 60000 });
    me.cdp = await ctx.newCDPSession(page);
  };
  Object.assign(me, {
    /** The phone needs the memory for something else and closes the game without a word. */
    async kill() {
      const { page } = me;
      await page.goto('chrome://crash').catch(() => {});
      await page.close().catch(() => {});
    },
    tap: (id) => me.page.evaluate((id) => document.getElementById(id).click(), id),
    text: (id) => me.page.evaluate((id) => document.getElementById(id).textContent, id),
    /** The server hangs up on it. It may call again. */
    drop() {
      for (const s of [...me.sockets]) s.hangUp();
    },
    /** Another app is in front. With `freeze` the system stops the page altogether, as phones do after a while. */
    async hide(freeze = false) {
      await me.page.evaluate(() => window.hide(true));
      if (freeze) await me.cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
      me.frozen = freeze;
    },
    async show() {
      if (me.frozen) await me.cdp.send('Page.setWebLifecycleState', { state: 'active' });
      me.frozen = false;
      await me.page.evaluate(() => window.hide(false));
    },
    cut: (on = true) => me.page.evaluate((on) => (window.cut = on), on),
    look: () =>
      me.page.evaluate(() => {
        const g = window.game;
        const a = g.allies[0];
        return { state: g.state, wave: g.wave, net: g.net, z: g.zombies.filter((z) => !z.dead).length, hp: Math.round(g.p.hp), down: g.down, paused: g.hostPaused, allies: g.allies.length, ally: a && { x: Math.round(a.x), y: Math.round(a.y), away: a.away || !a.landed, down: a.down }, over: !document.getElementById('over').classList.contains('hidden'), at: [Math.round(g.p.x), Math.round(g.p.y)], guns: g.weapons.map((w) => w.def.id + w.level).join(), perks: [...g.perkCounts].join(' '), cash: Math.floor(g.cash) };
      }),
    until: (what, ms = 8000) => me.page.waitForFunction(what, null, { polling: 50, timeout: ms }).then(() => true, () => false),
  });
  await me.open(join);
  return me;
}

const inRoom = (n) => `document.querySelectorAll('#co-players li:not(.free)').length === ${n}`;

/** Two phones in one room. */
async function pair(opts = {}) {
  const [host, guest] = await Promise.all([phone('host', opts), phone('guest', opts)]);
  await host.tap('coop-btn');
  await host.tap('co-host');
  await host.until("/^[A-Z]{4}$/.test(document.getElementById('co-codeview').textContent)");
  const code = await host.text('co-codeview');
  const met = await enter(guest, code, host, 2);
  return { host, guest, code, met };
}

/** Types the code and joins. */
async function enter(guest, code, host, n) {
  await guest.tap('coop-btn');
  await guest.page.evaluate((code) => {
    document.getElementById('co-code').value = code;
    document.getElementById('co-join').click();
  }, code);
  return (await host.until(inRoom(n))) && (await guest.until(inRoom(n)));
}

/** Two phones in the middle of a fight that goes on by itself. */
async function fight(opts) {
  const two = await pair(opts);
  const { host, guest } = two;
  await host.tap('co-start');
  await Promise.all([host, guest].map((p) => p.until("window.game.state === 'playing' && window.game.zombies.length > 3", 30000)));
  await Promise.all([host, guest].map(steady));
  // The game starts over the server if need be. What the stories are about starts with a direct link.
  if (opts?.direct !== false) await Promise.all([host, guest].map((p) => p.until('window.direct > 3', 15000)));
  return two;
}
/** Nobody dies unless a story wants it, and the wave only ends when it is told to. */
const steady = (p) =>
  p.page.evaluate(() => {
    const g = window.game;
    const up = g.update;
    window.immortal = true;
    g.update = function (dt) {
      if (window.immortal && !this.down) this.p.hp = this.stats.maxHp;
      if (this.net === 'host' && !window.finish) this.toSpawn = Math.max(this.toSpawn, 12);
      return up.call(this, dt);
    };
  });
/** The host ends the wave. */
const clearWave = (host) =>
  host.page.evaluate(() => {
    const g = window.game;
    window.finish = true;
    g.toSpawn = g.addsLeft = 0;
    g.event = null;
    for (const z of [...g.zombies]) if (!z.dead) g.damageZombie(z, 1e9, 0, false, 0, true);
  });
/** Nobody on the field but these, [x, y, kind] around the friend, and the host is far away. They stand still and can't die. */
const stage = (host, spots) =>
  host.page.evaluate((spots) => {
    const g = window.game;
    window.finish = false;
    g.toSpawn = g.addsLeft = 0;
    g.spawnT = 1e9;
    g.event = null;
    g.nextUp = '';
    g.pickups = [];
    for (const z of g.zombies) z.dead = true;
    const a = g.allies[0];
    Object.assign(g.p, { x: a.x > 1200 ? a.x - 900 : a.x + 900, y: a.y });
    window.them = spots.map(([x, y, kind = 'walker']) => Object.assign(g.spawnZombie(kind, a.x + x, a.y + y), { speed: 0, hp: 1e6, maxHp: 1e6, elite: undefined }));
  }, spots);
/** From here on this phone's second thumb is on whoever is nearest. */
const aiming = (p) => p.page.evaluate(() => void setInterval(() => window.aimAt(window.nearest()), 20));
/** Everybody picks their perks and wants the next wave. */
const onward = (...phones) =>
  Promise.all(
    phones.map(async (p) => {
      for (let i = 0; i < 8 && (await p.until("!document.getElementById('perks').classList.contains('hidden')", 700)); i++) {
        await p.page.evaluate(() => document.querySelector('#perk-cards button').click());
        await wait(900);
      }
      await p.page.evaluate(() => (window.finish = false));
      await p.tap('next-wave');
    }),
  );
/** Do both see the same fight, and does it move? */
async function together(host, guest, friends = 1) {
  const a = await guest.look();
  await wait(900);
  const [h, g] = await Promise.all([host.look(), guest.look()]);
  // How long until the friend sees the enemies move, in seconds. A busy test machine may take a while.
  const moved = await guest.page.evaluate(async () => {
    const at = () => JSON.stringify(window.game.zombies.map((z) => [z.nx, z.ny]));
    const was = at();
    const t = performance.now();
    while (at() === was && performance.now() - t < 5000) await new Promise((ok) => setTimeout(ok, 50));
    return at() !== was && (performance.now() - t) / 1000;
  });
  if (process.env.LOG) console.log('   moves after', moved);
  // Two runs that have both ended are not together either.
  return { ok: !!h.net && !!g.net && h.state !== 'over' && h.state === g.state && h.wave === g.wave && Math.abs(h.z - g.z) < 8 && (moved || h.state !== 'playing') && h.allies === friends && g.allies === friends, h, g, before: a.state, moved };
}
const close = (...phones) => Promise.all(phones.map((p) => p.ctx.close()));

const stories = [
  // 1. The host makes a room and leaves for a chat app to send the code. The phone puts the game to sleep and the server
  // hangs up. The friend taps the link at once, before the host is back.
  async () => {
    const host = await phone('host');
    await host.tap('coop-btn');
    await host.tap('co-host');
    await host.until("/^[A-Z]{4}$/.test(document.getElementById('co-codeview').textContent)");
    const code = await host.text('co-codeview');
    await host.hide(true);
    await wait(500);
    host.drop();
    const guest = await phone('guest', { join: code });
    await guest.tap('co-join');
    await wait(9000);
    const told = await guest.text('co-msg');
    await host.show();
    const met = (await host.until(inRoom(2), 12000)) && (await guest.until(inRoom(2), 4000));
    check(met, 'the host was away to send the code: the friend gets in when they are back', { told, now: await guest.text('co-msg'), host: await host.text('co-msg') });
    check(/still|wait/i.test(told), 'and meanwhile the friend is told what is going on', told);
    await close(host, guest);
  },
  // 2. The server hangs up on both in the middle of a fight. They have a direct link, so nobody should notice.
  async () => {
    const { host, guest, met } = await fight();
    host.drop();
    guest.drop();
    await wait(1500);
    const t = await together(host, guest);
    check(met && t.ok, 'the server hangs up in the middle of a fight: it goes on', t);
    await close(host, guest);
  },
  // 3. The direct link dies without a word, right when the wave ends. The rest goes over the server.
  async () => {
    const { host, guest } = await fight();
    await Promise.all([host.cut(), guest.cut()]);
    await clearWave(host);
    const told = await guest.until("window.game.state === 'between'", 9000);
    check(told, 'the direct link dies as the wave ends: the friend still hears about it', await guest.look());
    await onward(host, guest);
    await host.until('window.game.wave === 2', 9000);
    await guest.until('window.game.wave === 2', 9000);
    await wait(1500);
    const t = await together(host, guest);
    check(t.ok && t.g.wave === 2, 'and the next wave runs over the server', t);
    await close(host, guest);
  },
  // 4. The host gets a call: the friend sees why nothing moves, and it goes on afterwards.
  async () => {
    const { host, guest } = await fight();
    await host.hide(true);
    await wait(4000);
    const g = await guest.look();
    check(g.paused && g.state !== 'over', 'the host gets a call: the friend sees that the game waits', g);
    await wait(12000);
    await host.show();
    await host.page.evaluate(() => window.game.state === 'paused' && document.getElementById('resume').click());
    await wait(2500);
    const t = await together(host, guest);
    check(t.ok && !t.g.paused, 'and 16 seconds later they play on', t);
    await close(host, guest);
  },
  // 5. The friend gets a call: the horde leaves them alone.
  async () => {
    const { host, guest } = await fight();
    await guest.page.evaluate(() => (window.immortal = false));
    await guest.hide(true);
    await wait(16000);
    const h = await host.look();
    check(h.allies === 1 && h.ally.away && !h.ally.down, 'the friend gets a call: they stay in the game, marked as away', h);
    await guest.show();
    const hp = (await guest.look()).hp;
    await guest.page.evaluate(() => {
      window.immortal = true;
      if (window.game.state === 'paused') document.getElementById('resume').click();
    });
    await wait(2500);
    const t = await together(host, guest);
    check(hp >= 95, 'nobody hurt them meanwhile', hp);
    check(t.ok && !t.h.ally.away, 'and 16 seconds later they play on', t);
    await close(host, guest);
  },
  // 6. The friend walks through a dead spot: no server, no direct link for 9 seconds, and the wave ends meanwhile.
  async () => {
    const { host, guest } = await fight();
    guest.offline = true;
    guest.drop();
    await Promise.all([host.cut(), guest.cut()]);
    await clearWave(host);
    await wait(9000);
    guest.offline = false;
    await Promise.all([host.cut(false), guest.cut(false)]);
    const back = await guest.until("window.game.state === 'between'", 12000);
    check(back, 'nine seconds without any network: the friend catches up with what happened', await guest.look());
    await close(host, guest);
  },
  // 7. No direct link at all, as between many mobile networks: everything goes over the server, which allows only so much.
  async () => {
    const { host, guest, met } = await fight({ direct: false });
    for (const p of [host, guest])
      await p.page.evaluate(() => {
        const g = window.game;
        g.weapons = [g.makeWeapon((window.minigun ??= { ...g.weapons[0].def, fireRate: 25, mag: 999 }))];
        g.wi = 0;
      });
    const from = Date.now();
    await wait(5000);
    const rate = (p) => p.said.filter((s) => s[0] >= from).length / ((Date.now() - from) / 1000);
    const size = (p) => Math.max(...p.said.filter((s) => s[0] >= from).map((s) => s[2]));
    const t = await together(host, guest);
    const seen = { host: Math.round(rate(host)), guest: Math.round(rate(guest)), kB: [size(host), size(guest)].map((b) => Math.round(b / 1000)) };
    check(met && t.ok, 'without any direct link the game runs over the server', t);
    check(seen.host < 16 && seen.guest < 16, `and stays far below what the server allows (${seen.host} and ${seen.guest} messages a second)`, seen);
    await close(host, guest);
  },
  // 8. The friend closes the game for good: the host plays on alone, after a moment in which it could have been a reload.
  async () => {
    const { host, guest } = await fight();
    const purse = () => guest.page.evaluate(async () => (({ totals: { runs }, brains }) => ({ runs, brains }))((await import('/src/meta.ts')).meta.data));
    const had = await purse();
    await guest.page.evaluate(() => (window.game.report.brains = 40));
    await wait(3500); // what you have is noted every three seconds
    await guest.page.goto('about:blank');
    const gone = await host.until('window.game.allies.length === 0', 30000);
    const h = await host.look();
    check(gone && h.state === 'playing', 'the friend closes the game for good: the host plays on', h);
    await guest.ctx.addInitScript(() => {
      const note = JSON.parse(localStorage.getItem('horde-squad') ?? 'null');
      if (note) localStorage.setItem('horde-squad', JSON.stringify({ ...note, at: note.at - 900000 }));
    });
    await guest.open();
    await wait(1500);
    const has = await purse();
    check(has.runs === had.runs + 1 && has.brains >= had.brains + 40, 'a quarter of an hour later there is no way back, but what they earned is theirs', { had, has });
    await guest.page.reload();
    await wait(4000);
    check((await purse()).runs === has.runs, 'once', await purse());
    await close(host, guest);
  },
  // 9. The friend's phone closes the game in the middle of a fight. They open it again.
  async () => {
    const { host, guest } = await fight();
    await clearWave(host);
    await Promise.all([host, guest].map((p) => p.until("window.game.state === 'between'")));
    await guest.page.evaluate(() => (window.game.cash = 777));
    await onward(host, guest);
    await guest.until("window.game.wave === 2 && window.game.state === 'playing'");
    const had = await guest.look();
    await guest.kill();
    await wait(4000);
    const h = await host.look();
    check(h.state === 'playing' && h.ally.away, "the friend's phone closes the game: the host plays on and knows that they are away", h);
    await guest.open();
    const shop = await guest.until("window.game.net === 'client' && !document.getElementById('shop').classList.contains('hidden')", 15000);
    const has = await guest.look();
    check(shop && has.guns === had.guns && has.perks === had.perks && has.cash >= 777, 'they open it again and are back with everything they had', { had, has, text: await guest.text('co-msg') });
    check((await guest.text('next-wave')) === 'JUMP IN', 'the wave is on, so the button says so', await guest.text('next-wave'));
    await steady(guest);
    await guest.tap('next-wave');
    await wait(2000);
    const t = await together(host, guest);
    check(t.ok && !t.h.ally.away && Math.hypot(t.g.at[0] - t.h.at[0], t.g.at[1] - t.h.at[1]) < 260, 'and jump in beside their friend', t);
    await close(host, guest);
  },
  // 10. The host's phone closes the game while they send the code. The friend knocks already.
  async () => {
    const host = await phone('host');
    await host.tap('coop-btn');
    await host.tap('co-host');
    await host.until("/^[A-Z]{4}$/.test(document.getElementById('co-codeview').textContent)");
    const code = await host.text('co-codeview');
    await host.hide();
    await host.kill();
    const guest = await phone('guest', { join: code });
    await guest.tap('co-join');
    await wait(1500);
    await host.open();
    const met = (await host.until(inRoom(2), 12000)) && (await guest.until(inRoom(2), 4000));
    check(met && (await host.text('co-codeview')) === code, "the host's phone closes the game while they send the code: same room, and the friend is in", { code, now: await host.text('co-codeview'), host: await host.text('co-msg'), guest: await guest.text('co-msg') });
    await close(host, guest);
  },
  // 11. The host's phone closes the game in the middle of wave 2: the run goes on from the break before it.
  async () => {
    const { host, guest } = await fight();
    await clearWave(host);
    await Promise.all([host, guest].map((p) => p.until("window.game.state === 'between'")));
    await Promise.all([host, guest].map((p, i) => p.page.evaluate((i) => (window.game.cash = 500 + i), i)));
    await onward(host, guest);
    await guest.until("window.game.wave === 2 && window.game.state === 'playing'");
    const [h0, g0] = await Promise.all([host.look(), guest.look()]);
    await host.kill();
    await wait(4000);
    const g = await guest.look();
    check(g.state === 'playing' && (await guest.page.evaluate(() => window.game.hostAway)), "the host's phone closes the game: the friend waits", g);
    await host.open();
    const shops = await Promise.all([host, guest].map((p) => p.until("window.game.net && window.game.state === 'between' && !document.getElementById('shop').classList.contains('hidden')", 20000)));
    const [h1, g1] = await Promise.all([host.look(), guest.look()]);
    check(shops.every(Boolean) && h1.wave === 1 && g1.wave === 1 && h1.guns === h0.guns && h1.perks === h0.perks && g1.guns === g0.guns && g1.perks === g0.perks && h1.cash >= 500, 'they open it again: both are in the break before that wave, with everything they had', { h0, h1, g0, g1, shops });
    await steady(host);
    await onward(host, guest);
    await Promise.all([host, guest].map((p) => p.until("window.game.wave === 2 && window.game.state === 'playing' && window.game.zombies.length > 3", 12000)));
    const t = await together(host, guest);
    check(t.ok && t.g.wave === 2, 'and play the wave again', t);
    await close(host, guest);
  },
  // 12. A third friend comes when the others are in wave 3 already.
  async () => {
    const { host, guest, code } = await fight();
    for (const n of [2, 3]) {
      await clearWave(host);
      await Promise.all([host, guest].map((p) => p.until("window.game.state === 'between'")));
      await onward(host, guest);
      await Promise.all([host, guest].map((p) => p.until(`window.game.wave === ${n} && window.game.state === 'playing'`)));
    }
    const late = await phone('late', { join: code });
    await late.tap('co-join');
    const picks = await late.until("window.game.net === 'client' && !document.getElementById('perks').classList.contains('hidden')", 15000);
    const l = await late.look();
    check(picks && l.wave === 2 && l.cash > 100, 'a friend comes late: they pick perks and get cash for the waves they missed', { l, text: await late.text('co-msg') });
    const h = await host.look();
    check(h.allies === 2 && h.state === 'playing', 'while the others play on', h);
    await steady(late);
    await onward(late);
    await wait(2500);
    const t = await together(host, late, 2);
    const g = await guest.look();
    check(t.ok && g.allies === 2 && g.state === 'playing' && g.wave === 3, 'and then they fight together, all three', { t, g });
    await close(host, guest, late);
  },
  // 13. The friend sees what a boss is up to, and what hit them, though only the host's phone runs the enemies.
  async () => {
    const { host, guest } = await fight();
    await guest.page.evaluate(() => {
      const g = window.game;
      const draw = g.drawBossWarnings;
      window.seen = {};
      g.drawBossWarnings = function () {
        draw.call(this);
        for (const z of this.zombies) for (const name in z.cues ?? {}) window.seen[name] = z.boss?.holes ?? [];
      };
    });
    for (const [kind, part, timer, cue] of [['brood', 'brood', 'spit', 'spit'], ['reaper', 'reap', 'orbs', 'souls'], ['boss', 'boss', 'summon', 'call']]) {
      await host.page.evaluate(({ kind, part, timer }) => {
        const g = window.game;
        for (const z of g.zombies) z.dead = true;
        const z = g.spawnZombie(kind, g.p.x + 260, g.p.y);
        z[part][timer] = 1.6;
      }, { kind, part, timer });
      const seen = await guest.until(`'${cue}' in window.seen`, 20000);
      check(seen, `the friend sees the ${kind}'s ${cue} coming`, await guest.page.evaluate(() => ({ seen: window.seen, z: window.game.zombies.map((z) => z.def.kind) })));
    }
    const holes = await guest.page.evaluate(() => window.seen.call ?? []);
    check(holes.length >= 3 && holes.every((h) => h.x > 0 && h.y > 0), 'and where the ones it calls climb out', holes);
    await host.page.evaluate(() => {
      const g = window.game;
      for (const z of g.zombies) z.dead = true;
      for (let i = 0; i < 6; i++) g.spawnZombie('walker', g.allies[0].x + 40 * Math.cos(i), g.allies[0].y + 40 * Math.sin(i));
    });
    const bitten = await guest.until("window.game.lastHitBy === 'walker' && window.game.zombies.some((z) => z.attackCd > 0)", 8000);
    check(bitten, 'a zombie bites them: they see it, and their phone knows who it was', await guest.page.evaluate(() => window.game.lastHitBy));
    await close(host, guest);
  },
  // 14. Surprises in the middle of a wave: the host's phone runs them, both see them, and both get what is in them.
  async () => {
    const { host, guest } = await fight();
    const start = (kind) =>
      host.page.evaluate((kind) => {
        const g = window.game;
        for (const z of g.zombies) if (z.role) z.dead = true;
        g.event = null;
        g.startEvent(kind);
      }, kind);
    const line = (p) => p.page.evaluate(() => window.game.event?.strip()?.title);
    const off = [];
    for (const kind of ['dark', 'nest', 'stampede', 'bounty', 'gold']) {
      await start(kind);
      const there = await guest.until(`window.game.event?.kind === '${kind}'`, 4000);
      await wait(700);
      const [h, g] = await Promise.all([line(host), line(guest)]);
      if (!there || !h || h !== g) off.push([kind, h, g]);
    }
    check(!off.length, 'the friend sees every surprise with the same line on top', off);
    // The bug is still out there, and the friend gets it.
    const before = (await guest.look()).cash;
    await host.page.evaluate(() => {
      const g = window.game;
      const bug = g.zombies.find((z) => z.role === 'gold');
      Object.assign(bug, { x: g.allies[0].x + 50, y: g.allies[0].y });
      g.damageZombie(bug, 1e9, 0, false, 0, true);
    });
    const jackpot = await guest.until("window.game.banner.text === 'JACKPOT!'", 3000);
    const rich = await guest.until(`window.game.cash > ${before + 40}`, 5000);
    check(jackpot && rich && (await guest.until('!window.game.event', 2000)), 'the golden bug bursts beside the friend: they get its coins', { before, after: await guest.look() });
    await start('supply');
    await guest.until("window.game.event?.phase === 'fall'", 6000);
    // The friend holds the ring, the host shoots from outside.
    for (const p of [host, guest])
      await p.page.evaluate(() => {
        const g = window.game;
        const side = g.net === 'host' ? 260 : -60;
        window.stand = setInterval(() => g.event?.at && Object.assign(g.p, { x: g.event.at.x + side, y: g.event.at.y }), 30);
      });
    const armed = await Promise.all([host, guest].map((p) => p.until("window.game.drop.borrowed && /HEAVY/.test(window.game.banner.sub)", 15000)));
    check(armed.every(Boolean), 'the friend holds the ground around the supply drop: both get a heavy gun', { armed, host: await host.look(), guest: await guest.look() });
    await Promise.all([host, guest].map((p) => p.page.evaluate(() => clearInterval(window.stand))));
    await host.until('!window.game.event', 5000);
    await clearWave(host);
    const [h, g] = await Promise.all([host, guest].map(async (p) => (await p.until("window.game.state === 'between'")) && !(await p.page.evaluate(() => !!window.game.drop.borrowed || !!window.game.event))));
    check(h && g, 'which goes back when the wave is over', { h, g });
    await close(host, guest);
  },
  // 15. A friend's perks do what the host's do, and what the squad earns together is everybody's.
  async () => {
    const { host, guest } = await fight();
    await aiming(guest);
    const take = (...ids) =>
      guest.page.evaluate(async (ids) => {
        const { PERKS } = await import('/src/data.ts');
        for (const id of ids) window.game.pickPerk(PERKS.find((p) => p.id === id));
      }, ids);
    const only = (...spots) => stage(host, spots);
    const fire = (on) => guest.page.evaluate((on) => Object.assign(window.game.weapons[window.game.wi], on ? { ammo: 999, reloadT: 0 } : { ammo: 0, reloadT: 999 }), on);
    const broken = [];
    const works = async (what, ms = 4000) => (await host.until(what, ms)) || broken.push(what);
    // Whoever knows a kind from the guide hits it harder, but only with their own shots.
    await fire(false);
    await only([130, 0]);
    await guest.until('window.game.zombies.length === 1');
    await guest.page.evaluate(async () => {
      const { goalsOf, guide } = await import('/src/guide.ts');
      const g = window.game;
      guide.add({ walker: goalsOf('walker')[2] }, { best: 0, badges: [] });
      g.edges = {};
      g.damageZombie(g.zombies[0], 1000, 0, false, 0, true);
    });
    await works('Math.abs(window.them[0].hp - (1e6 - 1100)) < 1');
    await host.page.evaluate(() => window.game.damageZombie(window.them[0], 1000, 0, false, 0, true));
    await works('Math.abs(window.them[0].hp - (1e6 - 2100)) < 1', 500);
    await fire(true);
    await only([130, 0]);
    await wait(800);
    if (await host.page.evaluate(() => window.them[0].slow > 0)) broken.push('slow without the perk');
    await take('frost');
    await works('window.them[0].slow > 0');
    await take('pyre');
    await only([110, 0], [150, 20]);
    await host.page.evaluate(() => (window.them[0].hp = 1));
    await works('window.them[0].dead && window.them[1].burn > 0');
    await fire(false);
    await take('blades', 'icehalo');
    await only([92, 0], [-92, 0]);
    await works('window.them.some((z) => z.frozenT > 0)');
    await works('window.game.allies[0].boons.blades === 1 && window.game.allies[0].boons.halo === 1');
    await only([92, 0], [160, 30]);
    await host.page.evaluate(() => (window.them[0].hp = 1));
    await works('window.them[0].dead && window.them[1].hp < 6e5 && window.them[1].frozenT > 0');
    await take('railstorm');
    await only([230, 0], [260, 60]);
    await fire(true);
    await works('window.game.bolts.length > 1 && window.them[1].hp < 1e6');
    await fire(false);
    await guest.page.evaluate(async () => {
      const { WEAPONS } = await import('/src/data.ts');
      const g = window.game;
      Object.assign(g.weapons[g.wi], { def: WEAPONS.find((w) => w.id === 'railgun') });
    });
    await take('ricochet');
    await only([230, 0], [230, 220]);
    await fire(true);
    // One slug is drawn for every shot of a friend, and one more where it bounces off.
    await works('window.game.beams.length > 1 && window.them[1].hp < 1e6');
    await fire(false);
    await take('blastdash');
    await only([60, 60]);
    await guest.until('window.game.zombies.length === 1');
    await guest.page.evaluate(() => window.game.dashBlast());
    await works('window.them[0].hp <= 1e6 - 30 && window.game.rings.length > 0', 1500);
    await take('greed', 'magnet', 'magnet');
    await works('window.game.allies[0].boons.pay >= 1.35');
    await host.page.evaluate(() => {
      const g = window.game;
      window.coin = { x: g.allies[0].x + 230, y: g.allies[0].y, vx: 0, vy: 0, kind: 'cash', value: 100, pulled: false };
      g.pickups = [window.coin];
      window.had = g.cash;
    });
    const had = (await guest.look()).cash;
    await works('window.coin.pulled && !window.game.pickups.includes(window.coin) && window.game.cash === window.had + 50');
    if (!(await guest.until(`window.game.cash >= ${had + 50}`, 2000))) broken.push('half of the coin');
    check(!broken.length, "every perk that reaches beyond the friend's own phone works, and coins are shared", broken);
    // A boss, and the crate it leaves.
    const was = await guest.page.evaluate(() => [window.game.report.bosses, window.game.loot.length]);
    await host.page.evaluate(() => {
      const g = window.game;
      g.damageZombie(g.spawnZombie('brood', g.p.x + 200, g.p.y), 1e9, 0, false, 0, true);
      g.pickups.push({ x: g.p.x, y: g.p.y, vx: 0, vy: 0, kind: 'crate', value: 1, pulled: true });
    });
    const paid = await guest.until(`window.game.report.bosses === ${was[0] + 1} && window.game.loot.length > ${was[1]}`, 5000);
    check(paid, 'the host brings down a boss: it counts for both, and there is something in the crate for both', { was, now: await guest.page.evaluate(() => [window.game.report.bosses, window.game.loot.length]) });
    await close(host, guest);
  },
  // 16. Kills nobody pulls a trigger for: whoever started the fire gets them, on both phones.
  async () => {
    const { host, guest } = await fight();
    const broken = [];
    const count = (page) => page.evaluate(() => [window.game.kills, window.game.report.barrelKills, window.game.report.turned]);
    /** What the friend does, and what it brings them. The host gets nothing for it. */
    const theirs = async (what, spots, act, got, ms = 6000) => {
      await stage(host, spots);
      await guest.until(`window.game.zombies.length === ${spots.length}`);
      const was = await Promise.all([count(host.page), count(guest.page)]);
      await act();
      const i = got === 'kill' ? 0 : got === 'barrel' ? 1 : 2;
      const done = await guest.until(`[window.game.kills, window.game.report.barrelKills, window.game.report.turned][${i}] > ${was[1][i]}`, ms);
      const now = await count(host.page);
      if (!done || now.join() !== was[0].join()) broken.push([what, was, now, await count(guest.page)]);
    };
    const gun = (id) =>
      guest.page.evaluate(async (id) => {
        const { WEAPONS } = await import('/src/data.ts');
        const g = window.game;
        const def = WEAPONS.find((w) => w.id === id);
        g.weapons = [{ ...g.weapons[0], def, ammo: id ? def.mag : 0, reloadT: 0 }];
        g.wi = 0;
      }, id);
    const rest = () => guest.page.evaluate(() => Object.assign(window.game.weapons[window.game.wi], { ammo: 0, reloadT: 999 }));
    // An empty gun, whatever the thumb does.
    await rest();
    await aiming(guest);
    const weak = (n) => host.page.evaluate((n) => window.them.forEach((z) => (z.hp = n)), n);
    await theirs('fire', [[130, 0]], async () => {
      await gun('flamer');
      if (!(await host.until('window.them[0].burn > 1'))) broken.push('nothing burns');
      await rest();
      await wait(700);
      await weak(3);
    }, 'kill');
    await theirs('a barrel', [], async () => {
      await host.page.evaluate(() => {
        const g = window.game;
        const b = g.barrels.find((b) => !b.dead && !b.big);
        window.them = [Object.assign(g.spawnZombie('walker', b.x + 50, b.y), { speed: 0, hp: 5, elite: undefined })];
        window.barrel = g.barrels.indexOf(b);
      });
      const i = await host.page.evaluate(() => window.barrel);
      await guest.page.evaluate((i) => {
        const g = window.game;
        const boom = g.explodeFx;
        g.explodeFx = (...a) => ((window.booms = (window.booms ?? 0) + 1), boom.apply(g, a));
        g.hurtBarrel(g.barrels[i], 999, g.barrels[i].x, g.barrels[i].y);
      }, i);
      if (!(await guest.until('window.booms > 0', 2000))) broken.push('the friend never sees the barrel go up');
    }, 'barrel');
    await theirs('a turret', [[190, 0]], async () => {
      await weak(20);
      await guest.page.evaluate(() => ((window.game.kit = ['turret']), window.game.deploy()));
    }, 'kill');
    await theirs('the Mind Ray', [[130, 0], [220, 40]], async () => gun('mindray'), 'turned');
    check(!broken.length, 'fire, barrels, turrets and the Mind Ray of a friend count for the friend', broken);
    // The riot shield: enough shots and it breaks, whoever fires them.
    await rest();
    await stage(host, [[150, 0, 'shield']]);
    await host.page.evaluate(() => Object.assign(window.them[0], { guard: 40, face: Math.PI }));
    await guest.until('window.game.zombies.length === 1 && window.game.zombies[0].guard === 1');
    await gun('rifle');
    const cracked = (await host.until('window.them[0].guard === 0', 6000)) && (await guest.until('window.game.zombies[0]?.guard === 0', 3000));
    check(cracked, 'a friend can shoot a riot shield to pieces');
    // What the host blows up dies like that on the friend's phone too.
    await rest();
    await stage(host, [[150, 0]]);
    await guest.until(`window.game.zombies.some((z) => z.id === ${await host.page.evaluate(() => window.them[0].id)})`);
    await guest.page.evaluate(() => {
      const g = window.game;
      const last = g.deathFx;
      g.deathFx = (z, a) => (window.end = [z.how, a]) && last.call(g, z, a);
    });
    await host.page.evaluate(() => {
      const z = window.them[0];
      z.hp = 5;
      window.game.explode(z.x - 30, z.y - 30, 50, 90, 0);
    });
    await guest.until('window.end', 3000);
    const end = await guest.page.evaluate(() => window.end);
    check(end?.[0] === 'blast' && Math.abs(end[1] - Math.PI / 4) < 0.05, "a zombie dies on the friend's phone the way it died on the host's", end);
    await close(host, guest);
  },

  // 17. The game on the home screen gets every link to it, also when it is open. A thumb lands on the invite in the chat
  // once more, the host's and the friend's. Then somebody taps it whose game is open in a menu.
  async () => {
    const { host, guest, code } = await pair();
    const follow = async (me) => {
      // Whoever has touched the screen has steps on the history, for the phone's back button.
      await me.page.touchscreen.tap(370, 5);
      await me.until('history.state?.back === 5', 2000);
      await me.page.goto(`${url}#join=${code}`);
      await wait(900);
    };
    await follow(host);
    await follow(guest);
    const now = await Promise.all([host, guest].map((p) => p.page.evaluate(inRoom(2)).catch(() => 'loading')));
    check(now.every((x) => x === true) && (await host.text('co-codeview')) === code, 'a thumb lands on the invite in the chat again: nobody leaves the room', now);
    const third = await phone('third');
    await follow(third);
    await third.until(`window.ui && document.getElementById('co-code').value === '${code}' && !document.getElementById('coop').classList.contains('hidden')`, 20000);
    await third.tap('co-join');
    check((await host.until(inRoom(3))) && (await third.until(inRoom(3))), 'and somebody whose game was open already gets in with it', await third.text('co-msg'));
    await close(host, guest, third);
  },
];

const list = stories.map((s, i) => [i + 1, s]).filter(([n]) => !ONLY || ONLY.includes(n));
// Two at a time: each one is two phones.
await Promise.all(
  [0, 1].map(async () => {
    while (list.length) {
      const [n, story] = list.shift();
      await story().catch((e) => check(false, `story ${n}: ${String(e.message || e).split('\n')[0]}`));
    }
  }),
);
check(!errors.length, 'no errors', errors.slice(0, 3));
console.log(bad ? 'LINK FAILED' : 'LINK PASSED');
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
