"""Menacing three-quarter pictures of every enemy, for the menus (who killed you, who is waiting).

  python portraits.py out/ [kind ...]     # SMP=, SIZE= env vars -> out/<kind>.png (transparent)
  python pack_portraits.py out/ ../..     # -> src/assets/foes/<kind>.webp

The creatures come from build_swarm.py unchanged, in their attack pose. The camera sits low and
close, so the head looms and the body falls away behind it; two hard rim lights (hot on one side,
cold on the other) cut the shape out of a dark screen. In the game you look down on them and they
are almost cute. Here they look back at you: heavy lids, slit pupils and eyes that burn.
"""
import bpy, math, os, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

import build_swarm as S

OUT = sys.argv[1]
KINDS = sys.argv[2:] or list(S.KINDS)
SIZE = int(os.environ.get('SIZE', 512))
SMP = int(os.environ.get('SMP', 72))
os.makedirs(OUT, exist_ok=True)

# Where the camera stands: angle off the creature's nose, height above the floor, distance (R units).
VIEW = dict(ang=-30, up=0.85, dist=2.35)
OWN = {
    'wraith': dict(ang=-26, up=2.3, dist=3.4),
    'boss': dict(ang=-34, up=0.9, dist=3.5),
    'reaper': dict(ang=-30, up=1.0, dist=3.3),
    'titan': dict(ang=-20, up=1.05, dist=3.0),
    'mutant': dict(ang=30, up=1.1, dist=3.3),
    'juggernaut': dict(ang=-26, up=0.8, dist=2.6),
    'roller': dict(ang=-36, up=1.0, dist=2.8),
    'mimic': dict(ang=-24, up=1.75, dist=2.9),
    'crawler': dict(ang=-32, up=1.1, dist=2.6),
    'parasite': dict(ang=-32, up=0.9, dist=2.6),
    'burrower': dict(ang=-52, up=1.5, dist=3.0),
    'necro': dict(ang=-7, up=1.0, dist=2.7),
    'brood': dict(ang=-22, up=1.15, dist=2.5),
    'soldier': dict(ang=-34, up=0.85, dist=3.0),
}


# The camera of the picture being made: the eyes have to find it before they are built.
CAM = Vector((3, -2, 1))


def mean_eyes(k, at, n=2, size=0.16, spread=0.6, up=0.38):
    """Same eyes in the same places as build_swarm.eyes, but looking at the camera from under a heavy lid."""
    hx, hy, hz, hr = at
    burn = S.mat('burn', S.mixhex(k.p['eye'], '#000000', 0.25), rough=0.08, coat=1.0, coat_rough=0.02, rim=('#14060a', 0.75), emit=k.p['eye'], emit_str=1.5)

    def eye(name, x, y, z, sz, side):
        c = Vector((x, y, z))
        d = (CAM - c).normalized()
        right = d.cross(Vector((0, 0, 1))).normalized() * -1
        high = right.cross(d).normalized() * -1
        if high.z < 0:
            high = -high
        S.ellipsoid(f'eye{name}', c, (sz,) * 3, burn, seg=36, sub=1)
        turn = d.to_track_quat('X', 'Z').to_euler()
        S.ellipsoid(f'pup{name}', c + d * sz * 0.66 - high * sz * 0.12, (sz * 0.4, sz * 0.2, sz * 0.58), k.pupil, rot=turn, seg=24, sub=1)
        S.ellipsoid(f'shine{name}', c + (d + high * 0.12 + right * 0.42).normalized() * sz * 0.94, (sz * 0.13,) * 3, k.shine, seg=12, sub=0)
        S.ellipsoid(f'lid{name}', c - d * sz * 0.3 - high * sz * 0.12, (sz * 1.14,) * 3, k.groove, seg=28, sub=1)
        # The lid: the top of a slightly bigger ball, tipped forward and down towards the nose.
        cap = S.armor(f'cap{name}', c, (sz * 1.2,) * 3, k.limb, cut=0.12, thick=sz * 0.16)
        cap.rotation_mode = 'QUATERNION'
        lean = (high * 1.0 - d * 0.42 + Vector((0, side * 0.62, 0))).normalized()
        cap.rotation_quaternion = lean.to_track_quat('Z', 'X')

    for i in range(n // 2):
        for s in (-1, 1):
            a = s * spread * (1 - i * 0.25)
            sz = size * (1.12 - i * 0.4)
            eye(f'{i}{s}', hx + math.cos(a) * hr * (0.62 - i * 0.22), hy + math.sin(a) * hr * (0.75 + i * 0.1), hz + hr * (up + i * 0.18), sz, s)
    if n % 2:
        eye('C', hx + hr * 0.5, hy, hz + hr * 0.5, size * 1.2, 0)


S.eyes = mean_eyes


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


for kind in KINDS:
    v = {**VIEW, **OWN.get(kind, {})}
    a = math.radians(v['ang'])
    CAM = Vector((math.cos(a) * v['dist'], math.sin(a) * v['dist'], v['up']))
    S.reset()
    S.build(kind, 0.8, False, True)
    S.cycles(SIZE, SIZE, SMP)
    S.world((0.10, 0.13, 0.2), 0.18)
    # Lights stand relative to the camera, so every picture is lit the same way.
    def at(deg, r, z):
        t = a + math.radians(deg)
        return (math.cos(t) * r, math.sin(t) * r, z)
    S.light('AREA', 'key', at(34, 3.4, 3.2), (0.2, 0, 0.55), 95, size=1.3, color=(1.0, 0.93, 0.84))
    S.light('AREA', 'under', at(-16, 3.0, 0.15), (0.3, 0, 0.6), 70, size=1.2, color=(1.0, 0.42, 0.22))
    S.light('AREA', 'hot', at(-128, 3.4, 1.9), (0, 0, 0.6), 5200, size=0.8, color=(1.0, 0.26, 0.07))
    S.light('AREA', 'cold', at(128, 3.4, 2.3), (0, 0, 0.6), 3600, size=0.8, color=(0.26, 0.6, 1.0))
    cam = S.camera(tuple(CAM), (0.25, 0, 0.5), lens=40)
    frame(cam)
    S.render(os.path.join(OUT, f'{kind}.png'))
    print('done', kind, flush=True)
