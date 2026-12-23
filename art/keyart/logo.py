"""The game's logo as a real object: stencil letters cut from plate steel, clawed open by the swarm.

  FONT=black-ops-one-latin-400-normal.woff2 python logo.py <out.png>      (needs shapely)

Built from the same paints as the guns (art/guns/kit.py), so the numbers are centimetres.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from shapely import affinity
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'guns'))
import kit  # noqa: E402

OUT = os.path.abspath(sys.argv[1])
W, H = int(os.environ.get('W', 1200)), int(os.environ.get('H', 560))


def outline(text, font, width, z):
    """The letters as flat shapes, `width` wide, centred on x = 0 and standing on z."""
    cu = bpy.data.curves.new(text, 'FONT')
    cu.body, cu.font, cu.size, cu.resolution_u = text, font, 10, 8
    cu.fill_mode = 'NONE'
    o = bpy.data.objects.new(text, cu)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    # Walk the edges into rings, then let the rings eat each other (a hole is a ring inside a ring).
    step = {}
    for e in me.edges:
        a, b = e.vertices
        step.setdefault(a, []).append(b)
        step.setdefault(b, []).append(a)
    seen, rings = set(), []
    for s in step:
        if s in seen:
            continue
        ring, at, last = [s], s, None
        seen.add(s)
        while True:
            nxt = [n for n in step[at] if n != last and n not in seen]
            if not nxt:
                break
            last, at = at, nxt[0]
            seen.add(at)
            ring.append(at)
        if len(ring) > 2:
            rings.append(Polygon([me.vertices[i].co[:2] for i in ring]).buffer(0))
    rings.sort(key=lambda r: -r.area)
    out = Polygon()
    for r in rings:
        out = out.difference(r) if out.contains(r.representative_point()) else out.union(r)
    x0, y0, x1, y1 = out.bounds
    k = width / (x1 - x0)
    out = affinity.scale(affinity.translate(out, -(x0 + x1) / 2, -y0), k, k, origin=(0, 0))
    return affinity.translate(out, 0, z), (y1 - y0) * k


def slash(a, b, wide, bow, seed):
    """One claw mark: a long, thin, ragged wedge."""
    rng = np.random.default_rng(seed)
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d /= L
    nrm = np.array([-d[1], d[0]])
    left, right = [], []
    for t in np.linspace(0, 1, 30):
        c = a + d * L * t + nrm * bow * math.sin(math.pi * t)
        w = wide * math.sin(math.pi * min(1, t * 0.9 + 0.05)) ** 0.75 * (1 - 0.5 * t)
        left.append(c + nrm * w * 0.5 * (1 + rng.uniform(-0.25, 0.25)))
        right.append(c - nrm * w * 0.5 * (1 + rng.uniform(-0.25, 0.25)))
    return Polygon(left + right[::-1]).buffer(0)


def plate(shape, name, y, depth, bevel, paint):
    """Extrudes flat shapes into rounded metal, front face at y - depth / 2."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = depth / 2, bevel, 3
    for p in (shape.geoms if isinstance(shape, MultiPolygon) else [shape]):
        if p.is_empty or p.area < 0.05:
            continue
        for ring in [p.exterior, *p.interiors]:
            pts = list(ring.simplify(0.01).coords)[:-1]
            s = cu.splines.new('POLY')
            s.points.add(len(pts) - 1)
            for q, (x, z) in zip(s.points, pts):
                q.co = (x, z, 0, 1)
            s.use_cyclic_u = True
    cu.materials.append(paint)
    o = bpy.data.objects.new(name, cu)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, y, 0)
    bpy.context.scene.collection.objects.link(o)
    return o


kit.SMP = int(os.environ.get('SMP', 40))
kit.start()
font = bpy.data.fonts.load(os.path.abspath(os.environ['FONT']))
kit.PAINT['PLATE'] = ((0.58, 0.60, 0.62), 0.0, 0.40, 1.0, (0.07, 0.07, 0.08))
kit.PAINT['AMBER'] = ((0.92, 0.31, 0.010), 0.0, 0.34, 1.0, (0.10, 0.07, 0.05))
WIDE, GAP = 62.0, 2.0
low, hb = outline('MAYHEM', font, WIDE, 0.0)
high, ht = outline('HORDE', font, WIDE, hb + GAP)
full = hb + GAP + ht
cuts = [slash((16.4 + i * 7.4, full + 2.0 - i * 1.1), (0.4 + i * 7.6, 1.0 + i * 2.4), 1.25 - i * 0.14, 1.4, i + 3) for i in range(3)]
claws = unary_union(cuts)
plate(low.difference(claws).buffer(-0.28, join_style='mitre'), 'low', 0, 5.0, 0.28, kit.M('AMBER'))
plate(high.difference(claws).buffer(-0.28, join_style='mitre'), 'high', 0, 6.4, 0.28, kit.M('PLATE'))
for n in ('AMBER', 'PLATE'):
    for q in kit.M(n).node_tree.nodes:
        if q.type == 'BEVEL':
            q.inputs['Radius'].default_value = 0.75
# What burns inside the cuts, only where there is metal around it.
ember = bpy.data.materials.new('ember')
ember.use_nodes = True
b = ember.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0, 0, 0, 1)
b.inputs['Emission Color'].default_value = (1.0, 0.20, 0.008, 1)
b.inputs['Emission Strength'].default_value = float(os.environ.get('EMBER', 2.2))
plate(claws.intersection(low.union(high).buffer(-0.45)).buffer(0.06), 'fire', -1.4, 0.2, 0, ember)

L = WIDE
mid = Vector((0, 0, full / 2))
s = bpy.context.scene
kit._area((-L * 0.25, -L * 1.1, full + L * 0.55), mid, (L * 1.0, L * 0.4), 60000, (1.0, 0.97, 0.93))
kit._area((L * 0.9, -L * 0.35, full * 0.8), mid, (L * 0.3, L * 0.9), 26000, (0.35, 0.78, 1.0))
kit._area((L * 0.2, L * 0.7, full + L * 0.5), mid, (L * 1.4, L * 0.3), 70000, (0.45, 0.82, 1.0))
kit._area((-L * 0.7, -L * 0.5, -L * 0.45), mid, (L * 0.8, L * 0.3), 26000, (1.0, 0.36, 0.08))
cam = bpy.data.cameras.new('c')
co = bpy.data.objects.new('c', cam)
s.collection.objects.link(co)
s.camera = co
yaw, pitch = math.radians(float(os.environ.get('YAW', 13))), math.radians(float(os.environ.get('PITCH', -9)))
d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
R = L * 1.75
co.location = mid + d * R
co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
cam.sensor_width = 36
cam.lens = 36 * R / (L * 1.12)
cam.clip_end = 5000
s.render.resolution_x, s.render.resolution_y = W, H
s.render.threads = int(os.environ.get('THREADS', 1))
s.view_settings.exposure = 0.35
s.render.filepath = OUT
s.render.image_settings.file_format = 'PNG'
s.render.image_settings.color_mode = 'RGBA'
bpy.ops.render.render(write_still=True)
