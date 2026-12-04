"""Boss rigs: every Swarm boss modelled in Blender as separate HD parts that the game animates.

Each boss is built from the same kit as build_swarm.py (materials, legs, shells, heads), but
split into pieces: body segments, head, mandibles, each leg's femur and tibia, scythe / claw
segments, wings, tendril segments... Every piece is rendered on its own, straight down, with a
tight camera around it, at PPU pixels per R unit (1 R = the boss's collision radius). The game
(src/bossRig.ts) puts the pieces back together and moves them: legs step with IK, limbs wind up
and strike, the part you shoot flashes and kicks.

Run with Blender's python module (pip `bpy`):
  python build_rig.py <outdir> [boss ...]      # renders <outdir>/<boss>/<part>.png (+ _glow) and rig.json
  python pack_rig.py <outdir> ../..            # -> src/assets/rig/<boss>.webp + src/rigMeta.ts
  python build_rig.py <outdir> --preview boss  # one HD 3/4 studio shot of the assembled rest pose

Coordinates written to rig.json are canvas body space: +x forward, +y = the creature's right
(Blender -Y), in R units. Only the right-hand (+y canvas) copy of a mirrored limb is rendered;
the game flips it for the other side.
"""
import bpy, math, sys, os, json
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_swarm as S
from build_swarm import v, lerp, ellipsoid, skin, cone, armor, mat, sac, eyes, Kit, PAL

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = argv[0]
PREVIEW = '--preview' in argv
ONLY = [a for a in argv[1:] if not a.startswith('--')]
PPU = int(os.environ.get('PPU', 200))  # pixels per R unit: HD (the old strips were ~147)
SMP = int(os.environ.get('SMP', 64))

# ------------------------------------------------------------------ part capture
class Rig:
    def __init__(self, kind):
        self.kind = kind
        self.parts = {}  # name -> dict(objs, pivot, parent, hard, glow)
        self.joints = {}
        self.order = []

    def part(self, name, pivot, parent=None, hard=True, layer=0):
        rig = self

        class Ctx:
            def __enter__(self_):
                self_.before = set(bpy.data.objects)

            def __exit__(self_, *a):
                objs = [o for o in bpy.data.objects if o not in self_.before]
                rig.parts[name] = dict(objs=objs, pivot=cv(pivot), parent=parent, hard=hard, layer=layer)
                rig.order.append(name)
        return Ctx()

    def joint(self, name, *pts):
        self.joints[name] = [cv(p) for p in pts]

def cv(p):
    """Blender (x, y, z) -> canvas body space [x, -y]."""
    return [round(p[0], 4), round(-p[1], 4)]

# Right side of the creature = Blender -Y (canvas +y). Mirrored limbs are built on this side.
R_SIDE = -1

# ------------------------------------------------------------------ split limbs
def leg_parts(rig, k, i, hip, foot, thick=0.09, knee_up=0.45, out=0.25, m=None):
    """One insect leg as two pieces: femur (hip->knee, with knee cap and spur) and tibia
    (knee->foot, with ankle, tarsus and claw)."""
    hip = Vector(hip); foot = Vector(foot)
    side = 1 if foot.y > hip.y else -1
    knee = lerp(hip, foot, 0.42) + v(0, side * out * 0.3, knee_up)
    ankle = lerp(knee, foot, 0.75) + v(0, 0, 0.05)
    with rig.part(f'femur{i}', hip, parent='body', layer=0):
        skin('fem', [hip, lerp(hip, knee, 0.5), knee], [thick * 1.15, thick * 1.2, thick * 0.72], m or k.limb, sub=2)
        ellipsoid('kn', knee, (thick * 0.78,) * 3, k.groove, seg=16)
        d = (knee - hip).normalized()
        cone('spur', knee, knee + d * thick * 1.4 + v(0, 0, thick * 0.6), thick * 0.4, k.bone, tip_r=thick * 0.1)
    with rig.part(f'tibia{i}', knee, parent=f'femur{i}', layer=0):
        skin('tib', [knee, lerp(knee, ankle, 0.5), ankle], [thick * 0.72, thick * 0.6, thick * 0.45], m or k.limb, sub=2)
        skin('tar', [ankle, foot], [thick * 0.42, thick * 0.3], k.tip, sub=2)
        ellipsoid('an', ankle, (thick * 0.5,) * 3, k.groove, seg=12)
        d = (foot - ankle).normalized()
        cone('toe', foot, foot + d * thick * 1.5 + v(0, 0, -0.02), thick * 0.38, k.bone, tip_r=thick * 0.12)
    rig.joint(f'leg{i}', hip, knee, foot)

def leg_set(rig, k, pairs=3, xs=None, reach=1.25, hip_y=0.38, hip_z=0.42, thick=0.09, fan=0.55, knee_up=0.45, m=None):
    xs = xs or [0.35 - i * (0.7 / max(1, pairs - 1)) for i in range(pairs)]
    mx = max(abs(x) for x in xs) or 1
    for i, hx in enumerate(xs):
        f = (hx / mx) if len(xs) > 1 else 0
        leg_parts(rig, k, i, (hx, R_SIDE * hip_y, hip_z), (hx + f * fan * 0.6, R_SIDE * reach, 0.05), thick=thick, knee_up=knee_up, m=m)

def scythe_parts(rig, k, shoulder, length=1.0, thick=0.08, curl=1.0):
    """Mantis arm in two pieces: upper arm (shoulder->elbow) and forearm with the hooked blade."""
    s = R_SIDE
    sh = v(shoulder[0], s * shoulder[1], shoulder[2])
    el = sh + v(length * 0.15, s * length * 0.42, 0.22)
    wr = el + v(length * 0.42, -s * length * 0.18, -0.08)
    with rig.part('upper', sh, parent='body', layer=2):
        skin('arm', [sh, lerp(sh, el, 0.5), el], [thick * 1.3, thick * 1.15, thick], k.limb, sub=2)
        skin('armcap', [lerp(sh, el, 0.1), lerp(sh, el, 0.85)], [thick * 1.6, thick * 1.2], k.plate, sub=2)
        ellipsoid('elbow', el, (thick * 1.05,) * 3, k.groove, seg=20)
    with rig.part('fore', el, parent='upper', layer=2):
        skin('farm', [el, lerp(el, wr, 0.5), wr], [thick, thick * 0.9, thick * 0.8], k.limb, sub=2)
        skin('fcap', [lerp(el, wr, 0.15), lerp(el, wr, 0.8)], [thick * 1.15, thick * 0.95], k.plate, sub=2)
        d = (wr - el).normalized()
        side = v(-d.y, d.x, 0) * (-s)
        b1 = wr + d * length * 0.18 + side * length * 0.12 * curl
        b2 = b1 + d * length * 0.14 + side * length * 0.22 * curl
        skin('blade', [wr, b1, b2], [thick * 1.25, thick * 0.85, thick * 0.16], k.bone, sub=2)
        # Serrated inner edge: little ivory teeth so the blade reads as a weapon from above.
        for j in range(4):
            t = 0.2 + j * 0.2
            p = lerp(el, wr, t) + side * thick * 0.7 + v(0, 0, 0.02)
            cone(f'tooth{j}', p, p + side * thick * 1.1 + d * thick * 0.3, thick * 0.28, k.claw, tip_r=0.01)
    rig.joint('arm', sh, el, wr)

def claw_parts(rig, k, sh, el, wr, size, open_=0.3):
    """Crab arm in four pieces: upper arm, forearm + palm, and the two pincer fingers."""
    sh, el, wr = Vector(sh), Vector(el), Vector(wr)
    with rig.part('upper', sh, parent='body', layer=2):
        skin('cl', [sh, lerp(sh, el, 0.5), el], [size * 0.22, size * 0.21, size * 0.2], k.limb, sub=2)
        skin('clcap', [lerp(sh, el, 0.1), lerp(sh, el, 0.9)], [size * 0.3, size * 0.26], k.plate, sub=2)
        ellipsoid('clel', el, (size * 0.23,) * 3, k.groove, seg=20)
    d = (wr - el).normalized()
    palm = wr + d * size * 0.3
    with rig.part('fore', el, parent='upper', layer=2):
        skin('cf', [el, wr], [size * 0.2, size * 0.24], k.limb, sub=2)
        ellipsoid('palm', palm, (size * 0.42, size * 0.3, size * 0.26), k.plate, rot=(0, 0, math.atan2(d.y, d.x)))
        for j in range(3):
            q = palm + v(-d.y, d.x, 0) * size * (j - 1) * 0.14 + v(0, 0, size * 0.24)
            cone(f'knob{j}', q, q + v(0, 0, size * 0.12) + d * size * 0.05, size * 0.06, k.claw, tip_r=0.01)
    side = v(-d.y, d.x, 0)
    for j, s in enumerate((-1, 1)):
        a = s * open_
        dd = Vector((d.x * math.cos(a) - d.y * math.sin(a), d.x * math.sin(a) + d.y * math.cos(a), 0))
        base = palm + d * size * 0.3 + side * s * size * 0.1
        tip = base + dd * size * 0.55 - side * s * size * 0.1
        with rig.part(f'finger{j}', base, parent='fore', layer=2):
            skin('fing', [base, lerp(base, tip, 0.5) + side * s * size * 0.06, tip], [size * 0.16, size * 0.12, size * 0.03], k.claw, sub=2)
        rig.joint(f'finger{j}', base, tip)
    rig.joint('arm', sh, el, wr)

def head_parts(rig, k, x, z, r, pivot, eyes_n=2, eye_size=None, mand=0.45, extra=None, parent='body'):
    """Head (shell, brow, eyes, mouth) and one mandible (mirrored in game)."""
    with rig.part('head', pivot, parent=parent, hard=False, layer=3):
        ellipsoid('head', (x, 0, z), (r * 1.05, r, r * 0.82), k.limb)
        ellipsoid('brow', (x - r * 0.15, 0, z + r * 0.35), (r * 0.85, r * 0.82, r * 0.45), k.accent)
        eyes(k, (x, 0, z, r), n=eyes_n, size=eye_size or r * 0.38)
        ellipsoid('mouth', (x + r * 0.85, 0, z - r * 0.25), (r * 0.18, r * 0.36, r * 0.16), k.mouth, seg=20)
        if extra:
            extra()
    if mand:
        s = R_SIDE
        a = s * 0.45
        base = v(x + r * 0.75, s * r * 0.35, z - r * 0.3)
        mid = base + v(math.cos(a) * mand * 0.55, math.sin(a) * mand * 0.55, -0.02)
        tip = mid + v(math.cos(a - s * 1.1) * mand * 0.4, math.sin(a - s * 1.1) * mand * 0.4, -0.01)
        with rig.part('mand', base, parent='head', layer=3):
            skin('mand', [base, mid, tip], [mand * 0.16, mand * 0.12, mand * 0.04], k.claw, sub=2)
            cone('mtooth', lerp(base, mid, 0.6), lerp(base, mid, 0.6) + v(0, -s * mand * 0.12, 0.02), mand * 0.05, k.claw, tip_r=0.005)
        rig.joint('mand', base, tip)
    rig.joint('head', pivot, (x, 0, z))

def one_wing(k, s, size=1.0, spread=0.6, x=0.0, z=0.95):
    """One soft moth wing (see build_swarm.wings) on side s (Blender y sign)."""
    p = k.p
    wm = mat('wingm', S.mixhex(p['accent'], p['shell'], 0.25), rough=0.45, sss=0.35, alpha=0.92, transmission=0.15,
             mottle=(5.0, S.mixhex(p['accent'], p['groove'], 0.25)), rim=(S.mixhex(p['shell'], p['groove'], 0.6), 0.25), fine=0.2)
    th = math.pi - s * spread
    d = Vector((math.cos(th), math.sin(th), 0))
    c = Vector((x, s * 0.12, z)) + d * size * 0.62
    ellipsoid('wing', tuple(c), (size * 0.68, size * 0.36, 0.02), wm, rot=(0, 0, th), seg=40)
    skin('wvein', [(x, s * 0.12, z + 0.02), tuple(c + d * size * 0.55 + Vector((0, 0, 0.02)))], [0.025, 0.01], k.groove, sub=1)
    for j in (-1, 1):
        q = c + d * size * 0.1 + Vector((-d.y, d.x, 0)) * j * size * 0.14 + Vector((0, 0, 0.02))
        skin(f'wv{j}', [(x, s * 0.12, z + 0.02), tuple(q), tuple(q + d * size * 0.4)], [0.015, 0.01, 0.006], k.groove, sub=1)

# ------------------------------------------------------------------ the seven bosses
def r_boss(rig, k):
    # THE BROOD QUEEN: crowned hive queen with two big scythes and egg sacs on her back.
    leg_set(rig, k, pairs=3, xs=[0.15, -0.25, -0.65], reach=1.25, hip_y=0.5, thick=0.1)
    with rig.part('body', (0, 0, 0), hard=True, layer=1):
        S.shell_body(k, [(0.0, 0.55, 0.58, 0.42, 0.6)])
        S.back_blades(k, x=0.05, z=0.95, length=1.2, spread=0.75, width=0.16, lift=0.4)
    with rig.part('abdomen', (-0.35, 0, 0.6), parent='body', hard=False, layer=1):
        S.shell_body(k, [(-0.5, 0.55, 0.62, 0.45, 0.58), (-0.95, 0.42, 0.5, 0.36, 0.52), (-1.25, 0.25, 0.3, 0.2, 0.45)])
        S.spines(k, [(-0.95, 0.3, 0.8), (-0.95, -0.3, 0.8), (-1.25, 0, 0.6)], size=0.16)
        for i, (x, y) in enumerate([(-0.5, 0.3), (-0.5, -0.3), (-0.95, 0.0)]):
            sac(k, f'egg{i}', (x, y, 1.0), 0.14)

    def crown():
        for i in range(5):
            ang = -0.8 + i * 0.4
            cone(f'crown{i}', (0.42, math.sin(ang) * 0.3, 0.92), (0.2, math.sin(ang) * 0.55, 1.35), 0.1, k.accent, tip_r=0.04)
            ellipsoid(f'gem{i}', (0.2, math.sin(ang) * 0.55, 1.35), (0.06,) * 3, k.glow, seg=16)
    head_parts(rig, k, 0.55, 0.66, 0.38, (0.38, 0, 0.66), mand=0.45, extra=crown)
    scythe_parts(rig, k, (0.35, 0.5, 0.75), length=1.15, thick=0.09)

def r_juggernaut(rig, k):
    # THE GOLIATH: rhino beetle colossus. Its wing cases flare open before it charges.
    leg_set(rig, k, pairs=3, reach=1.05, hip_y=0.6, thick=0.15, knee_up=0.35)
    with rig.part('body', (0, 0, 0), hard=False, layer=1):
        # Soft abdomen under the wing cases, with the glowing weak spot on the back.
        ellipsoid('abd', (-0.3, 0, 0.5), (0.85, 0.6, 0.4), k.skin)
        for i in range(4):
            ellipsoid(f'ring{i}', (-0.05 - i * 0.25, 0, 0.62), (0.1, 0.56 - i * 0.06, 0.28), k.groove, seg=24)
        weak = mat('weak', '#ffb050', rough=0.2, coat=1, sss=0.6, emit='#ff8a20', emit_str=2.5)
        ellipsoid('weak', (-0.62, 0, 0.82), (0.2, 0.16, 0.1), weak, seg=32)
    for j, s in enumerate((1, -1)):
        nm = 'elytraL' if s > 0 else 'elytraR'
        with rig.part(nm, (0.35, s * 0.08, 0.7), parent='body', layer=1):
            ellipsoid('shell', (-0.25, s * 0.3, 0.6), (0.85, 0.45, 0.48), k.shell, rot=(s * 0.12, 0, 0))
            ellipsoid('seam', (-0.25, s * 0.02, 0.92), (0.82, 0.04, 0.1), k.groove, seg=24)
            for i in range(3):
                ellipsoid(f'jmark{i}', (-0.1 - i * 0.3, s * 0.3, 1.0), (0.1, 0.06, 0.04), k.mark, seg=16)
            for i in range(4):
                x = 0.2 - i * 0.3
                cone(f'jstud{i}', (x, s * 0.62, 0.78), (x - 0.12, s * 0.85, 0.98), 0.09, k.bone, tip_r=0.03)

    def horn():
        ellipsoid('pronotum', (0.45, 0, 0.62), (0.45, 0.62, 0.42), k.plate)
        skin('horn', [(0.7, 0, 0.85), (1.05, 0, 1.0), (1.3, 0, 1.25), (1.28, 0, 1.45)], [0.18, 0.14, 0.09, 0.03], k.claw)
        for s in (-1, 1):
            cone(f'hornlet{s}', (0.6, s * 0.35, 0.9), (0.85, s * 0.45, 1.1), 0.08, k.claw, tip_r=0.02)
    head_parts(rig, k, 0.85, 0.45, 0.3, (0.2, 0, 0.6), mand=0.35, extra=horn)

def r_brood(rig, k):
    # THE NEST MOTHER: a huge spider-bug carrying glowing egg sacs. Rears up to strike.
    leg_set(rig, k, pairs=4, xs=[0.4, 0.15, -0.1, -0.35], reach=1.4, hip_y=0.35, thick=0.08, fan=0.9, knee_up=0.6)
    with rig.part('body', (0, 0, 0), layer=1):
        ellipsoid('thorax', (0.15, 0, 0.55), (0.45, 0.42, 0.34), k.plate)
        for s in (-1, 1):
            ellipsoid(f'tmark{s}', (0.15, s * 0.2, 0.86), (0.18, 0.06, 0.04), k.mark, seg=16)
    with rig.part('abdomen', (-0.15, 0, 0.6), parent='body', hard=False, layer=1):
        ellipsoid('abdomen', (-0.6, 0, 0.65), (0.65, 0.6, 0.48), k.shell)
        for i, (x, y) in enumerate([(-0.4, 0.25), (-0.4, -0.25), (-0.75, 0.3), (-0.75, -0.3), (-0.6, 0), (-1.0, 0)]):
            sac(k, f'egg{i}', (x, y, 1.08 if i != 4 else 1.15), 0.14)
        for i in range(8):
            ang = i / 8 * S.TAU
            cone(f'bspine{i}', (-0.6 + math.cos(ang) * 0.55, math.sin(ang) * 0.5, 0.75), (-0.6 + math.cos(ang) * 0.75, math.sin(ang) * 0.7, 0.95), 0.07, k.bone, tip_r=0.02)
    head_parts(rig, k, 0.58, 0.52, 0.28, (0.45, 0, 0.55), eyes_n=4, eye_size=0.12, mand=0.35)

def r_reaper(rig, k):
    # THE HARVESTER: a tall mantis with huge scythes and moth wings.
    leg_set(rig, k, pairs=2, xs=[-0.2, -0.6], reach=1.0, thick=0.07, knee_up=0.6)
    for s in (1, -1):
        nm = 'wingL' if s > 0 else 'wingR'
        with rig.part(nm, (-0.3, s * 0.12, 0.98), parent='body', hard=False, layer=1):
            one_wing(k, s, size=0.75, spread=0.35, x=-0.3, z=0.98)
    with rig.part('body', (0, 0, 0), layer=1):
        S.shell_body(k, [(0.15, 0.35, 0.32, 0.28, 0.75), (-0.35, 0.5, 0.4, 0.32, 0.6), (-0.85, 0.45, 0.36, 0.28, 0.55)])
        skin('neck', [(0.3, 0, 0.8), (0.55, 0, 0.95)], [0.14, 0.12], k.skin)
    head_parts(rig, k, 0.7, 1.0, 0.3, (0.5, 0, 0.95), mand=0.3)
    scythe_parts(rig, k, (0.35, 0.3, 0.85), length=1.45, thick=0.09, curl=1.4)

def r_sludge(rig, k):
    # THE GOO KING: a giant slug-snail with a crowned spiral shell.
    slime = mat('slime', k.p['skin'], rough=0.12, coat=1, coat_rough=0.02, sss=0.6)
    with rig.part('body', (0, 0, 0), hard=False, layer=1):
        skin('foot', [(0.75, 0, 0.18), (0.2, 0, 0.24), (-0.4, 0, 0.24), (-1.0, 0, 0.14)], [(0.28, 0.2), (0.5, 0.3), (0.5, 0.28), (0.22, 0.14)], slime)
        for i in range(3):
            sac(k, f'bub{i}', (-0.75 + i * 0.32, (i - 1) * 0.36, 0.3), 0.09)
    with rig.part('shell', (-0.2, 0, 0.5), parent='body', layer=1):
        for i in range(4):
            r = 0.55 - i * 0.12
            ellipsoid(f'whorl{i}', (-0.25 + i * 0.05, i * 0.06, 0.55 + i * 0.16), (r, r, r * 0.65), k.shell if i % 2 == 0 else k.plate)
        gold = mat('gold', '#ffd060', rough=0.25, coat=1, emit='#ffb020', emit_str=0.3)
        for i in range(5):
            ang = i / 5 * S.TAU
            cone(f'crown{i}', (-0.1 + math.cos(ang) * 0.18, 0.18 + math.sin(ang) * 0.18, 1.1), (-0.1 + math.cos(ang) * 0.28, 0.18 + math.sin(ang) * 0.28, 1.35), 0.07, gold, tip_r=0.03)
    with rig.part('head', (0.45, 0, 0.3), parent='body', hard=False, layer=3):
        ellipsoid('headblob', (0.65, 0, 0.35), (0.3, 0.26, 0.22), slime)
        eyes(k, (0.65, 0, 0.35, 0.26), n=2, size=0.1)
    s = R_SIDE
    with rig.part('stalk', (0.72, s * 0.1, 0.45), parent='head', hard=False, layer=3):
        stalk = [(0.72, s * 0.1, 0.45), (0.8, s * 0.15, 0.6), (0.9, s * 0.2, 0.75)]
        skin('stalk', stalk, [0.045, 0.035, 0.03], slime)
        ellipsoid('stalkeye', stalk[-1], (0.075,) * 3, k.eye, seg=16)
        ellipsoid('stalkshine', (0.88, s * 0.22, 0.82), (0.02,) * 3, k.shine, seg=8, sub=0)
    rig.joint('stalk', (0.72, s * 0.1, 0.45), (0.9, s * 0.2, 0.75))
    mand = 0.25
    a = s * 0.45
    base = v(0.6 + 0.26 * 0.75, s * 0.26 * 0.35, 0.3 - 0.26 * 0.3)
    mid = base + v(math.cos(a) * mand * 0.55, math.sin(a) * mand * 0.55, -0.02)
    tip = mid + v(math.cos(a - s * 1.1) * mand * 0.4, math.sin(a - s * 1.1) * mand * 0.4, -0.01)
    with rig.part('mand', base, parent='head', layer=3):
        skin('mand', [base, mid, tip], [mand * 0.16, mand * 0.12, mand * 0.04], k.claw, sub=2)
    rig.joint('mand', base, tip)
    rig.joint('head', (0.45, 0, 0.3), (0.65, 0, 0.35))

def r_titan(rig, k):
    # THE GLACIER CRAB: a colossal crab with an icy shell and two big claws.
    leg_set(rig, k, pairs=3, xs=[0.0, -0.35, -0.7], reach=1.2, hip_y=0.6, thick=0.12, knee_up=0.4)
    ice = mat('ice', '#d8f4ff', rough=0.04, transmission=0.85, coat=1, emit='#9ae6ff', emit_str=0.6)
    with rig.part('body', (0, 0, 0), layer=1):
        ellipsoid('carapace', (-0.25, 0, 0.6), (0.85, 0.95, 0.45), k.shell)
        ellipsoid('cap', (-0.25, 0, 0.82), (0.6, 0.7, 0.25), k.plate)
        S.spines(k, [(-0.1, 0.4, 0.92), (-0.1, -0.4, 0.92), (-0.45, 0, 1.02), (-0.6, 0.45, 0.85), (-0.6, -0.45, 0.85)], size=0.28, m=ice, lean=-0.2)
    head_parts(rig, k, 0.55, 0.55, 0.3, (0.4, 0, 0.55), mand=0.3)
    s = R_SIDE
    claw_parts(rig, k, (0.3, s * 0.65, 0.6), (0.75, s * 1.0, 0.5), (1.1, s * 0.75, 0.4), 0.7, open_=0.3)

def r_zero(rig, k):
    # THE HIVE HEART: pulsing brain-bug. Its tendrils are chains of segments the game whips.
    N = 4
    L = 0.85 / N
    for j in range(N):
        r0 = 0.13 * (1 - (j / N) * 0.75)
        r1 = 0.13 * (1 - ((j + 1) / N) * 0.75)
        x0 = 0.5 + j * L
        with rig.part(f'tend{j}', (x0, 0, 0.3), parent='body' if j == 0 else f'tend{j - 1}', hard=False, layer=0):
            skin('t', [(x0, 0, 0.3), (x0 + L * 0.5, 0, 0.3), (x0 + L * 1.08, 0, 0.3)], [r0, (r0 + r1) / 2, r1], k.skin)
            ellipsoid('tring', (x0 + L * 0.95, 0, 0.3), (0.03, r1 * 1.05, r1 * 1.05), k.groove, seg=16)
            if j == N - 1:
                ellipsoid('tip', (x0 + L * 1.1, 0, 0.3), (0.05,) * 3, k.glow, seg=12)
                cone('hook', (x0 + L * 1.05, 0, 0.32), (x0 + L * 1.3, 0.04, 0.34), 0.03, k.claw, tip_r=0.005)
    rig.joint('tend', (0.5, 0, 0.3), (0.5 + L, 0, 0.3))
    leg_set(rig, k, pairs=2, xs=[0.2, -0.2], reach=1.05, hip_y=0.45, thick=0.09)
    with rig.part('body', (0, 0, 0), layer=1):
        ellipsoid('body', (-0.1, 0, 0.55), (0.62, 0.62, 0.42), k.shell)
    with rig.part('brain', (-0.05, 0, 0.9), parent='body', hard=False, layer=1):
        brain = mat('brain', k.p['skin'], rough=0.3, coat=0.8, sss=0.6, bump=0.6, bump_scale=8)
        for s in (-1, 1):
            ellipsoid(f'lobe{s}', (-0.05, s * 0.24, 0.92), (0.5, 0.3, 0.32), brain)
        sac(k, 'heart', (-0.05, 0, 1.18), 0.16)
    head_parts(rig, k, 0.58, 0.58, 0.3, (0.4, 0, 0.58), eyes_n=3, eye_size=0.12, mand=0.35)

RIGS = {
    'boss': (r_boss, 'queen'),
    'juggernaut': (r_juggernaut, 'slate'),
    'brood': (r_brood, 'amber'),
    'reaper': (r_reaper, 'plum'),
    'sludge': (r_sludge, 'lime'),
    'titan': (r_titan, 'frost'),
    'zero': (r_zero, 'queen'),
}

# ------------------------------------------------------------------ render
def bbox(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != 'MESH':
            continue
        e = o.evaluated_get(dg)
        for c in e.bound_box:
            w = e.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    return lo, hi

def build_rig(kind):
    S.reset()
    fn, pal = RIGS[kind]
    k = Kit(PAL[pal])
    rig = Rig(kind)
    fn(rig, k)
    return rig

def setup_scene():
    sc = S.cycles(64, 64, SMP)
    S.world((0.5, 0.52, 0.6), 0.3)
    S.light('SUN', 'sun', (-0.5, -0.4, 6), (0, 0, 0), 3.0, size=math.radians(30), color=(1.0, 0.96, 0.9))
    S.light('AREA', 'side', (-2.5, -2.0, 2.5), (0, 0, 0.4), 70, size=2.5, color=(0.9, 0.92, 1.0))
    S.light('AREA', 'top', (0.5, 0.6, 5), (0, 0, 0), 45, size=4, color=(0.85, 0.9, 1.0))
    S.light('AREA', 'rim', (-3, 3, 1.6), (0, 0, 0.5), 60, size=2, color=(1.0, 0.8, 0.6))
    S.shadow_floor()
    cam = S.camera((0, 0, 10), (0, 0, 0), ortho=2)
    return sc, cam

def render_parts(kind):
    rig = build_rig(kind)
    sc, cam = setup_scene()
    os.makedirs(os.path.join(OUT, kind), exist_ok=True)
    all_objs = {n: p['objs'] for n, p in rig.parts.items()}
    meta = {'ppu': PPU, 'parts': {}, 'joints': rig.joints}
    floor = [o for o in sc.objects if o.type == 'MESH' and o.is_shadow_catcher]
    for glow in (False, True):
        if glow:
            # Emission only: everything that isn't glowing is held out.
            for o in sc.objects:
                if o.type == 'LIGHT':
                    o.data.energy = 0
                elif o.type == 'MESH' and not o.is_shadow_catcher:
                    mats = [m.name.split('.')[0] for m in o.data.materials if m]
                    if not any(m in S.GLOW_MATS + ('weak',) for m in mats):
                        o.is_holdout = True
            for o in floor:
                o.hide_render = True
            sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
            sc.cycles.samples = 16
        for name in rig.order:
            for n2, objs in all_objs.items():
                for o in objs:
                    o.hide_render = n2 != name
            lo, hi = bbox(all_objs[name])
            m = 0.1
            x0, x1, y0, y1 = lo.x - m, hi.x + m, lo.y - m, hi.y + m
            W, H = x1 - x0, y1 - y0
            rx, ry = max(8, math.ceil(W * PPU)), max(8, math.ceil(H * PPU))
            W, H = rx / PPU, ry / PPU
            cam.location = ((x0 + x1) / 2, (y0 + y1) / 2, 10)
            cam.data.ortho_scale = max(W, H)
            sc.render.resolution_x, sc.render.resolution_y = rx, ry
            path = os.path.join(OUT, kind, f'{name}{"_glow" if glow else ""}.png')
            S.render(path)
            if not glow:
                p = rig.parts[name]
                cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
                # Canvas rect of the sprite in body space (top-left, size), R units.
                meta['parts'][name] = dict(rect=[round(cx - W / 2, 4), round(-cy - H / 2, 4), round(W, 4), round(H, 4)],
                                           px=[rx, ry], pivot=p['pivot'], parent=p['parent'], hard=p['hard'], layer=p['layer'])
            print(kind, name, glow, rx, ry, flush=True)
    meta['order'] = rig.order
    with open(os.path.join(OUT, kind, 'rig.json'), 'w') as f:
        json.dump(meta, f, indent=1)

def preview(kind):
    """HD 3/4 studio shot of the assembled rig, with the mirrored limbs duplicated."""
    rig = build_rig(kind)
    mirror = S.link(bpy.data.objects.new('mirror', None))
    mirror.scale = (1, -1, 1)
    for name in rig.order:
        if name.startswith(('femur', 'tibia', 'upper', 'fore', 'finger', 'mand', 'stalk')):
            for o in rig.parts[name]['objs']:
                c = o.copy()
                bpy.context.scene.collection.objects.link(c)
                c.parent = mirror
    sc = S.studio(int(os.environ.get('RX', 1600)), int(os.environ.get('RY', 1200)), int(os.environ.get('SMP', 96)))
    ang = math.radians(float(os.environ.get('ANG', -35)))
    d = float(os.environ.get('DIST', 5.5))
    S.light('AREA', 'key', (2.5, -3.0, 4.0), (0, 0, 0.5), 700, size=2.5, color=(1.0, 0.95, 0.88))
    S.light('AREA', 'fill', (-3.0, -2.0, 2.0), (0, 0, 0.5), 220, size=3, color=(0.7, 0.82, 1.0))
    S.light('AREA', 'rim', (-1.0, 3.5, 2.5), (0, 0, 0.6), 600, size=1.5, color=(1.0, 0.75, 0.55))
    S.camera((math.cos(ang) * d, math.sin(ang) * d, d * 0.62), (0.05, 0, 0.5), lens=60)
    S.render(os.path.join(OUT, f'preview_{kind}.png'))

if __name__ == '__main__':
    kinds = ONLY or list(RIGS)
    for kd in kinds:
        (preview if PREVIEW else render_parts)(kd)
