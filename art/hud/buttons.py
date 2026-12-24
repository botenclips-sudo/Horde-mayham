"""The pictures on the thumb buttons and on the shop's supplies, seen from an angle.

    SMP=64 SIZE=264 python buttons.py <out dir> [name ...]
    python pack.py <out dir> <repo root>

The models are those of ../tools and ../loot, so what you tap or buy looks like what you get.
"""
import math
import os
import sys

for d in ('tools', 'loot'):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d))
import things  # noqa: E402  (brings bpy along)
import loot  # noqa: E402
from things import kit  # noqa: E402
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Vector  # noqa: E402
from parts import CZ, F, T, put  # noqa: E402

SIZE = int(os.environ.get('SIZE', 264))

kit.PAINT.update({
    'AMBER': ((1.0, 0.36, 0.03), 0.0, 0.26, 0.5, (1.0, 0.75, 0.40)),
    'BRIGHT': ((0.80, 0.86, 0.92), 0.55, 0.22, 0.4, (0.95, 0.97, 1.0)),
})
kit.GLOWS['G_AMBER'] = ((1.0, 0.42, 0.04), 1.5)


def dash():
    """Two heavy chevrons, the front one hot."""
    def chevron(x, m, glow=None):
        F([(x, -11), (x + 6.5, -11), (x + 16, 0), (x + 6.5, 11), (x, 11), (x + 9.5, 0)], 0, 5, m, 1.1)
        if glow:
            F([(x + 3.0, -9), (x + 5.4, -9), (x + 13.2, 0), (x + 5.4, 9), (x + 3.0, 9), (x + 10.8, 0)], 4.9, 5.5, glow, 0.2)
    chevron(-16, 'BRIGHT')
    chevron(-1.5, 'AMBER', 'G_AMBER')


def nade():
    """Standing at a slant, its lever toward the camera."""
    put(lambda: put(things.nade, rot=(-104, 0, 0)), rot=(0, -58, 0), s=2.6)


def turret():
    things.turret_base()
    put(things.turret_gun, rot=(0, 0, -8))


def bags():
    """Three, two, one."""
    things.sacks()
    for k, (x, z) in enumerate(((-14.2, 0), (0, 0), (14.2, 0), (-7.1, 5.3), (7.1, 5.3), (0, 10.6))):
        put(lambda: things.bag('BURLAP' if k % 3 else 'BURLAP2', k + 2), (x, 0, z), (0, 0, 90 + (k * 37 % 9 - 4)))


def vest():
    """A plate carrier, laid flat: shoulder straps, the steel plate, three full pouches."""
    neck = [(4.6 * math.cos(t), 11.5 - 6.2 * math.sin(t)) for t in (i / 8 * math.pi for i in range(1, 8))]
    F([(-10, -13), (10, -13), (11.4, -3), (8.8, 3), (9.4, 13), (5.0, 14), *neck, (-5.0, 14), (-9.4, 13), (-8.8, 3), (-11.4, -3)], 0, 5.0, 'OLIVE', 1.7)
    F([(-6.2, -5), (6.2, -5), (6.2, 3.0), (4.2, 5.2), (-4.2, 5.2), (-6.2, 3.0)], 4.6, 7.0, 'BRIGHT', 0.8)
    F([(-1.6, -3.4), (1.6, -3.4), (3.4, 1.0), (0, 3.6), (-3.4, 1.0)], 6.8, 7.3, 'AMBER', 0.2)
    for x in (-6.6, 0, 6.6):
        things.rbox(x, -9.0, 5.6, 5.8, 1.0, 4.4, 8.6, 'OLIVE', 0.9)
        things.rbox(x, -7.6, 5.9, 2.8, 0.7, 8.2, 9.4, 'BLACK', 0.4)
        CZ(x, 9.2, 9.9, 0.7, 'CHROME', y=-8.0)
    for q in (1, -1):
        things.rbox(q * 7.2, 9.6, 4.0, 2.4, 0.5, 4.6, 6.2, 'BLACK', 0.4)
        T([(q * 10.4, -4, 2.5), (q * 12.6, -4.5, 2.5), (q * 12.4, -9.5, 2.5), (q * 10.0, -10, 2.5)], 1.0, 'BLACK')


# name: (builder, angle off its front, how high the camera stands: 90 = straight above)
ALL = {'dash': (dash, -90, 66), 'nade': (nade, -40, 22), 'turret': (turret, -52, 40), 'mine': (things.mine, -60, 44),
       'barricade': (bags, -68, 20), 'medic': (things.medstation, -66, 46), 'medkit': (loot.medkit, -72, 48), 'armor': (vest, -84, 62)}


def points():
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE', 'FONT'):
            e = o.evaluated_get(dg)
            me = e.to_mesh()
            for i in range(0, len(me.vertices), max(1, len(me.vertices) // 500)):
                yield e.matrix_world @ me.vertices[i].co
            e.to_mesh_clear()


def shoot(out, name):
    build, ang, up = ALL[name]
    kit.start()
    sc = bpy.context.scene
    build()
    bpy.context.view_layer.update()
    p = list(points())
    lo, hi = [min(q[i] for q in p) for i in range(3)], [max(q[i] for q in p) for i in range(3)]
    mid = Vector([(a + b) / 2 for a, b in zip(lo, hi)])
    R = max(b - a for a, b in zip(lo, hi)) / 2

    def at(deg, high, r=4.0):
        t, h = math.radians(ang + deg), math.radians(high)
        return mid + Vector((math.cos(t) * math.cos(h), math.sin(t) * math.cos(h), math.sin(h))) * r * R
    # Bright, with hard light from behind on both sides: it has to stand out on dark glass, one centimeter wide.
    kit._area(at(-38, 62), mid, (1.6 * R, 1.6 * R), 360 * R * R, (1.0, 0.95, 0.88))
    kit._area(at(150, 40), mid, (1.0 * R, 1.0 * R), 620 * R * R, (0.55, 0.80, 1.0))
    kit._area(at(-145, 34), mid, (1.0 * R, 1.0 * R), 420 * R * R, (1.0, 0.72, 0.42))
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    sc.view_settings.exposure = -0.05
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    cam.data.lens, cam.data.clip_end = 90, 5000
    sc.collection.objects.link(cam)
    cam.location = at(0, up, 9.0)
    cam.rotation_euler = (mid - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    for _ in range(3):
        bpy.context.view_layer.update()
        v = [world_to_camera_view(sc, cam, q) for q in p]
        x0, x1, y0, y1 = min(q.x for q in v), max(q.x for q in v), min(q.y for q in v), max(q.y for q in v)
        z = 0.95 / max(x1 - x0, y1 - y0)
        cam.data.shift_x = (cam.data.shift_x + (x0 + x1) / 2 - 0.5) * z
        cam.data.shift_y = (cam.data.shift_y + (y0 + y1) / 2 - 0.5) * z
        cam.data.lens *= z
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = 'PNG', 'RGBA'
    sc.render.filepath = os.path.abspath(f'{out}/{name}.png')
    bpy.ops.render.render(write_still=True)
    print('done', name, flush=True)


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for one in sys.argv[2:] or ALL:
        shoot(sys.argv[1], one)
