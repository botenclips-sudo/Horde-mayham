/**
 * Player analytics: who plays, for how long, and where they quit.
 *
 * Backend: GameAnalytics (free, game-specific dashboards for retention, funnels and progression).
 * The SDK is only downloaded when keys are set in analyticsConfig.ts, analytics is on in Settings,
 * and this is a real (non-dev) build, so without keys the whole module is a cheap no-op.
 *
 * Event names follow GameAnalytics rules: design ids are up to 5 parts joined by ':', each part
 * 1-64 chars of letters, digits, space and - _ . ( ) ! ?  — clean() enforces that.
 *
 * Dev builds keep every event in window.analyticsLog (even with no keys) so tests can check them.
 */
import { BUILT } from './version';
import { GA_GAME_KEY, GA_SECRET_KEY } from './analyticsConfig';
import { settings } from './settings';

// The browser ESM build only exports the namespace (its named GameAnalytics export is missing despite the types).
type GA = typeof import('gameanalytics').gameanalytics.GameAnalytics;
type Ev = { t: 'design'; id: string; v?: number } | { t: 'prog'; s: 'start' | 'complete' | 'fail'; p: [string, string, string]; score?: number } | { t: 'error'; msg: string };

const DEV = import.meta.env.DEV;
const params = new URLSearchParams(location.search);
/** ?analytics forces it on in a dev build (with keys); ?noanalytics turns it off anywhere. */
const forced = params.has('analytics');
const blocked = params.has('noanalytics');

export const analyticsLog: Ev[] = [];
if (DEV) (window as unknown as { analyticsLog: Ev[] }).analyticsLog = analyticsLog;

let ga: GA | null = null;
let sdk: typeof import('gameanalytics') | null = null;
let loading = false;
let queue: Ev[] = [];
let started = false;

/** Would events be sent from here (keys set, not a dev build, player hasn't opted out)? */
export function analyticsActive() {
  return !!GA_GAME_KEY && !!GA_SECRET_KEY && settings.analytics && !blocked && (!DEV || forced);
}

const clean = (s: string) => s.replace(/[^A-Za-z0-9 \-_.()!?]/g, '_').slice(0, 64) || '_';
const id = (...parts: (string | number)[]) => parts.slice(0, 5).map((p) => clean(String(p))).join(':');
/** Wave 7 -> "wave007": sorts properly in the GameAnalytics progression lists. */
export const waveTag = (w: number) => `wave${String(Math.max(0, Math.min(999, Math.floor(w)))).padStart(3, '0')}`;

function send(e: Ev) {
  if (!ga) return;
  const { gameanalytics } = sdk!;
  if (e.t === 'design') {
    if (e.v === undefined) ga.addDesignEvent(e.id);
    else ga.addDesignEvent(e.id, e.v);
  } else if (e.t === 'prog') {
    const S = gameanalytics.EGAProgressionStatus;
    const status = e.s === 'start' ? S.Start : e.s === 'complete' ? S.Complete : S.Fail;
    if (e.score === undefined) ga.addProgressionEvent(status, ...e.p);
    else ga.addProgressionEvent(status, e.p[0], e.p[1], e.p[2], Math.round(e.score));
  } else {
    ga.addErrorEvent(gameanalytics.EGAErrorSeverity.Error, e.msg.slice(0, 8000));
  }
}

function push(e: Ev) {
  if (DEV) {
    analyticsLog.push(e);
    if (analyticsLog.length > 2000) analyticsLog.shift();
  }
  if (!analyticsActive()) return;
  if (ga) send(e);
  else {
    if (queue.length < 300) queue.push(e);
    load();
  }
}

function load() {
  if (loading || ga) return;
  loading = true;
  import('gameanalytics')
    .then((m) => {
      sdk = m;
      const G = m.gameanalytics.GameAnalytics;
      G.setEnabledInfoLog(params.has('gadebug'));
      G.setEnabledVerboseLog(params.has('gadebug'));
      G.configureBuild(BUILD);
      G.initialize(GA_GAME_KEY, GA_SECRET_KEY);
      // Dev builds (only with ?analytics): send every second so tests and debugging don't wait 8s.
      if (DEV) G.setEventProcessInterval(1);
      ga = G;
      const q = queue;
      queue = [];
      for (const e of q) send(e);
    })
    .catch((e) => {
      if (DEV) console.warn('analytics off:', e);
      // Blocked (ad blocker, offline, artifact sandbox): stay silent, the game doesn't care.
      queue = [];
    });
}

/** Game build label shown in the dashboard, so numbers from different versions can be told apart. */
const BUILD = `web ${BUILT || import.meta.env.MODE}`;

/** A one-off thing happened (menu tap, perk pick, purchase...). `value` is an optional number. */
export function track(...parts: (string | number)[]) {
  push({ t: 'design', id: id(...parts) });
}
export function trackValue(value: number, ...parts: (string | number)[]) {
  push({ t: 'design', id: id(...parts), v: Number.isFinite(value) ? Math.round(value * 100) / 100 : 0 });
}

/** Level-style funnel: mode > map > wave. Start when a wave starts, complete when cleared, fail on death. */
export function progress(s: 'start' | 'complete' | 'fail', mode: string, map: string, wave: number, score?: number) {
  push({ t: 'prog', s, p: [clean(mode), clean(map), waveTag(wave)], score });
}

// ------------------------------------------------------------------ session-level tracking

const FIRST_KEY = 'horde-analytics-first';
let bootAt = performance.now();
let firstSession = false;

/** Call once at boot. Sends app open, first-visit, and wires session pause/resume and crash reports. */
export function initAnalytics() {
  if (started) return;
  started = true;
  bootAt = performance.now();
  try {
    firstSession = !localStorage.getItem(FIRST_KEY);
    if (firstSession) localStorage.setItem(FIRST_KEY, String(Date.now()));
  } catch {
    /* storage blocked */
  }
  track('app', 'open', touch() ? 'touch' : 'mouse');
  if (firstSession) track('ftue', '00 first open');

  // Phones rarely fire beforeunload: close/reopen the session when the tab is hidden/shown,
  // so session length and retention aren't inflated by a tab left open in the background.
  document.addEventListener('visibilitychange', () => {
    if (!ga || !analyticsActive()) return;
    if (document.hidden) ga.onStop();
    else ga.onResume();
  });

  // Crashes: the first few per session, so a bug on some phone shows up in the dashboard.
  let errors = 0;
  const report = (msg: string) => {
    if (errors++ < 5) push({ t: 'error', msg });
  };
  window.addEventListener('error', (e) => report(`${e.message} @ ${String(e.filename).split('/').pop()}:${e.lineno}`));
  window.addEventListener('unhandledrejection', (e) => report(`promise: ${String((e.reason as Error)?.message ?? e.reason)}`));
}

const touch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

/** First-time-user funnel step (only sent during the very first session on this device). */
export function ftue(step: string) {
  if (firstSession) trackValue(Math.round((performance.now() - bootAt) / 1000), 'ftue', step);
}

/** Seconds since the page opened. */
export const sessionSeconds = () => Math.round((performance.now() - bootAt) / 1000);
