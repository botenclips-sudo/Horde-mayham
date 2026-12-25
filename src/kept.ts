/**
 * What the game keeps in the browser. It can be open twice on one phone, as the app on the home screen and in an old
 * tab. Both read the same things and go on with a copy in memory, so whoever writes without having looked wipes out
 * what the other one has saved since.
 */
const things: { key: string; last: string | null; read: (raw: unknown) => void }[] = [];

/** `read` takes over what is kept under this key: right now, and whenever another copy of the game has written it. Returns the way to write it. */
export function kept(key: string, read: (raw: unknown) => void) {
  const thing = { key, last: null as string | null, read };
  things.push(thing);
  look(thing);
  return (value: unknown) => {
    const text = JSON.stringify(value);
    try {
      localStorage.setItem(key, text);
      thing.last = text;
    } catch {
      /* storage blocked or full: it lasts for this visit */
    }
  };
}

function look(t: (typeof things)[number]) {
  try {
    const now = localStorage.getItem(t.key);
    if (now === null || now === t.last) return false;
    t.last = now;
    t.read(JSON.parse(now));
    return true;
  } catch {
    return false; // storage blocked, or not ours
  }
}

/** Takes over what another copy of the game has saved since. True: there was something. */
export const readNews = () => things.map(look).includes(true);
