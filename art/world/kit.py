"""Sculpting kit for the top-down world props.

The game looks straight down, so every prop is sculpted as a relief: numpy arrays (height,
colour, roughness, metal, emission) on a fine grid in game units, y pointing down like on
screen. `render_prop` turns each layer into a mesh and Cycles lights it with the same moon as
the floor (upper left), so bevels, dents and gloss are real light, not painted.

A prop can have several layers at different heights (car body + cabin). The game slides higher
layers away from the screen centre, which is what makes the world look three dimensional.
"""
import bpy, math, os, json
import numpy as np

S = 0.02          # Blender units per game unit
GRID = 4.0        # grid points per game unit
PPU = 2.2         # rendered px per game unit


# ------------------------------------------------------------------ colour
def lin(h):
    """'#rrggbb' -> linear rgb."""
    h = h.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
    return np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92).astype(np.float32)


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    if isinstance(t, np.ndarray) and np.ndim(a) == 3:
        t = t[..., None]
    return a + (b - a) * t


# ------------------------------------------------------------------ noise
def noise(shape, seed, lo, hi, slope=1.0):
    """Band-limited noise with wavelengths lo..hi in grid points. Mean 0, std 1."""
    n, m = shape
    N, M = int(n * 1.25) + 8, int(m * 1.25) + 8
    rng = np.random.default_rng(seed)
    f = np.fft.rfft2(rng.standard_normal((N, M)).astype(np.float32))
    k = np.hypot(np.fft.rfftfreq(M)[None, :], np.fft.fftfreq(N)[:, None])
    k[0, 0] = 1
    w = k ** -slope * np.exp(-(k * lo) ** 2) * (1 - np.exp(-(k * hi) ** 2))
    w[0, 0] = 0
    a = np.fft.irfft2(f * w, s=(N, M))[:n, :m].astype(np.float32)
    return (a - a.mean()) / (a.std() + 1e-9)


def blur(a, s):
    if s <= 0:
        return a
    pad = int(s * 3) + 1
    b = np.pad(a, pad, mode='edge')
    k = np.hypot(np.fft.rfftfreq(b.shape[1])[None, :], np.fft.fftfreq(b.shape[0])[:, None])
    r = np.fft.irfft2(np.fft.rfft2(b) * np.exp(-2 * (np.pi * s * k) ** 2), s=b.shape)
    return r[pad:-pad, pad:-pad].astype(np.float32)


def cells(X, Y, size, seed, jitter=0.9):
    """Voronoi in world units: (distance to the nearest edge, random 0..1 per cell)."""
    gx, gy = np.floor(X / size).astype(int), np.floor(Y / size).astype(int)

    def h(ix, iy, k):
        v = np.sin(ix * 127.1 + iy * 311.7 + k * 74.7 + seed * 19.19) * 43758.5453
        return (v - np.floor(v)).astype(np.float32)
    d1 = np.full(X.shape, 1e9, np.float32)
    d2 = d1.copy()
    ident = np.zeros(X.shape, np.float32)
    for oy in range(-2, 3):
        for ox in range(-2, 3):
            ix, iy = gx + ox, gy + oy
            px = (ix + 0.5 + (h(ix, iy, 1) - 0.5) * jitter) * size
            py = (iy + 0.5 + (h(ix, iy, 2) - 0.5) * jitter) * size
            d = np.hypot(px - X, py - Y)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            ident = np.where(near, h(ix, iy, 3), ident)
            d1 = np.where(near, d, d1)
    return (d2 - d1) * 0.5, ident


# ------------------------------------------------------------------ shapes (distances: negative inside)
def rbox(X, Y, cx, cy, hw, hh, r=0.0):
    qx = np.abs(X - cx) - hw + r
    qy = np.abs(Y - cy) - hh + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def disc(X, Y, cx, cy, r):
    return np.hypot(X - cx, Y - cy) - r


def seg(X, Y, ax, ay, bx, by):
    """Distance to a line segment."""
    dx, dy = bx - ax, by - ay
    t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
    return np.hypot(X - ax - t * dx, Y - ay - t * dy)


def inside(d, soft=0.4):
    """1 inside a shape, 0 outside, with a soft edge `soft` units wide."""
    return smooth(-d, -soft, soft)


def bevel(d, r):
    """0 at the edge rising to 1 once `r` inside: a rounded edge."""
    t = np.clip(-d / r, 0, 1)
    return np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1))


class Relief:
    """One layer of a prop: arrays over a w x h unit area centred on 0,0 (y down)."""

    def __init__(self, w, h, base=0.0, grid=GRID):
        nx, ny = int(round(w * grid)) + 1, int(round(h * grid)) + 1
        self.w, self.h, self.base, self.grid = w, h, base, grid
        self.off = (0.0, 0.0)       # where this layer sits on the prop
        x = np.linspace(-w / 2, w / 2, nx, dtype=np.float32)
        y = np.linspace(-h / 2, h / 2, ny, dtype=np.float32)
        self.X, self.Y = np.meshgrid(x, y)
        sh = self.X.shape
        self.z = np.zeros(sh, np.float32) + base
        self.mask = np.zeros(sh, bool)
        self.col = np.zeros((*sh, 3), np.float32) + 0.5
        self.rough = np.zeros(sh, np.float32) + 0.6
        self.metal = np.zeros(sh, np.float32)
        self.coat = np.zeros(sh, np.float32)
        self.emit = np.zeros((*sh, 3), np.float32)

    @property
    def shape(self):
        return self.X.shape

    def n(self, seed, lo, hi, slope=1.0):
        """Noise with wavelengths in game units."""
        return noise(self.shape, seed, lo * self.grid, hi * self.grid, slope)

    def paint(self, m, col=None, rough=None, metal=None, coat=None, emit=None):
        """Blend material values in by mask m (0..1)."""
        if col is not None:
            c = lin(col) if isinstance(col, str) else col
            self.col = self.col + (c - self.col) * m[..., None]
        for k, v in (('rough', rough), ('metal', metal), ('coat', coat)):
            if v is not None:
                a = getattr(self, k)
                setattr(self, k, a + (v - a) * m)
        if emit is not None:
            c = lin(emit[0]) * emit[1] if isinstance(emit, tuple) else emit
            self.emit = self.emit + (c - self.emit) * m[..., None]

    def grunge(self, seed=1, dirt=0.4, col='#3a332a', scale=14, rough=0.95, cavity=1.0):
        """Dust and dirt: patchy, and thicker in the hollows."""
        hollow = blur(self.z, 1.6 * self.grid) - self.z
        f = self.n(seed, scale * 0.3, scale * 5, 1.5) + 0.35 * self.n(seed + 1, 0.6, 5, 0.6)
        m = smooth(f, -1.2 + (1 - dirt) * 1.6, 2.6) * 0.8
        m = np.clip(m + np.clip(hollow, 0, 2) * 0.35 * cavity * (0.4 + dirt), 0, 0.85)
        self.paint(m, col, rough, 0.0, 0.0)
        return m

    def rust(self, seed=2, amount=0.3, scale=16, area=None):
        """Rust: a few clustered blooms with ragged edges, a dark flaking middle and a stain bleeding downward."""
        f = self.n(seed, scale * 0.5, scale * 4, 1.5) + 0.38 * self.n(seed + 1, scale * 0.06, scale * 0.6, 1.0)
        t = 2.05 - amount * 2.2
        m = smooth(f, t, t + 0.22)
        core = smooth(f, t + 0.3, t + 0.85)
        halo = smooth(f, t - 0.55, t + 0.1) * 0.42
        if area is not None:
            m, core, halo = m * area, core * area, halo * area
        speck = self.n(seed + 9, 0.5, 3, 0.6)[..., None]
        self.paint(halo, '#5a3a24', 0.8, None, 0.1)
        c = mix(lin('#6d3b20') + 0 * self.col, lin('#2c1a13'), core) * (1 + 0.22 * speck)
        self.paint(m, np.clip(c, 0, 1), 0.93, 0.0, 0.0)
        self.z += (m * 0.2 - core * 0.4) * self.mask
        return m

    def scratches(self, seed, count=30, length=16, col='#a9adb2', width=0.16, angle=None, metal=0.6, area=None):
        """Curved, broken scrapes in small families running the same way."""
        rng = np.random.default_rng(seed)
        m = np.zeros(self.shape, np.float32)
        n = 0
        while n < count:
            x, y = rng.uniform(-self.w / 2, self.w / 2), rng.uniform(-self.h / 2, self.h / 2)
            a = rng.uniform(0, math.pi) if angle is None else angle + rng.normal(0, 0.2)
            for _ in range(rng.integers(2, 6)):
                n += 1
                x0, y0 = x + rng.normal(0, 1.6), y + rng.normal(0, 1.6)
                l = length * rng.uniform(0.25, 1)
                b = a + rng.normal(0, 0.08)
                bend = rng.normal(0, 0.12)
                pts = [(x0 + math.cos(b + bend * t) * l * t, y0 + math.sin(b + bend * t) * l * t) for t in (0, 0.5, 1)]
                d = np.minimum(seg(self.X, self.Y, *pts[0], *pts[1]), seg(self.X, self.Y, *pts[1], *pts[2]))
                m = np.maximum(m, np.clip(1 - d / (width * rng.uniform(0.7, 1.6)), 0, 1) * rng.uniform(0.2, 0.7))
        m = m * (self.n(seed + 1, 0.8, 7, 0.8) > -0.6)
        if area is not None:
            m = m * area
        self.paint(m, col, 0.45, metal)
        self.z -= m * 0.1
        return m

    def blood(self, seed, cx, cy, r, amount=1.0):
        """A dried splash: dark, half glossy, with droplets thrown outward."""
        rng = np.random.default_rng(seed)
        d = np.hypot(self.X - cx, self.Y - cy)
        f = self.n(seed, 1.2, 14, 1.2)
        m = smooth(r * 0.75 - d + f * r * 0.33, 0, 1.2)
        for _ in range(int(26 * amount)):
            a = rng.uniform(0, 2 * math.pi)
            q = r * rng.uniform(0.7, 1.9)
            s = rng.uniform(0.4, 2.0)
            m = np.maximum(m, inside(disc(self.X, self.Y, cx + math.cos(a) * q, cy + math.sin(a) * q, s), 0.5))
        self.paint(m * 0.92, '#3d0808', 0.28, 0.0, 0.35)
        return m


def turn(layers):
    """The same prop turned a quarter to the left, before lighting, so the light stays put."""
    out = []
    for l in layers:
        r = Relief(l.h, l.w, l.base, l.grid)
        for k in ('z', 'mask', 'col', 'rough', 'metal', 'coat', 'emit'):
            setattr(r, k, np.rot90(getattr(l, k)).copy())
        r.off = (l.off[1], -l.off[0])
        out.append(r)
    return out


# ------------------------------------------------------------------ blender
def _reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _material():
    m = bpy.data.materials.new('relief')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']

    def attr(name, out='Color'):
        a = nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name = name
        return a.outputs[out]
    nt.links.new(attr('col'), b.inputs['Base Color'])
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(attr('mrc'), sep.inputs['Color'])
    nt.links.new(sep.outputs['Red'], b.inputs['Metallic'])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], b.inputs['Coat Weight'])
    b.inputs['Coat Roughness'].default_value = 0.12
    nt.links.new(attr('emi'), b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1
    return m


def _mesh(name, r, material):
    ny, nx = r.shape
    keep = r.mask
    cell = keep[:-1, :-1] | keep[1:, :-1] | keep[:-1, 1:] | keep[1:, 1:]
    z = np.where(keep, r.z, r.base)
    idx = np.arange(ny * nx, dtype=np.int32).reshape(ny, nx)
    q = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1)[cell]
    used = np.zeros(ny * nx, bool)
    used[q.ravel()] = True
    remap = np.cumsum(used) - 1
    q = remap[q]
    co = np.stack([r.X * S, -r.Y * S, z * S], -1).reshape(-1, 3)[used].astype(np.float32)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(co))
    me.vertices.foreach_set('co', co.ravel())
    me.loops.add(q.size)
    me.loops.foreach_set('vertex_index', q.ravel().astype(np.int32))
    me.polygons.add(len(q))
    me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(len(q), 4, np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(q), bool))
    # Colours outside the mask copy the nearest inside value well enough: the skirt is one cell wide.
    def attr(nm, arr):
        a = me.attributes.new(nm, 'FLOAT_COLOR', 'POINT')
        full = np.concatenate([arr.reshape(-1, 3), np.ones((ny * nx, 1), np.float32)], 1)[used]
        a.data.foreach_set('color', full.astype(np.float32).ravel())
    attr('col', np.clip(r.col, 0, 1))
    attr('mrc', np.stack([np.clip(r.metal, 0, 1), np.clip(r.rough, 0.03, 1), np.clip(r.coat, 0, 1)], -1))
    attr('emi', np.clip(r.emit, 0, 50))
    me.update()
    me.validate()
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    ob.location = (r.off[0] * S, -r.off[1] * S, 0)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _light(kind, loc, energy, size, color, target=(0, 0, 0)):
    from mathutils import Vector
    d = bpy.data.lights.new('l', kind)
    d.energy = energy
    d.color = color
    if kind == 'SUN':
        d.angle = size
    else:
        d.size = size
    o = bpy.data.objects.new('l', d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def _scene(w, h, ppu, samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 5
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.resolution_x = int(round(w * ppu))
    sc.render.resolution_y = int(round(h * ppu))
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 0.35
    # A sky that is bright toward the moon and dark on the other side: glossy paint and glass pick it up.
    wd = bpy.data.worlds.new('w')
    sc.world = wd
    wd.use_nodes = True
    nt = wd.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeVectorMath')
    mp.operation = 'DOT_PRODUCT'
    mp.inputs[1].default_value = (-0.45, 0.5, 0.74)
    nt.links.new(tc.outputs['Generated'], mp.inputs[0])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    e = rp.color_ramp.elements
    e[0].position = 0.0
    e[0].color = (0.012, 0.018, 0.035, 1)
    e[1].position = 1.0
    e[1].color = (0.62, 0.74, 1.0, 1)
    m = e.new(0.72)
    m.color = (0.10, 0.14, 0.24, 1)
    nt.links.new(mp.outputs['Value'], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1.1
    cd = bpy.data.cameras.new('c')
    cd.type = 'ORTHO'
    cd.ortho_scale = max(w, h) * S
    cam = bpy.data.objects.new('c', cd)
    cam.location = (0, 0, 20)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc


def _lights():
    _light('SUN', (-0.55 * 9, 0.62 * 9, 0.78 * 9), 3.4, math.radians(9), (0.93, 0.96, 1.0))
    # A warm kiss on the lower right edges, as if a street lamp stood there.
    _light('SUN', (6, -6, 3.2), 0.55, math.radians(20), (1.0, 0.72, 0.42))


def render_prop(name, layers, out, pad=10, samples=96, ppu=PPU, shadow=True):
    """Renders each layer on its own (still shaded by the others), plus the shadow the whole prop throws.

    DRAFT=1 keeps an existing shadow picture, which halves the time while tuning colours.
    """
    old = os.path.join(out, name + '.json')
    if os.environ.get('DRAFT') and shadow and os.path.exists(old) and os.path.exists(os.path.join(out, name + '_sh.png')):
        keep = json.load(open(old))['shadow']
    else:
        keep = None
    os.makedirs(out, exist_ok=True)
    _reset()
    mtl = _material()
    w = max(l.w + abs(l.off[0]) * 2 for l in layers) + pad * 2
    h = max(l.h + abs(l.off[1]) * 2 for l in layers) + pad * 2
    # Even pixel sizes keep the sprite centred.
    pw, ph = int(round(w * ppu / 2)) * 2, int(round(h * ppu / 2)) * 2
    w, h = pw / ppu, ph / ppu
    sc = _scene(w, h, ppu, samples)
    _lights()
    obs = [_mesh(f'{name}{i}', l, mtl) for i, l in enumerate(layers)]
    for i, l in enumerate(layers):
        for j, o in enumerate(obs):
            o.visible_camera = i == j
            # Higher layers must not blacken the ones below: the game slides them apart.
            o.visible_shadow = j <= i
            o.visible_diffuse = j <= i
        sc.render.filepath = os.path.join(out, f'{name}_{i}.png')
        bpy.ops.render.render(write_still=True)
    if shadow and not keep:
        for o in obs:
            o.visible_camera = False
            o.visible_shadow = True
            o.visible_diffuse = True
        bpy.ops.mesh.primitive_plane_add(size=60)
        fl = bpy.context.object
        fl.is_shadow_catcher = True
        spad = 26
        sw, shh = pw + int(spad * ppu / 2) * 4, ph + int(spad * ppu / 2) * 4
        sc.render.resolution_x, sc.render.resolution_y = sw // 2, shh // 2
        sc.camera.data.ortho_scale = max(sw, shh) / ppu * S
        sc.cycles.samples = max(48, samples // 2)
        sc.render.filepath = os.path.join(out, f'{name}_sh.png')
        bpy.ops.render.render(write_still=True)
    tops = [float(np.percentile(l.z[l.mask], 92)) for l in layers]
    json.dump({'w': w, 'h': h, 'tops': tops, 'bases': [l.base for l in layers], 'shadow': keep or ([sw / ppu, shh / ppu] if shadow else None)},
              open(os.path.join(out, f'{name}.json'), 'w'))
    print('rendered', name, pw, ph, [round(t) for t in tops], flush=True)
