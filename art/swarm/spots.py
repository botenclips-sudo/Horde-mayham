"""Where a wound looks right on a picture of an enemy: used by pack_rig.py and pack_swarm.py."""
import numpy as np
from scipy.ndimage import distance_transform_edt, zoom


def wound_spots(im, glow, ppu, n, want, seed=1):
    """On solid shell, away from the outline and from anything that glows, spread out, best first.

    im, glow: RGBA pictures of the same size (glow may be None), ppu: pixels per R, want: how wide a wound
    is in R. Returns [[x, y, size]] in pixels of the picture."""
    a = np.asarray(im)[..., 3] > 225
    if not a.any():
        return []
    edge = distance_transform_edt(np.pad(a, 1))[1:-1, 1:-1] / ppu
    room = np.minimum(edge, 0.32 * want)
    if glow is not None:
        lum = np.asarray(glow.convert('RGBa'))[..., :3].max(-1)
        if (lum > 80).any():
            room = np.minimum(room, 0.08 * want + 0.8 * distance_transform_edt(lum <= 80) / ppu)
    # Without this the first one always sits dead center and both halves match.
    g = np.random.default_rng(seed).normal(0, 1, (7, 7))
    h, w = a.shape
    drift = zoom(g, (h / 7, w / 7), order=3, grid_mode=True, mode='nearest')[:h, :w]
    score = room + 0.05 * want * drift
    yy, xx = np.mgrid[0:h, 0:w]
    out = []
    for _ in range(n):
        y, x = np.unravel_index(np.argmax(np.where(a, score, -9)), a.shape)
        if room[y, x] < 0.1 * want or score[y, x] < -1:
            break
        out.append([int(x), int(y), round(want * ppu * min(1, max(0.5, room[y, x] / (0.26 * want))))])
        score = np.where(np.hypot(xx - x, yy - y) < 0.62 * want * ppu, -9, score)
    return out
