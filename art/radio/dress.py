# Brows, hair, clothes and gear. Everything is measured from the face, so it fits both.
L = BODY[LIP[:13380] > 0.5]
LIPS = np.array((0, L[:, 1].min(), (L[:, 2].min() + L[:, 2].max()) / 2))
NOSE = min(BODY[(np.abs(BODY[:, 0]) < 0.004) & (BODY[:, 2] < EYES[2]) & (BODY[:, 2] > LIPS[2])], key=lambda p: p[1])
EAR = max(BODY[(np.abs(BODY[:, 2] - EYES[2] + 0.02) < 0.03) & (BODY[:, 1] > EYES[1] + 0.03)], key=lambda p: p[0])
print('lips', LIPS.round(3), 'nose', NOSE.round(3), 'ear', EAR.round(3))

gear = dict(
    black=paint('black', (0.018, 0.019, 0.021), Roughness=0.42),
    rubber=paint('rubber', (0.012, 0.012, 0.013), Roughness=0.75),
    steel=paint('steel', (0.45, 0.46, 0.48), Metallic=1.0, Roughness=0.3),
    gold=paint('gold', (0.85, 0.55, 0.18), Metallic=1.0, Roughness=0.25),
    foam=cloth('foam', (0.02, 0.02, 0.022), 900, 0.95, 0.9),
)


def ring(z, y0, push, n=48, up=0.0, tilt=0.0):
    """Around the head at height z, `push` off the skin. `up`: how much higher the back is."""
    near = BODY[(BODY[:, 2] > z - 0.02) & (BODY[:, 2] < z + 0.02 + max(0, up))]
    out = []
    for k in range(n):
        a = 2 * math.pi * k / n
        d = np.array((math.sin(a), -math.cos(a)))
        zz = z + up * (1 - math.cos(a)) / 2 + tilt * math.sin(a)
        band = BODY[np.abs(BODY[:, 2] - zz) < 0.008]
        rel = band[:, :2] - (0, y0)
        r = (rel @ d)[(np.abs(rel @ np.array((-d[1], d[0]))) < 0.012) & (rel @ d > 0)]
        q = (r.max() if len(r) else 0.08) + push
        out.append((d[0] * q, y0 + d[1] * q, zz))
    return np.array(out)


def headset(pts, side, over):
    """A cup on one ear and a microphone at the mouth; `over`: the band goes over the head."""
    e = EAR * (side, 1, 1)
    at = e + np.array((side * 0.012, -0.006, 0.0))
    out = np.array((side, 0, 0))
    puck('pad', at - out * 0.006, 0.037, 0.016, 0.007, gear['rubber'], side)
    puck('cup', at + out * 0.008, 0.033, 0.020, 0.005, gear['black'], side)
    puck('cap', at + out * 0.019, 0.021, 0.005, 0.0015, gear['steel'], side)
    puck('hub', at + out * 0.021, 0.013, 0.006, 0.0015, gear['black'], side)
    m = LIPS + np.array((side * 0.030, -0.012, -0.012))
    tube('boom', [at + (side * 0.012, -0.012, -0.018), at + (side * 0.012, -0.045, -0.050), m + (side * 0.030, 0.030, -0.004), m + (side * 0.006, 0.004, 0)], 0.0019, gear['black'])
    ball('mic', m, (0.0085, 0.0085, 0.0085), gear['foam'])
    if over:
        z = TOP + 0.012 + over
        arc = [(at[0] * math.cos(a), at[1] + 0.01, at[2] + (z - at[2]) * math.sin(a)) for a in np.linspace(0.12, math.pi - 0.12, 24)]
        tube('band', arc, 0.0045, gear['black'])


def puck(name, at, r, thick, edge, mat, side):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=thick, location=at, rotation=(0, math.pi / 2, side * 0.12))
    o = bpy.context.object
    o.name, o.scale = name, (1.12, 1, 1)
    b = o.modifiers.new('edge', 'BEVEL')
    b.width, b.segments = edge, 5
    o.data.shade_smooth()
    o.data.materials.append(mat)
    return o


def torso(pts, mat, push):
    """A shirt: the skin below the neck, a little fatter."""
    o = mesh('shirt', pts, [(a, b) for g, a, b in faces if g == 'helper-tights' and min(REST[i, 2] for i in a) > LOW])
    o.data.materials.append(mat)
    d = o.modifiers.new('out', 'DISPLACE')
    d.strength, d.mid_level = push, 0
    s = o.modifiers.new('sub', 'SUBSURF')
    s.levels = s.render_levels = 2
    return o


def neck(z, n=60):
    """The outline of the neck at a height, from the front around."""
    return ring(z, BODY[(np.abs(BODY[:, 2] - z) < 0.01)][:, 1].mean() if (np.abs(BODY[:, 2] - z) < 0.01).any() else 0, 0, n)


def beard(p):
    """Jaw, chin and upper lip."""
    x, y, z = abs(p[0]), p[1], p[2]
    jaw = step(LIPS[2] - z, -0.004 + 0.0 * x, 0.012)
    cheek = step(x, 0.030, 0.046) * step(EYES[2] - 0.045 - z - 0.35 * max(0, 0.062 - x), 0, 0.02)
    lip = step(z, LIPS[2] + 0.004, LIPS[2] + 0.008) * step(NOSE[2] - 0.009 - z, 0, 0.004) * step(0.034 - x, 0, 0.008)
    low = step(z, LIPS[2] - 0.068 + 0.25 * (y + 0.12), LIPS[2] - 0.050 + 0.25 * (y + 0.12))
    return max(jaw, cheek, lip) * low * step(EAR[1] - 0.004 - y, 0, 0.008)


def scalp(p):
    """Where hair grows on a head: above a line that goes from the forehead round the ears to the neck."""
    x, y, z = abs(p[0]), p[1], p[2]
    front = EYES[2] + 0.062 - 0.10 * max(0, x - 0.045)
    back = EAR[2] - 0.045
    k = step(y, EAR[1] - 0.030, EAR[1] + 0.004)
    side = step(y, EAR[1] - 0.052, EAR[1] - 0.03) * step(x, 0.05, 0.06)
    line = front * (1 - k) + back * k
    line = line * (1 - side) + min(line, EAR[2] + 0.004) * side
    ear = math.hypot(y - EAR[1], z - EAR[2]) < 0.036 and x > 0.064
    return 0 if ear else step(z, line - 0.004, line + 0.007)


def burns(p):
    """In front of the ears, from the cap down to the beard."""
    x, y, z = abs(p[0]), p[1], p[2]
    return step(x, 0.056, 0.064) * step(y, EAR[1] - 0.060, EAR[1] - 0.046) * step(EAR[1] - 0.012 - y, 0, 0.006) * step(z, EAR[2] - 0.040, EAR[2] - 0.030)


def dress_hale(pts):
    grey = gear.setdefault('grey', strand('grey', (0.33, 0.31, 0.29)))
    dark = gear.setdefault('salt', strand('salt', (0.13, 0.115, 0.10)))
    brows(pts, gear.setdefault('brow', strand('brow', (0.075, 0.066, 0.058))), 0.0068, 0.0170, n=2800, r=0.00009, angry=0.0042, long=1.32)
    down = lambda p, q: np.array((0.35 * p[0] / 0.05, -0.25, -1.0))
    grow('beard', pts, 24000, beard, lambda p: 0.0085, down, grey, 7, 0.28, r=0.00006)
    grow('beard2', pts, 24000, beard, lambda p: 0.0085, down, dark, 8, 0.28, r=0.00006)
    grow('moustache', pts, 7000, lambda p: beard(p) if LIPS[2] + 0.003 < p[2] < NOSE[2] and abs(p[0]) < 0.036 else 0, lambda p: 0.0095, lambda p, q: np.array((p[0] / 0.03, -0.4, -0.9)), dark, 10, 0.2, r=0.00008)
    grow('sides', pts, 26000, lambda p: scalp(p), lambda p: 0.008, lambda p, q: np.array((0, 0.8, -0.8)), dark, 9, 0.25)
    grow('burns', pts, 9000, burns, lambda p: 0.007, down, dark, 12, 0.25, r=0.00008)
    # A beret, pulled down on one side.
    wool = gear.setdefault('wool', cloth('wool', (0.050, 0.062, 0.040), 700, 0.95, 0.8))
    y0 = EAR[1] - 0.004
    band = lambda push, z: ring(EYES[2] + z, y0, push, up=-0.012, tilt=0.010)
    low, top = band(0.0055, 0.050), band(0.006, 0.066)
    rows = [band(0.0035, 0.049), low, top]
    mid = np.array((0.0, y0, TOP + 0.010))
    for t, puff, lift in ((0.10, 1.12, 0.012), (0.35, 1.24, 0.022), (0.62, 1.12, 0.030), (0.86, 0.70, 0.036), (0.97, 0.30, 0.038), (1.0, 0.05, 0.038)):
        row = []
        for k, p in enumerate(top):
            a = 2 * math.pi * k / len(top)
            s = -math.sin(a)  # its right side hangs down
            hang = step(s, -0.2, 1.0)
            d = (p - mid) * (1, 1, 0)
            row.append(mid * (1, 1, 0) + d * (puff + 0.16 * hang * (1 - t)) + np.array((-0.010 * t, 0, p[2] + lift + 0.012 * (1 - hang) * math.sin(min(1, t * 1.6) * math.pi / 2) - 0.034 * hang * math.sin(math.pi * min(1, t * 1.15)))))
        rows.append(np.array(row))
    sheet('beret', rows, wool, 0.003, 2, around=True)
    edge = band(0.0068, 0.0515)
    tube('piping', [*edge, edge[0]], 0.0032, gear['black'], False)
    # The badge: a skull on a shield, too small to be more than two eyes.
    k = 5
    b = top[k] + (top[k] - mid) * (1, 1, 0) * 0.10 + (0, 0, 0.012)
    ball('badge', b, (0.0125, 0.004, 0.0145), gear['gold'], (0, 0, 2 * math.pi * k / len(top)))
    headset(pts, 1, 0)
    # A jacket with a high collar over a dark jumper.
    torso(pts, gear.setdefault('jacket', cloth('jacket', (0.115, 0.115, 0.062), 1100)), 0.012)
    collars(pts, gear.setdefault('knit', cloth('knit', (0.030, 0.032, 0.034), 500, 0.95, 1.0)), gear['jacket'])


def collars(pts, inner, outer):
    # Everything follows the neck at its narrowest, so that wide shoulders do not pull the collar apart.
    z = LIPS[2] - 0.088
    up = neck(z)
    c = np.array((0, up[:, 1].mean(), 0))
    d = (up - c) * (1, 1, 0)
    at = lambda k, h: c + d * k + (0, 0, z + h)
    if inner:
        sheet('roll', [at(1.30, -0.060), at(1.12, -0.030), at(1.09, 0.004), at(1.11, 0.016), at(1.04, 0.017), at(1.02, 0.004)], inner, 0.003, 2, around=True)
    n = len(up)
    rows = [[], [], [], [], []]
    for k in range(4, n - 3):
        a = 2 * math.pi * k / n
        front = max(0, math.cos(a)) ** 1.5
        for row, (wide, more, h, drop) in zip(rows, ((1.34, 0.30, -0.050, 0.045), (1.27, 0.24, -0.012, 0.040), (1.30, 0.26, 0.022, 0.034), (1.36, 0.28, 0.020, 0.036), (1.48, 0.42, -0.018, 0.066))):
            row.append(c + d[k] * (wide + more * front) + (0, 0, z + h - drop * front))
    sheet('collar', rows, outer, 0.004, 2)


def dress_okafor(pts):
    black = gear.setdefault('curls', strand('curls', (0.012, 0.009, 0.008), 0.3))
    brows(pts, black, 0.0042, 0.0185)
    # Short natural hair, longer on top.
    grow('afro', pts, 60000, scalp, lambda p: 0.018 + 0.016 * step(p[2], EYES[2] + 0.05, TOP), lambda p, q: q * 1.0 + np.array((0, 0.1, 0.15)), black, 11, 0.35, curl=2.6, r=0.00009, steps=12)
    glasses(pts)
    for s in (1, -1):
        ball('stud', EAR * (s, 1, 1) + np.array((-s * 0.006, -0.012, -0.030)), (0.0032,) * 3, gear['gold'])
    headset(pts, -1, 0.026)
    torso(pts, gear.setdefault('top', cloth('top', (0.030, 0.16, 0.17), 900)), 0.004)
    collars(pts, None, gear.setdefault('coat', cloth('coat', (0.62, 0.64, 0.66), 1300, 0.8, 0.4)))


def glasses(pts):
    """Round ones with a thin rim."""
    gap = REST[ids('joint-l-eye')].mean(0)[0]
    lens = gear.setdefault('lens', nodes('lens', lambda t: node(t, 'ShaderNodeMixShader', _0=0.10, _1=node(t, 'ShaderNodeBsdfTransparent', Color=(0.90, 0.97, 1.0)), _2=node(t, 'ShaderNodeBsdfGlossy', Color=(0.7, 0.9, 1.0), Roughness=0.03))))
    y = min(onto(0.012, EYES[2] + 0.002, pts)[1], NOSE[1] + 0.020)
    for s in (1, -1):
        c = np.array((s * (gap + 0.002), y - 0.004, EYES[2] - 0.004))
        rim = [c + (0.0225 * math.cos(a), 0.10 * abs(0.0225 * math.cos(a) + s * 0.004) * 1.0, 0.0205 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 41)]
        tube('rim', rim, 0.00125, gear['gold'], False)
        ball('glass', c + (0, 0.0012, 0), (0.0222, 0.0008, 0.0202), lens)
        tube('arm', [c + (s * 0.0225, 0.002, 0.004), c + (s * 0.034, 0.016, 0.006), EAR * (s, 1, 1) + (-s * 0.008, -0.008, 0.022)], 0.0011, gear['gold'])
    tube('bridge', [(-(gap - 0.0205), y - 0.0035, EYES[2] + 0.001), (0, y - 0.007, EYES[2] + 0.006), (gap - 0.0205, y - 0.0035, EYES[2] + 0.001)], 0.0012, gear['gold'])


dress = globals()[f'dress_{WHO}']
