/**
 * What you put down, throw and fire (turret, sandbags, mines, grenades, drones, rockets), rendered from
 * straight above in Blender (art/tools). Everything is drawn around the canvas origin, facing right, in
 * world units.
 */
import toolsUrl from './assets/tools.webp?url';
import { picture, RUN } from './load';
import { TOOLS } from './toolAtlas';

export type Tool = keyof typeof TOOLS;

export const toolSheet = toolsUrl;
let ready = false;
const img = picture(toolsUrl, RUN, () => (ready = true));

export function drawTool(c: CanvasRenderingContext2D, name: Tool, scale = 1) {
  const [x, y, w, h, dx, dy, dw, dh] = TOOLS[name].s;
  if (ready) return c.drawImage(img, x, y, w, h, dx * scale, dy * scale, dw * scale, dh * scale);
  // Not in yet: a plain dark lump, so nothing that matters is ever invisible.
  c.fillStyle = '#5a626c';
  c.fillRect((dx + dw * 0.15) * scale, (dy + dh * 0.15) * scale, dw * 0.7 * scale, dh * 0.7 * scale);
}

/** The soft shadow a thing throws. Move the canvas to where it falls first. */
export function drawToolShadow(c: CanvasRenderingContext2D, name: Tool, scale = 1) {
  if (!ready) return;
  const [x, y, w, h, dx, dy, dw, dh] = TOOLS[name].h;
  c.drawImage(img, x, y, w, h, dx * scale, dy * scale, dw * scale, dh * scale);
}

let field: HTMLCanvasElement | null = null;
/** The healing station's reach, 512 px across: a thin mint ring with plus signs along it. Never a filled green disc: that is poison. */
export function healField(): HTMLCanvasElement {
  if (field) return field;
  field = document.createElement('canvas');
  field.width = field.height = 512;
  const c = field.getContext('2d')!;
  const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, 'rgba(120,255,200,0.10)');
  g.addColorStop(0.6, 'rgba(120,255,200,0.03)');
  g.addColorStop(0.965, 'rgba(120,255,200,0.24)');
  g.addColorStop(0.972, 'rgba(190,255,225,0.95)');
  g.addColorStop(0.986, 'rgba(190,255,225,0.95)');
  g.addColorStop(0.994, 'rgba(120,255,200,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = 'rgba(190,255,225,0.9)';
  c.translate(256, 256);
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.fillRect(210, -11, 8, 22);
    c.fillRect(203, -4, 22, 8);
  }
  return field;
}
