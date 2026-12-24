/** The pictures the wave events bring along (art/events), drawn around the canvas origin. */
import eventsUrl from '../assets/events.webp?url';
import { EVENT_ART } from '../eventAtlas';
import { LATER, picture, RUN } from '../load';
import type { Ctx } from './event';

export type Piece = keyof typeof EVENT_ART;

let ready = false;
// The first event is in wave 3: the start of a run doesn't have to wait for this.
const img = picture(eventsUrl, LATER, () => (ready = true));

/** One is on its way: this can't wait any longer. */
export const loadPieces = () => void picture(eventsUrl, RUN);

/** `size`: 1 for the pod and its chute, the radius in world units for the nest. */
export function drawPiece(c: Ctx, name: Piece, size = 1) {
  const [x, y, w, h, dx, dy, dw, dh] = EVENT_ART[name];
  if (ready) return c.drawImage(img, x, y, w, h, dx * size, dy * size, dw * size, dh * size);
  // Not in yet: a plain lump, so nothing that matters is ever invisible.
  if (name === 'chute' || name === 'nest_glow') return;
  c.fillStyle = name === 'nest' ? '#7a3440' : '#4a5a34';
  c.fillRect((dx + dw * 0.2) * size, (dy + dh * 0.2) * size, dw * 0.6 * size, dh * 0.6 * size);
}
