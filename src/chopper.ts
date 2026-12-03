/**
 * Top-down transport chopper for the Hot Drop opening (and anything else that wants one).
 * Pure canvas painting in world units: the nose points along +x before `angle` is applied.
 */

/** Ground shadow, drawn under the world's walls so it reads as far below the aircraft. */
export function drawChopperShadow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, alt: number, alpha = 1) {
  ctx.save();
  // Light comes from the top left, so the shadow falls down and to the right; higher = further and softer.
  ctx.translate(x + 30 + alt * 70, y + 40 + alt * 90);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha * (0.42 - alt * 0.18);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-110, -5, 70, 10);
  ctx.globalAlpha = alpha * (0.2 - alt * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, 112, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * The aircraft itself. `scale` > 1 makes it look closer to the camera; `clock` spins the rotors.
 * `door` (0..1) slides the side door open for the rope.
 */
export function drawChopper(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, scale: number, clock: number, door = 1, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // Tail boom and fin
  ctx.fillStyle = '#2f3a2a';
  ctx.beginPath();
  ctx.moveTo(-30, -9);
  ctx.lineTo(-118, -4);
  ctx.lineTo(-118, 4);
  ctx.lineTo(-30, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3c4a34';
  ctx.fillRect(-124, -15, 14, 30);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(-122, -15, 4, 30);
  // Tail rotor blur
  ctx.fillStyle = 'rgba(30,30,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(-117, 20, 13, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  const tr = clock * 70;
  ctx.beginPath();
  ctx.moveTo(-117 + Math.cos(tr) * 13, 20);
  ctx.lineTo(-117 - Math.cos(tr) * 13, 20);
  ctx.stroke();

  // Skids
  ctx.strokeStyle = '#1a1d18';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-36, s * 30);
    ctx.lineTo(44, s * 30);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, s * 22);
    ctx.lineTo(-18, s * 30);
    ctx.moveTo(22, s * 22);
    ctx.lineTo(22, s * 30);
    ctx.stroke();
    ctx.lineWidth = 4;
  }

  // Fuselage
  const body = ctx.createLinearGradient(0, -26, 0, 26);
  body.addColorStop(0, '#6c7c58');
  body.addColorStop(0.45, '#4d5c3e');
  body.addColorStop(1, '#2c3624');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(56, 0);
  ctx.bezierCurveTo(56, -20, 36, -25, 14, -25);
  ctx.lineTo(-30, -23);
  ctx.bezierCurveTo(-46, -22, -50, -12, -50, 0);
  ctx.bezierCurveTo(-50, 12, -46, 22, -30, 23);
  ctx.lineTo(14, 25);
  ctx.bezierCurveTo(36, 25, 56, 20, 56, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Panel lines
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  for (const px of [-28, -6, 16]) {
    ctx.beginPath();
    ctx.moveTo(px, -23);
    ctx.lineTo(px, 23);
    ctx.stroke();
  }
  // Open side door: a dark slot with the crew bay inside
  const dw = 26 * door;
  ctx.fillStyle = '#121510';
  ctx.fillRect(-20, 15, dw, 9);
  ctx.fillStyle = 'rgba(255,190,90,0.5)';
  ctx.fillRect(-18, 17, Math.max(0, dw - 4), 2);
  // Cockpit glass
  const glass = ctx.createLinearGradient(30, -18, 54, 18);
  glass.addColorStop(0, '#9fd4ff');
  glass.addColorStop(0.5, '#2b5878');
  glass.addColorStop(1, '#0d2333');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(54, 0);
  ctx.bezierCurveTo(54, -14, 42, -19, 30, -19);
  ctx.lineTo(30, 19);
  ctx.bezierCurveTo(42, 19, 54, 14, 54, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(36, -14, 10, 3);
  // Engine housing and exhausts
  ctx.fillStyle = '#3a4532';
  ctx.fillRect(-26, -12, 40, 24);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(-32, -10, 6, 6);
  ctx.fillRect(-32, 4, 6, 6);
  // Roundel and number
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(-38, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(-38, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Nav lights: red port, green starboard, white strobe on the tail
  const blink = Math.sin(clock * 9) > 0.6;
  ctx.fillStyle = '#ff3b2f';
  ctx.fillRect(10, -27, 4, 4);
  ctx.fillStyle = '#4dff6a';
  ctx.fillRect(10, 23, 4, 4);
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-126, -2, 4, 4);
  }

  // Main rotor: a soft blur disc plus four blades
  ctx.fillStyle = 'rgba(20,24,20,0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,210,190,0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 104, 0, Math.PI * 2);
  ctx.stroke();
  const r = clock * 31;
  ctx.fillStyle = 'rgba(16,18,16,0.75)';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(r + (i * Math.PI) / 2);
    ctx.fillRect(0, -3.5, 106, 7);
    ctx.restore();
  }
  // Motion ghosts of the blades
  ctx.fillStyle = 'rgba(16,18,16,0.25)';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(r - 0.22 + (i * Math.PI) / 2);
    ctx.fillRect(0, -3, 106, 6);
    ctx.restore();
  }
  ctx.fillStyle = '#20251d';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
