"""The title picture: the soldier with the minigun, the swarm coming out of the fog, the queen behind it.

  python scene.py build <file.blend>                   models everything once (a minute)
  python scene.py <out.exr> <file.blend> [all|bg|hero|mask]  lights it and renders one layer

The camera looks along +Y, x is right, metres. The picture is rendered in layers so the title
screen can shift them against each other: bg (everything behind) and hero, plus a mask of the jacket so
the soldier can wear the skin the player owns.
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'swarm')]
import build_swarm as sw  # noqa: E402
import hero  # noqa: E402

op = hero.op
OUT, BLEND, LAYER = (sys.argv + ['all'])[1:4]
W, H = int(os.environ.get('W', 1000)), int(os.environ.get('H', 450))
SMP = int(os.environ.get('SMP', 24))
rnd = random.Random(int(os.environ.get('SEED', 5)))

HERO = Vector((-0.34, 2.75, 0))
FACE = math.radians(33)
CAM = Vector((0.0, 0.0, 1.22))


def lamp(kind, loc, target, power, size, color, spread=None):
    d = bpy.data.lights.new('l', kind)
    d.energy, d.color = power, color
    if kind == 'AREA':
        d.size = size
        if spread:
            d.spread = math.radians(spread)
    elif kind == 'SPOT':
        d.spot_size, d.spot_blend, d.shadow_soft_size = math.radians(spread or 60), 0.6, size
    else:
        d.shadow_soft_size = size
    o = op.link(bpy.data.objects.new('l', d))
    o.location = loc
    if target is not None:
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


# ------------------------------------------------------------------ the swarm

def fix_scale(k):
    """Shading distances in the swarm materials are in body radii: bring them to metres."""
    for m in sw.MATS.values():
        for n in m.node_tree.nodes:
            if n.type == 'AMBIENT_OCCLUSION':
                n.inputs['Distance'].default_value = 0.25 * k
                n.samples = 4
        if m.name.split('.')[0] in ('eye',):
            b = m.node_tree.nodes['Principled BSDF']
            b.inputs['Emission Strength'].default_value = EYE_GLOW


EYE_GLOW = 1.6
_kinds = {}


def bug_model(kind, pose):
    """One posed bug as a collection that can be placed many times."""
    key = (kind, pose)
    if key in _kinds:
        return _kinds[key]
    before = set(bpy.data.objects)
    sw.build(kind, pose * 1.3, True, pose % 2 == 1)
    fix_scale(1.0)
    sw.MATS.clear()
    _kinds[key] = fuse([o for o in bpy.data.objects if o not in before], f'{kind}{pose}')
    return _kinds[key]


def fuse(objs, name):
    """Many small parts -> one plain mesh, so ninety bugs cost ninety objects and not five thousand."""
    for o in objs:
        for md in o.modifiers:
            if md.type == 'SUBSURF':
                md.levels = min(md.render_levels, 1)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    co, loops, sizes, mats, slots, base = [], [], [], [], [], 0
    for o in objs:
        if o.type not in ('MESH', 'CURVE') or o.hide_render:
            continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        n, p, q = len(me.vertices), len(me.polygons), len(me.loops)
        v, lp, sz = np.empty(n * 3, np.float32), np.empty(q, np.int32), np.empty(p, np.int32)
        me.vertices.foreach_get('co', v)
        me.loops.foreach_get('vertex_index', lp)
        me.polygons.foreach_get('loop_total', sz)
        w = np.array(o.matrix_world)
        co.append(v.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3])
        loops.append(lp + base)
        sizes.append(sz)
        m = o.data.materials[0] if o.data.materials else None
        if m not in mats:
            mats.append(m)
        slots.append(np.full(p, mats.index(m), np.int32))
        base += n
        bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new(name)
    co, loops, sizes, slots = map(np.concatenate, (co, loops, sizes, slots))
    out.vertices.add(len(co))
    out.vertices.foreach_set('co', co.astype(np.float32).ravel())
    out.loops.add(len(loops))
    out.loops.foreach_set('vertex_index', loops)
    out.polygons.add(len(sizes))
    out.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(sizes)[:-1]].astype(np.int32))
    for m in mats:
        out.materials.append(m)
    out.polygons.foreach_set('material_index', slots)
    out.update(calc_edges=True)
    out.polygons.foreach_set('use_smooth', np.ones(len(sizes), bool))
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    return out


def bug(kind, x, y, s, pose=0, turn=0.0, z=0.0, pitch=0.0, roll=0.0, at=None):
    e = op.link(bpy.data.objects.new(f'bug_{kind}', bug_model(kind, pose)))
    t = at or HERO
    yaw = math.atan2(t.y - y, t.x - x) + turn
    e.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'Y') @ Matrix.Rotation(roll, 4, 'X') @ Matrix.Scale(s, 4)
    return e


def horde():
    out = []
    # The ones about to reach the gun: placed by hand.
    for a in [
        ('leaper', 3.22, 5.9, 0.60, 1, 0.05, 1.50, 0.25, 0.25),
        ('walker', 1.55, 5.2, 0.62, 0, 0.15),
        ('tank', 3.9, 6.5, 0.85, 0, 0.25),
        ('runner', 2.55, 6.6, 0.6, 1, -0.1),
        ('soldier', 0.35, 6.4, 0.66, 1, 0.1),
        ('crawler', 1.0, 4.45, 0.42, 0, 0.0),
        ('screamer', -1.35, 6.9, 0.62, 0, 0.0),
        ('walker', -2.7, 6.0, 0.62, 1, 0.25),
        ('dog', -1.95, 5.1, 0.5, 0, 0.1),
        ('mutant', 5.6, 7.4, 0.8, 0, 0.1),
        ('runner', 4.6, 5.4, 0.55, 0, 0.0),
    ]:
        out.append(bug(*a))
    # The mass behind them, thicker to the right, kept off each other.
    kinds = ['walker', 'runner', 'dog', 'soldier', 'leaper', 'tank', 'screamer', 'spitter', 'necro']
    size = dict(walker=0.62, runner=0.58, dog=0.52, soldier=0.68, leaper=0.6, tank=0.95, screamer=0.62, spitter=0.62, necro=0.7)
    spots = [(o.location.x, o.location.y, 1.0) for o in out]
    tries = 0
    while len(spots) < 92 and tries < 6000:
        tries += 1
        y = 7.5 + rnd.random() ** 1.25 * 22
        x = rnd.uniform(-0.75, 0.80) * y
        k = rnd.choice(kinds)
        r = size[k] * 1.15
        if any((x - a) ** 2 + (y - b) ** 2 < (r + c * 0.8) ** 2 for a, b, c in spots):
            continue
        spots.append((x, y, r))
        out.append(bug(k, x, y, size[k] * rnd.uniform(0.92, 1.12), rnd.choice((0, 1)), rnd.uniform(-0.3, 0.3)))
    # The queen over all of it.
    q = bug('boss', 5.4, 17.0, 2.9, 1, 0.12)
    out.append(q)
    return out


# ------------------------------------------------------------------ the place

def ground():
    bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 60, 0))
    o = bpy.context.active_object
    m = bpy.data.materials.new('wet')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeNewGeometry').outputs['Position']

    def noise(scale, detail=6, rough=0.6):
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = scale, detail, rough
        L.new(tc, n.inputs['Vector'])
        return n.outputs[0]

    def rng(v, a, z, lo, hi):
        n = N.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        for i, q in zip((1, 2, 3, 4), (a, z, lo, hi)):
            n.inputs[i].default_value = q
        L.new(v, n.inputs[0])
        return n.outputs[0]
    pud = noise(0.55, 4, 0.55)
    dry = rng(pud, 0.47, 0.60, 0.0, 1.0)
    L.new(rng(pud, 0.47, 0.60, 0.03, 0.62), b.inputs['Roughness'])
    mix = N.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    L.new(noise(7, 8, 0.7), mix.inputs[0])
    mix.inputs[6].default_value = (0.012, 0.013, 0.016, 1)
    mix.inputs[7].default_value = (0.05, 0.051, 0.055, 1)
    L.new(mix.outputs[2], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Distance'].default_value = 0.012
    L.new(dry, bp.inputs['Strength'])
    L.new(noise(55, 5, 0.75), bp.inputs['Height'])
    L.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Specular IOR Level'].default_value = 0.7
    op.assign(o, m)
    # A worn yellow line that runs into the horde.
    y = op.mat('line', (0.45, 0.27, 0.03), rough=0.7, bump=0.4, bump_scale=60)
    for i in range(9):
        op.prim_box(f'line{i}', (1.5 - i * 0.12, 3.2 + i * 2.6, 0.004), (0.16, 1.5, 0.008), y, rot=(0, 0, 0.05), bevel=0, sub=0)
    return [o]


def skyline():
    out = []
    dark = op.mat('concrete', (0.03, 0.032, 0.036), rough=0.9)
    win = op.mat('window', (1.0, 0.62, 0.25), emit=(1.0, 0.45, 0.12), emit_str=2.2)
    x = -62
    while x < 62:
        w = rnd.uniform(5, 11)
        h = rnd.uniform(7, 24) * (0.65 + 0.35 * abs(x) / 62)
        y = rnd.uniform(44, 58)
        if 2 < x + w and x < 27:
            h = rnd.uniform(2.5, 5)  # nothing tall in front of the moon
        out.append(op.prim_box('house', (x + w / 2, y, h / 2), (w * 0.94, 6, h), dark, bevel=0, sub=0))
        if rnd.random() < 0.6:
            out.append(op.prim_box('roof', (x + w * rnd.uniform(0.3, 0.7), y, h + 1), (w * 0.3, 2, 2.4), dark, bevel=0, sub=0))
        # A few flats still have power.
        for _ in range(rnd.choice((0, 0, 1, 2)) if h > 8 else 0):
            fx, fz = rnd.randrange(1, max(2, int(w / 1.3))), rnd.randrange(2, max(3, int(h / 1.9)))
            out.append(op.prim_box('win', (x + 0.4 + fx * 1.3, y - 3.02, fz * 1.9), (0.46, 0.05, 0.72), win, bevel=0, sub=0))
        x += w
    # Street lamps, most of them dead.
    pole = op.mat('pole', (0.05, 0.055, 0.06), rough=0.5, metal=0.7)
    for px, py, on in ((-11.5, 19, 0), (12.8, 21, 1)):
        s = 1 if px < 0 else -1
        out.append(op.tube('pole', [(px, py, 0), (px, py, 3.4), (px, py, 5.2), (px + s * 0.5, py, 5.75), (px + s * 1.5, py, 5.8)], 0.07, pole))
        out.append(op.prim_box('head', (px + s * 1.7, py, 5.76), (0.7, 0.26, 0.12), pole, bevel=0.03))
        if on:
            lamp('SPOT', (px + s * 1.7, py, 5.6), (px + s * 1.9, py - 0.4, 0), 900, 0.12, (1.0, 0.72, 0.40), 85)
            out.append(op.prim_box('bulb', (px + s * 1.7, py, 5.68), (0.5, 0.18, 0.04), op.mat('bulb', (1, .8, .5), emit=(1.0, 0.72, 0.4), emit_str=60), bevel=0, sub=0))
    return out


def wreck(x, y, yaw, paint):
    """A burnt-out car, seen only against the light."""
    e = op.link(bpy.data.objects.new('car', None))
    body = [(-2.15, 0.45), (-2.2, 0.75), (-2.05, 0.92), (-1.35, 0.98), (-0.85, 1.42), (0.55, 1.45), (1.15, 1.0), (1.95, 0.88), (2.2, 0.70), (2.2, 0.42), (1.75, 0.36),
            (1.6, 0.62), (1.32, 0.70), (1.05, 0.62), (0.9, 0.34), (-0.9, 0.32), (-1.05, 0.62), (-1.35, 0.70), (-1.62, 0.62), (-1.78, 0.36)]
    me = bpy.data.meshes.new('car')
    n = len(body)
    V, F = [], []
    for s in (-1, 1):
        for a, z in body:
            V.append((a, s * (0.86 if z < 1.0 else 0.66), z))
    F += [list(range(n))[::-1], [n + i for i in range(n)]]
    F += [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    me.from_pydata(V, [], F)
    o = op.link(bpy.data.objects.new('car', me))
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments = 0.06, 3
    op.assign(o, paint)
    parts = [o]
    glass = op.mat('burnt', (0.004, 0.004, 0.005), rough=0.25)
    for s in (-1, 1):
        for a, w in ((-0.42, 0.62), (0.32, 0.62)):
            parts.append(op.prim_box('cw', (a, s * 0.77, 1.2), (w, 0.06, 0.3), glass, rot=(s * 0.42, 0, 0), bevel=0.02, sub=0))
        for a in (-1.34, 1.32):
            parts.append(op.prim_cyl('wheel', (a, s * 0.78, 0.33), 0.33, 0.24, op.MATS['rubber'], rot=(math.pi / 2, 0, 0)))
    for q in parts:
        q.parent = e
    e.matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
    return parts


def flames(x, y, wide, tall, n, seed):
    """Tongues of fire: twisted drops, white hot at the root and see-through at the tip."""
    m = bpy.data.materials.get('flame')
    if not m:
        m = bpy.data.materials.new('flame')
        m.use_nodes = True
        N, L = m.node_tree.nodes, m.node_tree.links
        N.remove(N['Principled BSDF'])
        uv = N.new('ShaderNodeTexCoord')
        sep = N.new('ShaderNodeSeparateXYZ')
        L.new(uv.outputs['Generated'], sep.inputs[0])
        cr = N.new('ShaderNodeValToRGB')
        e = cr.color_ramp.elements
        e[0].position, e[0].color = 0.0, (1.0, 0.62, 0.16, 1)
        e[1].position, e[1].color = 1.0, (0.55, 0.03, 0.0, 1)
        q = e.new(0.35)
        q.color = (1.0, 0.34, 0.04, 1)
        L.new(sep.outputs[2], cr.inputs[0])
        em = N.new('ShaderNodeEmission')
        em.inputs[1].default_value = 4.5
        L.new(cr.outputs[0], em.inputs[0])
        tr = N.new('ShaderNodeBsdfTransparent')
        lw = N.new('ShaderNodeLayerWeight')
        lw.inputs[0].default_value = 0.62
        f = N.new('ShaderNodeMath')
        f.operation = 'ADD'
        f.use_clamp = True
        p = N.new('ShaderNodeMath')
        p.operation = 'POWER'
        p.inputs[1].default_value = 1.6
        L.new(sep.outputs[2], p.inputs[0])
        L.new(p.outputs[0], f.inputs[0])
        L.new(lw.outputs['Facing'], f.inputs[1])
        mx = N.new('ShaderNodeMixShader')
        L.new(f.outputs[0], mx.inputs[0])
        L.new(em.outputs[0], mx.inputs[1])
        L.new(tr.outputs[0], mx.inputs[2])
        L.new(mx.outputs[0], N['Material Output'].inputs['Surface'])
    r = np.random.default_rng(seed)
    out = []
    for i in range(n):
        h = tall * r.uniform(0.45, 1.0)
        w = h * r.uniform(0.10, 0.19)
        nu, na = 36, 20
        t = np.linspace(0, 1, nu)[:, None]
        a = np.linspace(0, math.tau, na, endpoint=False)[None, :]
        rad = w * np.sin(np.pi * np.clip(t, 0, 1) ** 0.55) ** 0.9 * (1 - t * 0.45)
        rad = rad * (1 + 0.22 * np.sin(a * 2 + t * 9 + r.uniform(0, 6)) + 0.14 * np.sin(a * 3 - t * 14 + r.uniform(0, 6)))
        sway = 0.20 * h * t ** 1.4
        cx = np.sin(t * r.uniform(3, 6) + r.uniform(0, 6)) * sway
        cy = np.cos(t * r.uniform(3, 6) + r.uniform(0, 6)) * sway * 0.5
        V = np.stack([cx + rad * np.cos(a), cy + rad * np.sin(a) * 0.6, np.broadcast_to(t * h, (nu, na))], -1).reshape(-1, 3)
        F = [[u * na + k, u * na + (k + 1) % na, (u + 1) * na + (k + 1) % na, (u + 1) * na + k] for u in range(nu - 1) for k in range(na)]
        me = bpy.data.meshes.new('flame')
        me.from_pydata(V.tolist(), [], F)
        me.polygons.foreach_set('use_smooth', [True] * len(F))
        o = op.link(bpy.data.objects.new('flame', me))
        o.location = (x + r.uniform(-wide, wide) * 0.5, y + r.uniform(-0.3, 0.3), r.uniform(0.3, 0.9))
        op.assign(o, m)
        out.append(o)
    return out


def fog(density=0.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 32, 6))
    o = bpy.context.active_object
    o.name = 'fog'
    o.scale = (110, 57, 12.2)
    m = bpy.data.materials.new('fog')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF'])
    v = N.new('ShaderNodeVolumeScatter')
    v.inputs['Color'].default_value = (0.80, 0.93, 1.0, 1)
    v.inputs['Anisotropy'].default_value = 0.45
    pos = N.new('ShaderNodeNewGeometry').outputs['Position']
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(pos, sep.inputs[0])
    hgt = N.new('ShaderNodeMapRange')
    hgt.interpolation_type = 'SMOOTHSTEP'
    for i, q in zip((1, 2, 3, 4), (0.0, 7.5, density, density * 0.22)):
        hgt.inputs[i].default_value = q
    L.new(sep.outputs[2], hgt.inputs[0])
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 0.23, 3
    L.new(pos, n.inputs['Vector'])
    r = N.new('ShaderNodeMapRange')
    for i, q in zip((1, 2, 3, 4), (0.35, 0.68, 0.45, 1.6)):
        r.inputs[i].default_value = q
    L.new(n.outputs[0], r.inputs[0])
    x = N.new('ShaderNodeMath')
    x.operation = 'MULTIPLY'
    L.new(hgt.outputs[0], x.inputs[0])
    L.new(r.outputs[0], x.inputs[1])
    L.new(x.outputs[0], v.inputs['Density'])
    L.new(v.outputs[0], N['Material Output'].inputs['Volume'])
    op.assign(o, m)
    return o


def flash(at, axis):
    """The minigun's muzzle flash: a hot star and the light it throws."""
    hot = op.mat('hot', (1.0, 0.75, 0.35), emit=(1.0, 0.46, 0.10), emit_str=42)
    core = op.mat('core', (1.0, 0.95, 0.8), emit=(1.0, 0.80, 0.50), emit_str=110)
    out = []
    q = axis.to_track_quat('X', 'Z')
    up, sd = q @ Vector((0, 0, 1)), q @ Vector((0, 1, 0))
    for i in range(9):
        a = i / 9 * math.tau + 0.35
        d = (axis * rnd.uniform(0.5, 1.2) + (up * math.sin(a) + sd * math.cos(a)) * rnd.uniform(0.7, 1.1)).normalized()
        out.append(sw.cone('fl', at, at + d * rnd.uniform(0.09, 0.19), 0.02, hot, tip_r=0.002))
    out.append(sw.cone('fl', at - axis * 0.02, at + axis * 0.42, 0.045, hot, tip_r=0.004))
    out.append(sw.cone('fl', at - axis * 0.01, at + axis * 0.27, 0.034, core, tip_r=0.004))
    # Tracers on their way out.
    tr = op.mat('tracer', (1.0, 0.8, 0.4), emit=(1.0, 0.55, 0.16), emit_str=34)
    for k, (dist, ln, dy, dz) in enumerate([(0.95, 0.42, 0.01, 0.0), (2.2, 0.55, -0.07, 0.06), (4.0, 0.8, 0.12, 0.0), (6.4, 1.0, -0.1, 0.10)]):
        a = at + axis * dist + sd * dy * dist * 0.4 + up * dz * dist * 0.4
        out.append(op.tube(f'tr{k}', [a, a + axis * ln * 0.5, a + axis * ln], 0.0045, tr))
    return out


def casings(at, axis):
    out = []
    brass = op.mat('brass', (0.78, 0.47, 0.14), rough=0.22, metal=1.0)
    side = axis.cross(Vector((0, 0, 1))).normalized()
    for i in range(12):
        t = i / 11 * 0.62 + rnd.uniform(0, 0.05)
        v = side * rnd.uniform(1.1, 1.7) + Vector((0, 0, rnd.uniform(1.6, 2.3))) - axis * rnd.uniform(0.0, 0.5)
        p = at + v * t + Vector((0, 0, -4.9 * t * t))
        if p.z < 0.02:
            p.z = 0.02
        c = op.prim_cyl(f'case{i}', p, 0.0085, 0.062, brass, rot=(rnd.uniform(0, 6), rnd.uniform(0, 6), 0), verts=16, bevel=0.0015)
        out.append(c)
    return out


# ------------------------------------------------------------------ light, camera, action

def bake_all(objs):
    """Applies the modifiers, so opening the file again is quick."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    done = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)) for o in objs if o.type == 'MESH' and o.modifiers]
    for o, me in done:
        o.modifiers.clear()
        o.data = me


def tag(name, objs):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    for o in objs:
        for u in list(o.users_collection):
            u.objects.unlink(o)
        c.objects.link(o)


def build(path):
    op.reset()
    g = hero.build(os.environ.get('GUN', 'minigun'))
    root = op.link(bpy.data.objects.new('soldier', None))
    for o in [o for o in bpy.data.objects if o is not root and o.parent is None]:
        o.parent = root
    turn = Matrix.Translation(HERO) @ Matrix.Rotation(FACE, 4, 'Z')
    root.matrix_world = turn
    bpy.context.view_layer.update()
    muzzle, axis, eject = turn @ g['muzzle'], turn.to_3x3() @ g['axis'], turn @ g['eject']
    bake_all(list(bpy.data.objects))
    tag('hero', list(bpy.data.objects))
    n = set(bpy.data.objects)

    def fresh():
        nonlocal n
        new = [o for o in bpy.data.objects if o not in n]
        n = set(bpy.data.objects)
        return new
    flash(muzzle, axis)
    tag('flash', fresh())
    casings(eject, axis)
    bake_all(fresh_all := fresh())
    tag('casings', fresh_all)
    ground()
    skyline()
    coal = op.mat('coal', (0.035, 0.02, 0.016), rough=0.55, metal=0.3, bump=0.5, bump_scale=30)
    wreck(-6.6, 11.5, 0.5, coal)
    wreck(11.5, 15.0, -0.6, coal)
    flames(-6.8, 12.0, 3.4, 1.35, 34, 3)
    flames(11.6, 15.6, 2.8, 1.2, 22, 8)
    new = fresh()
    bake_all(new)
    tag('street', new)
    horde()
    tag('swarm', fresh())
    bpy.context.scene['muzzle'] = list(muzzle)
    bpy.context.scene['axis'] = list(axis)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(path))


def env(name, d):
    return float(os.environ.get(name, d))


def shoot():
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(BLEND))
    sc = op.setup_cycles(W, H, samples=SMP)
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = int(os.environ.get('THREADS', 4))
    sc.cycles.max_bounces, sc.cycles.volume_bounces = 5, 0
    sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces, sc.cycles.transmission_bounces = 2, 3, 4
    sc.cycles.sample_clamp_indirect = 4
    sc.cycles.sample_clamp_direct = 30
    sc.render.film_transparent = LAYER in ('hero', 'mask')
    sc.view_settings.look = os.environ.get('AGX', 'AgX - Punchy')
    sc.view_settings.exposure = env('EXP', 0.6)
    C = {c.name: c for c in bpy.data.collections}
    muzzle, axis = Vector(sc['muzzle']), Vector(sc['axis'])
    queen = {m.name for m in bpy.data.objects['bug_boss'].data.materials if m}
    for m in bpy.data.materials:
        kind = m.name.split('.')[0]
        if kind in ('eye', 'pupil', 'shine'):
            # At night the whole eye burns: no friendly pupils and highlights out here.
            b = m.node_tree.nodes['Principled BSDF']
            for i in ('Base Color', 'Emission Color'):
                for l in list(b.inputs[i].links):
                    m.node_tree.links.remove(l)
            hot = (1.0, 0.10, 0.10) if m.name in queen else (1.0, 0.36, 0.03)
            core = (1.0, 0.45, 0.30) if m.name in queen else (1.0, 0.70, 0.22)
            b.inputs['Base Color'].default_value = (0.02, 0.01, 0.0, 1)
            b.inputs['Emission Color'].default_value = (*(hot if kind == 'eye' else core), 1)
            b.inputs['Emission Strength'].default_value = env('EYES', 3) * (1 if kind == 'eye' else 2.6)
        if kind in ('glow', 'mark'):
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = env('SACS', 1.6)
    op.world((0.006, 0.014, 0.024), 1.0)
    if LAYER in ('all', 'bg') and env('FOG', 0.03) > 0:
        fog(env('FOG', 0.03))

    # The moon sits behind the queen, so she reads as one black shape.
    moon = op.mat('moon', (0.8, 0.95, 1.0), emit=(0.50, 0.85, 1.0), emit_str=env('MOON', 5))
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=env('MOONR', 18), fill_type='NGON', location=(env('MOONX', 38), 120, env('MOONZ', 23)), rotation=(math.pi / 2, 0, 0))
    op.assign(bpy.context.active_object, moon)
    bpy.context.active_object.visible_camera = LAYER in ('all', 'bg')
    N, L = moon.node_tree.nodes, moon.node_tree.links
    spots = N.new('ShaderNodeTexNoise')
    spots.inputs['Scale'].default_value, spots.inputs['Detail'].default_value = 0.075, 7
    L.new(N.new('ShaderNodeNewGeometry').outputs['Position'], spots.inputs['Vector'])
    r = N.new('ShaderNodeMapRange')
    for i, q in zip((1, 2, 3, 4), (0.36, 0.60, 0.30 * env('MOON', 5), env('MOON', 5))):
        r.inputs[i].default_value = q
    L.new(spots.outputs[0], r.inputs[0])
    L.new(r.outputs[0], N['Principled BSDF'].inputs['Emission Strength'])
    back = env('BACK', 1)
    # Cold light pouring through the horde from behind, warm fire on the left.
    lamp('AREA', (7, 33, 8), (1.0, 5, 0.5), 7000 * back, 6, (0.36, 0.76, 1.0), 110)
    lamp('AREA', (-10, 30, 7), (-1.0, 4, 0.5), 1800 * back, 5, (0.30, 0.66, 1.0), 110)
    fire = env('FIRE', 1)
    lamp('POINT', (-6.4, 13.2, 1.3), None, 1500 * fire, 0.5, (1.0, 0.30, 0.06))
    lamp('POINT', (11.8, 16.6, 1.2), None, 900 * fire, 0.5, (1.0, 0.30, 0.06))
    lamp('POINT', muzzle + axis * 0.32, None, env('FLASH', 260), 0.06, (1.0, 0.42, 0.10))
    # On the soldier: a cool edge from behind, a soft fill from the camera side.
    for o in (lamp('AREA', (-2.6, 4.4, 2.9), HERO + Vector((0, 0, 1.3)), 190 * env('RIM', 1), 0.7, (0.36, 0.78, 1.0)),
              lamp('AREA', (1.6, 4.6, 3.0), HERO + Vector((0, 0, 1.4)), 90 * env('RIM', 1), 0.6, (0.55, 0.86, 1.0)),
              lamp('AREA', (-1.2, 0.6, 2.2), HERO + Vector((0, 0, 1.2)), env('FILL', 22), 1.4, (0.75, 0.88, 1.0)),
              lamp('AREA', (1.05, 1.5, 2.1), muzzle - axis * 0.45, env('GUNL', 16), 0.5, (1.0, 0.72, 0.45))):
        o.light_linking.receiver_collection = C['hero']

    cam = op.camera(CAM, CAM + Vector((0, 5, env('TILT', 0.17))), lens=env('LENS', 26))
    cam.data.dof.use_dof = LAYER in ('all', 'bg')
    cam.data.dof.focus_distance = 3.2
    cam.data.dof.aperture_fstop = 1.8
    hide = {'hero': ('street', 'swarm'), 'mask': ('street', 'swarm', 'flash', 'casings'), 'bg': ('hero', 'flash', 'casings')}.get(LAYER, ())
    for c in hide:
        for o in list(C[c].all_objects):
            o.visible_camera = False
    if LAYER == 'mask':
        on = op.mat('on', (1, 1, 1), emit=(1, 1, 1), emit_str=1)
        for o in list(C['hero'].all_objects):
            if o.type in ('MESH', 'CURVE'):
                if o.data.materials and o.data.materials[0].name.startswith('puffer'):
                    o.data.materials[0] = on
                else:
                    o.is_holdout = True
        sc.cycles.use_denoising = False
    # Linear light goes to comp.py: glow and color are made there.
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '16'
    sc.render.filepath = os.path.abspath(OUT)
    bpy.ops.render.render(write_still=True)


if OUT == 'build':
    build(BLEND)
else:
    shoot()
