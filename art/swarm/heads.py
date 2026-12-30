"""A face of its own for every kind.

They used to share one: a helmet with pincers from above, a grin full of teeth from the front. Now only the
Drone, the Hound and the Brood Queen bite. The others got the face of what they are: a wasp, a toad, a weevil, a
lamprey, a crab, a deer's skull. Each is one whole head, for the game (from above) and for the portraits (from
the front), so what kills you looks like what was on the screen.

    wasp(m, x, z, r, open_, sway)      # m = the paints (drones.Bug or bosses.Coat), x and z = its middle, r = its size

From above a head is 25 pixels wide at most: one shape that sticks out (a snout, a fan, a star) says more than
any detail. `LOOK` is set by faces.py: how far the head turns, and whether somebody looks it in the face; `parts`
are the pieces of the last head that was built.
"""
import functools
import math
import random

import bpy  # noqa: F401  first: it brings bmesh along
import numpy as np
from mathutils import Vector

import chitin as C
import drones as D
from chitin import bell, bumps, fbm, scatter, smooth

TAU = math.pi * 2
LOOK = dict(turn=0.0, close=False, parts=[])


def v(*a):
    return Vector(a)


def lerp(a, b, t):
    return a + (b - a) * t


def face(fn, back=0.0):
    """The whole head turns to whoever looks at it. In the game it tips `back` (radians): from straight above a heavy
    brow would hide the eyes."""
    @functools.wraps(fn)
    def build(m, x, z, r, open_=0.0, sway=0.0, **kw):
        before = set(bpy.data.objects)
        tip = 0.0 if LOOK['close'] else back
        with D.hang((x - r * (0.6 if tip else 1.0), 0, z), turn=LOOK['turn'], pitch=-tip):
            fn(m, x, z, r, open_, sway, **kw)
        LOOK['parts'] = [o.name for o in bpy.data.objects if o not in before and o.type == 'MESH']
    return build


# ------------------------------------------------------------------ paints and pieces they share
def gum(tone=('#7c2a2c', '#2a0a0e', '#c56a60')):
    return C.flesh('gum', *tone, rough=0.22, wet=1.0, scale=0.5)


def maw(tone=('#3a0a0e', '#0a0203', '#6e1c1e')):
    return C.flesh('maw', *tone, rough=0.25, wet=1.0, sss=0.0)


def tooth(tone=('#6a4a30', '#e2cfa6', '#fffaf0')):
    return C.horn('tooth', *tone, scale=0.35, wet=0.9, rough=0.2)


def lens(m, power=0.35):
    """The eye of an insect, in the color of the kind."""
    return C.facets('lens', m.look, C.blend(m.look, '#050305', 0.93), C.blend(m.look, '#ffffff', 0.35), power=power)


def bead(m):
    """A small eye that only shines."""
    return C.brew('bead', C.blend(m.look, '#ffffff', 0.5), m.look, C.blend(m.look, '#000000', 0.85), power=0.9, crack=0.9)


def round_eye(m):
    return C.eyeball('roundeye', m.look, power=0.7, slit=False)


def lump(name, at, rad, mat, big=3.0, deep=0.10, more=None, **kw):
    """A ball of something that is not a ball: skin over muscle."""
    r = max(rad)

    def rel(p):
        q = p / r
        h = fbm(q, big, 4) * deep
        paint = {'tone': 0.35 * smooth(q[..., 2], 0.0, 0.5) - 0.5 * smooth(q[..., 2], 0.05, -0.5)}
        if more:
            k, p2 = more(q)
            h = h + k
            paint.update(p2)
        return h * r, paint
    return C.ball(name, at, rad, mat, rel, **{'nu': 90, 'nv': 60, 'depth': r * 0.05, **kw})


def rope(name, pts, radii, mat, rings=0, deep=0.16, **kw):
    big = max(radii)

    def rel(p, u, a):
        return big * deep * np.sin(u * rings * TAU) + fbm(p / big, 1.2, 3) * big * 0.12
    return C.tube(name, pts, radii, mat, rel, **{'nu': 24, 'nv': max(50, int(rings * 7)), 'depth': big * 0.14, 'soft': (1.0, 3.5), **kw})


def ring(name, at, rad, thick, mat, n=40, tilt=(1, 0, 0), rel=None):
    """A lip around an opening that looks forward: rad = (half width, half height)."""
    pts = [v(at[0], at[1] + math.cos(a) * rad[0], at[2] + math.sin(a) * rad[1]) for a in np.linspace(0, TAU, n)]
    return C.tube(name, pts, [thick] * 6, mat, rel or (lambda p, u, a: fbm(p / thick, 1.0, 3) * thick * 0.18), up=tilt, nu=22, nv=140, depth=thick * 0.15, round_ends=(False, False))


def bowl(name, at, rad, deep, mat, relief=None, nu=90, nv=36):
    """The inside of a mouth: a funnel that goes back from its rim."""
    a = np.arange(nu) / nu * TAU
    u = np.linspace(0, 1, nv)
    k = 1 - 0.80 * u ** 1.4
    P = np.stack([np.broadcast_to(at[0] - deep * u, (nu, nv)), at[1] + rad[0] * np.cos(a)[:, None] * k, at[2] + rad[1] * np.sin(a)[:, None] * k], -1)
    return C.surface(name, P, mat, relief, depth=0.02, out=np.array([at[0] + deep * 3, at[1], at[2]]))


def bent_feeler(name, pts, thick, mat, club=1.0, rings=9):
    """The feeler of a wasp or a weevil: a long shaft, an elbow, a whip of small links."""
    rope(name + 'a', pts[:2], [thick * 0.9, thick], mat, nu=14)
    rope(name + 'b', pts[1:], [thick * 0.95, thick * club, thick * club, thick * 0.7], mat, rings=rings, deep=0.14, nu=16)


# ------------------------------------------------------------------ the horde
@face
def wasp(m, x, z, r, open_, sway):
    """Runner. A yellow mask between two eyes that reach from the crown to the jaw."""
    dark = C.chitin('waspdark', '#2a140a', '#070302', '#c08040', rough=0.28, wet=0.9, grain=0.3)
    mask = C.chitin('waspmask', '#ffae12', '#5a2404', '#fff2b8', tone_up='#ffd860', rough=0.26, wet=0.9, grain=0.3)
    lump('jaw', (x - r * 0.10, 0, z), (r * 0.62, r * 0.90, r * 0.95), dark)

    def plate(q):
        ay = np.abs(q[..., 1])
        return -0.10 * bell(ay - 0.34 - 0.2 * q[..., 2], 0.05) - 0.09 * bell(q[..., 2] - 0.18, 0.05), {'tone': 0.7 * bell(ay, 0.12) - 1.3 * bell(np.hypot(ay * 1.4, q[..., 2] + 0.35) - 0.12, 0.10)}
    lump('mask', (x + r * 0.18, 0, z - r * 0.16), (r * 0.52, r * 0.50, r * 0.80), mask, deep=0.05, more=plate)
    lump('brow', (x + r * 0.02, 0, z + r * 0.62), (r * 0.60, r * 0.46, r * 0.36), mask, deep=0.05, more=lambda q: (0.0, {'tone': -1.4 * bell(q[..., 0] - 0.1, 0.20)}))
    for s in (-1, 1):
        C.ball(f'eye0{s}', (x + r * 0.12, s * r * 0.72, z + r * 0.16), (r * 0.50, r * 0.38, r * 0.80), lens(m), rot=(s * -0.20, 0, s * 0.25), nu=60, nv=44)
        a = v(x + r * 0.45, s * r * 0.36, z - r * 0.66)
        k = 0.45 + open_ * 0.5
        D.blade(f'cut{s}', [a, a + v(r * 0.40, s * r * k * 0.5, -r * 0.16), a + v(r * 0.72, s * r * (k * 0.3 - 0.15), -r * 0.28), a + v(r * 0.86, s * r * (k * 0.4 - 0.55), -r * 0.32)], r * 0.20, dark, squash=0.7, tone=(0.0, 0.5))
        b = v(x + r * 0.46, s * r * 0.18, z + r * 0.42)
        bent_feeler(f'ant{s}', [b, b + v(r * 0.75, s * r * 0.42, r * 0.70), b + v(r * 1.5, s * r * (0.95 + sway), r * 0.62), b + v(r * 2.2, s * r * (1.15 + sway * 2), r * 0.10)], r * 0.105, dark, club=1.25)
    for y, dx in ((-0.12, 0), (0.12, 0), (0, 0.13)):
        C.ball(f'dot{y}', (x + r * (0.02 + dx), r * y, z + r * 0.97), r * 0.065, m.glow, nu=14, nv=10)


@face
def toad(m, x, z, r, open_, sway):
    """Bloater. No neck, no teeth, no idea: a mouth as wide as its head and a throat full of light."""
    skin = C.MATS.get('puff') or m.flesh
    lipm = C.flesh('toadlip', '#c8a04a', '#3a2a08', '#ffe9a0', rough=0.25, wet=1.0, scale=0.6)
    at = scatter(40, (-0.9, -0.95, 0.75, 0.95), 0.17, seed=4)
    size = np.random.default_rng(2).uniform(0.035, 0.085, len(at))

    def warts(q):
        f = q.copy()
        f[..., 2] = 0
        return bumps(f, np.c_[at, np.zeros(len(at))], size, size * 0.8) * smooth(q[..., 2], 0.0, 0.1), {}
    lump('jaw', (x - r * 0.05, 0, z - r * 0.26), (r * 1.02, r * 1.36, r * 0.46), skin, deep=0.05)
    lump('helm', (x - r * 0.15, 0, z + r * 0.12), (r * 1.06, r * 1.38, r * 0.50), skin, deep=0.05, more=warts, nu=130, nv=80)
    C.ball('croak', (x + r * 0.30, 0, z - r * 0.62), (r * (0.62 + 0.25 * open_), r * (0.95 + 0.20 * open_), r * (0.46 + 0.16 * open_)), m.glow, lambda p: fbm(p / r, 2.0, 3) * 0.05 * r, nu=60, nv=40)
    lip = [(x - r * 0.06 + math.cos(a) * r * 1.04, math.sin(a) * r * 1.40, z - r * (0.06 + 0.24 * (abs(a) / 1.45) ** 2.2)) for a in np.linspace(-1.45, 1.45, 15)]
    rope('lipup', lip, [r * 0.07, r * 0.11, r * 0.11, r * 0.07], lipm, rings=0, nu=20, nv=120)
    rope('liplow', [(p[0] - r * 0.02, p[1] * 0.98, p[2] - r * 0.15) for p in lip], [r * 0.06, r * 0.10, r * 0.10, r * 0.06], lipm, nu=20, nv=120)
    for s in (-1, 1):
        lump(f'bulge{s}', (x + r * 0.02, s * r * 0.86, z + r * 0.50), (r * 0.42, r * 0.42, r * 0.36), skin, deep=0.05, nu=50, nv=34)
        C.eye(f'eye0{s}', (x + r * 0.18, s * r * 0.96, z + r * 0.68), r * 0.36, (0.45, s * 0.50, 0.75), round_eye(m), skin)
        C.ball(f'nose{s}', (x + r * 0.86, s * r * 0.17, z + r * 0.20), (r * 0.05, r * 0.07, r * 0.05), m.dark, nu=14, nv=10)


@face
def weevil(m, x, z, r, open_, sway):
    """Spitter. All snout: a hose with a nozzle that never stops dripping."""
    lump('jaw', (x - r * 0.25, 0, z), (r * 0.80, r * 0.84, r * 0.74), m.shell, more=lambda q: (0.05 * np.cos(q[..., 1] * 16) * smooth(q[..., 2], 0.0, 0.3), {}))
    tip = v(x + r * 1.95, 0, z - r * 0.62)
    hose = [v(x + r * 0.20, 0, z + r * 0.02), v(x + r * 0.95, 0, z + r * 0.10), v(x + r * 1.55, 0, z - r * 0.18), tip]
    rope('hose', hose, [r * 0.46, r * 0.34, r * 0.28, r * 0.27, r * 0.40], m.limb, rings=7, deep=0.13, nu=34)
    d = (tip - hose[2]).normalized()
    C.sac('nozzle', tip + d * r * 0.06, r * 0.27 * (1 + 0.35 * open_), m.glow, collar=gum(('#8a2a64', '#2a0820', '#e88ac0')), squash=1.0, seed=3)
    drip = C.slime('drip', '#a8ff2a', '#3a7a08', '#f0ffb0', power=0.5, clear=0.6)
    for i, (dx, dy, ln) in enumerate(((0.02, 0.10, 0.62), (-0.10, -0.14, 0.40), (0.12, -0.02, 0.28))):
        p = tip + v(r * dx, r * dy, -r * 0.22)
        C.tube(f'drip{i}', [p, p + v(0, 0, -r * ln * 0.6), p + v(0, 0, -r * ln)], [r * 0.085, r * 0.035, r * 0.075], drip, None, nu=14, nv=36)
    for s in (-1, 1):
        C.ball(f'eye0{s}', (x - r * 0.02, s * r * 0.60, z + r * 0.40), (r * 0.42, r * 0.36, r * 0.42), lens(m), nu=50, nv=36)
        b = v(x + r * 1.0, s * r * 0.26, z + r * 0.20)
        bent_feeler(f'ant{s}', [b, b + v(-r * 0.15, s * r * 0.95, r * 0.50), b + v(r * 0.45, s * r * (1.35 + sway), r * 0.35), b + v(r * 0.95, s * r * (1.45 + sway), r * 0.05)], r * 0.095, m.limb, club=1.5, rings=6)


@face
def lamprey(m, x, z, r, open_, sway):
    """Screamer. No face at all, only a round mouth with rings of teeth and a light deep down."""
    lipm = gum(('#d8405c', '#4a0818', '#ffb0b0'))
    inside = maw(('#6a0c22', '#12020a', '#c03a58'))
    k = 1 + 0.16 * open_
    with D.hang((x, 0, z), pitch=-(0.16 if LOOK['close'] else 0.72)):
        rope('neck', [(x - r * 1.2, 0, z), (x - r * 0.3, 0, z), (x + r * 0.55, 0, z)], [r * 0.60, r * 0.74, r * 0.92 * k, r * 1.02 * k], m.flesh, rings=6, deep=0.08, nu=60)
        front = x + r * 0.62
        ring('lips', (front, 0, z), (r * 0.98 * k, r * 0.98 * k), r * 0.20, lipm)
        bowl('maw', (front + r * 0.06, 0, z), (r * 0.92 * k, r * 0.92 * k), r * 1.1, inside)
        C.ball('throat', (front - r * 0.62, 0, z), (r * 0.20, r * 0.40, r * 0.40), m.glow, nu=36, nv=24)
        for j, (n, k1, back, ln) in enumerate(((18, 0.90, 0.02, 0.36), (14, 0.72, 0.22, 0.32), (10, 0.54, 0.44, 0.26))):
            for i in range(n):
                a = (i + 0.5 * (j % 2)) / n * TAU
                o = v(0, math.cos(a), math.sin(a))
                b = v(front - r * back, 0, z) + o * r * k1 * k
                D.thorn(f'ft{j}_{i}', b, b - o * r * ln + v(r * 0.16, 0, 0), r * 0.075, tooth())
        for s in (-1, 1):
            for i, q in enumerate((0.55, 1.05)):
                o = v(0, s * math.sin(q), math.cos(q))
                C.ball(f'eye{i}{s}', v(x + r * 0.42, 0, z) + o * r * 1.08 * k, r * (0.19 - 0.04 * i), bead(m), nu=24, nv=16)


@face
def crab(m, x, z, r, open_, sway):
    """Shield Brute. Eyes on stalks over the edge of its shield, two doors for a mouth, foam in between."""
    pale = C.chitin('crabpale', '#e8cf9a', '#4a2c10', '#fffbe8', tone_up='#fff4d0', rough=0.3, wet=0.9, grain=0.4)

    def top(p, rho, ang):
        q = p / r
        return (0.05 * fbm(q, 4, 3) + 0.10 * bell(rho - 0.90, 0.08) + 0.06 * np.cos(q[..., 1] * 9) * smooth(q[..., 0], 0.0, 0.5)) * r, {'tone': 0.6 * bell(rho - 0.88, 0.09) - 0.4 * smooth(rho, 0.7, 0.2)}
    lump('jaw', (x, 0, z - r * 0.25), (r * 0.72, r * 1.05, r * 0.62), m.limb)
    C.shell('helm', (x - r * 0.12, 0, z + r * 0.14), (r * 0.98, r * 1.30, r * 0.40), m.shell, top, outline=lambda a: 1 + 0.07 * np.cos(a * 9) * smooth(np.cos(a), 0.1, 0.5), steep=78, lip=r * 0.12, nu=140, nv=56, depth=r * 0.05, soft=(1.0, 3.5))
    for s in (-1, 1):
        e = v(x + r * 0.72, s * r * 0.72, z + r * 1.02)
        rope(f'stalk{s}', [(x + r * 0.48, s * r * 0.46, z + r * 0.30), (x + r * 0.58, s * r * 0.60, z + r * 0.72), e], [r * 0.17, r * 0.12, r * 0.15], m.shell, rings=3, nu=20)
        C.eye(f'eye0{s}', e + v(r * 0.04, 0, r * 0.10), r * 0.27, (0.55, s * 0.10, 0.8), m.eye, m.limb)
        o = open_ * 0.10
        lump(f'door{s}', (x + r * 0.70, s * r * (0.23 + o), z - r * 0.36), (r * 0.20, r * 0.22, r * 0.52), pale, deep=0.04, nu=50, nv=34, rot=(s * 0.10, 0, 0))
        lump(f'dooro{s}', (x + r * 0.58, s * r * (0.60 + o), z - r * 0.36), (r * 0.18, r * 0.18, r * 0.46), m.shell, deep=0.05, nu=40, nv=28, rot=(s * 0.16, 0, 0))
        for i in range(3):
            b = v(x + r * 0.86, s * r * (0.16 + i * 0.13), z + r * 0.06)
            rope(f'palp{s}{i}', [b, b + v(r * 0.22, s * r * 0.06, -r * 0.04), b + v(r * 0.26, s * r * 0.02, -r * 0.34)], [r * 0.055, r * 0.045, r * 0.025], pale, nu=10, nv=24)
        a = v(x + r * 0.84, s * r * 0.22, z + r * 0.26)
        rope(f'feel{s}', [a, a + v(r * 0.55, s * r * 0.45, r * 0.35), a + v(r * 0.95, s * r * (1.05 + sway), r * 0.30)], [r * 0.055, r * 0.04, r * 0.02], m.limb, rings=7, nu=12)
    if LOOK['close']:
        foam = C.slime('foam', '#f4f6e8', '#9aa890', '#ffffff', power=0.15, clear=0.7)
        rnd = random.Random(5)
        for i in range(26):
            C.ball(f'foam{i}', (x + r * rnd.uniform(0.80, 0.98), r * rnd.gauss(0, 0.20), z - r * rnd.uniform(0.35, 1.0)), r * rnd.uniform(0.05, 0.12), foam, nu=18, nv=12)


@face
def hopper(m, x, z, r, open_, sway):
    """Leaper. The long face of a grasshopper: eyes on top, a jaw far below, feelers down its whole back."""
    pale = C.chitin('hoppale', '#f0c060', '#5a2008', '#fff2c8', tone_up='#ffe08a', rough=0.3, wet=0.8, grain=0.3)

    def skin(q):
        ay = np.abs(q[..., 1])
        line = ay - 0.30
        return 0.05 * bell(ay, 0.08) - 0.05 * bell(line, 0.05), {'tone': 0.9 * bell(ay, 0.10) - 1.5 * bell(line - 0.12, 0.07) * smooth(q[..., 2], 0.35, 0.0)}
    lump('jaw', (x + r * 0.10, 0, z - r * 0.22), (r * 0.62, r * 0.62, r * 1.08), m.shell, deep=0.05, more=skin, rot=(0, -0.22, 0))
    lump('labrum', (x + r * 0.52, 0, z - r * 1.02), (r * 0.26, r * 0.42, r * 0.28), pale, deep=0.05, nu=50, nv=34)
    for s in (-1, 1):
        C.ball(f'eye0{s}', (x - r * 0.02, s * r * 0.54, z + r * 0.42), (r * 0.44, r * 0.32, r * 0.56), lens(m), rot=(s * -0.25, -0.35, s * 0.2), nu=60, nv=44)
        a = v(x + r * 0.42, s * r * (0.40 + 0.10 * open_), z - r * 1.12)
        D.blade(f'cut{s}', [a, a + v(r * 0.18, s * r * 0.06, -r * 0.16), a + v(r * 0.26, -s * r * 0.20, -r * 0.30)], r * 0.17, C.horn('beak', '#2a0c06', '#160604', '#8a4a2a'), squash=0.8)
        for i in range(2):
            b = v(x + r * (0.40 - i * 0.22), s * r * (0.34 + i * 0.14), z - r * 1.15)
            rope(f'palp{s}{i}', [b, b + v(r * 0.20, s * r * 0.14, -r * 0.24), b + v(r * 0.42, s * r * 0.06, -r * 0.42)], [r * 0.075, r * 0.06, r * 0.075], pale, nu=12, nv=28)
        f = v(x + r * 0.28, s * r * 0.20, z + r * 0.66)
        rope(f'ant{s}', [f, f + v(r * 0.75, s * r * 0.55, r * 0.85), f + v(r * 0.20, s * r * (1.7 + sway), r * 1.25), f + v(-r * 1.9, s * r * (2.5 + sway * 2), r * 0.9), f + v(-r * 3.4, s * r * (2.4 + sway * 3), r * 0.3)], [r * 0.10, r * 0.085, r * 0.07, r * 0.055, r * 0.03], m.limb, rings=26, deep=0.10, nu=14)


@face
def stag(m, x, z, r, open_, sway):
    """Necromancer. The skull of a deer that something else is using. The light in it is not its own."""
    bone = C.horn('skullbone', '#5a4c38', '#d2c6a0', '#fffbe8', rough=0.5, scale=0.7, wet=0.25)
    hole = C.flesh('hole', '#0c0a0c', '#020202', '#1c1a20', rough=0.8, sss=0.0, wet=0.0)

    def cracks(q):
        c = C.noise(q, 3.2, 3)
        return -0.06 * bell(c, 0.03) - 0.05 * bell(np.abs(q[..., 1]), 0.03), {'tone': 0.75 - 0.6 * bell(c, 0.04)}
    lump('helm', (x - r * 0.22, 0, z + r * 0.16), (r * 0.78, r * 0.68, r * 0.58), bone, deep=0.05, more=cracks, nu=110, nv=70)
    nose = [v(x + r * 0.05, 0, z + r * 0.12), v(x + r * 0.80, 0, z - r * 0.06), v(x + r * 1.60, 0, z - r * 0.34)]

    def beak(p, u, a):
        return r * (0.05 * bell(a, 0.3) - 0.07 * bell(np.abs(a) - 0.9, 0.18) * smooth(u, 0.1, 0.4) + 0.03 * fbm(p / r, 4, 3)), {'tone': 0.75 - 0.9 * smooth(np.abs(a), 1.4, 2.4)}
    C.tube('snout', nose, [r * 0.52, r * 0.42, r * 0.28, r * 0.24, r * 0.20], bone, beak, nu=44, nv=90, squash=0.82, depth=r * 0.05)
    C.ball('nose', (x + r * 1.44, 0, z - r * 0.12), (r * 0.30, r * 0.11, r * 0.10), hole, rot=(0, 0.33, 0), nu=30, nv=20)
    with D.hang((x - r * 0.35, 0, z - r * 0.25), pitch=0.16 + 0.34 * open_):
        for s in (-1, 1):
            rope(f'jaw{s}', [(x - r * 0.35, s * r * 0.44, z - r * 0.18), (x + r * 0.45, s * r * 0.30, z - r * 0.52), (x + r * 1.42, s * r * 0.09, z - r * 0.62)], [r * 0.13, r * 0.12, r * 0.10, r * 0.09], bone, nu=20, tone=0.6)
            for i in range(4):
                b = lerp(v(x + r * 0.45, s * r * 0.28, z - r * 0.44), v(x + r * 1.36, s * r * 0.09, z - r * 0.54), i / 3)
                C.ball(f'tl{s}{i}', b, (r * 0.08, r * 0.05, r * 0.10), tooth(), nu=14, nv=10, tone=0.7)
    for s in (-1, 1):
        for i in range(5):
            b = lerp(v(x + r * 0.42, s * r * 0.34, z - r * 0.22), v(x + r * 1.42, s * r * 0.15, z - r * 0.48), i / 4)
            C.ball(f'tu{s}{i}', b, (r * 0.09, r * 0.055, r * 0.12), tooth(), nu=14, nv=10, tone=0.7)
        C.ball(f'pit{s}', (x + r * 0.14, s * r * 0.45, z + r * 0.24), (r * 0.32, r * 0.24, r * 0.29), hole, nu=36, nv=24)
        C.ball(f'eye0{s}', (x + r * 0.25, s * r * 0.55, z + r * 0.27), r * 0.17, m.glow, nu=26, nv=18)
        # Antlers: from above they are the widest thing on the field.
        b = v(x - r * 0.38, s * r * 0.36, z + r * 0.58)
        way = [b, b + v(-r * 0.55, s * r * 0.75, r * 0.45), b + v(-r * 0.35, s * r * 1.75, r * 0.80), b + v(r * 0.65, s * r * 2.35, r * 1.05), b + v(r * 1.75, s * r * 2.15, r * 1.20)]
        rope(f'horn{s}', way, [r * 0.18, r * 0.155, r * 0.13, r * 0.10, r * 0.03], bone, nu=20, nv=90, tone=0.55)
        c, _ = C.spline(way, 101)
        for i, (u, dx, dy, ln) in enumerate(((22, 1.0, 0.15, 0.75), (46, 1.0, -0.10, 1.05), (56, -0.7, 0.8, 0.70), (70, 0.75, 0.75, 0.75), (84, 0.6, -0.75, 0.55))):
            p = Vector(c[u])
            o = v(dx, s * dy, 0.45).normalized()
            D.thorn(f'tine{s}{i}', p, p + o * r * ln, r * 0.10, bone, bend=(0, 0, r * 0.06))


@face
def centipede(m, x, z, r, open_, sway):
    """Crawler. A flat lid with two claws under it. The claws are the mouth."""
    fang = C.horn('venom', '#d85a1c', '#8a2408', '#140302', rough=0.2, wet=1.0)

    def lid(p, rho, ang):
        q = p / r
        ay = np.abs(q[..., 1])
        return (0.05 * fbm(q, 3, 3) - 0.07 * bell(ay, 0.03) - 0.06 * bell(np.hypot(q[..., 0] + 1.0, q[..., 1]) - 0.75, 0.04)) * r, {'tone': 0.5 * smooth(rho, 0.7, 0.2) - 0.7 * smooth(rho, 0.75, 1.0)}
    lump('jaw', (x, 0, z - r * 0.18), (r * 0.80, r * 0.86, r * 0.34), m.limb)
    C.shell('helm', (x - r * 0.10, 0, z), (r * 1.0, r * 1.04, r * 0.46), m.shell, lid, steep=84, lip=r * 0.12, nu=110, nv=50, depth=r * 0.05, soft=(1.0, 3.5))
    for s in (-1, 1):
        for i, (dx, dy, dz, k) in enumerate(((0.50, 0.62, 0.30, 0.17), (0.24, 0.80, 0.30, 0.13), (0.66, 0.40, 0.26, 0.10), (0.02, 0.86, 0.32, 0.09))):
            C.ball(f'eye{i}{s}', (x + r * dx, s * r * dy, z + r * dz), r * k, bead(m), nu=20, nv=14)
        w = 1.0 + 0.45 * open_
        pts = [v(x - r * 0.35, s * r * 0.80, z - r * 0.22), v(x + r * 0.40, s * r * 1.22 * w, z - r * 0.24), v(x + r * 1.20, s * r * 1.02 * w, z - r * 0.30), v(x + r * 1.68, s * r * (0.36 * w), z - r * 0.36)]
        D.blade(f'claw{s}', pts, r * 0.36, fang, squash=0.72, full=0.8, tone=(0.35, 0.95), streak=False)
        C.ball(f'drop{s}', pts[-1] + v(r * 0.03, 0, -r * 0.03), r * 0.085, m.glow, nu=16, nv=12)
        a = v(x + r * 0.70, s * r * 0.30, z + r * 0.12)
        rope(f'ant{s}', [a, a + v(r * 0.9, s * r * 0.55, r * 0.5), a + v(r * 1.7, s * r * (1.35 + sway), r * 0.4), a + v(r * 2.0, s * r * (2.1 + sway * 2), 0)], [r * 0.12, r * 0.10, r * 0.08, r * 0.04], m.limb, rings=13, deep=0.16, nu=14)


@face
def hound(m, x, z, r, open_, sway):
    """Dog. The one that does bite: a long jaw full of needles, ears laid back, a tongue that can't keep up."""
    t = tooth()
    hide = m.shell
    pink = gum(('#b8485a', '#3a0c18', '#ffa8a8'))

    def snarl(p, rho, ang):
        q = p / r
        ay = np.abs(q[..., 1])
        h = 0.10 * bell(ay, 0.10) + 0.05 * np.sin(q[..., 0] * 17 + ay * 6) * smooth(q[..., 0], 0.1, 0.5)
        return (h + fbm(q, 4, 3) * 0.05) * r, {'tone': 0.6 * bell(ay, 0.14) - 0.6 * smooth(rho, 0.7, 1.0)}
    shape = lambda a: 1 - 0.30 * smooth(np.abs(D.ang_(a)), 0.9, 0.35) * 0 - 0.12 * bell(np.abs(D.ang_(a)) - 0.75, 0.3)
    C.shell('helm', (x + r * 0.35, 0, z + r * 0.05), (r * 1.62, r * 0.62, r * 0.52), hide, snarl, outline=shape, steep=82, lip=r * 0.10, nu=150, nv=56, depth=r * 0.05, soft=(1.0, 3.5))
    lump('skullb', (x - r * 0.45, 0, z + r * 0.08), (r * 0.80, r * 0.80, r * 0.60), hide)
    C.ball('nose', (x + r * 1.88, 0, z + r * 0.16), (r * 0.18, r * 0.24, r * 0.16), m.dark, nu=30, nv=20)
    C.ball('maw', (x + r * 0.45, 0, z - r * 0.16), (r * 1.25, r * 0.42, r * 0.20), maw(), nu=40, nv=26)
    gape = 0.12 + 0.40 * open_
    with D.hang((x - r * 0.55, 0, z - r * 0.15), pitch=gape):
        rope('jaw', [(x - r * 0.45, 0, z - r * 0.34), (x + r * 0.6, 0, z - r * 0.42), (x + r * 1.62, 0, z - r * 0.36)], [r * 0.50, r * 0.44, r * 0.34, r * 0.22], m.limb, nu=40, squash=0.55)
        for s in (-1, 1):
            for i in range(8):
                u = i / 7
                b = v(x + r * (0.15 + 1.45 * u), s * r * (0.44 - 0.26 * u ** 2), z - r * 0.26)
                D.thorn(f'lt{s}{i}', b, b + v(r * 0.05, s * r * 0.05, r * (0.52 if i == 6 else 0.28)), r * (0.09 if i == 6 else 0.065), t)
        rope('tongue', [(x + r * 0.1, 0, z - r * 0.22), (x + r * 0.9, -r * 0.12, z - r * 0.18), (x + r * 1.35, -r * 0.50, z - r * 0.40), (x + r * 1.25, -r * 0.72, z - r * 0.95)], [r * 0.20, r * 0.20, r * 0.19, r * 0.10], pink, nu=26, squash=0.45)
    for s in (-1, 1):
        for i in range(9):
            u = i / 8
            b = v(x + r * (0.05 + 1.75 * u), s * r * (0.56 - 0.34 * u ** 2.2), z - r * 0.02)
            D.thorn(f'ut{s}{i}', b, b + v(r * 0.06, s * r * 0.07, -r * (0.62 if i == 7 else 0.30)), r * (0.10 if i == 7 else 0.065), t)
        C.eye(f'eye0{s}', (x + r * 0.12, s * r * 0.50, z + r * 0.42), r * 0.22, (0.6, s * 0.5, 0.6), m.eye, m.dark)
        a = v(x - r * 0.62, s * r * 0.50, z + r * 0.42)
        D.blade(f'ear{s}', [a, a + v(-r * 0.45, s * r * 0.42, r * 0.55), a + v(-r * 1.15, s * r * 0.62, r * 0.80), a + v(-r * 1.95, s * r * 0.62, r * 0.75)], r * 0.36, m.limb, squash=0.35, full=0.6, up=(0.4, s * 1.0, 0.3), tone=(0.6, 1.2))


@face
def visor(m, x, z, r, open_, sway):
    """Armored Soldier. The head of a soldier ant: a closed helmet, two eyes behind a slit, shears in front."""
    def dome(p, rho, ang):
        q = p / r
        ay = np.abs(q[..., 1])
        h = 0.14 * bell(ay, 0.08) - 0.07 * bell(ay - 0.42 - 0.2 * q[..., 0], 0.05) + 0.07 * bell(rho - 0.9, 0.08)
        return (h + fbm(q, 3.5, 3) * 0.06) * r, {'tone': 0.7 * bell(ay, 0.12) + 0.4 * bell(rho - 0.88, 0.08) - 0.4 * smooth(rho, 0.5, 0.8)}
    heart = lambda a: 1 + 0.15 * bell(np.abs(D.ang_(a)) - 2.35, 0.42) - 0.16 * bell(np.abs(D.ang_(a)) - math.pi, 0.28)
    C.shell('helm', (x - r * 0.06, 0, z + r * 0.10), (r * 1.04, r * 1.06, r * 0.62), m.shell, dome, outline=heart, steep=84, lip=r * 0.12, nu=150, nv=60, depth=r * 0.05, soft=(1.0, 3.5))
    lump('jaw', (x - r * 0.02, 0, z - r * 0.36), (r * 0.98, r * 0.92, r * 0.52), m.shell, more=lambda q: (0.05 * np.cos(q[..., 1] * 18) * smooth(q[..., 0], 0.3, 0.6), {}))
    # The slit, and what looks out of it.
    arc = [(x - r * 0.02 + math.cos(a) * r * 0.97, math.sin(a) * r * 0.98, z - r * 0.02) for a in np.linspace(-1.0, 1.0, 9)]
    C.tube('slit', arc, [r * 0.05, r * 0.15, r * 0.15, r * 0.05], m.dark, None, nu=18, nv=60)
    iron = C.horn('shears', '#33401a', '#cdb887', '#fff8e0', scale=0.6, rough=0.25, wet=0.8)
    for s in (-1, 1):
        C.ball(f'eye0{s}', (x + r * 0.90, s * r * 0.40, z), (r * 0.15, r * 0.20, r * 0.10), bead(m), rot=(s * 0.35, 0, s * 0.35), nu=26, nv=18)
        w = 1.0 + 0.40 * open_
        pts = [v(x + r * 0.62, s * r * 0.60, z - r * 0.40), v(x + r * 1.30, s * r * 1.02 * w, z - r * 0.34), v(x + r * 2.05, s * r * 0.80 * w, z - r * 0.34), v(x + r * 2.45, s * r * (0.05 + 0.45 * open_), z - r * 0.36)]
        D.blade(f'jaw{s}', pts, r * 0.30, iron, squash=0.45, full=0.8, tone=(0.05, 0.6))
        c, _ = C.spline(pts, 51)
        for j, u in enumerate((20, 28, 36)):
            b = Vector(c[u]) - v(0, s * r * 0.12, 0)
            D.thorn(f'jt{s}{j}', b, b + v(r * 0.05, -s * r * 0.26, 0), r * 0.09, iron)
        a = v(x + r * 0.70, s * r * 0.52, z + r * 0.42)
        bent_feeler(f'ant{s}', [a, a + v(r * 0.30, s * r * 0.85, r * 0.50), a + v(r * 0.95, s * r * (1.30 + sway), r * 0.40), a + v(r * 1.35, s * r * (1.35 + sway), r * 0.15)], r * 0.085, m.limb, club=1.3, rings=7)


@face
def dynamo(m, x, z, r, open_, sway):
    """Electric. Six lamps for eyes and a spark that never lands between two poles."""
    copper = C.metal('copper', '#d8702a', '#3a1204', '#ffd0a0')
    lump('jaw', (x - r * 0.06, 0, z), (r * 0.88, r * 0.92, r * 0.72), m.shell, more=lambda q: (0.06 * np.cos(np.arctan2(q[..., 1], q[..., 2]) * 12) * smooth(q[..., 0], 0.5, 0.2), {}))
    for i, (a, up, k) in enumerate(((0.30, 0.30, 0.20), (0.78, 0.26, 0.17), (0.46, 0.66, 0.13))):
        for s in (-1, 1):
            at = v(x - r * 0.06 + math.cos(a) * r * (0.84 - 0.25 * (i == 2)), s * math.sin(a) * r * 0.88, z + r * up)
            ring_ = C.metal('steelrim', '#6a7684', '#12161c', '#e8f0f8')
            C.ball(f'cup{i}{s}', at - v(math.cos(a), s * math.sin(a), 0.2) * r * 0.07, r * k * 1.28, ring_, nu=26, nv=18)
            C.ball(f'eye{i}{s}', at, r * k, bead(m), nu=26, nv=18)
    for s in (-1, 1):
        p = v(x + r * 1.10, s * r * 0.17, z - r * 0.40)
        rope(f'pole{s}', [(x + r * 0.45, s * r * 0.62, z - r * 0.30), (x + r * 0.90, s * r * 0.52, z - r * 0.40), p], [r * 0.16, r * 0.13, r * 0.05], copper, rings=5, nu=20)
        b = v(x + r * 0.05, s * r * 0.45, z + r * 0.50)
        way = [b, b + v(r * 0.45, s * r * 0.65, r * 0.60), b + v(r * 1.25, s * r * 0.80, r * 0.75), b + v(r * 2.05, s * r * 0.35, r * 0.62)]
        rope(f'coil{s}', way, [r * 0.17, r * 0.19, r * 0.16, r * 0.11], copper, rings=12, deep=0.26, nu=22)
        C.ball(f'node{s}', way[-1], r * 0.25 * (1 + 0.25 * open_), m.glow, nu=30, nv=20)
    C.ball('spark', (x + r * 1.10, 0, z - r * 0.40), r * (0.17 + 0.10 * open_), m.glow, nu=26, nv=18)


@face
def cyclops(m, x, z, r, open_, sway):
    """Bomber. One eye, wide open, and teeth pressed together: it knows what happens next."""
    lump('jaw', (x - r * 0.10, 0, z - r * 0.06), (r * 0.92, r * 0.94, r * 0.84), m.shell)
    at = v(x + r * 0.42, 0, z + r * 0.36)
    lids = gum(('#a8482a', '#2a0a04', '#ffb890'))
    C.eye('eye0', at, r * 0.62, (0.55, 0, 0.85), round_eye(m), lids)
    if not LOOK['close']:
        ring_at = at - v(r * 0.10, 0, r * 0.14)
        d = v(0.55, 0, 0.85).normalized()
        side = v(0, 1, 0)
        up = d.cross(side)
        pts = [ring_at + (side * math.cos(a) + up * math.sin(a)) * r * 0.62 for a in np.linspace(0, TAU, 30)]
        C.tube('lidring', pts, [r * 0.15] * 6, lids, None, nu=16, nv=90, up=tuple(d), round_ends=(False, False))
    bite = C.horn('peg', '#8a6a40', '#efdcae', '#fffaf0', scale=0.4, wet=0.9, rough=0.2)
    C.ball('maw', (x + r * 0.58, 0, z - r * 0.46), (r * 0.30, r * 0.62, r * 0.30), maw(), nu=40, nv=26)
    for up_, n in ((1, 6), (-1, 5)):
        for i in range(n):
            a = lerp(-0.72, 0.72, i / (n - 1))
            C.ball(f'peg{up_}{i}', (x + r * (0.36 + 0.52 * math.cos(a)), r * 0.68 * math.sin(a), z - r * (0.46 - up_ * 0.115)), (r * 0.075, r * 0.092, r * 0.125), bite, nu=20, nv=14, tone=0.75)
    ring('lips', (x + r * 0.76, 0, z - r * 0.46), (r * 0.56, r * 0.27), r * 0.075, lids)
    for s in (-1, 1):
        a = v(x + r * 0.05, s * r * 0.50, z + r * 0.62)
        rope(f'ant{s}', [a, a + v(r * 0.20, s * r * 0.55, r * 0.55), a + v(r * 0.65, s * r * (0.85 + sway), r * 0.50)], [r * 0.09, r * 0.07, r * 0.05], m.limb, rings=5, nu=12)


@face
def starnose(m, x, z, r, open_, sway):
    """Burrower. Nearly blind. It feels you with a star of pink fingers."""
    fur = C.horn('molefur', '#1c100a', '#5a3a24', '#b08458', rough=0.65, wet=0.05)
    skin = C.flesh('moleskin', '#4a2f1e', '#140a05', '#8a6040', rough=0.6, wet=0.1)
    pink = C.flesh('star', '#f07a8a', '#6a1424', '#ffd8d4', rough=0.28, wet=1.0, sss=0.3)
    lump('jaw', (x - r * 0.25, 0, z), (r * 1.0, r * 0.88, r * 0.78), skin)
    D.fuzz('hair', ((x - r * 0.25, 0, z), (r * 0.98, r * 0.86, r * 0.76)), 420, r * 0.32, r * 0.036, fur, np.random.default_rng(8), back=0.9)
    rope('snout', [(x + r * 0.35, 0, z - r * 0.02), (x + r * 0.80, 0, z - r * 0.05), (x + r * 1.10, 0, z - r * 0.05)], [r * 0.52, r * 0.42, r * 0.40], pink, rings=3, nu=40)
    n = 18
    tip = v(x + r * 1.14, 0, z - r * 0.03)
    k = 1 + 0.18 * open_
    for i in range(n):
        a = (i + 0.5) / n * TAU
        o = v(0, math.sin(a), math.cos(a))
        w = 0.80 + 0.20 * abs(math.sin(a))
        rope(f'ray{i}', [tip + o * r * 0.22, tip + o * r * 0.62 * w * k + v(r * 0.10, 0, 0), tip + o * r * 1.05 * w * k + v(r * (0.34 - 0.12 * open_), 0, 0)], [r * 0.105, r * 0.125, r * 0.085], pink, rings=5, deep=0.10, nu=14, nv=36)
    lump('pad', tip + v(r * 0.06, 0, 0), (r * 0.16, r * 0.34, r * 0.34), pink, nu=40, nv=26)
    for s in (-1, 1):
        C.ball(f'hole{s}', tip + v(r * 0.20, s * r * 0.13, 0), (r * 0.05, r * 0.08, r * 0.08), m.dark, nu=16, nv=12)
        C.ball(f'eye0{s}', (x + r * 0.38, s * r * 0.54, z + r * 0.44), r * 0.13, bead(m), nu=22, nv=16)
        C.ball(f'buck{s}', (x + r * 0.86, s * r * 0.10, z - r * 0.62), (r * 0.07, r * 0.09, r * 0.24), tooth(('#8a5a20', '#f0c878', '#fff4d0')), rot=(0, -0.2, 0), nu=20, nv=16, tone=0.6)


@face
def moth(m, x, z, r, open_, sway):
    """Wraith. Eyes like lamps in white fur, a tongue rolled up like a spring."""
    fur = C.horn('mothfur', '#6a6ca8', '#d8dcfa', '#ffffff', rough=0.7, wet=0.0)
    skin = C.flesh('mothskin', '#a8acd8', '#3a3c70', '#ffffff', rough=0.6, wet=0.1)
    lump('jaw', (x - r * 0.10, 0, z), (r * 0.74, r * 0.72, r * 0.80), skin)
    D.fuzz('mane', ((x - r * 0.18, 0, z), (r * 0.78, r * 0.80, r * 0.84)), 380, r * 0.42, r * 0.036, fur, np.random.default_rng(5), back=0.5)
    for s in (-1, 1):
        C.ball(f'eye0{s}', (x + r * 0.20, s * r * 0.62, z + r * 0.18), (r * 0.52, r * 0.46, r * 0.60), lens(m, power=0.5), nu=60, nv=44)
        b = v(x + r * 0.60, s * r * 0.20, z - r * 0.30)
        rope(f'palp{s}', [b, b + v(r * 0.38, s * r * 0.08, r * 0.06), b + v(r * 0.55, s * r * 0.10, r * 0.55)], [r * 0.15, r * 0.17, r * 0.06], skin, nu=18)
        p = np.array([tuple(lerp(b, b + v(r * 0.5, s * r * 0.1, r * 0.4), u)) for u in np.linspace(0.1, 1, 60)])
        rnd = np.random.default_rng(int(s + 3))
        C.bristles(f'pf{s}', p, p + rnd.normal(0, 1, (60, 3)) * r * 0.13 + np.array([0, 0, r * 0.16]), r * 0.026, fur, sides=4)
    c = v(x + r * 0.92, 0, z - r * 0.62)
    coil = [c + v(math.sin(q) * r * (0.07 + 0.055 * q), 0, math.cos(q) * r * (0.07 + 0.055 * q)) for q in np.linspace(0, TAU * 1.12, 22)]
    rope('coil', coil + [v(x + r * 0.62, 0, z - r * 0.20)], [r * 0.055, r * 0.075, r * 0.09, r * 0.10], C.horn('coilm', '#2a2a50', '#6a70b0', '#c8d0ff', wet=0.8), rings=22, deep=0.08, nu=16, nv=160)


@face
def widow(m, x, z, r, open_, sway, eyes=((0.70, 0.27, 0.22, 0.31), (0.50, 0.70, 0.30, 0.18), (0.20, 0.40, 0.66, 0.15), (-0.12, 0.62, 0.62, 0.12)), hair=None, big=1.0):
    """Webber. Eight eyes, two hairy trunks with a fang folded under each, and hands that never rest."""
    hair = hair or C.MATS.get('hair') or m.horn
    black = C.horn('fangs', '#7a1c14', '#1a0606', '#2a1010', rough=0.12, wet=1.0)
    lump('jaw', (x - r * 0.20, 0, z), (r * 0.95, r * 0.94, r * 0.78), m.shell)
    D.fuzz('hh', ((x - r * 0.20, 0, z), (r * 0.94, r * 0.93, r * 0.78)), 150, r * 0.30, r * 0.026, hair, np.random.default_rng(9))
    shine = C.facets('widoweye', m.look, '#04060a', C.blend(m.look, '#ffffff', 0.5), power=0.55, scale=6)
    for i, (dx, dy, dz, k) in enumerate(eyes):
        for s in (-1, 1):
            C.ball(f'eye{i}{s}', (x + r * dx, s * r * dy, z + r * dz), r * k, shine, nu=34, nv=24)
    for s in (-1, 1):
        w = 0.10 * open_
        top, end = v(x + r * 0.66, s * r * 0.27, z - r * 0.18), v(x + r * 0.98, s * r * (0.32 + w), z - r * 0.92 * big)
        rope(f'chel{s}', [top, lerp(top, end, 0.5) + v(r * 0.14, s * r * 0.04, 0), end], [r * 0.27, r * 0.33 * big, r * 0.24], m.limb, nu=34)
        rnd = np.random.default_rng(int(s + 5))
        u = rnd.uniform(0.05, 1, 90)[:, None]
        a = rnd.uniform(-1.6, 1.6, 90)
        o = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
        p = np.array(tuple(top)) * (1 - u) + np.array(tuple(end)) * u + np.array([r * 0.14, 0, 0]) * np.sin(u * math.pi) + o * r * 0.25
        C.bristles(f'ch{s}', p, p + (o + np.array([0, 0, -0.8])) * r * rnd.uniform(0.10, 0.22, (90, 1)), r * 0.022, hair, sides=4)
        C.spike(f'fang{s}', end + v(0, 0, -r * 0.08), end + v(-r * 0.12 + r * 0.2 * open_, -s * r * (0.20 - 0.10 * open_), -r * 0.58 * big), r * 0.125, black, bend=(r * 0.14, s * r * 0.07, 0), rings=0)
        b = v(x + r * 0.42, s * r * 0.72, z - r * 0.28)
        e, h = b + v(r * 0.85, s * r * 0.62, r * 0.55), b + v(r * 1.75, s * r * (0.42 + sway), -r * 0.15)
        D.bone(f'pal{s}', [b, lerp(b, e, 0.5), e], [r * 0.13, r * 0.17, r * 0.12], m.limb)
        D.bone(f'pam{s}', [e, lerp(e, h, 0.5), h], [r * 0.12, r * 0.18, r * 0.22, r * 0.10], m.shell)


@face
def axolotl(m, x, z, r, open_, sway):
    """Medic. It smiles. It means it, too: that is what makes it so annoying."""
    skin = C.MATS.get('pearl') or m.flesh
    pink = C.flesh('gill', '#ff4a78', '#7a0c2c', '#ffc0cc', rough=0.3, wet=1.0, sss=0.3, lit='#ff3a6a', lit_str=0.5)
    line = C.flesh('smile', '#a82a4c', '#2a0412', '#d86a80', rough=0.3)
    lump('helm', (x, 0, z), (r * 1.08, r * 1.24, r * 0.66), skin, deep=0.04, more=lambda q: (0.05 * bell(np.abs(q[..., 1]) - 0.5, 0.2) * smooth(q[..., 0], 0.0, 0.4), {}), nu=120, nv=80)
    mouth = [(x + math.cos(a) * r * (1.05 - 0.02 * abs(a)), math.sin(a) * r * 1.21, z - r * (0.24 - 0.30 * (abs(a) / 1.15) ** 2.4)) for a in np.linspace(-1.15, 1.15, 13)]
    C.tube('smile', mouth, [r * 0.03, r * (0.06 + 0.05 * open_), r * (0.06 + 0.05 * open_), r * 0.03], line, None, nu=14, nv=90)
    for s in (-1, 1):
        C.eye(f'eye0{s}', (x + r * 0.52, s * r * 0.88, z + r * 0.26), r * 0.24, (0.5, s * 0.5, 0.7), round_eye(m), skin)
        C.ball(f'cheek{s}', (x + r * 0.74, s * r * 0.80, z - r * 0.02), (r * 0.16, r * 0.17, r * 0.13), pink, nu=24, nv=16)
        for i, (q, up, ln) in enumerate(((1.25, 0.35, 1.45), (1.85, 0.62, 1.75), (2.45, 0.40, 1.50))):
            q = q + sway * 0.5
            o = v(math.cos(q), s * math.sin(q), up)
            b = v(x - r * (0.30 + 0.12 * i), s * r * (0.92 - 0.12 * i), z + r * 0.16)
            way = [b, b + o * r * ln * 0.55 + v(0, 0, r * 0.16), b + o * r * ln]
            rope(f'gill{s}{i}', way, [r * 0.17, r * 0.13, r * 0.05], pink, nu=16)
            c, _ = C.spline(way, 15)
            for j in range(2, 15):
                d = (Vector(c[min(j + 1, 14)]) - Vector(c[j - 1])).normalized()
                n = v(-d.y, d.x, 0).normalized()
                for e in (-1, 1):
                    D.thorn(f'gf{s}{i}{j}{e}', Vector(c[j]), Vector(c[j]) + (n * e + d * 0.5) * r * 0.42 * math.sin(0.5 + j / 14 * 2.3), r * 0.045, pink)


@face
def walrus(m, x, z, r, open_, sway):
    """Icer. A walrus made of winter: a beard of icicles and two tusks."""
    ice = C.MATS.get('ice') or C.ice('ice')
    pad = C.chitin('muzzle', '#c8e0ee', '#2a4a6c', '#ffffff', tone_up='#ffffff', rough=0.4, wet=0.5, grain=0.4)
    lump('jaw', (x - r * 0.12, 0, z), (r * 0.98, r * 0.96, r * 0.80), m.shell, more=lambda q: (0.06 * np.cos(q[..., 1] * 13) * smooth(q[..., 2], 0.1, 0.4), {}))
    rnd = random.Random(3)
    for s in (-1, 1):
        lump(f'muz{s}', (x + r * 0.72, s * r * 0.33, z - r * 0.26), (r * 0.44, r * 0.42, r * 0.36), pad, deep=0.06, nu=50, nv=34)
        C.eye(f'eye0{s}', (x + r * 0.56, s * r * 0.50, z + r * 0.34), r * 0.25, (0.6, s * 0.35, 0.75), m.eye, m.shell)
        b = v(x + r * 0.86, s * r * 0.36, z - r * 0.44)
        C.crystal(f'tusk{s}', b, b + v(r * 0.95, s * r * 0.20, -r * 0.72), r * 0.19, ice, sides=6, seed=3 + s, cut=0.55)
        for i in range(3):  # brows
            p = v(x + r * (0.62 - i * 0.24), s * r * (0.36 + i * 0.24), z + r * 0.62)
            C.crystal(f'brow{s}{i}', p - v(r * 0.12, 0, 0), p + v(r * (0.42 - i * 0.12), s * r * 0.22, r * 0.22), r * 0.13, ice, seed=i + 9)
    lump('nose', (x + r * 1.02, 0, z - r * 0.04), (r * 0.17, r * 0.20, r * 0.14), m.dark, nu=30, nv=20)
    for i in range(9):
        a = lerp(-1.1, 1.1, i / 8)
        b = v(x + r * (0.18 + 0.66 * math.cos(a)), r * 0.70 * math.sin(a), z - r * 0.50)
        C.crystal(f'beard{i}', b, b + v(r * 0.10 * math.cos(a), r * 0.12 * math.sin(a), -r * rnd.uniform(0.45, 0.85)), r * 0.11, ice, sides=5, seed=i + 20, cut=0.6)


@face
def pangolin(m, x, z, r, open_, sway):
    """Roller. A cone of a face under a hood of scales, ears to the side, a tongue as long as its head."""
    skin = C.flesh('pangskin', '#8a9ab4', '#1c2a40', '#dce8f8', rough=0.4, wet=0.5)
    pink = gum(('#d8607a', '#4a1024', '#ffb0bc'))
    rope('jaw', [(x - r * 0.55, 0, z), (x + r * 0.35, 0, z - r * 0.02), (x + r * 1.05, 0, z - r * 0.14), (x + r * 1.65, 0, z - r * 0.30)], [r * 0.72, r * 0.64, r * 0.44, r * 0.28, r * 0.17], skin, rings=6, deep=0.04, nu=44)
    C.ball('nose', (x + r * 1.70, 0, z - r * 0.28), (r * 0.14, r * 0.17, r * 0.13), m.dark, nu=26, nv=18)
    for i, (dx, w, up) in enumerate(((0.55, 0.42, 0.24), (0.20, 0.62, 0.38), (-0.18, 0.78, 0.46))):  # scales, the front one on top
        n = 1 + i
        for j in range(-n, n + 1):
            if (j + n) % 2:
                continue
            y = j / max(1, n) * w * 0.62 if n else 0
            C.shell(f'scale{i}{j}', (x + r * (dx - 0.06 * abs(j)), r * y, z + r * (up - 0.10 * abs(j))), (r * 0.42, r * 0.34, r * 0.26), m.shell,
                    lambda p, rho, ang: (r * (0.05 * np.cos(p[..., 1] / r * 26) * smooth(rho, 1.0, 0.7) + 0.05 * bell(rho - 0.9, 0.08)), {'tone': 0.9 * bell(rho - 0.9, 0.10) - 0.4 * smooth(rho, 0.5, 0.0)}),
                    outline=lambda a: 1 + 0.28 * bell(D.ang_(a), 0.45), rot=(-0.35 * y, 0.18, 0), steep=76, lip=r * 0.07, nu=60, nv=30, depth=r * 0.04, soft=(1.0, 3.5))
    for s in (-1, 1):
        C.eye(f'eye0{s}', (x + r * 0.66, s * r * 0.44, z + r * 0.16), r * 0.19, (0.55, s * 0.6, 0.55), m.eye, m.dark)
        a = v(x - r * 0.20, s * r * 0.66, z + r * 0.36)
        D.blade(f'ear{s}', [a, a + v(-r * 0.05, s * r * 0.45, r * 0.42), a + v(-r * 0.35, s * r * 0.95, r * 0.60)], r * 0.34, skin, squash=0.4, full=0.5, up=(1, 0, 0.4), tone=(0.6, 1.2))
    k = 0.55 + 0.45 * open_
    rope('tongue', [(x + r * 1.55, 0, z - r * 0.38), (x + r * (1.6 + k * 0.6), r * 0.10, z - r * 0.55), (x + r * (1.6 + k * 1.1), -r * 0.12, z - r * 0.45)], [r * 0.07, r * 0.06, r * 0.045], pink, nu=12, nv=50)


@face
def tick(m, x, z, r, open_, sway):
    """Parasite. No room for a face, only for the drill."""
    dark = C.chitin('tickdark', '#5a1c10', '#120302', '#f0a070', rough=0.25, wet=1.0, grain=0.3)
    steel = C.horn('drill', '#8a3018', '#d89a6a', '#fff0dc', scale=0.6, wet=0.8, rough=0.2)
    lump('jaw', (x - r * 0.05, 0, z), (r * 0.62, r * 0.66, r * 0.42), dark)
    ln = 1.75 + 0.5 * open_
    C.spike('drill', (x + r * 0.35, 0, z - r * 0.02), (x + r * ln, 0, z - r * 0.10), r * 0.24, steel, rings=8)
    for i in range(5):
        u = 0.30 + i * 0.15
        for s in (-1, 1):
            b = v(x + r * lerp(0.35, ln, u), s * r * 0.17 * (1 - u * 0.6), z - r * 0.05)
            D.thorn(f'barb{i}{s}', b, b + v(-r * 0.26, s * r * 0.26, 0), r * 0.065, steel)
    for s in (-1, 1):
        a = v(x + r * 0.25, s * r * 0.46, z)
        w = 0.62 + 0.45 * open_
        rope(f'palp{s}', [a, a + v(r * 0.55, s * r * w * 0.5, r * 0.10), a + v(r * 1.05, s * r * w * 0.35, -r * 0.02)], [r * 0.17, r * 0.17, r * 0.20], dark, rings=3, nu=20)
        C.ball(f'eye0{s}', (x + r * 0.22, s * r * 0.40, z + r * 0.32), r * 0.29, bead(m), nu=30, nv=20)


@face
def crooked(m, x, z, r, open_, sway):
    """Mutant. Put together wrong: one eye too big, one too small, one too many."""
    skin = C.MATS.get('raw') or m.flesh
    g = gum(('#8a2430', '#2a060a', '#e88a80'))
    knots = np.array([(0.35, -0.55, 0.45), (-0.25, 0.65, 0.40), (-0.35, -0.55, 0.50), (0.62, 0.62, -0.30), (0.10, 0.10, 0.75)])
    lump('jaw', (x - r * 0.08, 0, z), (r * 1.00, r * 1.10, r * 0.88), skin, big=2.4, deep=0.12, more=lambda q: (bumps(q, knots, 0.26, 0.16), {}), nu=120, nv=80)
    lump('chin', (x + r * 0.32, -r * 0.14, z - r * 0.56), (r * 0.82, r * 0.86, r * 0.42), skin, big=2.4, deep=0.10, rot=(0.20, 0, 0))
    for i, (dx, y, dz, k) in enumerate(((0.52, 0.42, 0.44, 0.46), (0.74, -0.46, 0.22, 0.20), (0.22, -0.72, 0.58, 0.15))):
        C.eye(f'eye{i}', (x + r * dx, r * y, z + r * dz), r * k, (0.55, y * 0.5, 0.75), m.eye, skin)
    # A mouth that slid down on one side, with an underbite.
    line = lambda a: v(x + r * (0.02 + 0.98 * math.cos(a)), r * 0.96 * math.sin(a), z - r * (0.26 + 0.20 * math.sin(a) + 0.10 * abs(a)))
    arc = [line(a) for a in np.linspace(-1.05, 1.10, 11)]
    C.tube('gash', arc, [r * 0.06, r * (0.14 + 0.08 * open_), r * (0.14 + 0.08 * open_), r * 0.05], maw(), None, nu=18, nv=80)
    rope('lipl', [p + v(-r * 0.02, 0, -r * 0.17) for p in arc], [r * 0.05, r * 0.11, r * 0.11, r * 0.05], g, nu=18, nv=80)
    rnd = random.Random(8)
    for i in range(6):
        b = line(-0.80 + i * 0.30) + v(r * 0.05, 0, -r * 0.15)
        D.thorn(f'peg{i}', b, b + v(r * rnd.uniform(-0.02, 0.10), r * rnd.uniform(-0.12, 0.12), r * rnd.choice((0.26, 0.34, 0.62))), r * rnd.uniform(0.09, 0.14), tooth())
    C.spike('horn', (x - r * 0.10, r * 0.72, z + r * 0.62), (x + r * 0.35, r * 1.75, z + r * 1.35), r * 0.24, m.horn, bend=(-r * 0.25, r * 0.10, 0), rings=6)


@face
def rhino(m, x, z, r, open_, sway):
    """Tank. Hardly a face, but you will remember the horn."""
    brush = C.horn('brush', '#7a2c08', '#ff8a2a', '#ffd89a', rough=0.5, wet=0.1)
    lump('jaw', (x - r * 0.05, 0, z - r * 0.08), (r * 0.98, r * 1.00, r * 0.62), m.shell, more=lambda q: (0.07 * bell(np.abs(q[..., 1]) - 0.35, 0.10) * smooth(q[..., 2], 0.0, 0.2), {}))
    rnd = np.random.default_rng(3)
    y = rnd.uniform(-0.55, 0.55, 150)
    p = np.stack([x + r * (0.82 - 0.35 * y ** 2), r * y, np.full(150, z - r * 0.42)], 1)
    C.bristles('brush', p, p + np.stack([rnd.uniform(0.15, 0.40, 150), y * 0.4, rnd.uniform(-0.62, -0.30, 150)], 1) * r, r * 0.028, brush, sides=4)
    way = [v(x + r * 0.05, 0, z + r * 0.32), v(x + r * 0.95, 0, z + r * 0.50), v(x + r * 1.68, 0, z + r * 0.95), v(x + r * 2.00, 0, z + r * 1.55)]

    def grow(p, u, a):
        saw = (u * 9 + 0.2 * np.sin(a * 2)) % 1.0
        return r * (0.05 * bell(a, 0.4) - 0.05 * smooth(saw, 0.7, 1.0) * smooth(u, 0.8, 0.3) + 0.02 * fbm(p / r, 5, 3)), {'tone': smooth(u, 0.05, 0.7)}
    C.tube('ram', way, [r * 0.46, r * 0.38, r * 0.30, r * 0.24, r * 0.16], m.horn, grow, nu=40, nv=110, depth=r * 0.05)
    c, _ = C.spline(way, 101)
    for s in (-1, 1):
        C.spike(f'fork{s}', Vector(c[84]), Vector(c[100]) + v(r * 0.42, s * r * 0.86, r * 0.18), r * 0.21, m.horn, bend=(r * 0.05, s * r * 0.22, 0), rings=3)
        C.spike(f'nub{s}', Vector(c[52]) + v(0, 0, 0), Vector(c[52]) + v(r * 0.42, s * r * 0.55, r * 0.42), r * 0.13, m.horn, rings=2)
        C.eye(f'eye0{s}', (x + r * 0.46, s * r * 0.78, z + r * 0.12), r * 0.21, (0.6, s * 0.6, 0.5), m.eye, m.limb)
        a = v(x + r * 0.78, s * r * 0.62, z - r * 0.18)
        rope(f'ant{s}', [a, a + v(r * 0.45, s * r * 0.42, r * 0.10)], [r * 0.07, r * 0.06], m.limb, nu=12)
        for i in range(3):
            C.ball(f'fan{s}{i}', a + v(r * (0.52 + 0.05 * i), s * r * (0.50 + 0.12 * (i - 1)), r * 0.12), (r * 0.19, r * 0.05, r * 0.10), brush, rot=(0, 0, s * (0.75 + 0.35 * (i - 1))), nu=18, nv=12, tone=0.5)


# ------------------------------------------------------------------ the soft ones: only a mouth, the rest is in drones.py
def gulp(c, w, h, tone, dark, strings=4, seed=1):
    """A mouth without teeth: thick lips, darkness, threads of slime from top to bottom."""
    lips, inside = C.flesh('gulplip', *tone, rough=0.2, wet=1.0, scale=0.5), C.flesh('gulp', dark, '#020303', C.blend(dark, '#ffffff', 0.15), rough=0.2, wet=1.0, sss=0.0)
    C.ball('gash', (c[0] - 0.22 * w, 0, c[2]), (0.30 * w, w * 0.96, h * 0.98), inside, nu=60, nv=40)
    pts = [v(c[0] - 0.42 * w * math.cos(a) ** 2, math.cos(a) * w, c[2] + math.sin(a) * h * (1 if math.sin(a) > 0 else 1.15)) for a in np.linspace(0, TAU, 41)]
    C.tube('lips', pts, [h * 0.22] * 8, lips, lambda p, u, a: fbm(p / w, 6, 3) * 0.05 * w, nu=22, nv=170, depth=0.01, up=(1, 0, 0), round_ends=(False, False))
    rnd = random.Random(seed)
    goo = C.slime('string', C.blend(tone[2], '#ffffff', 0.3), tone[0], '#ffffff', power=0.2, clear=0.8)
    for i in range(strings):
        y = w * lerp(-0.62, 0.62, (i + 0.5) / strings) + rnd.uniform(-0.04, 0.04) * w
        k = math.sqrt(1 - (y / w) ** 2)
        x = c[0] - 0.42 * w * (y / w) ** 2 + 0.04 * w
        C.tube(f'string{i}', [(x, y, c[2] + h * k * 0.95), (x, y * 1.02, c[2]), (x, y * 0.98, c[2] - h * k * 1.05)], [h * 0.12, h * 0.045, h * 0.13], goo, None, nu=12, nv=36)


@face
def slug(m, x, z, r, open_, sway):
    """Sludger. A long upper lip, two small feelers that taste the floor, drool."""
    goo = C.MATS.get('slime') or m.flesh
    for s in (-1, 1):
        rope(f'taste{s}', [(x + r * 0.80, s * r * 0.45, z - r * 0.40), (x + r * 1.25, s * r * 0.72, z - r * 0.55), (x + r * 1.55, s * r * 0.80, z - r * 0.85)], [r * 0.15, r * 0.12, r * 0.14], goo, nu=18)
    gulp((x + r * 1.02, 0, z - r * 0.55), r * 0.46, r * 0.19 * (1 + 0.4 * open_), ('#9ab83a', '#2a3a08', '#e8ff9a'), '#16240a', strings=3)


@face
def beard(m, x, z, r, open_, sway):
    """Psyker. Where its mouth should be, arms."""
    skin = C.flesh('arms', '#9a5ac8', '#1c0834', '#f0c8ff', rough=0.25, wet=1.0, lit='#e05aff', lit_str=0.8)
    for i in range(7):
        a = lerp(-0.95, 0.95, i / 6)
        s = 1 if i % 2 else -1
        ln = r * (1.75 - 0.55 * abs(a)) * (1 + 0.30 * open_)
        b = v(x + r * 0.70 * math.cos(a), r * 0.82 * math.sin(a), z - r * 0.15)
        o = v(math.cos(a * 1.1), math.sin(a * 1.1), 0)
        n = v(-o.y, o.x, 0)
        wig = s * 0.26 * r * math.cos(sway * 6 + i)

        def cups(p, u, q):
            dots = smooth(np.cos(u * 9 * TAU), 0.3, 0.9) * bell(np.abs(q) - 2.4, 0.4)
            return r * 0.03 * dots, {'lit': 0.0 * dots}
        C.tube(f'arm{i}', [b, b + o * ln * 0.35 + n * wig + v(0, 0, -r * 0.16), b + o * ln * 0.72 - n * wig + v(0, 0, -r * 0.62), b + o * ln + n * wig * 0.6 + v(0, 0, -r * 0.55)], [r * 0.20, r * 0.17, r * 0.12, r * 0.04], skin, cups, nu=20, nv=70, depth=0.012)
        C.ball(f'at{i}', b + o * ln + n * wig * 0.6 + v(0, 0, -r * 0.55), r * 0.085, m.glow, nu=16, nv=12)


# ------------------------------------------------------------------ the bosses
@functools.partial(face, back=0.75)
def yeti(m, x, z, r, open_, sway):
    """Frost Titan. An old mountain: four eyes under one brow, a jaw that stands out in front, a frozen beard."""
    ice = C.MATS.get('ice') or C.ice('ice')
    lump('skullb', (x - r * 0.10, 0, z + r * 0.10), (r * 0.98, r * 0.98, r * 0.78), m.shell, more=lambda q: (0.05 * np.cos(q[..., 1] * 15 + q[..., 0] * 5), {}), nu=140, nv=90)

    def ridge(p, u, a):
        return r * 0.06 * fbm(p / r, 5, 4) + r * 0.05 * np.cos(u * 40), {'tone': 0.5 * bell(a, 0.6)}
    arc = [v(x + r * (0.05 + 0.92 * math.cos(a)), r * 1.00 * math.sin(a), z + r * (0.50 - 0.12 * math.cos(a) + 0.05 * abs(a))) for a in np.linspace(-1.35, 1.35, 9)]
    C.tube('brow', arc, [r * 0.16, r * 0.26, r * 0.26, r * 0.16], m.shell, ridge, nu=36, nv=140, depth=r * 0.05)
    far = 0.88 if LOOK['close'] else 1.02
    for i, (a, up, k) in enumerate(((0.34, 0.20, 0.215), (0.80, 0.20, 0.160))):
        for s in (-1, 1):
            C.ball(f'eye{i}{s}', (x + r * (0.02 + far * math.cos(a)), s * r * 0.94 * math.sin(a), z + r * up), r * k, C.brew('coldeye', '#f0ffff', '#4fd8ff', '#04202c', power=1.0, crack=0.9), nu=30, nv=20)
    C.ball('maw', (x + r * 0.35, 0, z - r * 0.18), (r * 0.62, r * 0.72, r * 0.16), maw(('#1c3a54', '#040a12', '#4a7a9a')), nu=40, nv=26)
    with D.hang((x - r * 0.5, 0, z - r * 0.3), pitch=0.10 + 0.14 * open_):
        lump('jaw', (x + r * 0.34, 0, z - r * 0.48), (r * 1.00, r * 1.02, r * 0.36), m.limb, nu=120, nv=70)
        for i in range(9):
            a = lerp(-1.1, 1.1, i / 8)
            big = i in (1, 7)
            b = v(x + r * (0.36 + 0.86 * math.cos(a)), r * 0.88 * math.sin(a), z - r * 0.30)
            C.spike(f'low{i}', b, b + v(r * 0.10 * math.cos(a), r * (0.24 if big else 0.06) * math.sin(a), r * (0.85 if big else 0.26)), r * (0.19 if big else 0.11), m.horn, rings=4 if big else 0, nu=26, nv=40)
        rnd = random.Random(6)
        for j in range(2):
            for i in range(9 - 2 * j):
                a = lerp(-1.0, 1.0, i / (8 - 2 * j))
                b = v(x + r * (0.30 + (0.92 - 0.30 * j) * math.cos(a)), r * (0.94 - 0.25 * j) * math.sin(a), z - r * 0.66)
                C.crystal(f'beard{j}{i}', b, b + v(r * 0.18 * math.cos(a), r * 0.10 * math.sin(a), -r * rnd.uniform(0.40, 0.80)), r * 0.13, ice, sides=5, seed=i + 40 * j, cut=0.6)


@functools.partial(face, back=0.60)
def furnace(m, x, z, r, open_, sway):
    """Juggernaut. The grille of a steam engine, and the fire is in."""
    fire = C.brew('fire', '#ffe89a', '#ff5a08', '#2c0602', power=1.3, crack=0.8)
    iron = C.metal('iron', '#4a5058', '#0a0c10', '#d8c0a0', rough=0.4)
    lump('jaw', (x - r * 0.10, 0, z), (r * 0.98, r * 1.02, r * 0.86), m.shell, nu=130, nv=80)
    C.ball('fire', (x + r * 0.50, 0, z - r * 0.20), (r * 0.42, r * 0.70, r * 0.46), fire, lambda p: fbm(p / r, 4, 3) * r * 0.08, nu=60, nv=40)
    ring('frame', (x + r * 0.74, 0, z - r * 0.20), (r * 0.74, r * 0.50), r * 0.12, iron)
    for i in range(7):
        y = lerp(-0.58, 0.58, i / 6)
        h = 0.50 * math.sqrt(1 - (y / 0.74) ** 2)
        rope(f'bar{i}', [(x + r * 0.74, r * y, z + r * (-0.20 + h)), (x + r * (0.98 - 0.25 * abs(y)), r * y * 0.98, z - r * 0.22), (x + r * 0.78, r * y, z + r * (-0.20 - h))], [r * 0.075, r * 0.070, r * 0.075], iron, nu=16)
    for s in (-1, 1):
        C.eye(f'eye0{s}', (x + r * 0.52, s * r * 0.66, z + r * 0.46), r * 0.21, (0.62, s * 0.42, 0.75), m.eye, m.dark)
        rope(f'brow{s}', [(x + r * 0.88, s * r * 0.22, z + r * 0.44), (x + r * 0.72, s * r * 0.60, z + r * 0.76), (x + r * 0.20, s * r * 0.98, z + r * 0.72)], [r * 0.10, r * 0.17, r * 0.08], m.shell, nu=24)
        C.spike(f'tuskj{s}', (x + r * 0.50, s * r * 0.78, z - r * 0.52), (x + r * 1.30, s * r * 0.98, z - r * 0.10), r * 0.18, m.horn, bend=(r * 0.12, s * r * 0.16, -r * 0.20), rings=4)


@face
def mantis(m, x, z, r, open_, sway):
    """Reaper. A triangle: two eyes out on the corners, hardly any mouth. It has scythes for that."""
    def mask(q):
        ay = np.abs(q[..., 1])
        return 0.06 * bell(ay, 0.05) - 0.05 * bell(ay - 0.26, 0.04), {'tone': 0.6 * bell(ay, 0.10) - 0.8 * bell(ay - 0.26, 0.08)}
    lump('jaw', (x - r * 0.05, 0, z + r * 0.18), (r * 0.62, r * 1.02, r * 0.56), m.shell, deep=0.05, more=mask, nu=120, nv=80)
    rope('chin', [(x + r * 0.12, 0, z + r * 0.10), (x + r * 0.55, 0, z - r * 0.42), (x + r * 0.78, 0, z - r * 1.00)], [r * 0.60, r * 0.42, r * 0.24, r * 0.13], m.shell, rings=3, deep=0.05, nu=44)
    for s in (-1, 1):
        C.ball(f'eye0{s}', (x + r * 0.05, s * r * 0.92, z + r * 0.36), (r * 0.46, r * 0.40, r * 0.62), lens(m, power=0.5), rot=(s * -0.45, 0, s * 0.3), nu=80, nv=56)
        a = v(x + r * 0.66, s * r * 0.16, z - r * 0.78)
        D.blade(f'cut{s}', [a, a + v(r * 0.24, s * r * (0.12 + 0.2 * open_), -r * 0.16), a + v(r * 0.36, -s * r * 0.10, -r * 0.40)], r * 0.14, m.horn, squash=0.8)
        C.spike(f'cr{s}', (x - r * 0.22, s * r * 0.34, z + r * 0.62), (x - r * 0.95, s * r * 0.62, z + r * 1.10), r * 0.17, m.horn, bend=(r * 0.1, 0, r * 0.12), rings=5)
    for y, dx in ((-0.14, 0), (0.14, 0), (0, 0.16)):
        C.ball(f'dot{y}', (x + r * (0.22 + dx), r * y, z + r * 0.70), r * 0.07, m.eye, nu=16, nv=12)


@face
def petals(m, x, z, r, open_, sway):
    """Patient Zero. Its face opens like a flower. The tentacle was the tongue."""
    skin = C.flesh('petalskin', '#6a3488', '#160620', '#e0b0f0', rough=0.3, wet=0.9)
    inner = C.flesh('petalin', '#d83a72', '#3a0420', '#ffb0c4', rough=0.2, wet=1.0, sss=0.2, lit='#ff2fa0', lit_str=0.9)
    lump('jaw', (x - r * 0.35, 0, z), (r * 0.80, r * 0.86, r * 0.80), m.shell, nu=120, nv=80)
    C.ball('gullet', (x + r * 0.22, 0, z), (r * 0.30, r * 0.56, r * 0.56), maw(('#5a0a2a', '#10020a', '#b02a5a')), nu=50, nv=34)
    n = 5
    wide = 0.62 + 0.30 * open_
    for i in range(n):
        a = i / n * TAU + math.pi / 2
        o = v(0, math.cos(a), math.sin(a))
        side = v(0, -math.sin(a), math.cos(a))
        root = v(x + r * 0.18, 0, z) + o * r * 0.46
        U, K = np.meshgrid(np.linspace(0, 1, 60), np.linspace(-1, 1, 34), indexing='ij')
        ln = r * 1.30
        half = r * 0.56 * np.sin(np.clip(U * 0.92 + 0.16, 0, 1) * math.pi) ** 0.75
        th = wide * (0.65 + 0.75 * U)
        out = np.cumsum(np.sin(th), 0) / 60 * ln
        fwd = np.cumsum(np.cos(th), 0) / 60 * ln
        P = np.array(tuple(root)) + out[..., None] * np.array(tuple(o)) + (K * half)[..., None] * np.array(tuple(side)) + (fwd + 0.22 * r * K ** 2)[..., None] * np.array([1.0, 0, 0])
        vein = smooth(np.cos(K * 9 + U * 5), 0.7, 1.0)
        C.sheet(f'pin{i}', P, inner, thick=0.0, lit=0.5 * bell(K, 0.10) * smooth(U, 1.0, 0.4), cav=0.35 * vein, wear=smooth(np.abs(K), 0.85, 1.0))
        back = P - np.array(tuple(o * r * 0.05 + v(r * 0.07, 0, 0)))
        C.sheet(f'pout{i}', back, skin, thick=r * 0.05, cav=0.4 * vein, wear=smooth(np.abs(K), 0.8, 1.0))
        for j in range(2, 9):
            for e in (-1, 1):
                k0 = int(17 + e * 15)
                b = Vector(P[int(j / 9 * 59)][k0])
                D.thorn(f'pt{i}{j}{e}', b, b - side * e * r * 0.20 + v(r * 0.10, 0, 0) - o * r * 0.04, r * 0.050, tooth())
        tip = Vector(P[-1][17])
        D.thorn(f'ptip{i}', tip, tip + o * r * 0.16 + v(r * 0.22, 0, 0), r * 0.075, m.horn)
    for i, (dy, dz, k) in enumerate(((0.58, 0.52, 0.19), (0.74, 0.18, 0.13))):
        for s in (-1, 1):
            C.ball(f'eye{i}{s}', (x - r * (0.05 + 0.12 * i), s * r * dy, z + r * dz), r * k, C.brew('redeye', '#ffd0d8', '#ff2a4a', '#2a0208', power=1.0, crack=0.9), nu=28, nv=20)
