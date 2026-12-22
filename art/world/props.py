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
    b.paint(lamp_f, '#c9ced0' if not burnt else '#15110e', 0.12, 0.1, 1.0)
    b.paint(lamp_f * inside(disc(X, np.abs(Y), L / 2 - 9.5, 24.5, 2.6), 0.4), '#f4f6ee' if not burnt else '#0b0908', 0.05, 0.6, 1.0)
    b.paint(lamp_r, '#8e1512' if not burnt else '#120d0b', 0.14, 0.0, 1.0)
    b.paint(body * inside(rbox(X, Y, -L / 2 + 5, 0, 1.6, 8, 0.6), 0.25), '#c7c5b4', 0.5)

    # ---- cabin: a glass house with a painted roof
    c = Relief(96, W - 6, base=22)
    ox = -9
    X, Y = c.X + ox, c.Y
    hw = 29.5 - 1.8 * np.clip((X - 4) / 26, 0, 1) - 1.6 * np.clip((-26 - X) / 26, 0, 1)
    f = (33 - X - 1.6 * (Y / 26) ** 2) / 25
    r = (X + 54 - 1.2 * (Y / 26) ** 2) / 22
    s = (hw - np.abs(Y)) / 6.2
    up = np.minimum(np.minimum(f, r), s)
    c.mask = up > 0
    roof = smooth(up, 0.84, 1.06)
    rise = np.where(up < 1, up, 1) - 0.06 * smooth(up, 0.75, 1.0) * 0
    c.z = 25 + 20 * np.clip(rise, 0, 1) + 1.8 * roof * (1 - (Y / 26) ** 2) + 0.9 * roof * (1 - ((X + 10) / 30) ** 2)
    c.col[:] = lin('#0b0c0e')
    c.rough[:] = 0.6
    c.paint(roof, paint, 0.34, 0.25, 0.9)
    c.col *= (1 + 0.10 * c.n(seed + 4, 12, 90, 1.4))[..., None]
    # Pillars carry the paint down the corners.
    front_g = (f < s) & (f < r)
    rear_g = (r < s) & (r <= f)
    side_g = ~front_g & ~rear_g
    corner = np.minimum(np.abs(f - s), np.abs(r - s)) * 6.2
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
        # Spider web: cells in log-polar space, tight at the impact and loose further out.
        web, _ = cells(np.log(q + 1.2) * 5.0, a / math.pi * 8, 1.0, seed, 0.75)
        wd = web * (q + 1.2) / 5.0
        crack = np.clip(1.15 - wd / 0.26, 0, 1) * smooth(26 - q, 0, 14)
        c.paint(crack * glass * front_g * 0.8, '#c3d3da', 0.5, 0, 0)
        c.paint(np.exp(-(q / 5.5) ** 2) * glass * front_g * 0.45, '#9fb0b8', 0.6, 0, 0)
        c.paint(inside(q - 1.9 - 0.5 * np.sin(a * 5), 0.4) * front_g, '#030404', 0.9, 0, 0)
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
        t = Relief(16, 40 if kind == 'police' else 26, base=44)
        t.mask = rbox(t.X, t.Y, 0, 0, 4.2, t.h / 2 - 3, 1.6) < 0
        t.z = 44 + 7 * bevel(rbox(t.X, t.Y, 0, 0, 4.2, t.h / 2 - 3, 1.6), 2.2)
        t.X, keep = t.X, t.X
        if kind == 'taxi':
            t.col[:] = lin('#e9dfb8')
            t.rough[:] = 0.35
            t.paint(inside(np.abs(t.Y) - 7, 0.4) * inside(np.abs(t.X) - 2.2, 0.3), '#15130c', 0.5)
        else:
            t.col[:] = lin('#1b1d20')
            t.paint(inside(-(t.Y + 2.5), 0.4), '#0f3cae', 0.1, 0, 1)
            t.paint(inside(-(-t.Y + 2.5) , 0.4) * 1.0, '#a51212', 0.1, 0, 1)
            t.paint(inside(np.abs(t.Y) - 2.5, 0.3), '#c9ccd0', 0.3, 0.7)
        t.off = (ox * -1 - 13, 0)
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
            soot = smooth(l.n(seed + 20 + i, 6, 60, 1.3), -1.2, 0.6)
            l.paint(np.ones(l.shape, np.float32), '#4a2f22', 0.95, 0.1, 0)
            l.paint(soot, '#141010', 0.97, 0, 0)
            l.rust(seed + 31 + i, 0.75, 9)
            l.z += 0.35 * l.n(seed + 5, 0.8, 5, 0.8) * keep
            l.paint(l.n(seed + 8, 1, 10, 1) > 1.5, '#7d766c', 0.95)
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
    long = blur(noise((r.shape[0], max(8, r.shape[1] // 22)), seed + 2, 0.6, 5, 0.3), 0)
    long = np.repeat(long, 24, axis=1)[:, :r.shape[1]]
    if long.shape[1] < r.shape[1]:
        long = np.pad(long, ((0, 0), (0, r.shape[1] - long.shape[1])), mode='edge')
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
    r.z += 0.35 * r.n(seed + 2, 0.7, 5, 0.6) - np.clip(r.n(seed + 3, 1.5, 9, 1) - 1.7, 0, 1) * 2.2
    r.col[:] = lin('#8d8c85')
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


ALL = {}


def reg(name, f):
    ALL[name] = f


reg('car_red', lambda: car(3, '#8a2620'))
reg('car_blue', lambda: car(8, '#27477c'))
reg('taxi', lambda: car(12, '#c8931b', 'taxi'))
reg('car_green', lambda: car(21, '#3f5a3c', rust=0.42))
reg('car_burnt', lambda: car(31, '#33261f', 'burnt'))
reg('crate_l', lambda: crate(60, 60, 1))
reg('barrel', lambda: barrel(1))
reg('barrier_h', lambda: barrier(248, 48, 1))
