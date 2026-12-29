"""Sculpting kit for the swarm: shells, limbs, horns, eggs, ice and slime with real relief.

Everything here is a grid of points made with numpy. A piece starts as a simple shape (a dome, a
tube), a relief function pushes its points in and out, and the same relief decides the paint: what
lies deep turns dark, what sticks out is worn bright. That is what makes a shell look carved
instead of cast. The paint travels as point attributes (cav, wear, tone, lit, frost) that the
materials below read.

Units: 1 = the collision radius of the creature, +X is forward,
Z is up. From above one R is about 150 to 200 pixels on a boss and 40 on a small enemy, so relief
finer than 0.01 is lost on a boss, and finer than 0.05 on a small one.
"""
import math
import random

import bpy  # first: it brings bmesh along
import numpy as np
from mathutils import Euler, Vector
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

TAU = math.pi * 2

# ------------------------------------------------------------------ numbers
_rng = np.random.default_rng(11)
_PERM = np.tile(_rng.permutation(256), 3)
_GRAD = _rng.normal(size=(256, 3))
_GRAD /= np.linalg.norm(_GRAD, axis=1, keepdims=True)


def noise(p, scale=1.0, seed=0.0):
    """Perlin noise, about -0.7 to 0.7, for an array of points (..., 3)."""
    q = np.asarray(p, float) * scale + seed * 17.13 + 101.7
    i = np.floor(q).astype(int)
    f = q - i
    u = f * f * f * (f * (f * 6 - 15) + 10)
    i &= 255

    def corner(dx, dy, dz):
        h = _PERM[_PERM[_PERM[i[..., 0] + dx] + i[..., 1] + dy] + i[..., 2] + dz]
        g = _GRAD[h]
        return g[..., 0] * (f[..., 0] - dx) + g[..., 1] * (f[..., 1] - dy) + g[..., 2] * (f[..., 2] - dz)

    def mix(a, b, t):
        return a + (b - a) * t
    x0 = mix(mix(corner(0, 0, 0), corner(1, 0, 0), u[..., 0]), mix(corner(0, 1, 0), corner(1, 1, 0), u[..., 0]), u[..., 1])
    x1 = mix(mix(corner(0, 0, 1), corner(1, 0, 1), u[..., 0]), mix(corner(0, 1, 1), corner(1, 1, 1), u[..., 0]), u[..., 1])
    return mix(x0, x1, u[..., 2])


def fbm(p, scale=1.0, octaves=4, gain=0.5, seed=0.0):
    out, amp, tot = 0.0, 1.0, 0.0
    for o in range(octaves):
        out = out + noise(p, scale * 2.03 ** o, seed + o * 3.7) * amp
        tot += amp
        amp *= gain
    return out / tot


def smooth(x, a, b):
    """0 at a, 1 at b, soft in between (a may be the bigger one)."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bell(d, w):
    return np.exp(-(d / w) ** 2)


def rgb(h):
    """'#rrggbb' as linear light."""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def blend(a, b, t):
    a, b = a.lstrip('#'), b.lstrip('#')
    ca = [int(a[i:i + 2], 16) for i in (0, 2, 4)]
    cb = [int(b[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join('%02x' % round(x + (y - x) * t) for x, y in zip(ca, cb))


# ------------------------------------------------------------------ relief: heights for (..., 3) points
def bumps(p, at, r, h, flat=0.0):
    """Round warts: centres `at` (n, 3), radius and height each (or one for all)."""
    at = np.asarray(at, float).reshape(-1, 3)
    if not len(at):
        return np.zeros(p.shape[:-1])
    r = np.broadcast_to(np.asarray(r, float), len(at))
    h = np.broadcast_to(np.asarray(h, float), len(at))
    out = np.zeros(p.shape[:-1])
    for c, rr, hh in zip(at, r, h):
        d = np.linalg.norm(p - c, axis=-1) / rr
        out = np.maximum(out, hh * np.sqrt(np.clip(1 - d * d, 0, 1)) if not flat else hh * smooth(d, 1, flat))
    return out


def cells(p, at):
    """Plates around the points `at`: distance to the nearest seam, to the own centre, and which plate."""
    tree = cKDTree(np.asarray(at, float))
    d, i = tree.query(p.reshape(-1, p.shape[-1]), k=2)
    s = p.shape[:-1]
    return ((d[:, 1] - d[:, 0]) / 2).reshape(s), d[:, 0].reshape(s), i[:, 0].reshape(s)


def scatter(n, box, gap, seed=0, mirror=True, inside=None):
    """Points (x, y) at least `gap` apart in box = (x0, y0, x1, y1). Mirrored left and right by default."""
    r = random.Random(seed)
    out = []
    for _ in range(n * 40):
        if len(out) >= n:
            break
        x, y = r.uniform(box[0], box[2]), r.uniform(box[1], box[3])
        if mirror:
            y = abs(y)
            if y < gap * 0.5:
                y = 0.0
        if inside and not inside(x, y):
            continue
        new = [(x, y)] if not mirror or y == 0 else [(x, y), (x, -y)]
        if all((x - a) ** 2 + (b - c) ** 2 > gap * gap for a, b in out for _, c in new):
            out += new
    return np.array(out)


def maze(wave, size=2.0, seed=0, n=420, steps=70):
    """A labyrinth of ridges and furrows, `wave` apart, over a square `size` wide. Returns f(x, y), -1 to 1."""
    g = np.random.default_rng(seed).normal(size=(n, n))
    px = wave / size * n
    for _ in range(steps):
        g = np.tanh(2.6 * (gaussian_filter(g, px * 0.20, mode='wrap') - gaussian_filter(g, px * 0.36, mode='wrap')) * 6)
    g = gaussian_filter(g, px * 0.07)
    g /= np.abs(g).max()
    return lambda x, y: map_coordinates(g, [(np.asarray(x) / size + 0.5) * n, (np.asarray(y) / size + 0.5) * n], order=1, mode='wrap')


# ------------------------------------------------------------------ meshes
def _mesh(name, verts, quads, m, attrs):
    me = bpy.data.meshes.new(name)
    n = len(verts)
    me.vertices.add(n)
    me.vertices.foreach_set('co', np.asarray(verts, np.float32).ravel())
    q = np.asarray(quads, np.int32)
    me.loops.add(q.size)
    me.loops.foreach_set('vertex_index', q.ravel())
    me.polygons.add(len(q))
    me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    me.shade_smooth()
    for k, v in attrs.items():
        a = me.attributes.new(k, 'FLOAT', 'POINT')
        a.data.foreach_set('value', np.asarray(v, np.float32).ravel())
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if m:
        me.materials.append(m)
    return ob


def normals(P, closed=True):
    du = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
    dv = np.gradient(P, axis=1)
    n = np.cross(du, dv)
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)


def surface(name, P, m, relief=None, closed=True, soft=(2.0, 7.0), depth=0.012, out=None, **paint):
    """A grid of points (around, along, 3) as a mesh. `relief(P)` returns a height per point, or a
    height and a dict of paint. Heights also make the paint: `depth` is how much relief counts as
    fully dark or fully worn."""
    N = normals(P, closed)
    ref = out if out is not None else P.reshape(-1, 3).mean(0)
    if np.sum(N * (P - ref)) < 0:
        N = -N
        flip = True
    else:
        flip = False
    h = 0.0
    if relief:
        r = relief(P)
        if isinstance(r, tuple):
            h, more = r
            paint = {**paint, **more}
        else:
            h = r
    h = np.broadcast_to(np.asarray(h, float), P.shape[:2]).copy()
    mode = ('wrap' if closed else 'nearest', 'nearest')
    cav = np.zeros_like(h)
    wear = np.zeros_like(h)
    for s, w, k in ((soft[0], 1.0, 1.0), (soft[1], 0.7, 0.45)):
        d = (gaussian_filter(h, s, mode=mode) - h) / depth * w
        cav = np.maximum(cav, d)
        wear = np.maximum(wear, -d * k)
    Q = P + N * h[..., None]
    nu, nv = P.shape[:2]
    a = np.arange(nu if closed else nu - 1)[:, None]
    b = np.arange(nv - 1)[None, :]
    a2 = (a + 1) % nu
    idx = lambda i, j: i * nv + j
    q = np.stack([np.broadcast_arrays(idx(a, b), idx(a2, b), idx(a2, b + 1), idx(a, b + 1))[k].ravel() for k in range(4)], 1)
    if not flip:
        q = q[:, ::-1] if _faces_in(Q, q, ref) else q
    else:
        q = q[:, ::-1] if _faces_in(Q, q, ref) else q
    attrs = {'cav': np.clip(cav, 0, 1), 'wear': np.clip(wear, 0, 1)}
    for k, v in paint.items():
        attrs[k] = np.broadcast_to(np.asarray(v, float), h.shape)
    return _mesh(name, Q.reshape(-1, 3), q, m, attrs)


def _faces_in(Q, q, ref):
    """True if the quads look inwards."""
    V = Q.reshape(-1, 3)
    s = q[:: max(1, len(q) // 2000)]
    n = np.cross(V[s[:, 1]] - V[s[:, 0]], V[s[:, 3]] - V[s[:, 0]])
    c = V[s].mean(1) - ref
    return np.sum(n * c) < 0


def place(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    ob.location = loc
    ob.rotation_euler = rot
    if scale is not None:
        ob.scale = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
    return ob


def shell(name, loc, rad, m, relief=None, outline=None, steep=88, lip=0.06, flat=1.0, rot=(0, 0, 0),
          nu=260, nv=120, depth=0.012, soft=(2.0, 7.0), under=0.75, **paint):
    """A shell plate: a dome with a rolled edge. rad = half sizes (x, y, height). `outline(a)` scales the
    edge at angle a (0 = forward, pi/2 = left). steep = slope at the edge in degrees; flat above 1
    makes the top flatter. Relief gets points in R units, centred on the plate."""
    a = np.arange(nu) / nu * TAU
    R = outline(a) if outline else np.ones(nu)
    n1 = int(nv * 0.82)
    fe = math.radians(steep)
    t = np.linspace(0.004, 1, n1)
    f = t * fe
    rho = np.sin(f) / math.sin(fe)
    zed = (np.cos(f) - math.cos(fe)) / (1 - math.cos(fe))
    if flat != 1.0:
        zed = 1 - (1 - zed) ** flat
    # The lip: half a circle, then a strip that runs back in underneath.
    n2 = nv - n1 - 3
    psi = np.linspace(0, math.pi, n2 + 1)[1:]
    L = lip / max(rad[0], rad[1])
    rho2 = 1 + np.sin(psi) * L * 0.5
    z2 = -(1 - np.cos(psi)) * 0.5 * lip / rad[2]
    rho3 = np.linspace(1, under, 4)[1:]
    rho = np.concatenate([rho, rho2, rho3])
    zed = np.concatenate([zed, z2, np.full(3, z2[-1])])
    x = rho[None, :] * R[:, None] * np.cos(a)[:, None] * rad[0]
    y = rho[None, :] * R[:, None] * np.sin(a)[:, None] * rad[1]
    z = np.broadcast_to(zed[None, :] * rad[2], x.shape)
    P = np.stack([x, y, z], -1)
    RHO = np.broadcast_to(rho[None, :], x.shape)
    ANG = np.broadcast_to(a[:, None], x.shape)

    def rel(p):
        r = relief(p, RHO, ANG) if relief else 0.0
        h, more = r if isinstance(r, tuple) else (r, {})
        fade = np.ones(nv)
        fade[n1:] = np.linspace(1, 0, nv - n1)
        h = np.broadcast_to(np.asarray(h, float), x.shape) * fade[None, :]
        edge = bell(RHO - 1.0, 0.035) * (np.arange(nv) >= n1 * 0.8)
        more.setdefault('edge', edge)
        return h, more
    ob = surface(name, P, m, rel, depth=depth, soft=soft, out=np.array([0, 0, -rad[2] * 0.3]), **paint)
    return place(ob, loc, rot)


def spline(pts, n):
    """Catmull-Rom through the points, evenly spaced (n, 3)."""
    p = np.asarray([tuple(q) for q in pts], float)
    if len(p) == 2:
        dense = p[0] + (p[1] - p[0]) * np.linspace(0, 1, 60)[:, None]
    else:
        e = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
        seg = []
        for i in range(1, len(e) - 2):
            t = np.linspace(0, 1, 40, endpoint=i == len(e) - 3)[:, None]
            a, b, c, d = e[i - 1], e[i], e[i + 1], e[i + 2]
            seg.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
        dense = np.vstack(seg)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(dense, axis=0), axis=1))])
    u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, dense[:, k]) for k in range(3)], 1), s[-1]


def tube(name, pts, radii, m, relief=None, up=(0, 0, 1), nu=72, nv=None, depth=0.01, soft=(1.6, 5.0), squash=1.0,
         round_ends=(True, True), **paint):
    """A limb along the points. `radii` is a list spread evenly along it, or a function of 0..1.
    relief(p, t, a) gets the angle around: 0 = the side facing `up`, + = its left. squash < 1 flattens it."""
    C, length = spline(pts, 8)
    big = max(radii) if not callable(radii) else float(np.max(radii(np.linspace(0, 1, 20))))
    nv = nv or int(np.clip(length / max(big, 1e-3) * 26, 40, 220))
    C, length = spline(pts, nv)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    upv = np.asarray(up, float)
    side = np.cross(upv, T)
    bad = np.linalg.norm(side, axis=1) < 1e-3
    if bad.any():
        side[bad] = np.cross(np.array([1.0, 0.0, 0.0]), T[bad])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    top = np.cross(T, side)
    t = np.linspace(0, 1, nv)
    if callable(radii):
        r = np.asarray(radii(t), float)
    else:
        k = np.linspace(0, 1, len(radii))
        r = np.interp(t, k, np.asarray(radii, float))
        r = gaussian_filter(np.pad(r, 12, mode='reflect', reflect_type='odd'), nv / len(radii) / 5)[12:-12] if len(radii) > 2 else r
        r = np.maximum(r, 0.0005)
    # Close the ends as half balls.
    e = r[0] * 0.9 / length
    if round_ends[0]:
        r = r * np.sqrt(np.clip(1 - np.clip(1 - t / max(e, 1e-4), 0, 1) ** 2, 0.0004, 1))
    e = max(r[-6:].max() * 0.9 / length, 1.2 / nv)
    if round_ends[1]:
        r = r * np.sqrt(np.clip(1 - np.clip(1 - (1 - t) / max(e, 1e-4), 0, 1) ** 2, 0.0004, 1))
    a = np.arange(nu) / nu * TAU
    ca, sa = np.cos(a)[:, None, None], np.sin(a)[:, None, None]
    P = C[None] + r[None, :, None] * (ca * top[None] * squash + sa * side[None])
    A = np.broadcast_to(np.where(a > math.pi, a - TAU, a)[:, None], P.shape[:2])
    TT = np.broadcast_to(t[None, :], P.shape[:2])
    rel = (lambda p: relief(p, TT, A)) if relief else None
    # Outwards means away from the middle line, not from one point.
    N = normals(P)
    if np.sum(N * (P - C[None])) < 0:
        P = P[::-1]
        A, TT = A[::-1], TT[::-1]
    ob = _tube(name, P, C, m, rel, depth, soft, paint)
    return ob


def _tube(name, P, C, m, rel, depth, soft, paint):
    N = normals(P)
    h = 0.0
    if rel:
        r = rel(P)
        if isinstance(r, tuple):
            h, more = r
            paint = {**paint, **more}
        else:
            h = r
    h = np.broadcast_to(np.asarray(h, float), P.shape[:2]).copy()
    cav, wear = np.zeros_like(h), np.zeros_like(h)
    for s, w, k in ((soft[0], 1.0, 1.0), (soft[1], 0.7, 0.45)):
        d = (gaussian_filter(h, s, mode=('wrap', 'nearest')) - h) / depth * w
        cav, wear = np.maximum(cav, d), np.maximum(wear, -d * k)
    Q = P + N * h[..., None]
    nu, nv = P.shape[:2]
    a, b = np.arange(nu)[:, None], np.arange(nv - 1)[None, :]
    a2 = (a + 1) % nu
    q = np.stack([np.broadcast_arrays(a * nv + b, a2 * nv + b, a2 * nv + b + 1, a * nv + b + 1)[k].ravel() for k in range(4)], 1)
    V = Q.reshape(-1, 3)
    n = np.cross(V[q[:, 1]] - V[q[:, 0]], V[q[:, 3]] - V[q[:, 0]])
    c = V[q].mean(1) - np.repeat(C[None, :-1] * 0.5 + C[None, 1:] * 0.5, nu, 0).reshape(-1, 3)
    if np.sum(n * c) < 0:
        q = q[:, ::-1]
    attrs = {'cav': np.clip(cav, 0, 1), 'wear': np.clip(wear, 0, 1)}
    for k, v in paint.items():
        attrs[k] = np.broadcast_to(np.asarray(v, float), h.shape)
    return _mesh(name, V, q, m, attrs)


# ------------------------------------------------------------------ materials
MATS = {}


class Nodes:
    """Shorthand for building a material out of nodes."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.b = self.t.nodes['Principled BSDF']
        self.tc = self.t.nodes.new('ShaderNodeTexCoord').outputs['Object']
        self.geo = self.t.nodes.new('ShaderNodeNewGeometry')

    def link(self, v, sock):
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        elif isinstance(v, tuple) and len(v) == 3 and len(sock.default_value) == 4:
            sock.default_value = (*v, 1)
        else:
            sock.default_value = v

    def set(self, **kw):
        for k, v in kw.items():
            self.link(v, self.b.inputs[k.replace('_', ' ')])

    def attr(self, name):
        n = self.t.nodes.new('ShaderNodeAttribute')
        n.attribute_name = name
        return n.outputs['Fac']

    def noise(self, scale, detail=4, rough=0.55, warp=0.0, stretch=None):
        n = self.t.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        n.inputs['Distortion'].default_value = warp
        v = self.tc
        if stretch:
            mp = self.t.nodes.new('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = stretch
            self.t.links.new(v, mp.inputs['Vector'])
            v = mp.outputs[0]
        self.t.links.new(v, n.inputs['Vector'])
        return n.outputs[0]

    def cells(self, scale, feature='DISTANCE_TO_EDGE', rand=1.0, warp=0.0):
        n = self.t.nodes.new('ShaderNodeTexVoronoi')
        n.feature = feature
        n.inputs['Scale'].default_value = scale
        n.inputs['Randomness'].default_value = rand
        v = self.tc
        if warp:
            z = self.t.nodes.new('ShaderNodeTexNoise')
            z.inputs['Scale'].default_value = scale * 0.9
            z.inputs['Detail'].default_value = 3
            self.t.links.new(self.tc, z.inputs['Vector'])
            a = self.t.nodes.new('ShaderNodeVectorMath')
            a.operation = 'MULTIPLY_ADD'
            self.t.links.new(z.outputs['Color'], a.inputs[0])
            a.inputs[1].default_value = (warp / scale,) * 3
            self.t.links.new(v, a.inputs[2])
            v = a.outputs[0]
        self.t.links.new(v, n.inputs['Vector'])
        return n.outputs['Distance']

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        n = self.t.nodes.new('ShaderNodeMath')
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            self.link(v, n.inputs[i])
        return n.outputs[0]

    def mul(self, a, b, clamp=False):
        return self.math('MULTIPLY', a, b, clamp=clamp)

    def add(self, a, b, clamp=False):
        return self.math('ADD', a, b, clamp=clamp)

    def ramp(self, v, lo, hi, a=0.0, b=1.0):
        n = self.t.nodes.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        for k, x in (('From Min', lo), ('From Max', hi), ('To Min', a), ('To Max', b)):
            n.inputs[k].default_value = x
        self.link(v, n.inputs['Value'])
        return n.outputs[0]

    def mix(self, f, a, b, how='MIX'):
        n = self.t.nodes.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        n.blend_type = how
        self.link(f, n.inputs[0])
        self.link(a, n.inputs[6])
        self.link(b, n.inputs[7])
        return n.outputs[2]

    def colors(self, v, *stops):
        """Ramp through (position, '#hex' or linear rgb) stops."""
        n = self.t.nodes.new('ShaderNodeValToRGB')
        r = n.color_ramp
        while len(r.elements) < len(stops):
            r.elements.new(0.5)
        for e, (pos, c) in zip(r.elements, stops):
            e.position = pos
            e.color = (*(rgb(c) if isinstance(c, str) else c), 1)
        self.link(v, n.inputs['Fac'])
        return n.outputs['Color']

    def bump(self, height, strength=0.3, dist=0.01, under=None):
        n = self.t.nodes.new('ShaderNodeBump')
        n.inputs['Strength'].default_value = strength
        n.inputs['Distance'].default_value = dist
        self.link(height, n.inputs['Height'])
        if under is not None:
            self.t.links.new(under, n.inputs['Normal'])
        return n.outputs['Normal']

    def ao(self, dist=0.12):
        n = self.t.nodes.new('ShaderNodeAmbientOcclusion')
        n.samples = 3
        n.inputs['Distance'].default_value = dist
        return n.outputs['AO']

    def facing(self, blend_=0.5):
        n = self.t.nodes.new('ShaderNodeLayerWeight')
        n.inputs['Blend'].default_value = blend_
        return n.outputs['Facing']

    def up(self):
        n = self.t.nodes.new('ShaderNodeSeparateXYZ')
        self.t.links.new(self.geo.outputs['Normal'], n.inputs[0])
        return n.outputs['Z']


def cached(fn):
    def get(name, *a, **k):
        if name not in MATS:
            m = fn(name, *a, **k)
            MATS[name] = m
        return MATS[name]
    return get


@cached
def chitin(name, base, deep, light, second=None, rough=0.36, wet=0.55, tone_up=None, lit=None, lit_str=1.0,
           grain=1.0, frost=0.0, settle=('#9cc6e2', '#f6fcff', 0.75), cling=0.45, worn=0.85, scale=1.0, sss=0.03):
    """The shell paint. base = broad surfaces, deep = grooves, light = worn ridges, second = slow
    drift to another hue, tone_up = colour where the `tone` paint is above 0 (below 0 goes to deep),
    lit = colour that burns where the `lit` paint is above 0. frost = how much of `settle` (two colours and
    a roughness: rime, moss, slime) lies on top, cling = how much more of it in the hollows. scale > 1 makes the grain finer."""
    n = Nodes(name)
    s = scale
    col = n.mix(n.ramp(n.noise(1.7 * s, 3, 0.5, 0.6), 0.36, 0.64), rgb(base), rgb(second or blend(base, deep, 0.35)))
    tone = n.attr('tone')
    col = n.mix(n.ramp(tone, 0.0, 1.0), col, rgb(tone_up or light))
    col = n.mix(n.ramp(tone, 0.0, -1.0), col, rgb(deep))
    # Slow stains, then a fine grain that also breaks up the shine.
    stain = n.noise(6.5 * s, 7, 0.62, 0.8)
    col = n.mix(1.0, col, n.colors(stain, (0.28, (0.42, 0.40, 0.44)), (0.5, (0.94, 0.94, 0.94)), (0.72, (1.25, 1.22, 1.18))), 'MULTIPLY')
    fine = n.noise(34 * s, 6, 0.6)
    col = n.mix(n.mul(n.ramp(fine, 0.52, 0.72), 0.45), col, rgb(deep))
    cav, wear, edge = n.attr('cav'), n.attr('wear'), n.attr('edge')
    col = n.mix(n.mul(n.ramp(cav, 0.08, 0.85), 0.92), col, rgb(blend(deep, '#000000', 0.35)))
    chips = n.math('MAXIMUM', n.ramp(wear, 0.35, 0.95), n.ramp(edge, 0.25, 0.9))
    col = n.mix(n.mul(n.mul(chips, n.ramp(stain, 0.40, 0.56, 0.12, 1.0)), worn), col, rgb(light))
    col = n.mix(n.ramp(n.ao(0.16), 0.0, 0.75, 0.85, 0.0), col, rgb(blend(deep, '#000000', 0.6)))
    if lit:
        # Burnt around what burns: daylight on a pale shell would turn the glow into pastel.
        col = n.mix(n.ramp(n.attr('lit'), 0.05, 0.4), col, rgb(blend(deep, '#000000', 0.5)))
    r = n.add(n.mul(n.ramp(fine, 0.3, 0.7), 0.26), rough - 0.10)
    r = n.add(r, n.mul(cav, 0.25), clamp=True)
    coat = n.mul(n.ramp(stain, 0.35, 0.6), wet)
    nb = n.bump(n.cells(24 * s), 0.35 * grain, 0.012)
    nb = n.bump(fine, 0.45 * grain, 0.012, nb)
    if frost:
        # It lies where the shell looks up and in its hollows.
        f = n.add(n.mul(n.ramp(n.up(), 0.70, 0.99), 0.55), n.mul(cav, cling))
        f = n.add(f, n.mul(n.math('SUBTRACT', n.noise(5.5, 9, 0.72, 0.4), 0.5), 3.4))
        f = n.add(f, n.attr('frost'))
        f = n.mul(n.ramp(f, 0.86, 1.10), frost)
        col = n.mix(f, col, n.mix(n.ramp(fine, 0.35, 0.65), rgb(settle[0]), rgb(settle[1])))
        r = n.mix(f, _grey(n, r), (settle[2],) * 3)
        coat = n.mul(coat, n.math('SUBTRACT', 1.0, f))
        nb = n.bump(n.mul(f, n.noise(70, 4)), 0.6, 0.03, nb)
    n.set(Base_Color=col, Roughness=r, Normal=nb, Coat_Normal=nb, Coat_Weight=coat, Coat_Roughness=0.09, Specular_IOR_Level=0.55)
    if sss:
        n.set(Subsurface_Weight=sss, Subsurface_Radius=(0.2, 0.09, 0.06), Subsurface_Scale=0.12)
    if lit:
        e = n.attr('lit')
        hot = n.colors(e, (0.0, (0, 0, 0)), (0.35, tuple(v * 0.45 for v in rgb(lit))), (0.75, rgb(lit)), (1.0, rgb(blend(lit, '#ffffff', 0.18))))
        n.set(Emission_Color=hot, Emission_Strength=lit_str)
    return n.m


def _grey(n, v):
    c = n.t.nodes.new('ShaderNodeCombineColor')
    for i in range(3):
        n.t.links.new(v, c.inputs[i])
    return c.outputs[0]


@cached
def horn(name, root='#6b4a35', mid='#cbb08a', tip='#f3e7cf', deep='#2a1a14', rough=0.32, scale=1.0, wet=0.5):
    """Horn, teeth and claws: dark and stained at the root, polished towards the tip (`tone` 0..1)."""
    n = Nodes(name)
    t = n.add(n.attr('tone'), n.mul(n.math('SUBTRACT', n.noise(9 * scale, 5, 0.6, 0.5), 0.5), 0.5))
    col = n.colors(t, (0.02, root), (0.34, mid), (0.8, tip))
    # Growth streaks.
    fine = n.noise(30 * scale, 5, 0.6)
    col = n.mix(n.mul(n.ramp(fine, 0.5, 0.72), 0.4), col, rgb(blend(root, deep, 0.4)))
    cav = n.attr('cav')
    col = n.mix(n.mul(n.ramp(cav, 0.08, 0.8), 0.85), col, rgb(deep))
    col = n.mix(n.mul(n.ramp(n.attr('wear'), 0.25, 0.95), 0.5), col, rgb(blend(tip, '#ffffff', 0.3)))
    col = n.mix(n.ramp(n.ao(0.1), 0.0, 0.7, 0.8, 0.0), col, rgb(deep))
    nb = n.bump(fine, 0.3, 0.008)
    n.set(Base_Color=col, Roughness=n.add(n.mul(fine, 0.25), rough - 0.12), Normal=nb, Coat_Normal=nb, Coat_Weight=wet, Coat_Roughness=0.12,
          Subsurface_Weight=0.08, Subsurface_Radius=(0.2, 0.12, 0.07), Subsurface_Scale=0.08)
    return n.m


@cached
def flesh(name, base, deep, light, rough=0.4, wet=0.6, sss=0.25, veins=None, scale=1.0, lit=None, lit_str=1.0):
    """The soft parts between the plates: wrinkled, damp, with veins under the skin. lit as in chitin()."""
    n = Nodes(name)
    big = n.noise(3.4 * scale, 6, 0.6, 0.7)
    col = n.mix(n.ramp(big, 0.34, 0.66), rgb(base), rgb(blend(base, deep, 0.5)))
    if veins:
        col = n.mix(n.mul(n.ramp(n.cells(6.0 * scale, warp=1.3), 0.03, 0.0), 0.6), col, rgb(veins))
    fine = n.noise(26 * scale, 6, 0.62)
    col = n.mix(n.mul(n.ramp(fine, 0.5, 0.75), 0.4), col, rgb(deep))
    col = n.mix(n.mul(n.ramp(n.attr('cav'), 0.08, 0.85), 0.9), col, rgb(blend(deep, '#000000', 0.3)))
    col = n.mix(n.mul(n.ramp(n.attr('wear'), 0.25, 1.0), 0.55), col, rgb(light))
    col = n.mix(n.ramp(n.ao(0.14), 0.0, 0.8, 0.85, 0.0), col, rgb(blend(deep, '#000000', 0.5)))
    nb = n.bump(n.cells(20 * scale, 'SMOOTH_F1'), 0.4, 0.015)
    nb = n.bump(fine, 0.4, 0.01, nb)
    n.set(Base_Color=col, Roughness=n.add(n.mul(fine, 0.3), rough - 0.15), Normal=nb, Coat_Normal=nb, Coat_Weight=wet, Coat_Roughness=0.1,
          Subsurface_Weight=sss, Subsurface_Radius=(0.3, 0.1, 0.07), Subsurface_Scale=0.12)
    if lit:
        e = n.attr('lit')
        n.set(Emission_Color=n.colors(e, (0.0, (0, 0, 0)), (0.4, tuple(x * 0.4 for x in rgb(lit))), (1.0, rgb(lit))), Emission_Strength=lit_str)
    return n.m


@cached
def egg(name, hot, skin, dark, power=0.8):
    """A sac with something alive in it: light in the middle, a dark curl floating in it, thin veins
    on the skin and a deep rim."""
    n = Nodes(name)
    core = n.math('SUBTRACT', 1.0, n.facing(0.38))
    v = n.math('MINIMUM', n.ramp(n.cells(6.5, warp=1.1), 0.0, 0.035), n.ramp(n.cells(15, warp=1.2), -0.02, 0.03))
    curl = n.ramp(n.noise(5.0, 3, 0.5, 2.2), 0.44, 0.60, 0.22, 1.0)
    e = n.mul(n.mul(n.ramp(core, 0.05, 0.85), curl), n.ramp(v, 0.0, 1.0, 0.25, 1.0))
    col = n.mix(n.ramp(core, 0.05, 0.75), rgb(dark), rgb(skin))
    col = n.mix(n.ramp(v, 1.0, 0.0, 0.0, 0.8), col, rgb(dark))
    burn = n.colors(e, (0.0, tuple(c * 0.05 for c in rgb(hot))), (0.35, tuple(c * 0.42 for c in rgb(hot))), (0.75, rgb(hot)), (1.0, rgb(blend(hot, '#ffffff', 0.35))))
    nb = n.bump(v, 0.30, 0.012)
    nb = n.bump(n.noise(18, 4), 0.2, 0.01, nb)
    n.set(Base_Color=col, Emission_Color=burn, Emission_Strength=power, Roughness=0.2, Coat_Weight=0.9, Coat_Roughness=0.05, Normal=nb, Coat_Normal=nb,
          Subsurface_Weight=0.25, Subsurface_Radius=(0.3, 0.15, 0.08), Subsurface_Scale=0.12)
    return n.m


@cached
def brew(name, hot, mid, dark, power=0.75, crack=0.45):
    """A sac of something that burns, for the small ones: almost black in daylight, so all of its color is
    its own light and it stays deep instead of turning pastel."""
    n = Nodes(name)
    core = n.math('SUBTRACT', 1.0, n.facing(0.42))
    v = n.math('MINIMUM', n.ramp(n.cells(4.2, warp=1.0), 0.0, 0.05), n.ramp(n.cells(9, warp=1.2), -0.03, 0.035))
    curl = n.ramp(n.noise(4.0, 3, 0.5, 2.2), 0.40, 0.62, 0.45, 1.0)
    e = n.mul(n.mul(n.ramp(core, 0.0, 0.95), curl), n.ramp(v, 0.0, 1.0, crack, 1.0))
    burn = n.colors(e, (0.0, tuple(c * 0.02 for c in rgb(mid))), (0.30, tuple(c * 0.35 for c in rgb(mid))), (0.62, rgb(mid)), (1.0, rgb(hot)))
    nb = n.bump(v, 0.30, 0.012)
    n.set(Base_Color=rgb(dark), Emission_Color=burn, Emission_Strength=power, Roughness=0.16, Coat_Weight=1.0, Coat_Roughness=0.04, Normal=nb, Coat_Normal=nb)
    return n.m


@cached
def ice(name, deep='#0b3f78', mid='#6cc4ee', tip='#f4fcff', lit='#2fbcff', power=0.45, clear=0.72):
    """Ice shards you can look into: clear blue bodies, milky tips, thin bright edges and a cold
    light at the root (`tone` runs from root to tip)."""
    n = Nodes(name)
    t = n.attr('tone')
    fog = n.noise(4.5, 6, 0.62, 1.2)
    milk = n.ramp(n.add(n.mul(t, 0.62), n.mul(n.math('SUBTRACT', fog, 0.5), 1.5)), 0.30, 0.80)
    col = n.mix(milk, n.mix(n.ramp(t, 0.0, 0.6), rgb(deep), rgb(mid)), rgb(tip))
    crack = n.mul(n.ramp(n.cells(5.0, rand=1.0), 0.015, 0.0), n.ramp(n.noise(3.1, 2), 0.5, 0.6))
    line = n.math('MAXIMUM', n.mul(crack, 0.6), n.ramp(n.attr('edge'), 0.55, 1.0, 0.0, 0.85))
    col = n.mix(line, col, rgb('#ffffff'))
    e = n.mul(n.ramp(t, 0.75, 0.0), n.ramp(fog, 0.30, 0.65))
    burn = n.colors(e, (0.0, (0, 0, 0)), (0.5, tuple(c * 0.45 for c in rgb(lit))), (1.0, rgb(lit)))
    nb = n.bump(n.noise(9, 4, 0.6), 0.35, 0.02)
    solid = n.math('MAXIMUM', milk, line)
    n.set(Base_Color=col, Emission_Color=burn, Emission_Strength=power, Roughness=n.ramp(solid, 0.0, 1.0, 0.04, 0.34), Coat_Weight=0.7, Coat_Roughness=0.03,
          Transmission_Weight=n.ramp(solid, 0.0, 1.0, clear, 0.05), IOR=1.31, Normal=nb)
    return n.m


@cached
def eyeball(name, iris, deep='#0b0708', power=0.35, slit=True):
    """A wet eye that catches the light: burning iris with fibres, dark ring, slit pupil. Local +X looks out."""
    n = Nodes(name)
    s = n.t.nodes.new('ShaderNodeSeparateXYZ')
    n.t.links.new(n.tc, s.inputs[0])
    x, y, z = s.outputs
    r = n.math('SQRT', n.add(n.mul(y, y), n.mul(z, z)))
    ang = n.math('ARCTAN2', y, z)
    c = n.t.nodes.new('ShaderNodeCombineXYZ')
    n.link(n.mul(ang, 5.0), c.inputs[0])
    n.link(n.mul(r, 1.6), c.inputs[1])
    f = n.t.nodes.new('ShaderNodeTexNoise')
    f.inputs['Scale'].default_value = 2.0
    f.inputs['Detail'].default_value = 5
    n.t.links.new(c.outputs[0], f.inputs['Vector'])
    fib = n.ramp(f.outputs[0], 0.3, 0.7, 0.55, 1.2)
    glow = n.colors(r, (0.0, blend(iris, '#ffffff', 0.35)), (0.45, iris), (0.78, blend(iris, deep, 0.6)), (0.9, deep))
    col = n.mix(1.0, glow, _grey(n, fib), 'MULTIPLY')
    if slit:
        d = n.math('SQRT', n.add(n.math('POWER', n.mul(y, 5.2), 2.0), n.math('POWER', n.mul(z, 1.35), 2.0)))
    else:
        d = n.mul(r, 2.4)
    col = n.mix(n.ramp(d, 1.0, 0.86), col, (0.004, 0.003, 0.004))
    front = n.ramp(x, -0.05, 0.15)
    col = n.mix(front, rgb(deep), col)
    n.set(Base_Color=col, Emission_Color=col, Emission_Strength=power, Roughness=0.12, Coat_Weight=1.0, Coat_Roughness=0.02)
    return n.m


@cached
def facets(name, base, deep, light, power=0.3, scale=44):
    """An insect's eye: hundreds of small lenses, dark in the middle, a colored shine around it. No pupil: it sees
    everything at once."""
    n = Nodes(name)
    core = n.math('SUBTRACT', 1.0, n.facing(0.45))
    net = n.ramp(n.cells(scale), 0.0, 0.10)
    col = n.colors(core, (0.0, light), (0.35, base), (0.80, blend(base, deep, 0.75)), (1.0, deep))
    col = n.mix(n.ramp(net, 1.0, 0.0, 0.0, 0.75), col, rgb(deep))
    nb = n.bump(net, 0.5, 0.012)
    n.set(Base_Color=col, Emission_Color=col, Emission_Strength=power, Roughness=0.16, Normal=nb, Coat_Weight=1.0, Coat_Roughness=0.05)
    return n.m


@cached
def slime(name, base, deep, light, power=0.25, clear=0.35):
    """Thick jelly: you look a little way into it, bubbles and dark lumps hang inside, the skin is wet."""
    n = Nodes(name)
    core = n.math('SUBTRACT', 1.0, n.facing(0.35))
    lump = n.ramp(n.noise(3.6, 5, 0.6, 1.4), 0.40, 0.62)
    col = n.mix(lump, rgb(base), rgb(deep))
    bub = n.cells(8.5, 'F1')
    ring = n.mul(n.ramp(bub, 0.24, 0.30), n.ramp(bub, 0.38, 0.31))
    some = n.ramp(n.noise(2.3, 2), 0.50, 0.62)
    col = n.mix(n.mul(n.mul(ring, some), 0.7), col, rgb(light))
    col = n.mix(n.mul(n.ramp(core, 0.55, 0.0), 0.65), col, rgb(light))
    col = n.mix(n.mul(n.ramp(n.attr('cav'), 0.08, 0.85), 0.75), col, rgb(deep))
    col = n.mix(n.mul(n.ramp(n.attr('wear'), 0.25, 1.0), 0.5), col, rgb(light))
    col = n.mix(n.ramp(n.ao(0.16), 0.0, 0.8, 0.7, 0.0), col, rgb(blend(deep, '#000000', 0.4)))
    nb = n.bump(n.noise(11, 5, 0.55), 0.35, 0.02)
    n.set(Base_Color=col, Roughness=0.2, Coat_Weight=1.0, Coat_Roughness=0.04, Normal=nb, Coat_Normal=nb,
          Subsurface_Weight=clear, Subsurface_Radius=(0.12, 0.3, 0.05), Subsurface_Scale=0.25, Emission_Color=col, Emission_Strength=power)
    return n.m


@cached
def metal(name, base, deep, light, rough=0.26):
    n = Nodes(name)
    fine = n.noise(22, 6, 0.65)
    col = n.mix(n.ramp(fine, 0.35, 0.7), rgb(base), rgb(blend(base, deep, 0.4)))
    col = n.mix(n.mul(n.ramp(n.attr('cav'), 0.08, 0.8), 0.9), col, rgb(deep))
    col = n.mix(n.mul(n.ramp(n.attr('wear'), 0.25, 0.9), 0.8), col, rgb(light))
    col = n.mix(n.ramp(n.ao(0.08), 0.0, 0.8, 0.8, 0.0), col, rgb(deep))
    n.set(Base_Color=col, Metallic=0.9, Roughness=n.add(n.mul(fine, 0.25), rough - 0.1), Normal=n.bump(fine, 0.25, 0.006))
    return n.m


@cached
def membrane(name, base, deep, vein, lit=None, power=0.5, alpha=0.8, ink=None):
    """Wing skin: thin, stained, with veins (`tone` 1 = on a vein, `edge` = worn rim). Lets the floor shine through."""
    n = Nodes(name)
    stain = n.noise(5, 7, 0.65, 0.6)
    col = n.mix(n.ramp(stain, 0.34, 0.66), rgb(base), rgb(deep))
    v = n.attr('tone')
    col = n.mix(n.ramp(v, 0.25, 0.8), col, rgb(vein))
    col = n.mix(n.mul(n.ramp(n.attr('edge'), 0.3, 1.0), 0.7), col, rgb(blend(vein, '#ffffff', 0.3)))
    if ink:  # `cav` 1 = dark drawing on the skin
        col = n.mix(n.ramp(n.attr('cav'), 0.2, 0.8), col, rgb(ink))
    al = n.math('MAXIMUM', n.ramp(stain, 0.3, 0.6, alpha - 0.18, alpha + 0.1), n.ramp(v, 0.25, 0.7))
    nb = n.bump(n.noise(16, 5), 0.35, 0.01)
    n.set(Base_Color=col, Alpha=al, Roughness=0.3, Coat_Weight=0.6, Coat_Roughness=0.1, Normal=nb, Coat_Normal=nb,
          Subsurface_Weight=0.2, Subsurface_Radius=(0.2, 0.08, 0.1), Subsurface_Scale=0.05)
    if lit:
        n.set(Emission_Color=n.mix(n.ramp(v, 0.35, 0.95), (0.0, 0.0, 0.0), rgb(lit)), Emission_Strength=power)
    return n.m


# ------------------------------------------------------------------ parts
def ball(name, loc, rad, m, relief=None, rot=(0, 0, 0), nu=96, nv=64, depth=0.01, soft=(1.6, 5.0), **paint):
    """A whole ellipsoid. relief(p) in R units, centred on it."""
    rad = np.broadcast_to(np.asarray(rad, float), 3)
    a = np.arange(nu) / nu * TAU
    f = np.linspace(0.006, math.pi - 0.006, nv)
    P = np.stack([np.sin(f)[None] * np.cos(a)[:, None] * rad[0], np.sin(f)[None] * np.sin(a)[:, None] * rad[1],
                  np.broadcast_to(np.cos(f)[None] * rad[2], (nu, nv))], -1)
    ob = surface(name, P, m, relief, depth=depth, soft=soft, out=np.zeros(3), **paint)
    return place(ob, loc, rot)


def spike(name, base, tip, r, m, bend=(0, 0, 0), rings=5, sharp=0.012, nu=36, nv=70, curve=0.75):
    """A horn or thorn: growth rings at the root, a clean point. bend pushes its middle."""
    b, t = np.asarray(tuple(base), float), np.asarray(tuple(tip), float)
    mid = b * 0.5 + t * 0.5 + np.asarray(bend, float)
    L = np.linalg.norm(t - b)

    def rad(u):
        return r * ((1 - u) ** curve * (1 - sharp / r) + sharp / r) * (1 + 0.28 * np.exp(-u * 9))

    def rel(p, u, a):
        w = np.maximum(0, 1 - u * 1.5)
        saw = (u * rings * 1.6 + 0.12 * np.sin(a * 2 + 1)) % 1.0
        h = -r * 0.16 * w * smooth(saw, 0.72, 1.0) * (rings > 0)
        h = h + r * 0.05 * np.cos(a * 5 + 0.7) * w
        return h + fbm(p, 6 / max(r * 6, 0.2), 3) * r * 0.12 * w, {'tone': smooth(u, 0.05, 0.85)}
    up = (0, 0, 1) if abs((t - b)[2]) < L * 0.95 else (1, 0, 0)
    return tube(name, [b, mid, t], rad, m, rel, up=up, nu=nu, nv=nv, depth=r * 0.12, round_ends=(True, True))


def limb(name, pts, radii, m, crest=0.35, cuffs=(1, 1), nubs=0, seed=0, nu=72, bands=0, ridges=3, squash=0.92, nv=None):
    """A leg or arm segment: a crest along the back, flutes down the sides, thick cuffs at the joints
    and a row of nubs. radii as in tube()."""
    rr = radii if callable(radii) else (lambda u, k=np.linspace(0, 1, len(radii)), v=np.asarray(radii, float): np.interp(u, k, v))
    big = float(np.max(rr(np.linspace(0, 1, 30))))
    rnd = random.Random(seed)

    def rel(p, u, a):
        r = rr(u)
        h = r * crest * bell(a, 0.34) * smooth(u, 0.0, 0.18) * smooth(u, 1.0, 0.8)
        h = h + r * 0.10 * np.cos(a * ridges * 2) * smooth(np.abs(a), 0.35, 0.7) * smooth(u, 0.08, 0.25) * smooth(u, 0.94, 0.75)
        for c, e, s in ((cuffs[0], 0.075, 1), (cuffs[1], 0.925, -1)):
            if c:
                h = h + r * 0.20 * c * bell(u - e, 0.045) - r * 0.26 * c * bell(u - e - s * 0.085, 0.022)
        if bands:
            saw = (u * bands + 0.10 * np.cos(a)) % 1.0
            h = h + r * 0.13 * saw * smooth(u, 0.1, 0.2) * smooth(u, 0.9, 0.8) - r * 0.1 * smooth(saw, 0.9, 1.0)
        for i in range(nubs):
            c = (i + 0.7) / (nubs + 0.4)
            for sgn in (-1, 1):
                aa = sgn * (0.75 + rnd.uniform(-0.1, 0.1))
                d = np.hypot((u - c) * 1.0 / max(big * 0.9, 1e-3) * 0.55, np.angle(np.exp(1j * (a - aa))) * 1.0)
                h = np.maximum(h, r * 0.30 * smooth(d, 0.42, 0.0))
        h = h + fbm(p, 5.5 / max(big * 5, 0.25), 4, seed=seed) * r * 0.22
        tone = -0.55 * smooth(np.abs(a), 1.0, 2.4) + 0.35 * bell(a, 0.5) - 0.5 * bell(u - 0.0, 0.05) - 0.5 * bell(u - 1.0, 0.05)
        return h, {'tone': tone}
    return tube(name, pts, radii, m, rel, nu=nu, nv=nv, squash=squash, depth=big * 0.11)


def joint(name, at, r, m, folds=4, rot=(0, 0, 0)):
    """The soft ball in a joint: wrinkled skin."""
    def rel(p):
        a = np.arctan2(p[..., 1], p[..., 0])
        return r * 0.12 * np.sin(p[..., 2] / r * folds * 2.2 + 0.6 * np.sin(a * 3)) + fbm(p, 2.2 / r, 3) * r * 0.2
    return ball(name, at, (r, r, r), m, rel, rot=rot, nu=56, nv=40, depth=r * 0.10)


def sac(name, loc, r, m, collar=None, squash=0.85, seed=0):
    """An egg set into the body: a tight glossy bag with a puckered ring of flesh around it."""
    rnd = np.array([seed * 1.7, seed * 0.9, 0.0])

    def rel(p):
        return fbm(p + rnd, 1.6 / r, 3) * r * 0.14
    ball(name, loc, (r, r, r * squash), m, rel, nu=72, nv=48, depth=r * 0.1)
    if collar:
        a = np.linspace(0, TAU, 40, endpoint=False)
        nu, nv = 120, 26
        th = np.arange(nu) / nu * TAU
        ph = np.arange(nv) / (nv - 1) * TAU
        rr = r * (1.05 + 0.05 * np.sin(th * 7 + seed) + 0.03 * np.sin(th * 13 + seed * 2))
        w = r * (0.24 + 0.05 * np.sin(th * 9 + seed * 3))
        P = np.stack([(rr[:, None] + w[:, None] * np.cos(ph)[None]) * np.cos(th)[:, None],
                      (rr[:, None] + w[:, None] * np.cos(ph)[None]) * np.sin(th)[:, None],
                      -r * 0.12 + w[:, None] * np.sin(ph)[None] * 1.1], -1)

        def folds(p):
            return r * 0.05 * np.sin(np.arctan2(p[..., 1], p[..., 0]) * 26 + 3 * np.sin(ph)[None]) + fbm(p, 3 / r, 3) * r * 0.10
        N = normals(P)
        C = np.stack([rr[:, None] * np.cos(th)[:, None], rr[:, None] * np.sin(th)[:, None], np.full((nu, 1), -r * 0.12)], -1)
        if np.sum(N * (P - C)) < 0:
            P = P[:, ::-1]
        ob = _ring(name + 'ring', P, C, collar, folds, r * 0.05)
        place(ob, loc)


def _ring(name, P, C, m, rel, depth):
    N = normals(P)
    if np.sum(N * (P - C)) < 0:
        N = -N
    h = rel(P)
    d = (gaussian_filter(h, (2, 1.5), mode=('wrap', 'nearest')) - h) / depth
    Q = P + N * h[..., None]
    nu, nv = P.shape[:2]
    a, b = np.arange(nu)[:, None], np.arange(nv - 1)[None, :]
    a2 = (a + 1) % nu
    q = np.stack([np.broadcast_arrays(a * nv + b, a2 * nv + b, a2 * nv + b + 1, a * nv + b + 1)[k].ravel() for k in range(4)], 1)
    V = Q.reshape(-1, 3)
    n = np.cross(V[q[:, 1]] - V[q[:, 0]], V[q[:, 3]] - V[q[:, 0]])
    c = V[q].mean(1) - np.broadcast_to(C, (nu, nv, 3))[:, :-1].reshape(-1, 3)
    if np.sum(n * c) < 0:
        q = q[:, ::-1]
    return _mesh(name, V, q, m, {'cav': np.clip(d, 0, 1), 'wear': np.clip(-d, 0, 1)})


def crystal(name, base, tip, r, m, sides=6, seed=0, taper=0.8, cut=0.30):
    """An ice shard: a prism with flat faces and an uneven, slanted point."""
    rnd = random.Random(seed)
    b, t = Vector(base), Vector(tip)
    d = t - b
    L = d.length
    q = d.to_track_quat('Z', 'X')
    ang = [(i + rnd.uniform(-0.25, 0.25)) / sides * TAU for i in range(sides)]
    rad = [r * rnd.uniform(0.82, 1.1) for _ in range(sides)]
    verts, tone, edge = [], [], []
    levels = [(0.0, 0.92), (1 - cut, taper)]
    apex = Vector((rnd.uniform(-0.25, 0.25) * r, rnd.uniform(-0.25, 0.25) * r, L))
    rings = []
    for z, k in levels:
        rings.append([Vector((math.cos(a) * rr * k, math.sin(a) * rr * k, z * L + (rnd.uniform(-0.10, 0.10) * L if z else 0))) for a, rr in zip(ang, rad)])
    faces = []
    # Every face gets its own corners, so the paint can whiten its borders.
    def face(pts, tones):
        c = sum(pts, Vector()) / len(pts)
        i0 = len(verts)
        for p, tn in zip(pts, tones):
            verts.append(p)
            tone.append(tn)
            edge.append(1.0)
        inner = []
        for p, tn in zip(pts, tones):
            inner.append(len(verts))
            verts.append(p + (c - p) * 0.085)
            tone.append(tn)
            edge.append(0.0)
        n_ = len(pts)
        for k_ in range(n_):
            faces.append((i0 + k_, i0 + (k_ + 1) % n_, inner[(k_ + 1) % n_], inner[k_]))
        faces.append(tuple(inner))
    for i in range(sides):
        j = (i + 1) % sides
        face([rings[0][i], rings[0][j], rings[1][j], rings[1][i]], [0, 0, 0.72, 0.72])
        face([rings[1][i], rings[1][j], apex], [0.72, 0.72, 1.0])
    me = bpy.data.meshes.new(name)
    me.from_pydata([b + q @ p for p in verts], [], faces)
    me.update()
    for k, v in (('tone', tone), ('edge', edge)):
        at = me.attributes.new(k, 'FLOAT', 'POINT')
        at.data.foreach_set('value', np.asarray(v, np.float32))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(m)
    bv = ob.modifiers.new('b', 'BEVEL')
    bv.width = r * 0.05
    bv.segments = 1
    return ob


def shards(name, at, size, m, n=6, lean=(-0.5, 0.0), spread=0.7, seed=0):
    """A cluster of ice growing out of the shell at `at`: one big shard with smaller ones leaning around it."""
    rnd = random.Random(seed)
    at = Vector(at)
    main = Vector((lean[0], lean[1], 1.0)).normalized()
    crystal(f'{name}0', at - main * size * 0.15, at + main * size, size * 0.21, m, seed=seed)
    for i in range(1, n):
        a = i / (n - 1) * TAU + rnd.uniform(-0.3, 0.3)
        out = Vector((math.cos(a), math.sin(a), 0))
        d = (main * 0.9 + out * spread * rnd.uniform(0.7, 1.15)).normalized()
        s = size * rnd.uniform(0.42, 0.78)
        b = at + out * size * 0.17
        crystal(f'{name}{i}', b - d * s * 0.2, b + d * s, s * rnd.uniform(0.19, 0.26), m, seed=seed * 31 + i)


def bristles(name, at, to, r, m, sides=5):
    """Many stiff hairs in one mesh: from the points `at` to the points `to` (n, 3)."""
    a, b = np.asarray(at, float).reshape(-1, 3), np.asarray(to, float).reshape(-1, 3)
    n = len(a)
    r = np.broadcast_to(np.asarray(r, float), n)
    d = b - a
    L = np.linalg.norm(d, axis=1, keepdims=True)
    d = d / np.maximum(L, 1e-9)
    s = np.cross(d, np.where(np.abs(d[:, 2:3]) > 0.9, np.array([[1.0, 0, 0]]), np.array([[0, 0, 1.0]])))
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    t = np.cross(d, s)
    V, tone = [], []
    for u, k in ((0.0, 1.0), (0.45, 0.62), (0.98, 0.10)):
        c = a + (b - a) * u + np.array([0, 0, 1.0]) * L * 0.10 * math.sin(u * math.pi)
        for j in range(sides):
            w = j / sides * TAU
            V.append(c + (s * math.cos(w) + t * math.sin(w)) * r[:, None] * k)
            tone.append(np.full(n, u))
    V = np.stack(V, 1).reshape(-1, 3)
    tone = np.stack(tone, 1).ravel()
    q = []
    for ring in range(2):
        for j in range(sides):
            j2 = (j + 1) % sides
            q.append([ring * sides + j, ring * sides + j2, (ring + 1) * sides + j2, (ring + 1) * sides + j])
    q = (np.asarray(q)[None] + (np.arange(n) * sides * 3)[:, None, None]).reshape(-1, 4)
    z = np.zeros(len(V))
    return _mesh(name, V, q, m, {'cav': z, 'wear': z, 'tone': tone})


def sheet(name, P, m, thick=0.0, **paint):
    """An open grid of points (n, k, 3) as a thin skin: wings, frills, webs."""
    nu, nv = P.shape[:2]
    a, b = np.arange(nu - 1)[:, None], np.arange(nv - 1)[None, :]
    q = np.stack([np.broadcast_arrays(a * nv + b, (a + 1) * nv + b, (a + 1) * nv + b + 1, a * nv + b + 1)[k].ravel() for k in range(4)], 1)
    ob = _mesh(name, P.reshape(-1, 3), q, m, {k: np.broadcast_to(np.asarray(v, float), (nu, nv)) for k, v in paint.items()})
    if thick:
        so = ob.modifiers.new('thick', 'SOLIDIFY')
        so.thickness = thick
    return ob


def eye(name, at, r, look, m, lid=None):
    """An eye looking along `look`, in a socket of folded skin."""
    d = Vector(look).normalized()
    rot = d.to_track_quat('X', 'Z').to_euler()
    ob = ball(name, at, 1.0, m, nu=48, nv=32)
    ob.rotation_euler = rot
    ob.scale = (r, r, r)
    if lid:
        def rel(p):
            return r * 0.10 * np.sin(p[..., 0] / r * 9) + fbm(p, 2.5 / r, 3) * r * 0.12
        s = ball(name + 'lid', Vector(at) - d * r * 0.42, (r * 1.12, r * 1.34, r * 1.26), lid, rel, nu=64, nv=44, depth=r * 0.08)
        s.rotation_euler = rot
    return ob
