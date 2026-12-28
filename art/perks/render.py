"""Renders the perk objects. Usage: SMP=48 W=336 python render.py <out dir> [perk id...]
FROM=../gear/gear.py renders the things in that file instead, TALL = the height of a picture for a width of 1."""
import importlib.util
import math
import os
import sys

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
import parts  # noqa: E402,F401  (brings bpy along)
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

spec = importlib.util.spec_from_file_location('things_to_show', os.path.join(here, os.environ.get('FROM', 'objects.py')))
objects = importlib.util.module_from_spec(spec)
spec.loader.exec_module(objects)
PERKS, kit = objects.PERKS, objects.kit

out, only = sys.argv[1], sys.argv[2:]
os.makedirs(out, exist_ok=True)
W, TALL = int(os.environ.get('W', 336)), float(os.environ.get('TALL', 0.75))
H = round(W * TALL)
# The colored light from behind, one per mood.
BACK = {
    'amber': (1.0, 0.62, 0.22), 'green': (0.30, 1.0, 0.35), 'cyan': (0.15, 0.75, 1.0), 'red': (1.0, 0.16, 0.10),
    'ice': (0.35, 0.80, 1.0), 'violet': (0.55, 0.25, 1.0), 'orange': (1.0, 0.36, 0.06), 'blue': (0.20, 0.42, 1.0), 'gold': (1.0, 0.70, 0.18),
    'steel': (0.36, 0.47, 0.60),
}


def points():
    """Every corner of what was built, in the world."""
    dg = bpy.context.evaluated_depsgraph_get()
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE', 'FONT'):
            e = o.evaluated_get(dg)
            me = e.to_mesh()
            for i in range(0, len(me.vertices), max(1, len(me.vertices) // 1500)):
                yield e.matrix_world @ me.vertices[i].co
            e.to_mesh_clear()


def sky(turn):
    """Light above, dark below, as seen from the camera: metal needs something to mirror."""
    t = bpy.context.scene.world.node_tree
    bg, tc, d, r = t.nodes['Background'], t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeVectorMath'), t.nodes.new('ShaderNodeValToRGB')
    d.operation = 'DOT_PRODUCT'
    d.inputs[1].default_value = turn @ Vector((-0.42, 0.72, 0.55)).normalized()
    t.links.new(tc.outputs['Generated'], d.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.05, (0.03, 0.045, 0.08, 1)
    e[1].position, e[1].color = 1.0, (1.5, 1.55, 1.65, 1)
    e.new(0.55).color = (0.16, 0.20, 0.28, 1)
    e.new(0.80).color = (0.50, 0.58, 0.70, 1)
    t.links.new(d.outputs['Value'], r.inputs['Fac'])
    t.links.new(r.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.75


for name, (build, mood, yaw, tilt, *fit) in PERKS.items():
    if only and name not in only:
        continue
    kit.start()
    s = bpy.context.scene
    build()
    bpy.context.view_layer.update()
    # Look at it from the front, a bit from the side and from above, as close as it fits.
    a, b = math.radians(yaw), math.radians(tilt)
    d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
    turn = (-d).to_track_quat('-Z', 'Y').to_matrix()
    pts = fit[0] if fit else list(points())
    far = 170.0
    fov = 0.26
    look = Vector((0, 0, 0))
    for _ in range(4):  # centre it and find the distance, with the perspective taken into account
        eye = look + d * far
        q = [turn.transposed() @ (p - eye) for p in pts]
        x = [v.x / -v.z for v in q]
        y = [v.y / -v.z for v in q]
        look += turn @ Vector(((min(x) + max(x)) / 2 * far, (min(y) + max(y)) / 2 * far, 0))
        far *= max((max(x) - min(x)) / 0.90, (max(y) - min(y)) / 0.88 / TALL) / (2 * math.tan(fov / 2))
    cam = bpy.data.cameras.new('c')
    cam.angle, cam.clip_end = fov, 5000
    o = bpy.data.objects.new('c', cam)
    o.matrix_world = Matrix.Translation(look + d * far) @ turn.to_4x4()
    s.collection.objects.link(o)
    s.camera = o
    k = 1.0

    def lamp(x, y, z, size, power, color):
        """Placed as seen from the camera: right, up, toward it."""
        at = look + turn @ Vector((x, y, z))
        kit._area(at, look, size, power * k, color)
    lamp(-30, 44, 42, (34, 20), 26000, (1.0, 0.95, 0.88))
    lamp(46, 4, 34, (14, 40), 6500, (0.72, 0.84, 1.0))
    lamp(34, 30, -40, (30, 14), 60000, BACK[mood])
    lamp(-42, 6, -38, (14, 40), 42000, BACK[mood])
    lamp(0, -44, 26, (40, 12), 3500, (0.55, 0.68, 0.90))
    sky(turn)
    s.view_settings.exposure = 0.25
    s.render.resolution_x, s.render.resolution_y = W, H
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    s.render.filepath = f'{out}/{name}.png'
    bpy.ops.render.render(write_still=True)
    # Once more in the dark: only what glows, for the halo pack.py adds.
    for q in s.collection.objects:
        if q.type == 'LIGHT':
            q.hide_render = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    s.cycles.samples = 6
    s.render.filepath = f'{out}/{name}_glow.png'
    bpy.ops.render.render(write_still=True)
    print('rendered', name)
