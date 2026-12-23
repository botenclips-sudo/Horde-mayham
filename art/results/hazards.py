"""What else can kill you, posed like the enemies in ../swarm/portraits.py: the subway train, a burning
barrel, your own grenade.

  SMP=72 SIZE=512 python hazards.py out/ [name ...]     # -> out/<name>.png, packed with the portraits
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'tools'))
import things  # noqa: E402  (brings bpy along)
from things import kit  # noqa: E402
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Vector  # noqa: E402
from parts import B, C, S, T, flame, lathe, put, ring  # noqa: E402

out, only = sys.argv[1], sys.argv[2:]
os.makedirs(out, exist_ok=True)
SIZE = int(os.environ.get('SIZE', 512))


def train():
    """The front of a subway train, lights on, coming at you."""
    B(-150, 0, 8, 68, 58, 'STEEL', 9)
    B(-150, -5, 27, 33, 58.6, 'BLUE', 0.4)
    for i in range(3):
        B(-46 - i * 42, -16 - i * 42, 38, 58, 58.8, 'DARK', 0.5)
    B(-6, 2.4, 33, 62, 50, 'BLACK', 3)
    for y in (-12, 12):
        B(0, 3.4, 37, 58, 20, 'GLASSY', 2, y)
        T([(3.6, y - 7, 38), (4.6, y + 3, 50)], 0.45, 'DARK')
    B(1.5, 3.9, 60.5, 66, 30, 'DARK', 0.8)
    for i in range(9):
        B(3.6, 4.2, 62, 64.6, 1.9, 'G_ORANGE', 0.1, (i - 4) * 2.7)
    for y in (-20, 20):
        for dy in (-3.7, 3.7):
            C(0, 3.6, 22, 3.9, 'CHROME', y + dy)
            C(3.0, 4.2, 22, 3.2, 'G_WHITE', y + dy)
        C(1, 3.2, 64, 1.7, 'G_RED', y * 1.08)
    B(-8, 5, 9, 15.5, 60, 'YELLOW', 1.6)
    for i in range(7):
        B(4.7, 5.4, 9.6, 14.8, 3.6, 'DARK', 0.2, (i - 3) * 8.6)
    B(-6, 1.6, 2, 9, 48, 'DARK', 1)
    C(3, 13, 7, 3.2, 'GUN')
    B(11, 16, 3, 11, 9, 'GUN', 1.2)
    for y in (-26, 26):
        T([(2, y, 24), (5, y, 26), (5, y, 44), (2, y, 46)], 0.7, 'YELLOW')


def barrel():
    """A red drum that has caught fire."""
    r = 17
    prof = [(0, r - 1.4), (0.6, r), (3, r), (3.4, r - 0.6)]
    for z in (14, 29):
        prof += [(z - 2, r - 0.6), (z - 0.8, r + 0.7), (z + 0.8, r + 0.7), (z + 2, r - 0.6)]
    prof += [(41, r - 0.6), (41.4, r), (43.6, r + 0.2), (44, r - 0.8), (42.6, r - 1.6), (42.4, r - 6)]
    put(lambda: lathe(prof, 'RED'), rot=(0, -90, 0))
    put(lambda: lathe([(42.3, r - 1.8), (42.35, 0.02)], 'DARK'), rot=(0, -90, 0))
    a = math.radians(-24)
    for k, m in ((8.6, 'YELLOW'), (7.0, 'DARK')):
        put(lambda: things.P([(-k, 0), (0, -k), (k, 0), (0, k)], 0.5, m, 0.1), (math.cos(a) * (r - 0.4) * (1.012 if k < 8 else 1), math.sin(a) * (r - 0.4) * (1.012 if k < 8 else 1), 21.5), (0, 0, math.degrees(a) + 90))
    for i, (x, y, h, q) in enumerate(((0, 0, 40, 9), (-7, 5, 27, 6.5), (6, -6, 30, 6.5), (4, 8, 22, 5), (-6, -7, 24, 5.5))):
        put(lambda: flame(h, q, seed=i + 3), (x, y, 41))


def nade():
    """Standing at a slant, its lever toward the camera."""
    put(lambda: put(things.nade, rot=(-104, 0, 0)), rot=(0, -58, 0), s=3.4)


kit.PAINT['GLASSY'] = ((0.010, 0.013, 0.018), 0.0, 0.04, 0.0, (0, 0, 0))
# name: (builder, angle off its front, camera height, camera distance, key light)
ALL = {'train': (train, -22, 0.42, 1.9, 420), 'barrel': (barrel, -24, 0.7, 2.6, 170), 'nade': (nade, -40, 0.75, 2.6, 260)}


def corners():
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE', 'FONT'):
            e = o.evaluated_get(dg)
            me = e.to_mesh()
            for i in range(0, len(me.vertices), max(1, len(me.vertices) // 600)):
                yield e.matrix_world @ me.vertices[i].co
            e.to_mesh_clear()


for name, (build, ang, up, dist, key) in ALL.items():
    if only and name not in only:
        continue
    kit.start()
    sc = bpy.context.scene
    sc.render.threads = 4
    build()
    bpy.context.view_layer.update()
    p = list(corners())
    near = [q for q in p if q.x > -60]
    hi = max(q.z for q in near)
    R = max(hi, max(abs(q.y) for q in near) * 2) / 2
    mid = Vector((0, 0, hi * 0.48))
    a = math.radians(ang)

    def at(deg, r, z):
        t = a + math.radians(deg)
        return (math.cos(t) * r * R, math.sin(t) * r * R, z * R)
    k = R * R
    kit._area(at(46, 3.4, 3.4), mid, (1.4 * R, 1.4 * R), key * k, (1.0, 0.93, 0.84))
    kit._area(at(-140, 3.4, 2.6), mid, (0.9 * R, 0.9 * R), 900 * k, (1.0, 0.30, 0.09))
    kit._area(at(138, 3.4, 2.8), mid, (0.9 * R, 0.9 * R), 700 * k, (0.28, 0.62, 1.0))
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.25
    sc.view_settings.exposure = 0.1
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    cam.data.lens, cam.data.clip_end = 40, 5000
    sc.collection.objects.link(cam)
    cam.location = at(0, dist, up)
    cam.rotation_euler = (mid - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    for _ in range(3):
        bpy.context.view_layer.update()
        v = [world_to_camera_view(sc, cam, q) for q in p]
        v = [q for q in v if q.z > 0]
        x0, x1, y0, y1 = min(q.x for q in v), max(q.x for q in v), min(q.y for q in v), max(q.y for q in v)
        z = 0.93 / max(x1 - x0, y1 - y0)
        cam.data.shift_x = (cam.data.shift_x + (x0 + x1) / 2 - 0.5) * z
        cam.data.shift_y = (cam.data.shift_y + (y0 + y1) / 2 - 0.5) * z
        cam.data.lens *= z
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = 'PNG', 'RGBA'
    sc.render.filepath = os.path.abspath(f'{out}/{name}.png')
    bpy.ops.render.render(write_still=True)
    print('done', name, flush=True)
