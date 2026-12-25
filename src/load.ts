/**
 * Every picture and sound file loads through here, in the order the player needs it. The loading screens ask
 * here how far along a group is.
 */

/** The title shows it. */
export const TITLE = 0;
/** No run starts without it. */
export const RUN = 1;
/** The first fight uses it, but can start without it: the sounds, the rarer effects. */
export const FIGHT = 2;
/** Within the first minute: the music, the perk cards. */
export const SOON = 3;
export const LATER = 4;
export type Stage = 0 | 1 | 2 | 3 | 4;

/** How many load side by side: the later ones stay out of the way. */
const LANES = [8, 6, 3, 2, 2];
const TRIES = 3;

interface Job {
  stage: number;
  /** Fetches it, and says whether that worked. */
  go: () => Promise<boolean>;
  img?: HTMLImageElement;
  state: 'waiting' | 'loading' | 'done' | 'failed';
  tries: number;
  then: (() => void)[];
}

const jobs = new Map<string, Job>();
const watchers = new Set<() => void>();
let busy = 0;
let due = false;

/** Asks for a picture. `then` runs later, once it can be drawn; if it never arrives, it never runs. */
export function picture(url: string, stage: Stage, then?: () => void): HTMLImageElement {
  const j: Job = inTurn(url, stage, () => arrival(j, url));
  const img = (j.img ??= new Image());
  if (then) {
    if (j.state === 'done') queueMicrotask(then);
    else j.then.push(then);
  }
  return img;
}

const arrival = (j: Job, url: string) =>
  new Promise<boolean>((ok) => {
    const img = j.img!;
    img.onload = async () => {
      // Decoding here keeps the first draw from hitching a frame.
      if (j.stage < LATER) await img.decode().catch(() => {});
      ok(true);
    };
    img.onerror = () => ok(false);
    img.src = url;
  });

/** Puts anything else into the same line, such as the sounds. Asked for again with an earlier stage, it moves up. */
export function inTurn(name: string, stage: Stage, go: () => Promise<boolean>): Job {
  let j = jobs.get(name);
  if (!j) jobs.set(name, (j = { stage, go, state: 'waiting', tries: 0, then: [] }));
  if (stage < j.stage) j.stage = stage;
  // Waits until every module has asked, so the title's pictures really go first.
  if (!due) {
    due = true;
    queueMicrotask(pump);
  }
  return j;
}

/** Is this picture in already? */
export const loaded = (url: string) => jobs.get(url)?.state === 'done';

/** Lets go of a picture nobody needs for now. Asked for again it comes out of the browser's own store. */
export function release(url: string) {
  if (jobs.get(url)?.state === 'done') jobs.delete(url);
}

/** Starts what comes next. A stage only begins once the one before it is in: a slow phone connection has no room for both. */
function pump() {
  due = false;
  const open = [...jobs.values()].filter((j) => j.state === 'waiting' || j.state === 'loading');
  const now = Math.min(...open.map((j) => j.stage));
  for (const j of open) {
    if (busy >= LANES[now]) return;
    if (j.stage === now && j.state === 'waiting') void start(j);
  }
}

async function start(j: Job) {
  busy++;
  j.state = 'loading';
  j.tries++;
  const ok = await j.go().catch(() => false);
  if (!ok && j.tries < TRIES) await new Promise((again) => setTimeout(again, 900 * j.tries));
  j.state = ok ? 'done' : j.tries < TRIES ? 'waiting' : 'failed';
  busy--;
  if (ok) for (const f of j.then.splice(0)) f();
  for (const w of watchers) w();
  pump();
}

/** How much of a group is in, 0 to 1. Pictures that can't be loaded count as in, so nobody waits for them. */
export function share(urls: string[]): number {
  if (!urls.length) return 1;
  let n = 0;
  for (const u of urls) {
    const s = jobs.get(u)?.state;
    if (s === 'done' || s === 'failed') n++;
  }
  return n / urls.length;
}

/** Puts a group first in line and waits for it, but never longer than `limit` ms. `step` hears how far it is. */
export function fetchAll(urls: string[], limit: number, step?: (share: number) => void): Promise<void> {
  for (const u of urls) picture(u, TITLE);
  return new Promise((ok) => {
    const end = () => {
      clearTimeout(timer);
      watchers.delete(look);
      ok();
    };
    const look = () => {
      const s = share(urls);
      step?.(s);
      if (s === 1) end();
    };
    const timer = setTimeout(end, limit);
    watchers.add(look);
    look();
  });
}
