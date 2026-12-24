"""What enemies throw at you: a glob of acid, a spear of ice, a knot of silk and the Reaper's burning skulls.

    SMP=48 python shots.py <out dir> [name ...]     # <out dir>/<name>_<frame>.png
    python pack.py <out dir> <repo root>

Everything flies towards +x, the camera looks straight down (z), one unit is one unit in the game. FRAMES pictures
make an endless loop, `p` runs from 0 to 1 through it. Each one is dark or pale inside and burns at its rim in the
color of its danger (src/readability.ts), so you never take one for loot or for a shot of your own.
"""
import json
import math
import os
import random
import sys

import bpy  # first: it brings bmesh along
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'swarm'))
import chitin as c  # noqa: E402
import stage  # noqa: E402
from chitin import Nodes, blend, cached, rgb  # noqa: E402

tau = math.tau
FRAMES = int(os.environ.get("N", 8))
PX = int(os.environ.get('PX', 10))
SMP = int(os.environ.get('SMP', 48))
K = 1 / 8  # the paints of ../swarm expect models about two units wide


def ball(name, loc, rad, m, relief=None, **a):
    rel = (lambda q: (lambda h, d: (h * K, d))(*relief(q / K))) if relief else None
    return c.ball(name, np.multiply(loc, K), np.multiply(rad, K), m, rel, **a)


def tube(name, pts, radii, m, relief=None, **a):
    r = (lambda t: radii(t) * K) if callable(radii) else [x * K for x in radii]
    return c.tube(name, [np.multiply(q, K) for q in pts], r, m, relief, **a)


def crystal(name, base, tip, r, m, **a):
    return c.crystal(name, np.multiply(base, K), np.multiply(tip, K), r * K, m, **a)


@cached
def rimmed(name, core, body, rim, power=0.9, at=(0.12, 0.5, 0.86), rough=0.14, bubbles=None):
    """Calm in the middle, burning at the edge."""
    n = Nodes(name)
    f = n.facing(0.5)
    if bubbles:
        d = n.cells(bubbles, 'F1')
        f = n.add(f, n.mul(n.mul(n.ramp(d, 0.20, 0.27), n.ramp(d, 0.36, 0.29)), n.ramp(f, 0.8, 0.5, 0.0, 0.5)))
    col = n.colors(f, (at[0], rgb(core)), (at[1], rgb(body)), (at[2], rgb(rim)), (1.0, rgb(blend(rim, '#ffffff', 0.35))))
    n.set(Base_Color=col, Emission_Color=col, Emission_Strength=power, Roughness=rough, Coat_Weight=1.0, Coat_Roughness=0.03)
    return n.m


@cached
def cut_ice(name, deep, mid, hot, power=0.55):
    """Clean facets, each with a tone of its own, and white edges."""
    n = Nodes(name)
    dot = n.t.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = Vector((0.35, 0.62, 0.55)).normalized()
    n.t.links.new(n.geo.outputs['True Normal'], dot.inputs[0])
    lit = n.ramp(dot.outputs['Value'], -0.25, 0.95)
    lit = n.add(n.mul(lit, 0.72), n.mul(n.attr('tone'), 0.34))
    col = n.colors(lit, (0.05, rgb(deep)), (0.45, rgb(mid)), (0.95, rgb(hot)))
    col = n.mix(n.ramp(n.attr('edge'), 0.35, 1.0, 0.0, 0.8), col, rgb('#ffffff'))
    n.set(Base_Color=col, Emission_Color=col, Emission_Strength=power, Roughness=0.08, Coat_Weight=1.0, Coat_Roughness=0.02)
    return n.m


@cached
def wisp(name, hot, mid, cold, power=1.6, far=1.0):
    """A streak of something that glows and thins out: `tone` runs from its root to its end."""
    n = Nodes(name)
    t = n.attr('tone')
    col = n.colors(t, (0.0, rgb(hot)), (0.35, rgb(mid)), (1.0, rgb(cold)))
    n.set(Base_Color=col, Emission_Color=col, Emission_Strength=power, Roughness=0.6, Alpha=n.mul(n.ramp(t, far, 0.15), n.ramp(n.facing(0.5), 0.98, 0.35, 0.15, 1.0)))
    return n.m


def streamer(name, x0, y0, z0, length, r, m, p, wave=9.0, sway=2.2, phase=0.0, spread=0.0):
    """A strand that trails behind and snakes: the wave runs backwards once per loop."""
    k = np.linspace(0, 1, 26)
    amp = sway * k ** 0.8
    y = y0 + spread * k + amp * np.sin(tau * (k * length / wave - p + phase))
    z = z0 + 0.4 * amp * np.cos(tau * (k * length / wave * 0.8 - p + phase * 1.7))
    pts = np.stack([x0 - k * length, y, z], 1)
    return tube(name, pts, lambda t: r * (1 - t) ** 0.7 * (0.75 + 0.25 * np.sin(np.minimum(1, t * 6) * math.pi / 2)) + 0.05, m,
                lambda q, t, a: (np.zeros_like(t), {'tone': t}), nu=20, nv=70, depth=0.0)


def acid(p):
    """A glob that wobbles, wet and heavy, with drops falling off behind it."""
    m = rimmed('ACID', '#1c6206', '#4fb80a', '#c4ff34', 0.62, at=(0.05, 0.42, 0.80), bubbles=3.4)

    def wobble(q):
        d = np.linalg.norm(q, axis=-1) + 1e-6
        x, y, z = (q[..., i] / d for i in range(3))
        a = np.arctan2(y, z)
        h = 0.7 * np.sin(2 * a + tau * p) * (1 - x * x) + 0.5 * np.sin(3 * a - tau * p) * (1 - x * x) + 0.45 * np.sin(5 * x + tau * p)
        return h, {}
    ball('body', (0, 0, 0), (8.2, 7.6, 7.4), m, wobble, depth=0.0)
    # The tail it drags, then drops that let go of it.
    tail = 5.2 + 0.7 * math.sin(tau * p)
    tube('tail', [(-3, 0, 0), (-8.5, 0.5 * math.sin(tau * p), 0), (-9 - tail, 1.1 * math.sin(tau * p + 1), 0)], [6.4, 4.0, 1.0], m, nu=48, depth=0.0)
    for i in range(4):
        k = (i + p) / 4
        side = (1, -1, 0.35, -0.5)[i % 4]
        ball(f'drop{i}', (-13 - 15 * k, side * (1.2 + 3.4 * k) * (1 if i % 2 else 0.8), 0), (2.5 * (1 - k) ** 0.6 * 1.25 + 0.05, 2.3 * (1 - k) ** 0.6 + 0.05, 2.3 * (1 - k) ** 0.6 + 0.05), m, nu=32, nv=24, depth=0.0)


def shard(p):
    """A spear of ice that spins around its own axis."""
    m = cut_ice('SHARD', '#0a5cc0', '#4cc4ff', '#f2fdff')
    q = random.Random(4)
    obs = [crystal('main', (-9, 0, 0), (15, 0, 0), 3.5, m, seed=3, cut=0.55, taper=0.95)]
    for i in range(3):
        a = i / 3 * tau
        y, z = math.cos(a), math.sin(a)
        L = 13 + (i % 2) * 2
        obs.append(crystal(f's{i}', (-10, y * 0.8, z * 0.8), (-10 + L, y * 5.4, z * 5.4), 1.9, m, seed=8, cut=0.6))
        obs.append(crystal(f'b{i}', (-5, -y * 0.6, -z * 0.6), (-15.5, -y * 4.0, -z * 4.0), 1.5, m, seed=9, cut=0.6))
    e = bpy.data.objects.new('spin', None)
    stage.link(e)
    for o in obs:
        o.parent = e
    e.rotation_euler = (tau / 3 * p, 0, 0)
    mist = wisp('MIST', '#e8fbff', '#7fdcff', '#2a8ad0', 1.0)
    for i in range(3):
        streamer(f'm{i}', -5, (i - 1) * 1.6, -2, 21 - abs(i - 1) * 5, 1.5, mist, p, 12, 1.4, i * 0.37, spread=(i - 1) * 1.5)


def web(p):
    """A knot of silk, thrown so hard that its loose ends flap behind it."""
    core = rimmed('KNOT', '#3c2a50', '#7a4aa0', '#e07aff', 0.5, rough=0.5)
    silk = rimmed('SILK', '#f4ecff', '#cdb4ea', '#ee9cff', 0.26, rough=0.4)
    ball('core', (0, 0, 0), 6.3, core, nu=48, nv=32, depth=0.0)
    q = random.Random(12)
    obs = []
    for i in range(17):
        ax = np.array([q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1)])
        ax /= np.linalg.norm(ax)
        u = np.cross(ax, (0.3, 0.9, 0.1))
        u /= np.linalg.norm(u)
        v = np.cross(ax, u)
        off = q.uniform(-0.62, 0.62)
        r = 6.9 * math.sqrt(1 - off * off)
        a = np.linspace(0, tau * 0.96, 40)
        pts = np.stack([np.cos(a)] * 3, 1) * u * r + np.stack([np.sin(a)] * 3, 1) * v * r + ax * off * 6.9
        obs.append(tube(f't{i}', pts, [q.uniform(0.34, 0.62)] * 3, silk, nu=10, nv=70, depth=0.0))
    e = bpy.data.objects.new('roll', None)
    stage.link(e)
    for o in obs:
        o.parent = e
    e.rotation_euler = (0, tau * p, 0)
    loose = wisp('LOOSE', '#e8d8fa', '#dcb0f8', '#b050f0', 0.45)
    for i in range(6):
        k = (i - 2.5) / 2.5
        streamer(f'l{i}', -3.5, k * 4.6, 0.5 * i % 1.5, 21 - 6 * abs(k), 0.62, loose, p, 13, 2.6, i * 0.29, spread=k * 3.5)


def soul(p):
    """One of the Reaper's: a skull in violet fire, looking up at you as it comes."""
    fire = wisp('FIRE', '#ff8cf6', '#d02cff', '#4a0a9a', 1.5)
    deep = wisp('DEEP', '#e070ff', '#8a1ae0', '#2a0466', 1.4)
    bone = rimmed('SKULL', '#d9c4f6', '#a266ea', '#ff5cff', 0.42, at=(0.15, 0.55, 0.92), rough=0.4)
    dark = rimmed('SOCKET', '#0a0210', '#16042a', '#7a1ac0', 0.25, rough=0.7)
    hot = rimmed('EYE', '#ffb0ff', '#ff62ff', '#ff20ff', 1.6)
    e = bpy.data.objects.new('head', None)
    stage.link(e)
    head = [
        ball('dome', (-2.2, 0, 0), (7.6, 7.0, 6.4), bone, nu=64, nv=48),
        ball('cheeks', (4.0, 0, 0.8), (4.3, 5.4, 4.3), bone, nu=48, nv=32),
        ball('jaw', (8.0, 0, 0.2), (3.0, 3.7, 3.4), bone, nu=48, nv=32),
        ball('nose', (5.0, 0, 4.6), (1.5, 0.8, 0.9), dark, nu=24, nv=16),
        ball('bite', (8.1, 0, 2.9), (0.42, 3.1, 0.9), dark, nu=24, nv=16),
    ]
    for s in (1, -1):
        head.append(ball(f'socket{s}', (1.8, s * 3.1, 4.7), (2.3, 3.0, 1.7), dark, nu=32, nv=24, rot=(0, 0, math.radians(s * 24))))
        head.append(ball(f'eye{s}', (2.2, s * 2.8, 6.2), (0.75, 1.25, 0.4), hot, nu=24, nv=16, rot=(0, 0, math.radians(s * 24))))
        head.append(ball(f'brow{s}', (-0.1, s * 3.3, 5.6), (1.2, 3.3, 1.1), bone, nu=24, nv=16, rot=(0, 0, math.radians(s * 27))))
    for i in range(5):
        head.append(ball(f'gap{i}', (8.1, (i - 2) * 1.2, 3.2), (1.5, 0.16, 0.6), dark, nu=16, nv=12))
    for o in head:
        o.parent = e
    e.rotation_euler = (0, math.radians(14), math.radians(3 * math.sin(tau * p)))
    q = random.Random(2)
    for i in range(9):
        k = (i - 4) / 4
        streamer(f'f{i}', -1.5 - 1.5 * abs(k), k * 5.6, -4 - (i % 3), (25 - 9 * abs(k)) * q.uniform(0.85, 1.1), 3.3 - abs(k) * 0.8, deep if i % 2 else fire, p, 14, 2.4, q.random(), spread=-k * 2.5)
    for i in range(4):
        k = (i - 1.5) / 1.5
        streamer(f'h{i}', -5.0, k * 3.6, 1.5, 15 - 4 * abs(k), 2.0, fire, p, 10, 1.8, i * 0.41, spread=-k * 1.5)


SHOTS = {'acid': (acid, 27), 'shard': (shard, 26), 'web': (web, 26), 'soul': (soul, 32)}  # and half the width of its picture


def shoot(out, name):
    build, half = SHOTS[name]
    for i in range(FRAMES):
        stage.reset()
        c.MATS.clear()
        build(i / FRAMES)
        stage.cycles(round(half * 2 * PX), round(half * 1.2 * PX), SMP).view_settings.view_transform = 'Standard'  # keeps the colors of danger pure
        stage.world((0.30, 0.34, 0.42), 0.7)
        stage.light('AREA', 'key', (-3, 6, 7), (0, 0, 0), 420, 3, (1.0, 0.97, 0.92))
        stage.light('AREA', 'fill', (5, -4, 5), (0, 0, 0), 110, 4, (0.75, 0.86, 1.0))
        stage.camera((-half * 0.36 * K, 0, 25), (-half * 0.36 * K, 0, 0), ortho=half * 2 * K).rotation_euler = (0, 0, 0)
        stage.render(f'{out}/{name}_{i}.png')
    json.dump({'px': PX, 'frames': FRAMES, 'mid': [half * 1.36, half * 0.6]}, open(f'{out}/{name}.json', 'w'))
    print('rendered', name, flush=True)


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for shot in sys.argv[2:] or SHOTS:
        shoot(sys.argv[1], shot)
