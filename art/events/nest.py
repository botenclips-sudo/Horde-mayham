"""A nest that breaks out of the floor in the middle of a wave, alive and burned out, seen from straight above.
Made with the material box of the swarm (../swarm/chitin.py), so it looks grown by the same creatures.
Run: python nest.py <out dir>. Env: SMP (samples)."""
import json
import math
import os
import sys

OUT = sys.argv[1]
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'swarm'))
import bpy  # noqa: E402  first: it brings bmesh along
import build_rig as R  # noqa: E402
import chitin as C  # noqa: E402
import drones as D  # noqa: E402
import numpy as np  # noqa: E402
import stage as S  # noqa: E402
from chitin import bell, fbm, smooth  # noqa: E402

TAU = math.tau
SPAN, PX = 4.4, 440


def nest(dead):
    m = D.Bug('#6e2f48', '#14040c', '#ffc8b0', second='#4a2450', lit='#ff9a14', lit_str=0.0 if dead else 1.6, flesh='#a04a44', flesh_deep='#2c0810', tone_up='#b8605a', wet=1.0)
    skin = C.flesh('mound', '#7a3440' if not dead else '#3a2c2a', '#1c060c', '#8e4a4c' if not dead else '#5a4c44', veins='#3a0c14', rough=0.30, wet=1.0, sss=0.12, scale=0.9, lit='#ff8a14', lit_str=0.0 if dead else 1.2)

    def rel(p, rho, ang):
        w = fbm(p, 1.6, 3)
        fold = np.cos(ang * 9 + 3.2 * w)
        vein = np.abs(np.sin(ang * 6.5 + 2.4 * w)) ** 16
        h = 0.055 * fold * smooth(rho, 0.30, 0.62) + 0.07 * bell(rho - 0.46, 0.09) - 0.34 * smooth(rho, 0.44, 0.26) + 0.05 * w + 0.02 * vein * smooth(rho, 0.4, 0.6)
        return h, {'lit': vein * smooth(rho, 0.42, 0.55) * smooth(rho, 1.0, 0.72), 'tone': 0.7 * bell(rho - 0.48, 0.10) - 0.7 * smooth(rho, 0.75, 1.0)}
    C.shell('mound', (0, 0, 0), (1.10, 1.02, 0.52), skin, rel, outline=lambda a: 1 + 0.06 * np.cos(a * 5 + 1) + 0.04 * np.cos(a * 9), steep=70, lip=0.05, nu=260, nv=120, depth=0.03, soft=(1.2, 4.0))
    if not dead:
        C.ball('brood', (0, 0, 0.30), (0.40, 0.38, 0.20), C.brew('yolk', '#ffe25a', '#ff8a00', '#331000', power=1.1, crack=0.7), nu=70, nv=46)
    else:
        C.ball('ash', (0, 0, 0.18), (0.40, 0.38, 0.12), C.flesh('ash', '#1c1614', '#050303', '#4a3c34', rough=0.9, wet=0.0), lambda p: 0.05 * fbm(p, 6, 3), nu=70, nv=46, depth=0.03)
    # Fangs that close over the pit. Burned out, they have fallen open.
    n = 9
    for i in range(n):
        a = i / n * TAU + 0.25 + 0.10 * math.sin(i * 3.1)
        o, s = D.v(math.cos(a), math.sin(a), 0), D.v(-math.sin(a), math.cos(a), 0)
        ln = 0.9 + 0.22 * math.sin(i * 2.3)
        if dead:
            D.thorn(f'fang{i}', o * 0.60 + D.v(0, 0, 0.40), o * (0.86 + 0.22 * ln) + s * 0.14 * math.sin(i) + D.v(0, 0, 0.46), 0.085, m.spur, bend=(0, 0, 0.05), rings=3)
        else:
            D.thorn(f'fang{i}', o * 0.62 + D.v(0, 0, 0.38), o * (0.62 - 0.40 * ln) + s * 0.10 + D.v(0, 0, 0.92), 0.105, m.horn, bend=(o.x * 0.10, o.y * 0.10, 0.10), rings=4)
    hide = C.flesh('root', '#6a2c3c' if not dead else '#332624', '#16050a', '#a85a58' if not dead else '#5a4c44', veins='#2c0a10', rough=0.34, wet=0.9, sss=0.10, scale=1.4)
    for i in range(13):  # roots that burst through the floor
        a = i / 13 * TAU + 0.12 * math.sin(i * 5)
        o, s = D.v(math.cos(a), math.sin(a), 0), D.v(-math.sin(a), math.cos(a), 0)
        far = 1.62 + 0.38 * math.sin(i * 2.7)
        w = 0.22 * math.sin(i * 1.9 + 1)
        D.tube(f'root{i}', [o * 0.80 + D.v(0, 0, 0.24), o * 1.05 + s * w * 0.4 + D.v(0, 0, 0.16), o * (1.05 + far) / 2 + s * w + D.v(0, 0, 0.13), o * far + s * w * 0.2 + D.v(0, 0, 0.01)], [0.165, 0.115, 0.066, 0.008], hide, lambda p, u, q: 0.005 * np.sin(u * 60 + 2 * np.sin(u * 9)) + 0.045 * fbm(p, 3.2, 3), nu=30, nv=90, depth=0.02)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, dead in (('nest', False), ('nest_dead', True)):
        S.reset()
        C.MATS.clear()
        nest(dead)
        R.SMP = int(os.environ.get('SMP', 28))
        sc, cam = R.setup_scene()
        cam.data.ortho_scale = SPAN
        sc.render.resolution_x = sc.render.resolution_y = PX * 2
        S.render(os.path.join(OUT, name + '.png'))
        if not dead:
            for o in sc.objects:
                if o.type == 'LIGHT':
                    o.hide_render = True
            bpy.data.objects['floor'].hide_render = True
            sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
            sc.cycles.samples = 12
            sc.render.resolution_x = sc.render.resolution_y = PX // 2
            S.render(os.path.join(OUT, name + '_glow.png'))
        with open(os.path.join(OUT, name + '.json'), 'w') as f:
            json.dump({'span': SPAN}, f)
        print('rendered', name, flush=True)
