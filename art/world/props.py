"""The props themselves. Every function returns a list of Relief layers, lowest first.
Sizes are game units, y points down, props are drawn a little bigger than their collision box."""
import numpy as np, math
from kit import *


# ------------------------------------------------------------------ cars
def car(seed=1, paint='#7d2622', kind='sedan', L=150, W=72, dirt=0.45, rust=0.32, flip=False):
    """An abandoned car facing right: body layer plus cabin layer."""
    rng = np.random.default_rng(seed)
    burnt = kind == 'burnt'
    b = Relief(L + 6, W + 14, base=4)
    X, Y = b.X, b.Y
    k = np.abs(X) / (L / 2)
    # Plan view: rounded box pinched toward nose and tail.
    yy = Y * (1 + 0.10 * k ** 4 + 0.03 * np.clip(X / L, 0, 1))
    d = rbox(X, yy, 0, 0, L / 2, W / 2, 19)
    side = bevel(d, 10)
    hood = np.clip((X - 26) / (L / 2 - 26), 0, 1)
    boot = np.clip((-46 - X) / (L / 2 - 46), 0, 1)
    z = 4 + 24 * side * (1 - 0.20 * hood ** 2.2 - 0.10 * boot ** 2)
    z += 1.6 * np.exp(-(((np.abs(X) - 45) / 15) ** 2) - ((np.abs(Y) - 29) / 6) ** 2)
    # Hood: raised centre between two creases that run to the headlights.
    crease = 15 + 5.5 * hood
    z += 1.3 * smooth(crease - np.abs(Y), 0, 3.2) * smooth(X, 30, 38) * (1 - smooth(X, 62, 70))
    z += 0.7 * smooth(20 - np.abs(Y), 0, 3) * smooth(-X, 52, 58)
    # Wheels peek out of the arches.
    wheel = np.minimum(rbox(X, Y, 45, 0, 12.5, W / 2 + 1.2, 3), rbox(X, Y, -46, 0, 12.5, W / 2 + 1.2, 3))
    tyre = (wheel < 0) & (d > 0)
    # Mirrors on little arms.
    mir = np.minimum(np.hypot((X - 21) / 1.25, np.abs(Y) - W / 2 - 1.8) - 3.4, seg(X, np.abs(Y), 20, W / 2 - 4, 21, W / 2 + 1) - 1.1)
    b.mask = (d < 0) | tyre | (mir < 0)
    b.z = np.where(d < 0, z, np.where(mir < 0, 22 + 4 * bevel(mir, 3), 13 + 0 * z))
    body = inside(d, 0.3)
    b.col[:] = lin('#101113')
    b.rough[:] = 0.85
    b.paint(body, paint, 0.34, 0.25, 0.9)
    b.paint(inside(mir, 0.3), paint, 0.35, 0.2, 0.8)
    # Two tone sheen so the paint isn't one flat colour.
    b.col *= (1 + 0.10 * b.n(seed + 3, 12, 90, 1.4))[..., None]
    if kind == 'police':
        b.paint(body * smooth(np.abs(X + 6), 34, 35), '#14161a', 0.34, 0.2, 0.9)
    if kind == 'taxi':
        chk = (np.floor(X / 4) + np.floor(np.abs(Y) / 4)) % 2
        b.paint(body * inside(np.abs(np.abs(Y) - 31) - 3.6, 0.3) * smooth(46 - np.abs(X), 0, 1) * chk, '#111214', 0.4)
    # Panel gaps.
    gaps = np.minimum.reduce([
        np.where(np.abs(Y) < 27, np.abs(X - 31 - 2.5 * (Y / 27) ** 2), 99),
        np.where(X > 31, np.abs(np.abs(Y) - 26 - 1.5 * hood), 99),
        np.where(np.abs(Y) < 26, np.abs(X + 53), 99),
        np.where(X < -53, np.abs(np.abs(Y) - 25), 99),
        np.where(np.abs(Y) > 26, np.abs(X - 23), 99), np.where(np.abs(Y) > 26, np.abs(X + 10), 99), np.where(np.abs(Y) > 26, np.abs(X + 38), 99),
    ])
    g = np.clip(1.25 - gaps / 0.42, 0, 1) * inside(d + 2.5, 0.6)
    b.z -= g * 1.3
    b.paint(g * 0.9, '#08090a', 0.9, 0, 0)
    # Bumpers, grille, lights, plates.
    front = np.clip(X - (L / 2 - 5.5 + 0.9 * (np.abs(Y) / 20) ** 2 * -1), 0, 1) * body
    rear = np.clip(-X - (L / 2 - 5.0), 0, 1) * body
    b.paint(np.maximum(front, rear), '#1a1b1d', 0.6, 0, 0.1)
    grille = body * inside(rbox(X, Y, L / 2 - 4.5, 0, 2.2, 13, 1), 0.3)
    b.paint(grille, '#0a0b0c', 0.5, 0.4)
    b.paint(grille * (np.sin(Y * 3.2) > 0.2), '#8a8f94', 0.3, 0.9)
    lamp_f = body * inside(rbox(X + 0.22 * (np.abs(Y) - 23), np.abs(Y), L / 2 - 9.5, 24, 4.6, 6.2, 2.4), 0.3)
    lamp_r = body * inside(rbox(X, np.abs(Y), -L / 2 + 6.5, 25, 3.2, 6.5, 1.8), 0.3)
    b.z += 0.7 * (lamp_f + lamp_r)
    # Headlights: a chrome bowl under glass, one of them smashed.
    b.paint(lamp_f, '#565f66' if not burnt else '#15110e', 0.2, 0.75, 1.0)
    bulb = disc(X, np.abs(Y), L / 2 - 9.0, 24.2, 3.1)
    b.paint(lamp_f * np.clip(1 - np.abs(bulb) / 0.6, 0, 1), '#d5dadc' if not burnt else '#0b0908', 0.1, 0.9, 1.0)
    b.paint(lamp_f * inside(bulb + 1.4, 0.5), '#e9ecdf' if not burnt else '#0b0908', 0.1, 0.2, 1.0)
    b.paint(lamp_f * (Y * rng.choice([-1, 1]) > 0) * (b.n(seed + 60, 0.8, 5, 0.8) > -0.4), '#0c0d0f', 0.6, 0, 0)
    b.paint(lamp_r, '#8e1512' if not burnt else '#120d0b', 0.14, 0.0, 1.0)
    b.paint(body * inside(rbox(X, Y, -L / 2 + 5, 0, 1.6, 8, 0.6), 0.25), '#c7c5b4', 0.5)

    # ---- cabin: a glass house with a painted roof
    c = Relief(96, W - 6, base=28.5)
    ox = -9
    X, Y = c.X + ox, c.Y
    hw = 29.5 - 1.8 * np.clip((X - 4) / 26, 0, 1) - 1.6 * np.clip((-26 - X) / 26, 0, 1)
    f = (33 - X - 1.6 * (Y / 26) ** 2) / 25
    r = (X + 54 - 1.2 * (Y / 26) ** 2) / 22
    s = (hw - np.abs(Y)) / 6.2
    up = np.minimum(np.minimum(f, r), s)
    c.mask = up > 0
    roof = smooth(up, 0.84, 1.06)
    rise = np.where(up < 1, up, 1)
    c.z = 29.4 + 17 * np.clip(rise, 0, 1) + 1.8 * roof * (1 - (Y / 26) ** 2) + 0.9 * roof * (1 - ((X + 10) / 30) ** 2)
    c.col[:] = lin('#0b0c0e')
    c.rough[:] = 0.6
    c.paint(roof, paint, 0.34, 0.25, 0.9)
    c.col *= (1 + 0.10 * c.n(seed + 4, 12, 90, 1.4))[..., None]
    # Pillars carry the paint down the corners.
    front_g = (f < s) & (f < r)
    rear_g = (r < s) & (r <= f)
    side_g = ~front_g & ~rear_g
    corner = np.minimum(np.where(r < np.minimum(f, s), 9, np.abs(f - s)), np.where(f < np.minimum(r, s), 9, np.abs(r - s))) * 6.2
    pil = (1 - smooth(corner, 1.0, 1.7)) * (1 - roof)
    pil = np.maximum(pil, side_g * (1 - smooth(np.abs(X + 11), 1.1, 1.7)) * (1 - roof))
    c.paint(pil, paint, 0.36, 0.25, 0.8)
    glass = (1 - np.maximum(pil, roof)) * smooth(up, 0.015, 0.05) * (1 - smooth(up, 0.84, 0.9))
    if not burnt:
        c.paint(glass, '#0a1118', 0.05, 0.0, 1.0)
        c.paint(glass * front_g * 0.35, '#1c2c38', 0.08, 0.0, 1.0)
        # Crazed glass around an impact.
        ix, iy = rng.uniform(16, 26), rng.uniform(-14, 14)
        q = np.hypot(X - ix, Y - iy)
        a = np.arctan2(Y - iy, X - ix)
        # Spider web: spokes from the impact and a few broken rings.
        crack = np.zeros(c.shape, np.float32)
        for k in range(11):
            a0 = (k + rng.uniform(-0.35, 0.35)) / 11 * 2 * math.pi - math.pi
            da = np.arctan2(np.sin(a - a0 - 0.05 * np.sin(q * 0.7 + k)), np.cos(a - a0 - 0.05 * np.sin(q * 0.7 + k)))
            crack = np.maximum(crack, np.clip(1.2 - np.abs(da) * q / 0.24, 0, 1) * smooth(rng.uniform(9, 26) - q, 0, 5))
        sect = np.floor((a + math.pi) / (2 * math.pi) * 11)
        for k, rr in enumerate((2.6, 4.6, 7.4, 11.5)):
            h = np.sin(sect * 12.99 + k * 78.2 + seed) * 43758.5
            h = h - np.floor(h)
            crack = np.maximum(crack, np.clip(1.1 - np.abs(q - rr * (0.88 + 0.24 * h)) / 0.22, 0, 1) * (h > 0.12 + 0.17 * k))
        c.paint(crack * glass * front_g * 0.75, '#aebfc6', 0.5, 0, 0)
        c.paint(np.exp(-(q / 3.2) ** 2) * glass * front_g * 0.5, '#8fa0a8', 0.6, 0, 0)
        c.paint(inside(q - 1.5 - 0.4 * np.sin(a * 5), 0.4) * front_g, '#030404', 0.9, 0, 0)
        # Wipers
        for y0 in (-6, 12):
            m = np.clip(1.2 - seg(X, Y, 31, y0, 25.5, y0 - 15) / 0.55, 0, 1)
            c.paint(m, '#0b0c0d', 0.7)
            c.z += m * 0.8
    else:
        c.paint(glass, '#040303', 0.95)
        c.z -= glass * 9
    # Roof stampings
    rib = np.clip(1 - np.abs(np.abs(Y) - 19) / 0.7, 0, 1) * roof
    c.z -= rib * 0.7
    c.paint(rib * 0.5, '#0a0b0c', 0.6)
    layers = [b, c]
    if kind in ('taxi', 'police'):
        t = Relief(16, 40 if kind == 'police' else 26, base=47)
        t.mask = rbox(t.X, t.Y, 0, 0, 4.2, t.h / 2 - 3, 1.6) < 0
        t.z = 48 + 7 * bevel(rbox(t.X, t.Y, 0, 0, 4.2, t.h / 2 - 3, 1.6), 2.2)
        if kind == 'taxi':
            t.col[:] = lin('#e9dfb8')
            t.rough[:] = 0.35
            t.paint(inside(np.abs(t.Y) - 7, 0.4) * inside(np.abs(t.X) - 2.2, 0.3), '#15130c', 0.5)
        else:
            t.col[:] = lin('#1b1d20')
            t.paint(inside(-(t.Y + 2.5), 0.4), '#0f3cae', 0.1, 0, 1)
            t.paint(inside(-(-t.Y + 2.5) , 0.4) * 1.0, '#a51212', 0.1, 0, 1)
            t.paint(inside(np.abs(t.Y) - 2.5, 0.3), '#c9ccd0', 0.3, 0.7)
        t.off = (ox - 3, 0)
        layers.append(t)
    # ---- wear: dents, dust, rust, scratches, a bloody hood
    for i, l in enumerate((b, c)):
        x = l.X + (0 if i == 0 else ox)
        keep = l.mask
        dent = np.zeros(l.shape, np.float32)
        for _ in range(4 if i == 0 else 1):
            px, py, pr = rng.uniform(-60, 66), rng.uniform(-26, 26), rng.uniform(7, 15)
            dent += np.exp(-(((x - px) / pr) ** 2 + ((l.Y - py) / (pr * 0.7)) ** 2)) * rng.uniform(1.0, 2.6)
        gl = glass if i == 1 else 0
        l.z -= dent * (1 - gl) * keep * (roof if i == 1 else 1)
        if burnt:
            # Burnt out: bare metal gone brown, soot rising from the engine and the windows, flakes of ash.
            f = l.n(seed + 20 + i, 8, 70, 1.4) + 0.45 * l.n(seed + 21 + i, 1.2, 9, 0.9)
            l.paint(np.ones(l.shape, np.float32), '#3b2820', 0.92, 0.15, 0)
            l.paint(smooth(f, 0.2, 1.3) * 0.8, '#5c3724', 0.95, 0, 0)
            l.paint(smooth(-f, -0.5, 0.9) * 0.93, '#100e0e', 0.97, 0, 0)
            l.z += (0.16 * l.n(seed + 5, 1.2, 8, 1.0) + 0.5 * l.n(seed + 6, 8, 40, 1.3)) * keep
            l.paint(smooth(l.n(seed + 8, 0.8, 9, 0.8), 1.7, 2.6) * 0.6, '#77716a', 0.95)
        else:
            solid = (1 - gl) if i == 1 else 1 - np.maximum(lamp_f, lamp_r)
            l.scratches(seed + 11 + i, 26, 12, area=solid)
            l.rust(seed + 13 + i, rust if i == 0 else rust * 0.6, 15, area=solid)
            l.grunge(seed + 15 + i, dirt, '#4b4538', 16)
    if not burnt:
        b.blood(seed + 40, rng.uniform(44, 58), rng.uniform(-14, 14), rng.uniform(8, 12))
    c.off = (ox, 0)
    return layers


# ------------------------------------------------------------------ crates and barrels
def fibres(shape, seed, stretch=26, axis=1):
    """Wood grain: noise stretched along the plank."""
    n, m = shape if axis == 1 else shape[::-1]
    a = noise((n, m // stretch + 6), seed, 0.7, 6, 0.4)
    x = np.linspace(1, a.shape[1] - 2.01, m)
    i = x.astype(int)
    t = smooth(x - i, 0, 1)
    g = a[:, i] * (1 - t) + a[:, i + 1] * t
    return g if axis == 1 else g.T


def crate(w=60, h=60, seed=1, wood='#6e4c2b', tall=34, stencil=True):
    """A plank crate with steel corners."""
    r = Relief(w, h, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, w / 2 - 0.6, h / 2 - 0.6, 1.4)
    r.mask = d < 0
    pl = h / max(3, round(h / 11))
    row = np.floor((Y + h / 2) / pl)
    gap = np.abs(((Y + h / 2) / pl) % 1 - 0.5)
    gap = (0.5 - gap) * pl
    r.z = tall - 2.4 + 0 * X
    r.z -= np.clip(1 - gap / 0.55, 0, 1) * 2.4
    tone = np.sin(row * 91.7 + seed * 13.3) * 0.5 + np.sin(row * 37.1 + seed) * 0.3
    grain = noise((r.shape[0], r.shape[1]), seed + 1, 1.2, 9, 0.6)
    long = fibres(r.shape, seed + 2)
    wd = lin(wood) * (1 + 0.18 * tone[..., None] + 0.09 * long[..., None] + 0.06 * grain[..., None])
    r.col = np.clip(wd, 0.004, 1)
    r.rough[:] = 0.78
    r.z += long * 0.1
    # Frame boards around the lid and one diagonal brace.
    fw = max(7.5, min(w, h) * 0.15)
    frame = np.maximum(inside(-(d + fw), 0.3), inside(np.abs((X * h - Y * w) / math.hypot(w, h)) - fw * 0.42, 0.3) * inside(d + fw - 1, 0.3))
    along = blur(noise(r.shape, seed + 5, 1.0, 8, 0.5), 0)
    fc = lin(wood) * (0.92 + 0.13 * along[..., None] + 0.10 * np.sin(X * 0.4 + Y * 0.33 + seed)[..., None])
    r.col = mix(r.col, np.clip(fc, 0.004, 1), frame)
    r.z = np.maximum(r.z, tall * frame + (frame < 0.5) * -99)
    edge = np.clip(1 - np.abs(d + fw) / 0.6, 0, 1)
    r.z -= edge * 1.2
    r.paint(edge * 0.6, '#1c120a', 0.9)
    r.z = np.where(r.mask, r.z * (0.86 + 0.14 * bevel(d, 1.8)), 0)
    # Steel corner plates with bolts.
    cx, cy = np.abs(X) - (w / 2 - fw * 0.62), np.abs(Y) - (h / 2 - fw * 0.62)
    plate = inside(np.maximum(np.abs(cx), np.abs(cy)) - fw * 0.52, 0.25)
    r.z += plate * 0.7
    r.paint(plate, '#5a5f63', 0.45, 0.9)
    bolt = inside(np.hypot(cx, cy) - 1.35, 0.3)
    r.z += bolt * 0.8
    r.paint(bolt, '#8b9094', 0.35, 1.0)
    if stencil:
        # A faded stencil: arrow and bars.
        t = np.minimum.reduce([rbox(X, Y, -w * 0.17, h * 0.2, 5, 1.1), rbox(X, Y, -w * 0.17, h * 0.27, 5, 1.1), rbox(X, Y, w * 0.2, -h * 0.17, 1.1, 5)])
        r.paint(inside(t, 0.3) * (r.n(seed + 7, 0.6, 5, 0.7) > -0.3) * 0.75, '#1b1712', 0.8)
    r.rust(seed + 3, 0.45, 6, area=plate)
    r.grunge(seed + 4, 0.35, '#2e281f', 12)
    return [r]


def barrel(seed=1, col='#a3241a', R=17, tall=38):
    """A dented red fuel drum seen from above: rim, ribs, bungs and a hazard label."""
    s = R * 2 + 4
    r = Relief(s, s, base=0)
    X, Y = r.X, r.Y
    q = np.hypot(X, Y)
    r.mask = q < R
    lip = np.exp(-((q - R + 1.5) / 0.95) ** 2)
    r.z = tall - 2.6 + 0 * X + lip * 2.6
    r.z += 0.55 * np.exp(-((q - R * 0.62) / 0.7) ** 2)
    r.z = np.where(q > R - 0.8, tall - 1.2, r.z)
    r.col[:] = lin(col)
    r.rough[:] = 0.42
    r.metal[:] = 0.15
    r.coat[:] = 0.4
    r.col *= (1 + 0.08 * r.n(seed, 5, 40, 1.2))[..., None]
    for bx, by, br in ((R * 0.52, -R * 0.36, 2.7), (-R * 0.5, R * 0.42, 1.7)):
        b = inside(disc(X, Y, bx, by, br), 0.3)
        r.z += b * 1.3
        r.paint(b, '#77797a', 0.4, 0.9)
        r.z -= inside(disc(X, Y, bx, by, br * 0.45), 0.3) * 1.0
    # Hazard diamond with a flame blob.
    lx, ly = -R * 0.1, -R * 0.06
    dia = np.abs(X - lx) + np.abs(Y - ly)
    r.paint(inside(dia - R * 0.52, 0.3), '#e6b422', 0.5, 0, 0.2)
    r.paint(inside(np.abs(dia - R * 0.45) - 0.4, 0.2), '#18130a', 0.6)
    fl = np.minimum(np.hypot((X - lx) / 0.8, Y - ly - 1.2) - 2.6, np.maximum(np.abs(X - lx) * 1.5 + (Y - ly + 4.4) * -0.55 - 1.2 + np.abs(Y - ly + 1.5) * 0.4, np.abs(Y - ly + 2) - 3))
    r.paint(inside(fl, 0.3), '#19120a', 0.6)
    r.scratches(seed + 1, 12, 9)
    r.rust(seed + 2, 0.36, 6)
    r.grunge(seed + 3, 0.3, '#2a2119', 9)
    return [r]


def barrier(w=240, h=46, seed=1, tall=36):
    """Jersey barriers: concrete blocks end to end with hazard paint, chips and rebar stains."""
    horiz = w >= h
    L, T = (w, h) if horiz else (h, w)
    r = Relief(w, h, base=0)
    U, V = (r.X, r.Y) if horiz else (r.Y, r.X)
    n = max(1, round(L / 78))
    seg_l = L / n
    u = (U + L / 2) % seg_l - seg_l / 2
    i = np.floor((U + L / 2) / seg_l)
    joint = rbox(u, V, 0, 0, seg_l / 2 - 0.7, T / 2 - 0.4, 2)
    chip = r.n(seed + 1, 2.2, 14, 1.1)
    edge = joint + np.clip(chip - 1.1, 0, 2) * 1.5
    r.mask = edge < 0
    # Wide foot, sloped shoulders, narrow top.
    a = np.abs(V) / (T / 2)
    prof = np.interp(a, [0, 0.36, 0.44, 0.78, 0.86, 1.0], [1.0, 0.985, 0.94, 0.42, 0.24, 0.2])
    r.z = tall * prof * (0.72 + 0.28 * bevel(joint, 3.0))
    r.z += 0.10 * r.n(seed + 2, 0.9, 6, 0.8) + 0.25 * r.n(seed + 12, 6, 40, 1.3) - np.clip(r.n(seed + 3, 1.2, 7, 0.8) - 2.1, 0, 1) * 1.6
    r.col[:] = lin('#7f7e78')
    tone = np.sin(i * 12.9 + seed) * 0.05
    r.col *= (1 + tone + 0.07 * r.n(seed + 4, 6, 60, 1.3) + 0.05 * r.n(seed + 5, 0.6, 3, 0.4))[..., None]
    r.rough[:] = 0.9
    # Worn hazard stripes on the end blocks and a line of paint along the top.
    worn = smooth(r.n(seed + 6, 1.2, 10, 1.0), -0.9, 0.1)
    endz = smooth(np.abs(U), L / 2 - 46, L / 2 - 45) * (a < 0.8)
    st = ((U * np.sign(U) + V) / 13) % 2 < 1
    r.paint(endz * worn * st, '#c79a1c', 0.7)
    r.paint(endz * worn * ~st, '#1b1b1a', 0.75)
    # Lifting holes
    for k in range(n):
        for o in (-0.25, 0.25):
            cx = -L / 2 + seg_l * (k + 0.5 + o)
            m = inside(disc(U, V, cx, 0, 2.1), 0.4)
            r.z -= m * 7
            r.paint(m * 0.8, '#26241f', 0.95)
    # Cracks and water stains running off the top.
    cd, _ = cells(r.X + 5 * r.n(seed + 7, 4, 30, 1.5), r.Y + 5 * r.n(seed + 8, 4, 30, 1.5), 34, seed)
    ck = np.clip(1.1 - cd / 0.3, 0, 1) * smooth(r.n(seed + 9, 14, 80, 1.2), 0.1, 0.8)
    r.z -= ck * 1.2
    r.paint(ck * 0.8, '#1d1b18', 0.95)
    r.paint(smooth(r.n(seed + 10, 3, 24, 1.3), 0.9, 2.0) * 0.5, '#6a4527', 0.95)
    r.grunge(seed + 11, 0.42, '#35322b', 18)
    return [r]


# ------------------------------------------------------------------ street furniture
def lamp_head(seed=1):
    """The head of a street light from above: a finned housing on the end of its arm. The light itself is drawn live."""
    r = Relief(46, 22, base=0)
    X, Y = r.X, r.Y
    head = rbox(X, Y, 6, 0, 15, 8 - 1.5 * np.clip(X / 15, 0, 1), 4)
    arm = rbox(X, Y, -14, 0, 9, 2.3, 1.5)
    r.mask = (head < 0) | (arm < 0)
    r.z = np.where(head < 0, 6 + 7 * bevel(head, 5), 6 + 4 * bevel(arm, 2.3))
    r.col[:] = lin('#3f454b')
    r.metal[:] = 0.7
    r.rough[:] = 0.42
    fin = (np.abs(((X - 6) / 3.2) % 1 - 0.5) < 0.16) & (np.abs(Y) < 5) & (np.abs(X - 5) < 9)
    r.z -= fin * 1.6
    r.paint(fin * 0.7, '#14171a', 0.7, 0.3)
    r.paint(inside(-(X - 17.5), 0.4) * (head < 0), '#8d9094', 0.4, 0.8)
    r.paint((r.n(seed, 2, 12, 1) > 1.7) * 0.8, '#c9c7bb', 0.9, 0)      # bird droppings
    r.rust(seed + 1, 0.3, 6)
    r.grunge(seed + 2, 0.3, '#26231e', 9)
    return [r]


def lamp_base(seed=1):
    """Concrete footing with a bolted steel flange."""
    r = Relief(30, 30, base=0)
    X, Y = r.X, r.Y
    foot = rbox(X, Y, 0, 0, 13, 13, 4)
    r.mask = foot < 0
    r.z = 5 * bevel(foot, 1.6) + 0.15 * r.n(seed, 1, 8, 1)
    r.col[:] = lin('#77766f')
    r.rough[:] = 0.92
    q = np.hypot(X, Y)
    fl = rbox(X, Y, 0, 0, 7.6, 7.6, 2)
    r.z += 1.6 * inside(fl, 0.3)
    r.paint(inside(fl, 0.3), '#41474d', 0.5, 0.8)
    bolt = inside(np.hypot(np.abs(X) - 5.4, np.abs(Y) - 5.4) - 1.1, 0.25)
    r.z += bolt * 1.1
    r.paint(bolt, '#8b8f92', 0.35, 1.0)
    r.z += inside(q - 3.6, 0.3) * 6
    r.paint(inside(q - 3.6, 0.3), '#2c3136', 0.45, 0.8)
    r.rust(seed + 1, 0.5, 5, area=inside(fl + 0.5, 1.5))
    r.grunge(seed + 2, 0.5, '#2f2c26', 9)
    return [r]


def wall_top(L=400, T=44, seed=1, brick='#5d3529', cap='#77756d'):
    """Tileable top of the perimeter wall: concrete coping, some of it broken off down to the brick."""
    r = Relief(L, T, base=0)
    U, V = r.X, r.Y
    per = lambda sd, lo, hi, sl=1.0: _tile_x(r, sd, lo, hi, sl)
    slab = 50.0
    u = (U + L / 2) % slab
    i = np.floor((U + L / 2) / slab)
    joint = np.minimum(u, slab - u)
    edge = T / 2 - 1.2 - np.abs(V) + 0.35 * per(seed + 1, 2, 14, 1.0)
    chip = np.minimum(edge, joint + 1.2 * np.clip(per(seed + 2, 2, 12, 1.0), -1, 2))
    r.mask = edge > 0
    h = np.sin(i * 45.3 + seed * 7.7) * 43758.5
    h = h - np.floor(h)
    broken = smooth((h > 0.86) * 22 - np.abs(u - slab / 2) - 5 * np.abs(per(seed + 3, 3, 20, 1.1)), 0, 1.5)
    # Coping: slightly pitched, bevelled at every joint.
    top = 8 + 1.6 * np.clip(joint / 1.4, 0, 1) + 1.5 * bevel(-np.clip(edge, 0, 99), 2.5) - 0.045 * np.abs(V) + 0.12 * per(seed + 4, 1, 7, 0.8) + (h - 0.5) * 0.8
    # Brick core showing through.
    bw, bh = 25.0, 11.0
    row = np.floor((V + T / 2) / bh)
    bu = (U + L / 2 + (row % 2) * bw / 2) % bw
    bv = (V + T / 2) % bh
    mort = np.minimum(np.minimum(bu, bw - bu), np.minimum(bv, bh - bv))
    core = 2.5 + 1.8 * np.clip(mort / 1.2, 0, 1) + 0.25 * per(seed + 5, 0.8, 6, 0.8)
    r.z = top * (1 - broken) + core * broken
    r.col[:] = lin(cap)
    r.col *= (1 + 0.10 * (h - 0.5)[..., None] + 0.07 * per(seed + 6, 5, 60, 1.3)[..., None])
    r.rough[:] = 0.92
    bid = np.sin(row * 12.98 + np.floor((U + L / 2 + (row % 2) * bw / 2) / bw) * 78.23) * 43758.5
    bid = bid - np.floor(bid)
    bc = lin(brick) * (0.75 + 0.5 * bid[..., None])
    bc = mix(bc, lin('#55514a') + 0 * bc, 1 - np.clip(mort / 1.0, 0, 1))
    r.paint(broken, bc, 0.95)
    r.paint((1 - np.clip(joint / 0.9, 0, 1)) * (1 - broken) * 0.8, '#1f1e1b', 0.95)
    # Moss, soot and old blood.
    r.paint(smooth(per(seed + 7, 4, 40, 1.4) + 0.5 * per(seed + 8, 1, 6, 0.8), 1.0, 2.2) * 0.75, '#33392a', 0.95)
    r.paint(smooth(per(seed + 9, 8, 80, 1.4), 0.4, 2.0) * 0.55, '#24221f', 0.95)
    hollow = blur(r.z, 1.4 * r.grid) - r.z
    r.paint(np.clip(hollow * 0.4, 0, 0.6), '#1c1a17', 0.95)
    return [r]


def _tile_x(r, seed, lo, hi, slope=1.0):
    """Noise that wraps left to right, for strips laid end to end."""
    n, m = r.shape
    m0 = m - 1
    N = int(n * 1.25) + 8
    rng = np.random.default_rng(seed)
    f = np.fft.rfft2(rng.standard_normal((N, m0)).astype(np.float32))
    k = np.hypot(np.fft.rfftfreq(m0)[None, :], np.fft.fftfreq(N)[:, None])
    k[0, 0] = 1
    lo, hi = lo * r.grid, hi * r.grid
    w = k ** -slope * np.exp(-(k * lo) ** 2) * (1 - np.exp(-(k * hi) ** 2))
    w[0, 0] = 0
    a = np.fft.irfft2(f * w, s=(N, m0))[:n].astype(np.float32)
    a = (a - a.mean()) / (a.std() + 1e-9)
    return np.concatenate([a, a[:, :1]], 1)


def rubble(w=70, h=56, seed=1, brick='#5d3529', n=46):
    """A spill of broken brick and concrete."""
    rng = np.random.default_rng(seed)
    r = Relief(w, h, base=0)
    X, Y = r.X, r.Y
    r.z[:] = 0
    r.col[:] = lin('#3a3630')
    r.rough[:] = 0.95
    heap = np.clip(1 - np.hypot(X / (w / 2), Y / (h / 2)) ** 1.5, 0, 1)
    for k in range(n):
        a, q = rng.uniform(0, 2 * math.pi), rng.uniform(0, 0.9) ** 0.8
        cx, cy = math.cos(a) * q * w * 0.44, math.sin(a) * q * h * 0.44
        s = rng.uniform(2.2, 7.5) * (1.15 - 0.6 * q)
        t = rng.uniform(0, math.pi)
        ux, uy = (X - cx) * math.cos(t) + (Y - cy) * math.sin(t), -(X - cx) * math.sin(t) + (Y - cy) * math.cos(t)
        d = np.maximum(rbox(ux, uy, 0, 0, s, s * rng.uniform(0.45, 0.8), 0.8), np.abs(ux * 0.8 + uy * rng.uniform(-0.8, 0.8)) - s * 0.95)
        z0 = 9 * (1 - q) + s * 0.7
        tilt = (ux * rng.uniform(-0.3, 0.3) + uy * rng.uniform(-0.3, 0.3))
        z = z0 * (0.35 + 0.65 * bevel(d, 1.3)) + tilt
        m = (d < 0) & (z > r.z)
        r.z = np.where(m, z, r.z)
        c = lin(brick) * rng.uniform(0.7, 1.35) if rng.random() < 0.62 else lin('#7b7871') * rng.uniform(0.7, 1.15)
        r.col = np.where(m[..., None], c, r.col)
        r.mask |= m
    r.z += 0.25 * r.n(seed + 1, 0.8, 6, 0.8) * r.mask
    r.col *= (1 + 0.12 * r.n(seed + 2, 1, 14, 0.9))[..., None]
    r.grunge(seed + 3, 0.5, '#3a352d', 10, cavity=1.6)
    return [r]


def cone(seed=1, tipped=False):
    """A traffic cone, standing or knocked over."""
    if not tipped:
        r = Relief(22, 22, base=0)
        X, Y = r.X, r.Y
        q = np.hypot(X, Y)
        b = rbox(X, Y, 0, 0, 9, 9, 2)
        r.mask = b < 0
        r.z = 1.8 * bevel(b, 1) + np.clip(6.6 - q, 0, 5.4) * 4.2 * (q < 6.6)
        r.col[:] = lin('#1d1d1f')
        r.paint(inside(q - 6.6, 0.3), '#c9511b', 0.55)
        r.paint(inside(np.abs(q - 4.2) - 0.9, 0.25), '#d8d8d2', 0.5)
        r.paint(inside(q - 1.2, 0.25), '#0c0c0c', 0.9)
    else:
        r = Relief(34, 22, base=0)
        X, Y = r.X, r.Y
        rad = np.interp(X, [-13, 13], [6.8, 1.3])
        c = np.maximum(np.abs(Y) - rad, np.abs(X) - 13)
        b = rbox(X, Y, -13.5, 0, 1.3, 9, 0.8)
        r.mask = (c < 0) | (b < 0)
        r.z = np.where(c < 0, 1 + rad + np.sqrt(np.clip(rad ** 2 - Y ** 2, 0, None)), 9 * bevel(b, 1))
        r.col[:] = lin('#1d1d1f')
        r.paint(inside(c, 0.3), '#c9511b', 0.55)
        r.paint(inside(c, 0.3) * inside(np.abs(X + 3) - 3, 0.3), '#d8d8d2', 0.5)
    r.grunge(seed, 0.55, '#2a2620', 6)
    return [r]


def tyre(seed=1, stack=1):
    """An old tyre, or a stack of them."""
    r = Relief(38, 38, base=0)
    q = np.hypot(r.X, r.Y)
    a = np.arctan2(r.Y, r.X)
    d = np.abs(q - 11.5) - 5.8
    r.mask = q < 17.3
    r.z = np.where(d < 0, stack * 8 + 5 * bevel(d, 5), 0.5)
    r.z -= (np.abs(d + 1.4) < 0.5) * 0.6
    tread = (np.sin(a * 46) > 0.2) & (q > 14.8)
    r.z -= tread * 0.9
    r.col[:] = lin('#17181a')
    r.rough[:] = 0.8
    r.paint((q < 5.8) * 1.0, '#08090a', 1)
    r.grunge(seed, 0.6, '#3a352d', 9)
    return [r]


def bags(seed=1):
    """Black bin bags dumped in a heap."""
    rng = np.random.default_rng(seed)
    r = Relief(64, 50, base=0)
    X, Y = r.X, r.Y
    wr = r.n(seed + 1, 1.0, 9, 0.9)
    r.rough[:] = 0.28
    r.coat[:] = 0.35
    for cx, cy, s, c in ((-14, 3, 15, '#15171b'), (12, -4, 16, '#111316'), (3, 11, 11, '#1b2a22'), (-4, -11, 10, '#17191c')):
        cx += rng.uniform(-3, 3)
        d = np.hypot((X - cx) / 1.12, Y - cy)
        a = np.arctan2(Y - cy, X - cx)
        rim = s * (1 + 0.07 * np.sin(a * 5 + cx) + 0.04 * np.sin(a * 11 + cy))
        t = np.clip(d / rim, 0, 1)
        z = s * 0.95 * np.sqrt(np.clip(1 - t * t, 0, 1)) + 0.55 * wr * (1 - t * 0.5) + 1.3 * np.sin(a * 13 + cx) * np.clip(1 - t * 1.6, 0, 1)
        knot = np.hypot(X - cx - 1, Y - cy + 1) - 2.2
        z = z + 2.2 * inside(knot, 0.8)
        m = (d < rim) & (z > r.z)
        r.z = np.where(m, z, r.z)
        r.col = np.where(m[..., None], lin(c), r.col)
        r.mask |= d < rim
    r.grunge(seed + 2, 0.25, '#3a352d', 10)
    return [r]


def manhole(seed=1):
    """A cast iron cover in its ring: almost flat, so the game bakes it into the floor."""
    r = Relief(66, 66, base=0)
    X, Y = r.X, r.Y
    q = np.hypot(X, Y)
    r.mask = q < 31
    r.z = 1.4 + 0 * X
    r.col[:] = lin('#3a3d41')
    r.metal[:] = 0.75
    r.rough[:] = 0.48
    ring = np.clip(1 - np.abs(q - 26) / 0.9, 0, 1)
    r.z -= ring * 2.2
    r.paint(ring, '#07080a', 0.9, 0)
    lug = ((np.floor((X + Y) / 5) + np.floor((X - Y) / 5)) % 2 == 0) & (q < 23.5)
    r.z += lug * 0.8
    r.paint(lug * 0.5, '#5b6065', 0.38, 0.9)
    r.z -= (np.abs(q - 24.4) < 0.5) * 0.8
    for a in (0.6, 0.6 + math.pi):
        m = inside(rbox(X * math.cos(a) + Y * math.sin(a), -X * math.sin(a) + Y * math.cos(a), 18, 0, 2.6, 1.2, 1), 0.3)
        r.z -= m * 3
        r.paint(m, '#050506', 1, 0)
    r.rust(seed, 0.3, 8)
    r.grunge(seed + 1, 0.45, '#2a2721', 9, cavity=1.5)
    return [r]


def drain(seed=1):
    """A storm drain grate."""
    r = Relief(64, 40, base=0)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 29, 17, 1.5)
    r.mask = d < 0
    r.z = 1.6 + 0 * X
    r.col[:] = lin('#3c4045')
    r.metal[:] = 0.75
    r.rough[:] = 0.5
    slot = inside(np.abs(((X + 29) % 7.2) - 3.6) - 1.7, 0.25) * inside(np.abs(Y) - 12.5, 0.3) * inside(d + 3, 0.3)
    r.z -= slot * 5
    r.paint(slot, '#030304', 1, 0)
    r.rust(seed, 0.42, 8, area=1 - slot)
    r.grunge(seed + 1, 0.4, '#2a2721', 9)
    return [r]


def litter(seed=1, kind='paper'):
    """Small flat rubbish: newspaper, flattened box, can, bottle."""
    rng = np.random.default_rng(seed)
    r = Relief(34, 30, base=0)
    X, Y = r.X, r.Y
    t = rng.uniform(0, math.pi)
    U, V = X * math.cos(t) + Y * math.sin(t), -X * math.sin(t) + Y * math.cos(t)
    if kind == 'paper':
        d = rbox(U, V, 0, 0, 9.5, 7, 0.4) + 0.5 * r.n(seed, 3, 14, 1)
        r.mask = d < 0
        r.z = 1.0 + 0.9 * r.n(seed + 1, 5, 24, 1.3)
        r.z -= r.z.min()
        r.col[:] = lin('#a8a294')
        ink = (np.abs(((V + 7) % 1.7) - 0.85) < 0.35) & (np.abs(np.abs(U) - 4.8) < 3.8) & (r.n(seed + 2, 0.6, 3, 0.4) > -0.6)
        r.paint(ink * 0.55, '#2a2a2a')
        r.paint(inside(rbox(U, V, -4.8, -3.6, 3.6, 2.4), 0.2) * 0.7, '#4a4a48')
        r.rough[:] = 0.95
    elif kind == 'box':
        d = np.minimum(rbox(U, V, 0, 0, 9, 7), np.minimum(rbox(U, V, 0, -9.6, 8.4, 2.4), rbox(U, V, 11.6, 0, 2.4, 6.4)))
        r.mask = d < 0
        r.z = 1.4 + 0.5 * r.n(seed + 1, 4, 24, 1.3)
        r.col[:] = lin('#7a5c3b')
        r.z -= np.clip(1 - np.abs(np.abs(V) - 7) / 0.4, 0, 1) * 0.7
        r.paint(inside(np.abs(V) - 1.1, 0.2) * 0.6, '#a58a5f', 0.5)
        r.rough[:] = 0.92
    elif kind == 'can':
        d = rbox(U, V, 0, 0, 4.2, 2.3, 0.4)
        r.mask = d < 0
        r.z = 2.4 + np.sqrt(np.clip(2.3 ** 2 - V ** 2, 0, None))
        r.col[:] = lin(rng.choice(['#a01e1e', '#1e4aa0', '#2c8a3c']))
        r.metal[:] = 0.6
        r.rough[:] = 0.3
        r.paint(inside(-(np.abs(U) - 3.5), 0.2), '#b8bcc0', 0.25, 1)
        r.paint(inside(np.abs(V + 0.3) - 0.5, 0.2) * 0.8, '#e8e8e8', 0.3)
    r.grunge(seed + 4, 0.4, '#3a352d', 8)
    return [r]


# ------------------------------------------------------------------ pickups
def coin(seed=1):
    """A chunky gold coin with a skull struck into it."""
    r = Relief(20, 20, base=0, grid=8)
    X, Y = r.X, r.Y
    q = np.hypot(X, Y)
    r.mask = q < 8.6
    r.z = 3 + 0.8 * bevel(q - 8.6, 1.2) - 0.7 * inside(q - 6.6, 0.25)
    sk = np.minimum(np.hypot(X, (Y + 0.9) * 1.05) - 3.6, rbox(X, Y, 0, 2.6, 2.0, 1.7, 0.6))
    face = inside(sk, 0.25)
    hole = np.maximum(inside(np.hypot(np.abs(X) - 1.5, Y + 0.7) - 1.05, 0.2), inside(np.hypot(X * 1.6, Y - 1.3) - 0.6, 0.2))
    hole = np.maximum(hole, (np.abs(np.abs(X) - 0.65) < 0.2) * (np.abs(Y - 3.4) < 0.9))
    r.z += face * 0.9 - hole * 0.9 * face
    r.col[:] = lin('#e2a51c')
    r.metal[:] = 0.92
    r.rough[:] = 0.26
    r.paint(inside(q - 6.6, 0.25) * (1 - face), '#b67c10', 0.42)
    r.paint(hole * face, '#6b430a', 0.6)
    return [r]


def gem(R=8.5, col='#17b9dd', seed=1):
    """An XP crystal: a cut stone glowing from inside."""
    r = Relief(R * 2 + 5, R * 2.5 + 5, base=0, grid=8)
    X, Y = r.X, r.Y / 1.25
    z = np.full(r.shape, 99.0, np.float32)
    n = 6
    fac = np.zeros(r.shape, np.float32)
    for k in range(n):
        a = (k + 0.5) / n * 2 * math.pi
        p = X * math.cos(a) + Y * math.sin(a)
        for slope, off in ((1.9, R * 0.86), (0.75, R * 0.70)):
            v = (off - p) * slope + (0 if slope > 1 else 2.2)
            fac = np.where(v < z, k * 2 + (slope > 1), fac)
            z = np.minimum(z, v)
    table = 6.2
    fac = np.where(z > table, 20, fac)
    z = np.minimum(z, table)
    r.mask = z > 0
    r.z = 1 + z
    tone = np.sin(fac * 12.9 + seed) * 43758.5
    tone = tone - np.floor(tone)
    r.col = np.clip(lin(col) * (0.55 + 0.9 * tone[..., None]), 0, 1)
    r.rough[:] = 0.06
    r.coat[:] = 1.0
    r.emit = lin(col) * (0.30 + 0.75 * tone[..., None] ** 2)
    r.paint((fac == 20) * 0.5, '#c8f6ff', 0.05, emit=('#9beeff', 0.8))
    return [r]


def medkit(seed=1):
    """A field medic case: green cross, metal latches."""
    r = Relief(36, 30, base=0, grid=6)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 15, 11.5, 3)
    hd = np.maximum(rbox(X, Y, 0, -12.4, 5.5, 2.2, 1.6), -rbox(X, Y, 0, -12.0, 3.7, 0.9, 0.5))
    r.mask = (d < 0) | (hd < 0)
    r.z = np.where(d < 0, 10 + 3 * bevel(d, 2.4), 9 + 1 * bevel(hd, 1))
    r.col[:] = lin('#2a2d30')
    r.rough[:] = 0.4
    r.coat[:] = 0.4
    r.paint(inside(d, 0.3), '#dfe3e0', 0.38)
    cross = np.minimum(rbox(X, Y, 0, 0.5, 2.3, 6.6, 0.4), rbox(X, Y, 0, 0.5, 6.6, 2.3, 0.4))
    disc_ = np.hypot(X, Y - 0.5) - 9.0
    r.paint(inside(disc_, 0.3), '#1d8f4a', 0.35)
    r.paint(inside(cross, 0.25), '#f2f6f2', 0.35)
    r.z += inside(cross, 0.25) * 0.5
    for s_ in (-1, 1):
        l = rbox(X, Y, s_ * 9.5, 11.0, 1.8, 1.4, 0.4)
        r.z += inside(l, 0.2) * 0.8
        r.paint(inside(l, 0.2), '#9aa0a4', 0.3, 0.9)
    r.z -= np.clip(1 - np.abs(Y - 8.2) / 0.3, 0, 1) * inside(d, 0.3) * 0.7
    r.grunge(seed, 0.12, '#4a463c', 9)
    return [r]


def lootbox(seed=1):
    """A military supply crate with glowing latches: worth running for."""
    r = Relief(44, 36, base=0, grid=6)
    X, Y = r.X, r.Y
    d = rbox(X, Y, 0, 0, 19, 14, 2)
    r.mask = d < 0
    r.z = 16 + 2.5 * bevel(d, 2)
    r.col[:] = lin('#4a5a34')
    r.rough[:] = 0.5
    r.metal[:] = 0.25
    rib = np.clip(1 - np.abs(np.abs(X) - 9.5) / 1.5, 0, 1)
    r.z += rib * 1.2
    r.paint(rib, '#39452a', 0.5)
    band = inside(np.abs(Y) - 3.1, 0.3) * inside(np.abs(X) - 7.2, 0.3)
    r.paint(band, '#d9a520', 0.45)
    r.paint(band * (np.abs(((X + Y) / 3.2) % 2 - 1) < 0.5), '#17170f', 0.5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = rbox(X, Y, sx * 16.6, sy * 11.6, 2.4, 2.4, 0.6)
            r.z += inside(c, 0.25) * 0.8
            r.paint(inside(c, 0.25), '#8b8f86', 0.35, 0.9)
    for sx in (-1, 1):
        g = rbox(X, Y, sx * 14.5, 0, 1.1, 5.5, 0.4)
        r.paint(inside(g, 0.25), '#ffcf4a', 0.3, emit=('#ffb524', 3.0))
    r.scratches(seed, 14, 8)
    r.grunge(seed + 1, 0.2, '#3a352a', 9)
    return [r]


ALL = {}


def reg(name, f):
    ALL[name] = f


# Parking lot
reg('car_red', lambda: car(3, '#8a2620'))
reg('car_blue', lambda: car(8, '#27477c'))
reg('car_green', lambda: car(21, '#3f5a3c', rust=0.42))
reg('car_silver', lambda: car(17, '#8b9196', rust=0.3))
reg('taxi_v', lambda: turn(car(12, '#c8931b', 'taxi')))
reg('police', lambda: car(5, '#c9ccd0', 'police', rust=0.2))
reg('car_burnt', lambda: car(31, '#33261f', 'burnt'))
reg('crate_a', lambda: crate(56, 56, 1))
reg('crate_b', lambda: crate(50, 50, 7, '#5f4a33', 30, stencil=False))
reg('barrel', lambda: barrel(1))
reg('barrier_h', lambda: barrier(248, 48, 1))
reg('barrier_v', lambda: barrier(48, 248, 4))
reg('coin', lambda: coin(1))
reg('gem', lambda: gem(6.5))
reg('gem_big', lambda: gem(9.5, '#2ad0ff', 3))
reg('medkit', lambda: medkit(1))
reg('lootbox', lambda: lootbox(1))
reg('lamp_head', lambda: lamp_head(1))
reg('lamp_base', lambda: lamp_base(1))
reg('brick_h', lambda: wall_top(400, 44, 1))
reg('brick_v', lambda: turn(wall_top(400, 44, 5)))
reg('rubble_a', lambda: rubble(72, 58, 1))
reg('rubble_b', lambda: rubble(54, 44, 2, n=30))
reg('cone_up', lambda: cone(1))
reg('cone_down', lambda: cone(2, True))
reg('tyre', lambda: tyre(1))
reg('tyres', lambda: tyre(2, 3))
reg('bags', lambda: bags(1))
reg('manhole', lambda: manhole(1))
reg('drain', lambda: drain(1))
reg('paper_a', lambda: litter(1, 'paper'))
reg('paper_b', lambda: litter(5, 'paper'))
reg('carton', lambda: litter(3, 'box'))
reg('can', lambda: litter(4, 'can'))

# Pieces the game bakes into the floor: no shadow picture needed.
FLAT = {'track', 'channel', 'vent', 'drainage', 'manhole', 'drain'}

import props_maps  # noqa: E402  (needs the helpers above)
props_maps.register(reg)
