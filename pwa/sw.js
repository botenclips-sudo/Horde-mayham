/**
 * Keeps the game on the phone, so it starts at once the second time and works without internet.
 *
 * FILES is filled in by the build (see vite.config.ts). A file's name changes whenever its content does,
 * so a kept copy is never out of date; only the page itself is asked for again on every visit.
 */
const FILES = new Set(__FILES__);
const CACHE = 'horde-mayhem-2';
const ROOT = new URL('./', self.location).href;

/** Path inside the game, or null for other sites (leaderboard, co-op, stats): those are left alone. */
const nameOf = (url) => (url.startsWith(ROOT) ? url.slice(ROOT.length).split(/[?#]/)[0] : null);

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  const tidy = async () => {
    // Other games on the same address keep their own caches.
    for (const k of await caches.keys()) if (k.startsWith('horde-mayhem') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  };
  e.waitUntil(tidy());
});

self.addEventListener('fetch', (e) => {
  const name = nameOf(e.request.url);
  if (e.request.method !== 'GET' || name === null) return;
  e.respondWith(FILES.has(name) ? kept(e.request.url) : fresh(e.request));
});

async function kept(url) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(url);
  if (hit) return hit;
  const res = await fetch(url);
  if (res.status === 200) await cache.put(url, res.clone()).catch(() => {});
  return res;
}

/** From the network, or the last copy when that fails or takes too long. */
async function fresh(req) {
  const cache = await caches.open(CACHE);
  const key = req.mode === 'navigate' ? ROOT : req.url;
  const late = new Promise((_, no) => setTimeout(no, 4000));
  try {
    const res = await Promise.race([fetch(req), late]);
    if (res.status === 200) await cache.put(key, res.clone()).catch(() => {});
    else return (await cache.match(key)) ?? res;
    return res;
  } catch {
    return (await cache.match(key)) ?? fetch(req);
  }
}

/** The page is up and idle: fetch the maps and enemies it hasn't needed yet, then drop what older versions left. */
let keeping = null;
self.addEventListener('message', (e) => {
  if (e.data?.keep && FILES.has(nameOf(e.data.keep))) e.waitUntil((keeping ??= keepAll().finally(() => (keeping = null))));
});

async function keepAll() {
  const cache = await caches.open(CACHE);
  for (const f of FILES) {
    if (await cache.match(ROOT + f)) continue;
    const res = await fetch(ROOT + f).catch(() => null);
    if (res?.status !== 200) return;
    await cache.put(ROOT + f, res);
  }
  for (const r of await cache.keys()) {
    const name = nameOf(r.url);
    if (name?.startsWith('assets/') && !FILES.has(name)) await cache.delete(r);
  }
}
