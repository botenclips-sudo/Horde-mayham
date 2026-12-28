/** Text made safe to put into HTML: names and other things players typed. */
export const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/** "KEEP AWAY. THEY BITE" as it is written in a line of small text. */
export const sentence = (shout: string) => shout.toLowerCase().replace(/(^|[.!?] )[a-z]/g, (m) => m.toUpperCase());

/** Number tiles in a row (.num-tiles in tactical.css): symbol, number, what it is. */
export const numTiles = (list: [string, string | number, string][]) =>
  `<div class="num-tiles" style="--n:${list.length}">${list.map(([icon, v, label]) => `<span style="--long:${Math.max(0, String(v).length - 4)}">${icon}<b>${v}</b><i>${label}</i></span>`).join('')}</div>`;
