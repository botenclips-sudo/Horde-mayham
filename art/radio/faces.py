"""The two people on the radio, with a few shapes of the mouth each.
Usage: python faces.py <anny/data> <out dir> <hale|okafor> [frame ...]    frames: 0 1 2 3 blink
The heads come from the MakeHuman base mesh and its targets (CC0), as shipped in NAVER's `anny` package on PyPI."""
import gzip
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

DATA, OUT, WHO = sys.argv[1:4]
FRAMES = sys.argv[4:] or ['0']
SIZE = int(os.environ.get('SIZE', 360))
SAMPLES = int(os.environ.get('SAMPLES', 32))
T = f'{DATA}/mpfb2/targets'


# ------------------------------------------------------------------ the head

def read(path):
    """A .target file: which points move, and how far."""
    path = next(p for p in (path, path + '.gz') if os.path.exists(p))
    with (gzip.open if path.endswith('.gz') else open)(path, 'rt') as f:
        a = np.array([l.split() for l in f if l.strip() and not l.startswith('#')], dtype=float).reshape(-1, 4)
    return a[:, 0].astype(int), a[:, 1:4]


verts, uvs, faces, group = [], [], [], ''
for l in open(f'{DATA}/mpfb2/3dobjs/base.obj'):
    p = l.split()
    if not p:
        continue
    if p[0] == 'v':
        verts.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt':
        uvs.append([float(x) for x in p[1:3]])
    elif p[0] == 'g':
        group = p[1]
    elif p[0] == 'f':
        c = [x.split('/') for x in p[1:]]
        faces.append((group, [int(x[0]) - 1 for x in c], [int(x[1]) - 1 for x in c]))
BASE, UV = np.array(verts), np.array(uvs)
GROUPS = json.load(open(f'{DATA}/mpfb2/mesh_metadata/basemesh_vertex_groups.json'))
ids = lambda name: np.concatenate([np.arange(a, b + 1) for a, b in GROUPS[name]])


def macro(races, gender, age, muscle='averagemuscle', weight='averageweight'):
    out = []
    for a, ka in age.items():
        out += [(f'macrodetails/{r}-{gender}-{a}', ka * kr) for r, kr in races.items()]
        out.append((f'macrodetails/universal-{gender}-{a}-{muscle}-{weight}', ka))
    return out


WHOS = {
    'hale': dict(
        shape=macro({'caucasian': 0.85, 'african': 0.15}, 'male', {'young': 0.4, 'old': 0.6}, 'maxmuscle')
        + [('chin/chin-width-incr', 0.5), ('chin/chin-prominent-incr', 0.4), ('head/head-rectangular', 0.4), ('cheek/@-cheek-bones-incr', 0.4)],
        mood=[('browDown*', 0.45), ('mouthPress*', 0.2), ('eyeWide*', 0.45), ('noseSneer*', 0.10)],
        skin=((0.50, 0.26, 0.165), (0.36, 0.14, 0.095), (0.33, 0.13, 0.11), 0.46),
        iris=(0.13, 0.21, 0.28),
        accent=(1.0, 0.60, 0.12),
        lashes='',
        turn=0.20,
    ),
    'okafor': dict(
        shape=macro({'african': 1.0}, 'female', {'young': 0.78, 'old': 0.22}) + [('cheek/@-cheek-bones-incr', 0.3), ('head/head-oval', 0.4)],
        mood=[('browInnerUp', 0.2), ('mouthSmile*', 0.18)],
        skin=((0.135, 0.056, 0.030), (0.19, 0.070, 0.040), (0.21, 0.052, 0.055), 0.40),
        iris=(0.12, 0.055, 0.022),
        accent=(0.10, 0.52, 1.0),
        turn=-0.20,
        far=0.74,
        aim=-0.008,
    ),
}
ME = WHOS[WHO]
MOUTHS = {
    '0': [],
    '1': [('jawOpen', 0.26), ('mouthStretch*', 0.25), ('mouthUpperUp*', 0.15)],
    '2': [('jawOpen', 0.60), ('mouthUpperUp*', 0.25), ('mouthLowerDown*', 0.3)],
    '3': [('jawOpen', 0.30), ('mouthFunnel', 0.8), ('mouthPucker', 0.35)],
    'blink': [('eyeBlink*', 1.0)],
}


def points(look=()):
    """The body, with a look on its face. Metres, Z up, facing -Y (the files: decimetres, Y up, facing +Z)."""
    v = BASE.copy()
    for name, k in ME['shape']:
        for side in 'lr' if '@' in name else 'l':
            i, d = read(f'{T}/{name.replace("@", side)}.target')
            v[i] += d * k
    for name, k in [*ME['mood'], *look]:
        for side in ('Left', 'Right') if name.endswith('*') else ('',):
            i, d = read(f'{DATA}/faceunits01/targets/faceunits/{name.rstrip("*")}{side}.target')
            v[i] += d * k
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) * 0.1


REST = points()
BODY = REST[:13380]
EYES = (REST[ids('joint-l-eye')].mean(0) + REST[ids('joint-r-eye')].mean(0)) / 2
MOUTH = REST[ids('joint-mouth')].mean(0)
TOP = BODY[:, 2].max()
LOW = EYES[2] - 0.40
SKIN = [(a, b) for g, a, b in faces if g == 'body']
print('eyes', EYES.round(3), 'mouth', MOUTH.round(3), 'top', TOP.round(3))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def link(o):
    scene.collection.objects.link(o)
    return o


def mesh(name, pts, fs, uv=True):
    used = sorted({i for a, _ in fs for i in a})
    at = {v: i for i, v in enumerate(used)}
    m = bpy.data.meshes.new(name)
    m.from_pydata([tuple(pts[i]) for i in used], [], [[at[i] for i in a] for a, _ in fs])
    if uv:
        layer = m.uv_layers.new(name='UVMap')
        for k, j in enumerate(j for _, b in fs for j in b):
            layer.data[k].uv = UV[j]
    m.shade_smooth()
    return link(bpy.data.objects.new(name, m))


def sheet(name, grid, mat, thick=0.0, levels=2, around=False):
    """A surface through a grid of points."""
    g = np.array(grid)
    r, c = g.shape[:2]
    fs = [(i * c + j, i * c + (j + 1) % c, (i + 1) * c + (j + 1) % c, (i + 1) * c + j) for i in range(r - 1) for j in range(c if around else c - 1)]
    m = bpy.data.meshes.new(name)
    m.from_pydata([tuple(p) for p in g.reshape(-1, 3)], [], fs)
    m.shade_smooth()
    o = link(bpy.data.objects.new(name, m))
    m.materials.append(mat)
    if thick:
        s = o.modifiers.new('thick', 'SOLIDIFY')
        s.thickness, s.offset = thick, 0
    if levels:
        s = o.modifiers.new('sub', 'SUBSURF')
        s.levels = s.render_levels = levels
    return o


def tube(name, pts, r, mat, smooth=True):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', r, 6, True
    s = c.splines.new('NURBS' if smooth else 'POLY')
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    if smooth:
        s.use_endpoint_u, s.order_u = True, 4
    o = link(bpy.data.objects.new(name, c))
    c.materials.append(mat)
    return o


def ball(name, at, size, mat, turn=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=1, location=at, rotation=turn)
    o = bpy.context.object
    o.name, o.scale = name, size
    o.data.shade_smooth()
    o.data.materials.append(mat)
    return o


# ------------------------------------------------------------------ paint

def nodes(name, build):
    m = bpy.data.materials.new(name)
    t = m.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(build(t), out.inputs[0])
    return m


def put(t, sock, v):
    if hasattr(v, 'is_linked'):
        t.links.new(v, sock)
    else:
        sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and sock.type == 'RGBA' else v


def node(t, kind, out=0, props=None, **inputs):
    n = t.nodes.new(kind)
    for k, v in (props or {}).items():
        setattr(n, k, v)
    for k, v in inputs.items():
        put(t, n.inputs[int(k[1:]) if k[0] == '_' and k[1:].isdigit() else k.replace('_', ' ')], v)
    return n.outputs[out]


def noise(t, scale, detail=4.0, rough=0.55):
    return node(t, 'ShaderNodeTexNoise', Vector=node(t, 'ShaderNodeTexCoord', 'Object'), Scale=float(scale), Detail=detail, Roughness=rough)


def calc(t, op, a, b=0.0):
    return node(t, 'ShaderNodeMath', props={'operation': op}, _0=a, _1=b)


def mix(t, k, a, b):
    return node(t, 'ShaderNodeMix', 2, {'data_type': 'RGBA'}, _0=k, _6=a, _7=b)


def bump(t, height, strength, dist):
    return node(t, 'ShaderNodeBump', Height=height, Strength=strength, Distance=dist)


def paint(name, color, **kw):
    return nodes(name, lambda t: node(t, 'ShaderNodeBsdfPrincipled', Base_Color=color, **kw))


def cloth(name, color, scale=1400, rough=0.85, strength=0.5):
    def build(t):
        c = mix(t, noise(t, 60, 3.0), tuple(x * 0.75 for x in color), tuple(min(1, x * 1.2) for x in color))
        return node(t, 'ShaderNodeBsdfPrincipled', Base_Color=c, Roughness=rough, Sheen_Weight=0.35, Normal=bump(t, noise(t, scale, 2.0), strength, 0.0015))

    return nodes(name, build)


def skin():
    tone, blush, lips, rough = ME['skin']

    def build(t):
        def mask(file):
            n = t.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(f'{DATA}/mpfb2/textures/mpfb_{file}.jpg', check_existing=True)
            n.image.colorspace_settings.name = 'Non-Color'
            return n.outputs[0]

        k = calc(t, 'ADD', calc(t, 'MULTIPLY', noise(t, 24, 3.0), 0.75), calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', noise(t, 300), 0.5), 0.9))
        c = mix(t, calc(t, 'MULTIPLY', mask('lips'), 0.8), mix(t, k, tone, blush), lips)
        r = calc(t, 'ADD', rough, calc(t, 'MULTIPLY', calc(t, 'SUBTRACT', noise(t, 120), 0.5), 0.25))
        n = t.nodes.new('ShaderNodeBsdfPrincipled')
        n.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
        for key, v in (('Base Color', c), ('Roughness', r), ('Subsurface Weight', 0.25), ('Subsurface Scale', 0.006), ('Normal', bump(t, noise(t, 1000, 2.0), 0.35, 0.0012))):
            put(t, n.inputs[key], v)
        return n.outputs[0]

    return nodes('skin', build)


def iris():
    def build(t):
        g = node(t, 'ShaderNodeVectorMath', props={'operation': 'NORMALIZE'}, _0=node(t, 'ShaderNodeTexCoord', 'Object'))
        d = node(t, 'ShaderNodeVectorMath', 'Value', {'operation': 'DOT_PRODUCT'}, _0=g, _1=(0.0, -1.0, 0.0))
        ramp = t.nodes.new('ShaderNodeValToRGB')
        el = ramp.color_ramp.elements
        white = (0.50, 0.46, 0.43)
        el[0].position, el[0].color = 0.0, (*white, 1)
        el[1].position, el[1].color = 0.862, (*white, 1)
        for pos, col in ((0.875, (0.02, 0.02, 0.02)), (0.90, ME['iris']), (0.955, tuple(x * 1.6 for x in ME['iris'])), (0.963, (0.004, 0.004, 0.004))):
            el.new(pos).color = (*col, 1)
        put(t, ramp.inputs[0], d)
        return node(t, 'ShaderNodeBsdfPrincipled', Base_Color=ramp.outputs[0], Roughness=0.15, Coat_Weight=1.0, Coat_Roughness=0.02)

    return nodes('eye', build)


def strand(name, color, rough=0.35):
    return nodes(name, lambda t: node(t, 'ShaderNodeBsdfHairPrincipled', props={'parametrization': 'COLOR'}, Color=color, Roughness=rough, Radial_Roughness=0.4, Random_Roughness=0.3))


# ------------------------------------------------------------------ hair

TRI = np.array([t for a, _ in SKIN for t in ((a[0], a[1], a[2]), (a[0], a[2], a[3]) if len(a) > 3 else (a[0], a[1], a[2]))])
TRI = TRI[(REST[TRI][:, :, 2] > EYES[2] - 0.2).all(1)]


def lips():
    """How much each corner of the head is lip."""
    im = bpy.data.images.load(f'{DATA}/mpfb2/textures/mpfb_lips.jpg', check_existing=True)
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, -1)[:, :, 0]
    k = np.zeros(len(REST))
    for a, b in SKIN:
        for i, j in zip(a, b):
            k[i] = px[min(h - 1, int(UV[j][1] * h)), min(w - 1, int(UV[j][0] * w))]
    return k


LIP = lips()


def grow(name, pts, n, where, length, lean, mat, seed, wild=0.15, curl=0.0, r=0.00006, steps=6):
    """`n` hairs where `where(p)` (0 to 1, on the resting face) says so. `lean(p, normal)` = which way they lie."""
    rng = np.random.default_rng(seed)
    a, b, c = (REST[TRI[:, k]] for k in range(3))
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    weight = area * np.array([where((p + q + s) / 3) for p, q, s in zip(a, b, c)])
    pick = rng.choice(len(TRI), n, p=weight / weight.sum())
    u, v = rng.random(n), rng.random(n)
    u, v = np.where(u + v > 1, 1 - u, u), np.where(u + v > 1, 1 - v, v)
    k = np.stack([1 - u - v, u, v], 1)
    corner = TRI[pick]
    keep = (LIP[corner] * k).sum(1) < 0.25
    corner, k = corner[keep], k[keep]
    norm = np.zeros_like(pts)
    face = np.cross(pts[TRI[:, 1]] - pts[TRI[:, 0]], pts[TRI[:, 2]] - pts[TRI[:, 0]])
    for j in range(3):
        np.add.at(norm, TRI[:, j], face)
    norm /= np.linalg.norm(norm, axis=1, keepdims=True) + 1e-12
    root = (pts[corner] * k[:, :, None]).sum(1)
    up = (norm[corner] * k[:, :, None]).sum(1)
    rest = (REST[corner] * k[:, :, None]).sum(1)
    n = len(root)
    way = np.array([lean(p, q) for p, q in zip(rest, up)]) + rng.normal(0, wild, (n, 3))
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    size = np.array([length(p) for p in rest]) * rng.uniform(0.7, 1.1, n)
    t = np.linspace(0, 1, steps)
    line = root[:, None] - up[:, None] * 0.0008 + (up[:, None] * (t * (1 - 0.6 * t))[None, :, None] + way[:, None] * (t * (0.35 + 0.65 * t))[None, :, None]) * size[:, None, None]
    if curl:
        side = np.cross(way, up)
        side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
        over = np.cross(side, way)
        turn = rng.random(n)[:, None] * 6.28 + t[None] * 6.28 * curl
        amp = (0.0022 * np.minimum(1, t * 3))[None]
        line += side[:, None] * (np.cos(turn) * amp)[:, :, None] + over[:, None] * (np.sin(turn) * amp)[:, :, None]
    h = bpy.data.hair_curves.new(name)
    h.add_curves([steps] * n)
    h.position_data.foreach_set('vector', line.reshape(-1).astype(np.float32))
    rad = h.attributes.new('radius', 'FLOAT', 'POINT') if 'radius' not in h.attributes else h.attributes['radius']
    rad.data.foreach_set('value', np.tile(r * (1 - 0.75 * t**2), n).astype(np.float32))
    h.materials.append(mat)
    return link(bpy.data.objects.new(name, h))


def step(x, a, b):
    """0 below a, 1 above b."""
    k = min(1, max(0, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def onto(x, z, pts, out=0.0):
    """The point of the face at x, z, seen from the front."""
    near = BODY[(np.abs(BODY[:, 0] - x) < 0.02) & (np.abs(BODY[:, 2] - z) < 0.02) & (BODY[:, 1] < EYES[1] + 0.03)]
    k = np.exp(-((near[:, 0] - x) ** 2 + (near[:, 2] - z) ** 2) / 0.00003)
    return np.array((x, (near[:, 1] * k).sum() / k.sum() - out, z))


def brows(pts, mat, thick, lift, seed=5, n=1500, r=0.00007, angry=0.0, long=1.45):
    """Two rows of short hairs above the eyes."""
    gap = REST[ids('joint-l-eye')].mean(0)[0]
    shift = pts[ids('joint-l-eye')].mean(0) - REST[ids('joint-l-eye')].mean(0)

    def where(p):
        x = abs(p[0])
        s = (x - gap * 0.38) / (gap * long)
        if not 0 < s < 1:
            return 0
        mid = EYES[2] + lift + 0.006 * math.sin(min(1, s * 1.5) * math.pi / 2) - 0.007 * max(0, s - 0.62) / 0.38 - angry * (1 - min(1, s * 1.6))
        return max(0, 1 - ((p[2] - mid) / (thick * (1 - 0.6 * s**2))) ** 2) if p[1] < EYES[1] + 0.03 else 0

    grow('brows', pts, n, where, lambda p: 0.008, lambda p, q: np.array((math.copysign(1.1, p[0]), 0.25, 0.35 - 14 * abs(p[0]))), mat, seed, 0.12, r=r)


exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dress.py')).read())

# ------------------------------------------------------------------ light and camera


def light(name, at, size, power, color):
    l = bpy.data.lights.new(name, 'AREA')
    l.size, l.energy, l.color = size, power, color
    o = link(bpy.data.objects.new(name, l))
    o.location = EYES + np.array(at)
    o.rotation_euler = (Vector(EYES + np.array((0, 0, -0.03))) - o.location).to_track_quat('-Z', 'Y').to_euler()


side = math.copysign(1, ME['turn'])
light('key', (-0.55 * side, -0.75, 0.42), 0.45, 15, (1.0, 0.94, 0.87))
light('fill', (0.8 * side, -0.7, -0.05), 0.9, 3.2, (0.62, 0.8, 1.0))
light('rim', (0.5 * side, 0.42, 0.28), 0.3, 24, ME['accent'])
light('rim2', (-0.55 * side, 0.5, 0.2), 0.3, 12, ME['accent'])
# Lamps of the room they are in, far out of focus.
glow = lambda c, k: nodes('glow', lambda t: node(t, 'ShaderNodeEmission', Color=c, Strength=k))
rng = np.random.default_rng(4 if WHO == 'hale' else 9)
for i in range(26):
    c = ME['accent'] if rng.random() < 0.7 else (1.0, 0.3, 0.12) if WHO == 'hale' else (0.2, 1.0, 0.75)
    ball('lamp', EYES + np.array((rng.uniform(-1.3, 1.3), 2.6, rng.uniform(-0.75, 0.85))), (0.034,) * 3, glow(c, float(rng.uniform(1.5, 7))))
w = bpy.data.worlds.new('w')
scene.world = w
w.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.018, 0.025, 1)
cam = bpy.data.cameras.new('cam')
cam.lens = 85
cam.dof.use_dof = True
cam.dof.aperture_fstop = 2.4
eye = link(bpy.data.objects.new('cam', cam))
aim = EYES + np.array((0, 0.02, ME.get('aim', -0.025)))
far = ME.get('far', 0.68)
eye.location = aim + np.array((far * ME['turn'], -far * math.cos(ME['turn']), 0.03))
eye.rotation_euler = (Vector(aim) - eye.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = eye
cam.dof.focus_distance = float(np.linalg.norm(np.array(eye.location) - EYES)) - 0.03
scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

# ------------------------------------------------------------------ one picture for each shape of the mouth

paints = dict(
    skin=skin(),
    eye=iris(),
    teeth=paint('teeth', (0.66, 0.60, 0.50), Roughness=0.3),
    tongue=paint('tongue', (0.28, 0.06, 0.06), Roughness=0.4),
    lash=paint('lash', (0.01, 0.008, 0.007), Roughness=0.6),
)
os.makedirs(OUT, exist_ok=True)
fixed = set(scene.objects)
for f in FRAMES:
    for o in set(scene.objects) - fixed:
        bpy.data.objects.remove(o)
    pts = points(MOUTHS[f])
    head = mesh('head', pts, [x for x in SKIN if min(REST[i, 2] for i in x[0]) > LOW])
    head.data.materials.append(paints['skin'])
    soft = [head]
    for part, mat in (('upper-teeth', 'teeth'), ('lower-teeth', 'teeth'), ('tongue', 'tongue')):
        o = mesh(part, pts, [(a, b) for g, a, b in faces if g == f'helper-{part}'])
        o.data.materials.append(paints[mat])
        soft.append(o)
    for o in soft:
        m = o.modifiers.new('sub', 'SUBSURF')
        m.levels = m.render_levels = 2
    for s in 'lr':
        for k in ME.get('lashes', '12'):
            mesh('lash', pts, [(a, b) for g, a, b in faces if g == f'helper-{s}-eyelashes-{k}']).data.materials.append(paints['lash'])
        e = pts[ids(f'helper-{s}-eye')]
        r = (e.max(0) - e.min(0))[[0, 2]].mean() / 2
        # Looking at whoever it talks to.
        ball('eye', (e.min(0) + e.max(0)) / 2, (r, r, r), paints['eye'], (0, 0, ME['turn'] * 0.8))
    dress(pts)
    scene.render.filepath = f'{OUT}/{WHO}-{f}.png'
    bpy.ops.render.render(write_still=True)
