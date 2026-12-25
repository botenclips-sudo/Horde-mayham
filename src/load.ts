/**
 * Every picture loads through here, in the order the player needs it: first what the title shows, then
 * what a run starts with, then the rest. The loading screens ask here how far along a group is.
 */

/** When a picture is needed. */
export const TITLE = 0;
export const RUN = 1;
export const LATER = 2;
export type Stage = 0 | 1 | 2;

/** How many load side by side: the later ones stay out of the way. */
const LANES = [8, 6, 2];
const TRIES = 3;

interface Job {
  url: string;
  stage: number;
  img: HTMLImageElement;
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
  let j = jobs.get(url);
  if (!j) jobs.set(url, (j = { url, stage, img: new Image(), state: 'waiting', tries: 0, then: [] }));
  if (stage < j.stage) j.stage = stage;
  if (then) {
    if (j.state === 'done') queueMicrotask(then);
    else j.then.push(then);
  }
  // Waits until every module has asked, so the title's pictures really go first.
  if (!due) {
    due = true;
    queueMicrotask(pump);
  }
  return j.img;
}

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
    if (j.stage === now && j.state === 'waiting') start(j);
  }
}

function start(j: Job) {
  busy++;
  j.state = 'loading';
  j.tries++;
  const settle = (state: Job['state']) => {
    j.state = state;
    busy--;
    if (state === 'done') for (const f of j.then.splice(0)) f();
    for (const w of watchers) w();
    pump();
  };
  j.img.onload = async () => {
    // Decoding here keeps the first draw from hitching a frame.
    if (j.stage < LATER) await j.img.decode().catch(() => {});
    settle('done');
  };
  j.img.onerror = () => {
    if (j.tries >= TRIES) return settle('failed');
    setTimeout(() => settle('waiting'), 900 * j.tries);
  };
  j.img.src = j.url;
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
