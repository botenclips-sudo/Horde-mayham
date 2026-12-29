/**
 * What older browsers don't know yet. Must be the first thing main.ts loads.
 * iPhones up to the 7 stop at iOS 15, and some Android phones are never updated.
 */

/** Since Safari 16 and Chrome 99. All corners the same, or top left, top right, bottom right, bottom left. */
CanvasRenderingContext2D.prototype.roundRect ??= function (x: number, y: number, w: number, h: number, radii?: number | DOMPointInit | (number | DOMPointInit)[]) {
  const most = Math.min(w, h) / 2;
  const all = [radii ?? 0].flat().map((r) => Math.min(Number(r), most));
  const [a, b = a, c = a, d = b] = all;
  this.moveTo(x + a, y);
  this.arcTo(x + w, y, x + w, y + h, b);
  this.arcTo(x + w, y + h, x, y + h, c);
  this.arcTo(x, y + h, x, y, d);
  this.arcTo(x, y, x + w, y, a);
  this.closePath();
};

/** Since Safari 16 and Chrome 103. */
AbortSignal.timeout ??= (ms: number) => {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
};
