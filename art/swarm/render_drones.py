"""Renders every pose of the normal enemies (drones.py), straight from above, for pack_swarm.py.

    python render_drones.py <outdir> [kind ...]     # <outdir>/<kind>/walk0..5.png, attack.png, *_glow.png, eyes.json

Frames come out twice as big as the game stores them. *_glow.png is what shines by itself: light on black
shapes, because a leg in front of a light has to hide it. Env: SMP (samples), ONLY=walk0,attack, THREADS, LOOK=1 (no pictures, only eyes.json).
"""
import json
import math
import os
import sys
import time

import bpy  # first: it brings bmesh along

OUT, WANT = sys.argv[1], sys.argv[2:]
sys.argv = [sys.argv[0], OUT]  # build_rig.py reads the folder from here
import build_rig as R  # noqa: E402
import chitin as C  # noqa: E402
import drones as D  # noqa: E402
import stage as S  # noqa: E402

WALK = 6
SMP = int(os.environ.get('SMP', 28))


def eyes():
    """Where the eyes are in this pose, as [x, y] on the canvas, in R units."""
    bpy.context.view_layer.update()
    found = [o.matrix_world.translation for o in bpy.data.objects if o.name.startswith('eye') and 'lid' not in o.name]
    return [[round(p.x, 3), round(-p.y, 3)] for p in found]


def fit(span):
    """A claw that sticks out of the frame would be cut off: then the creature stands back a little."""
    bpy.context.view_layer.update()
    lo, hi = R.bbox(bpy.context.scene.objects)
    room = span / 2 - 0.03
    dx = min(0.0, room - hi.x) + max(0.0, -room - lo.x)
    if dx:
        print(kind, name, 'moved by', round(dx, 3), flush=True)
        for o in bpy.context.scene.objects:
            if o.parent is None:
                o.location.x += dx


for kind in WANT or D.BUGS:
    build, span, cell = D.BUGS[kind]
    os.makedirs(os.path.join(OUT, kind), exist_ok=True)
    known = os.path.join(OUT, kind, 'eyes.json')
    where = json.load(open(known)) if os.path.exists(known) else {}
    for name, t in [(f'walk{i}', i / WALK * math.tau) for i in range(WALK)] + [('attack', 0.0)]:
        if os.environ.get('ONLY') and name not in os.environ['ONLY'].split(','):
            continue
        start = time.time()
        S.reset()
        C.MATS.clear()
        where['color'] = build(t, name != 'attack', name == 'attack').look
        fit(span)
        where[name] = eyes()
        if os.environ.get('LOOK'):  # only the eyes
            with open(known, 'w') as f:
                json.dump(where, f)
            continue
        R.SMP = SMP
        sc, cam = R.setup_scene()
        cam.data.ortho_scale = span
        if kind in D.VIEW:
            sc.view_settings.look, sc.view_settings.view_transform = 'None', D.VIEW[kind]
        sc.render.resolution_x = sc.render.resolution_y = cell * 2
        S.render(os.path.join(OUT, kind, f'{name}.png'))
        # Lights off: what still shines is glow.
        for o in sc.objects:
            if o.type == 'LIGHT':
                o.hide_render = True
        bpy.data.objects['floor'].hide_render = True
        sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
        sc.cycles.samples = 12
        sc.render.resolution_x = sc.render.resolution_y = cell
        S.render(os.path.join(OUT, kind, f'{name}_glow.png'))
        print(kind, name, round(time.time() - start, 1), 's', flush=True)
        with open(known, 'w') as f:
            json.dump(where, f)
