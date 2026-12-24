"""Boss rigs: every boss as separate HD parts that the game animates.

The sculpting happens in bosses.py (with the kit in chitin.py). Each boss is split into pieces:
body segments, head, mandibles, each leg's femur and tibia, scythe / claw segments, wings, tendril
segments... Every piece is rendered on its own, straight down, with a tight camera around it, at PPU
pixels per R unit (1 R = the boss's collision radius). The game (src/bossRig.ts) puts the pieces back
together and moves them: legs step with IK, limbs wind up and strike, the part you shoot flashes and
kicks.

Run with Blender's python module (pip `bpy`):
  python build_rig.py <outdir> [boss ...]      # renders <outdir>/<boss>/<part>.png (+ _glow) and rig.json
  PARTS='head|mand' python build_rig.py ...    # only these parts again, the rest stays as it was
  python pack_rig.py <outdir> ../..            # -> src/assets/rig/<boss>.webp + src/rigMeta.ts
  python build_rig.py <outdir> --preview boss  # one HD 3/4 studio shot of the assembled rest pose

Coordinates written to rig.json are canvas body space: +x forward, +y = the creature's right
(Blender -Y), in R units. Only the right-hand (+y canvas) copy of a mirrored limb is rendered;
the game flips it for the other side.
"""
import json
import math
import os
import re
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chitin as C
import stage as S
from bosses import RIGS

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = argv[0]
PREVIEW = '--preview' in argv
ONLY = [a for a in argv[1:] if not a.startswith('--')]
PPU = int(os.environ.get('PPU', 170))  # pixels per R unit; a boss is 100 to 150 per R on a phone
SMP = int(os.environ.get('SMP', 32))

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

    def more(self, name):
        """Adds to a part that exists already."""
        rig = self

        class Ctx:
            def __enter__(self_):
                self_.before = set(bpy.data.objects)

            def __exit__(self_, *a):
                rig.parts[name]['objs'] += [o for o in bpy.data.objects if o not in self_.before]
        return Ctx()

    def joint(self, name, *pts):
        self.joints[name] = [cv(p) for p in pts]

def cv(p):
    """Blender (x, y, z) -> canvas body space [x, -y]."""
    return [round(p[0], 4), round(-p[1], 4)]

# The game mirrors these, so only the right-hand (Blender -Y) copy is built.
MIRRORED = r'femur|tibia|upper|fore|finger|mand|stalk|strap'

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
    C.MATS.clear()
    rig = Rig(kind)
    RIGS[kind](rig)
    return rig

def sky(horizon=(0.42, 0.58, 0.95), zenith=(0.20, 0.21, 0.25), low=float(os.environ.get('LOW', 0.9)), high=float(os.environ.get('HIGH', 0.30))):
    """Light from all around, brightest near the ground: every edge gets a cold rim whichever way the
    boss turns, and the grooves stay dark."""
    w = bpy.data.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    bg = t.nodes['Background']
    geo = t.nodes.new('ShaderNodeNewGeometry')
    xyz = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(geo.outputs['Incoming'], xyz.inputs[0])
    h = t.nodes.new('ShaderNodeMath')
    h.operation = 'ABSOLUTE'
    t.links.new(xyz.outputs['Z'], h.inputs[0])
    r = t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = 0.10
    r.color_ramp.elements[0].color = (*[c * low for c in horizon], 1)
    r.color_ramp.elements[1].position = 0.62
    r.color_ramp.elements[1].color = (*[c * high for c in zenith], 1)
    t.links.new(h.outputs[0], r.inputs['Fac'])
    t.links.new(r.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.0

def only_for(light, coll):
    """This light falls on the objects of one collection and on nothing else."""
    light.light_linking.receiver_collection = coll

def setup_scene():
    sc = S.cycles(64, 64, SMP)
    if os.environ.get('THREADS'):
        sc.render.threads_mode = 'FIXED'
        sc.render.threads = int(os.environ['THREADS'])
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.view_settings.look = 'AgX - Very High Contrast'
    body = bpy.data.collections.new('body')
    ground = bpy.data.collections.new('ground')
    for o in sc.objects:
        if o.type == 'MESH':
            body.objects.link(o)
    sky()
    # Hard enough to draw every ridge, near overhead because the parts turn with the boss.
    only_for(S.light('SUN', 'sun', (-2.0, 1.7, 6), (0, 0, 0), 5.0, size=math.radians(7), color=(1.0, 0.95, 0.88)), body)
    only_for(S.light('AREA', 'side', (-2.5, 2.4, 2.2), (0, 0, 0.4), 60, size=1.2, color=(1.0, 0.90, 0.78)), body)
    only_for(S.light('AREA', 'top', (0.5, -0.6, 5), (0, 0, 0), 40, size=1.6, color=(0.85, 0.92, 1.0)), body)
    # The shadow comes from straight above, so it stays a soft pool under the boss at every angle.
    fl = S.shadow_floor()
    fl.name = 'floor'
    ground.objects.link(fl)
    only_for(S.light('SUN', 'shade', (0, 0, 6), (0, 0, 0), 4.0, size=math.radians(38)), ground)
    cam = S.camera((0, 0, 10), (0, 0, 0), ortho=2)
    return sc, cam

def render_parts(kind):
    rig = build_rig(kind)
    sc, cam = setup_scene()
    os.makedirs(os.path.join(OUT, kind), exist_ok=True)
    everything = {n: p['objs'] for n, p in rig.parts.items()}
    meta = {'ppu': PPU, 'parts': {}, 'joints': rig.joints}
    only, known = os.environ.get('PARTS'), os.path.join(OUT, kind, 'rig.json')
    if only and os.path.exists(known):
        with open(known) as f:
            meta['parts'] = json.load(f)['parts']
    floor = bpy.data.objects['floor']
    for glow in (False, True):
        if glow:
            # Lights off: what still shines is glow, everything else is a black shape that hides
            # the glow of the parts below it.
            for o in sc.objects:
                if o.type == 'LIGHT':
                    o.hide_render = True
            floor.hide_render = True
            sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
            sc.cycles.samples = 12
        for name in rig.order:
            if only and not re.fullmatch(only, name):
                continue
            for n2, objs in everything.items():
                for o in objs:
                    o.hide_render = n2 != name
            lo, hi = bbox(everything[name])
            # The body throws its shadow on the ground. Everything above it throws one on the body:
            # a tight one, as if the next part lay right underneath.
            ground = re.match('body|abdomen|shell', name)
            floor.location.z = 0 if ground else lo.z - 0.03
            m = 0.24 if ground else 0.13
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

def whole(kind):
    """A boss put together as in the game, both sides of it. Returns the pieces of its arms, {-1: right, 1: left}."""
    rig = Rig(kind)
    RIGS[kind](rig)
    mirror = S.link(bpy.data.objects.new('mirror', None))
    mirror.scale = (1, -1, 1)
    arms = {-1: [], 1: []}
    for name in rig.order:
        if re.match(MIRRORED, name):
            for o in rig.parts[name]['objs']:
                c = o.copy()
                bpy.context.scene.collection.objects.link(c)
                c.parent = mirror
                if re.match('upper|fore|finger', name):
                    arms[-1].append(o)
                    arms[1].append(c)
    return arms

def preview(kind):
    """HD 3/4 studio shot of the assembled rig."""
    S.reset()
    C.MATS.clear()
    whole(kind)
    S.studio(int(os.environ.get('RX', 1600)), int(os.environ.get('RY', 1200)), int(os.environ.get('SMP', 96)))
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
