/** One sound file with many sounds in it, and where its opening click is: browsers put different bits of silence in front of an mp3. */
export interface Reel {
  buf: AudioBuffer;
  zero: number;
}

/** Enough for everything a phone can play, in a third less memory than the usual 48000. */
const RATE = 32000;

/** Fetches and unpacks a sound file that starts with a click. */
export async function openReel(url: string): Promise<Reel> {
  const Ctx = window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const data = url.startsWith('data:') ? Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer : await (await fetch(url)).arrayBuffer();
  const buf = await new Ctx(1, 1, RATE).decodeAudioData(data);
  const d = buf.getChannelData(0);
  let at = 0;
  while (at < d.length && Math.abs(d[at]) < 0.25) at++;
  return { buf, zero: at / buf.sampleRate };
}
