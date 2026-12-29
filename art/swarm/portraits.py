"""Menacing three-quarter pictures of every enemy, for the menus (who killed you, who is waiting).

  python portraits.py out/ [kind ...]     # SMP=, SIZE=, THREADS= env vars -> out/<kind>.png (transparent)
  python pack_portraits.py out/ ../..     # -> src/assets/foes/<kind>.webp

The models are the ones of the game (drones.py in their attack pose, bosses.py put together with
build_rig.py), with a face from faces.py: in the game you only see the top of their heads. The camera
sits low and close, so the head looms and the body falls away behind it. Two hard rim lights, hot on
one side and cold on the other, cut the shape out of a dark screen.
"""
import math
import os
import re
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

OUT, WANT = sys.argv[1], sys.argv[2:]
sys.argv = [sys.argv[0], OUT]  # build_rig.py reads the folder from here
import build_rig as R  # noqa: E402
import chitin as C  # noqa: E402
import drones as D  # noqa: E402
import faces  # noqa: E402
import heads as H  # noqa: E402
import stage as S  # noqa: E402
from bosses import RIGS  # noqa: E402

SIZE = int(os.environ.get('SIZE', 512))
SMP = int(os.environ.get('SMP', 72))

# Where the camera stands: angle off the creature's nose, height above the floor, distance (R units).
# turn = how much of that angle the head turns to you; lid, brow and eyes are for faces.py.
# arms = {side: (yaw, pitch, roll, size)} around `shoulder`, side -1 is its right arm, the one near the camera.
# without = parts that hide the face.
VIEW = dict(ang=-32, up=0.72, dist=2.05, t=0.0, turn=0.4, legs=1.0, without='', arms={}, shoulder=(0.40, 0.42, 0.62))
OWN = {
    'boss': dict(dist=2.9, up=0.9, arms={-1: (-8, -52, 0), 1: (10, -40, 0)}, shoulder=(0.35, 0.50, 0.6)),
    'reaper': dict(dist=2.9, up=1.0, arms={-1: (-6, -58, 0), 1: (12, -44, 0)}, shoulder=(0.35, 0.30, 0.7)),
    'titan': dict(ang=-20, up=1.0, dist=2.7, arms={-1: (-6, -66, 0, 0.74), 1: (14, -58, 0, 0.74)}, shoulder=(0.24, 0.66, 0.6)),
    'juggernaut': dict(ang=26, up=0.8, dist=2.5),
    'brood': dict(ang=-18, up=0.85, dist=2.3, legs=0.74),
    'sludge': dict(ang=-28, up=0.95, dist=2.6),
    'zero': dict(ang=26, up=0.95, dist=2.6),
    'walker': dict(arms={-1: (-10, -42, 0), 1: (8, -20, 0)}),
    'runner': dict(ang=-34, up=0.8, dist=2.1, legs=0.72),
    'bloater': dict(ang=-20, up=0.8, dist=2.3),
    'spitter': dict(ang=30, up=1.05, dist=2.3, legs=0.80),
    'screamer': dict(ang=-16, up=0.75, dist=2.4),
    'shield': dict(ang=-20, up=0.9, dist=2.1, arms={-1: (-10, -58, 0, 0.8), 1: (14, -50, 0, 0.8)}, shoulder=(0.24, 0.62, 0.52)),
    'necro': dict(ang=24, up=0.8, dist=2.3),
    'tank': dict(ang=-30, up=0.75, dist=2.7),
    'crawler': dict(ang=-32, up=0.9, dist=2.15),
    'leaper': dict(ang=30, up=0.8, dist=2.3),
    'soldier': dict(ang=26, up=1.15, dist=2.4, legs=0.74),
    'electric': dict(ang=-26, up=0.85, dist=2.4),
    'bomber': dict(ang=-20, up=0.8, dist=2.2),
    'burrower': dict(ang=24, up=0.8, dist=2.4),
    'medic': dict(ang=-24, up=0.85, dist=2.3),
    'icer': dict(ang=32, up=0.8, dist=2.4),
    'roller': dict(ang=34, up=0.8, dist=2.4),
    'parasite': dict(ang=-20, up=1.0, dist=2.2, legs=0.70),
    'wraith': dict(ang=-14, up=0.85, dist=2.2),
    'webber': dict(ang=-18, up=0.7, dist=2.4, legs=0.72),
    'dog': dict(ang=-30, up=0.85, dist=2.4),
    'mutant': dict(ang=30, up=0.9, dist=3.0, arms={1: (30, -58, 0, 0.72)}, shoulder=(0.22, 0.48, 0.60)),
    'mimic': dict(ang=-24, up=1.05, dist=2.7, eyes='none'),
    'blob': dict(ang=-18, up=0.95, dist=2.4),
    'psyker': dict(ang=22, up=0.8, dist=2.3),
    'sludger': dict(ang=-28, up=0.8, dist=2.4),
}


def limbs():
    """The arms of a small one, by the names drones.py gives them."""
    names = {s: rf'(arm|fore|blade|el|st|up|lo|fg){s}' + ('|big' if s > 0 else '|small') for s in (-1, 1)}
    return {s: [o for o in bpy.data.objects if o.type == 'MESH' and re.match(names[s], o.name)] for s in (-1, 1)}


def points():
    """Every corner of every mesh as it will be rendered."""
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.hide_render:
            continue
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        step = max(1, len(me.vertices) // 400)
        for i in range(0, len(me.vertices), step):
            yield e.matrix_world @ me.vertices[i].co
        e.to_mesh_clear()


def frame(cam, margin=0.035):
    """Zooms and shifts the camera until the creature just fills the picture."""
    sc = bpy.context.scene
    for _ in range(3):
        bpy.context.view_layer.update()
        p = [world_to_camera_view(sc, cam, w) for w in points()]
        x0, x1 = min(q.x for q in p), max(q.x for q in p)
        y0, y1 = min(q.y for q in p), max(q.y for q in p)
        k = (1 - 2 * margin) / max(x1 - x0, y1 - y0)
        cam.data.shift_x = (cam.data.shift_x + (x0 + x1) / 2 - 0.5) * k
        cam.data.shift_y = (cam.data.shift_y + (y0 + y1) / 2 - 0.5) * k
        cam.data.lens *= k


def crop(cam):
    """Where the face is in the picture, for FACE in src/foes.ts: middle and size. A first guess, look at it."""
    dg = bpy.context.evaluated_depsgraph_get()
    p = []
    for name in H.LOOK['parts']:
        o = bpy.data.objects.get(name)
        if o and re.match('jaw|helm|eye|skullb|ball|shroom|mouth|lips|snout|star|disc|neck', o.name):
            e = o.evaluated_get(dg)
            p += [world_to_camera_view(bpy.context.scene, cam, e.matrix_world @ Vector(c)) for c in e.bound_box]
    if not p:
        return None
    x0, x1, y0, y1 = min(q.x for q in p), max(q.x for q in p), 1 - max(q.y for q in p), 1 - min(q.y for q in p)
    k = min(1, max(x1 - x0, y1 - y0) * 1.12)
    return [round(min(max(q, k / 2), 1 - k / 2), 2) for q in ((x0 + x1) / 2, (y0 + y1) / 2)] + [round(k, 2)]


faces.wear()
os.makedirs(OUT, exist_ok=True)
for kind in WANT or [*D.BUGS, *RIGS]:
    V = {**VIEW, **OWN.get(kind, {})}
    a = math.radians(V['ang'])
    CAM = Vector((math.cos(a) * V['dist'], math.sin(a) * V['dist'], V['up']))
    S.reset()
    C.MATS.clear()
    faces.ready(kind, turn=a * V['turn'], **{k: V[k] for k in ('lid', 'brow', 'eyes') if k in V})
    if kind in RIGS:
        m, arms = None, R.whole(kind)
    else:
        m = D.BUGS[kind][0](V['t'], False, True)
        arms = limbs()
    for side, turn in V['arms'].items():
        faces.swing(arms[side], (V['shoulder'][0], side * V['shoulder'][1], V['shoulder'][2]), *turn)
    if V['without']:
        for o in [o for o in bpy.data.objects if re.match(V['without'], o.name)]:
            bpy.data.objects.remove(o)
    if V['legs'] != 1:
        faces.swing([o for o in bpy.data.objects if re.match(r'(leg|l)\d|(hipj|fem|fh|th|kn-?1|kneej|cap|tib|sp\d-?1|anj|toe|dew-?1)(\.|$)', o.name)], (0, 0, 0.45), size=V['legs'])
    faces.finish(kind, m)
    faces.aim(CAM)
    sc = S.cycles(SIZE, SIZE, SMP)
    if os.environ.get('THREADS'):
        sc.render.threads_mode = 'FIXED'
        sc.render.threads = int(os.environ['THREADS'])
    sc.view_settings.look = 'AgX - Very High Contrast'
    S.world((0.10, 0.13, 0.2), 0.14)

    # Lights stand relative to the camera, so every picture is lit the same way.
    def at(deg, r, z):
        t = a + math.radians(deg)
        return (math.cos(t) * r, math.sin(t) * r, z)
    S.light('AREA', 'key', at(34, 3.4, 3.2), (0.2, 0, 0.55), 130, size=1.0, color=(1.0, 0.93, 0.84))
    S.light('AREA', 'under', at(-16, 3.0, 0.15), (0.3, 0, 0.6), 46, size=1.2, color=(1.0, 0.42, 0.22))
    S.light('AREA', 'hot', at(-128, 3.4, 1.9), (0, 0, 0.6), 3400, size=0.8, color=(1.0, 0.26, 0.07))
    S.light('AREA', 'cold', at(128, 3.4, 2.3), (0, 0, 0.6), 2800, size=0.8, color=(0.26, 0.6, 1.0))
    cam = S.camera(tuple(CAM), (0.25, 0, 0.5), lens=40)
    frame(cam)
    S.render(os.path.join(OUT, f'{kind}.png'))
    print('done', kind, 'face', crop(cam), flush=True)
