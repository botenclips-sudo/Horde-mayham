/**
 * The right thumb for tests that need somebody to shoot: nobody aims for you in the game. For page.addInitScript.
 * `window.aimAt(target)` puts it on the aim stick, pushed all the way toward the target, or takes it off the glass
 * without one. `window.nearest(far)` is the closest one you can see and hit from where you stand.
 */
export function thumb() {
  window.aimAt = (to) => {
    const g = window.game;
    if (!to) return (g.input.aim = null);
    const a = Math.atan2(to.y - g.p.y, to.x - g.p.x);
    g.input.aim = { id: 2, ox: 0, oy: 0, x: Math.cos(a) * 60, y: Math.sin(a) * 60 };
  };
  window.nearest = (far = 560) => {
    const g = window.game;
    const { p } = g;
    const away = (z) => Math.hypot(z.x - p.x, z.y - p.y);
    const [hw, hh] = [g.w / 2 / g.zoom, g.h / 2 / g.zoom];
    return (
      g.zombies
        .filter((z) => !z.dead && !z.lurk && !(z.charm > 0) && away(z) < far + z.r && Math.abs(z.x - g.cam.x) < hw + z.r * 0.4 && Math.abs(z.y - g.cam.y) < hh + z.r * 0.4)
        .sort((a, b) => away(a) - away(b))
        .slice(0, 6)
        .find((z) => g.rayWall(p.x, p.y, Math.atan2(z.y - p.y, z.x - p.x), away(z)) >= away(z) - z.r) ?? null
    );
  };
}
