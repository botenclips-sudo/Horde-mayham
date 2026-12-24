"""The app icon: the hive queen, face to face. The head kit of the swarm (../swarm/faces.py), built for one angle.

  SIZE=1024 SMP=96 python icon.py face.png      renders the head, see-through behind it
  python pack.py face.png ../../public          backdrop, glow, and every size the phone asks for
"""
import math
import os
import sys

OUT = os.path.abspath(sys.argv[1])
sys.argv = [sys.argv[0], '', '']
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'swarm'))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import chitin as C  # noqa: E402
import drones as D  # noqa: E402
import faces as F  # noqa: E402
import stage as S  # noqa: E402
from chitin import bell, fbm, smooth  # noqa: E402
from drones import v  # noqa: E402

SIZE, SMP = int(os.environ.get('SIZE', 512)), int(os.environ.get('SMP', 32))
SIDES = (-1, 1)
CAM = Vector((7.2, 0, 0.55))

S.reset()
F.wear()
F.ready('queen', lid=0.30, brow=1.35)
q = D.Bug('#8a34b4', '#1c0628', '#ffd8ff', second='#5a1c86', lit='#ff8a1e', flesh='#a83a7a', eye='#ffb41e', tone_up='#d884ff', rough=0.24)
q.eye = C.eyeball('burning', '#ffb000', power=2.6)

ember = C.brew('ember', '#fff0a0', '#ffb400', '#c03000', power=2.0, crack=0.0)

# The head, twice as wide as in the game: it has to read at the size of a fingernail.
F.skull(q, 0.0, 0.0, 1.0, eyes=2, eye=0.40, horns=0, crest=1.2, wide=1.16, out=0.60, up=0.30)


def hood(p, rho, ang):
    y = p[..., 1]
    rib = math.pi / 7
    return 0.05 * abs(((ang / rib) % 1) - 0.5) * smooth(rho, 0.3, 0.8) + 0.03 * fbm(p, 3, 4) + 0.05 * bell(rho - 0.9, 0.06), {'tone': 0.7 * bell(rho - 0.9, 0.06) - 0.5 * smooth(rho, 0.95, 1.05) + 0.3 * bell(y, 0.2)}


# A collar behind it, with a crown of thorns.
C.shell('hood', (-0.75, 0, 0.18), (1.34, 1.30, 0.42), q.shell, hood, rot=(0, math.radians(78), 0), steep=80, lip=0.12, nu=200, nv=80, depth=0.04)
for s in SIDES:
    # The horns sweep out, up and in again.
    C.spike(f'horn{s}', (-0.42, s * 0.66, 0.50), (0.10, s * 1.02, 1.86), 0.30, q.horn, bend=(-0.1, s * 0.62, 0.06), rings=9, nu=48, nv=120)
    for y, z, dy, dz, r in ((1.02, 0.02, 0.52, 0.10, 0.14), (0.98, -0.36, 0.44, -0.12, 0.12)):
        C.spike(f'spike{s}{z}', (-0.35, s * y, z), (-0.25, s * (y + dy), z + dz), r, q.horn, rings=4)
    # Pincers that close under the teeth.
    C.spike(f'hook{s}', (0.20, s * 0.92, -0.56), (1.20, s * 0.20, -1.22), 0.21, q.horn, bend=(0.12, s * 0.46, -0.24), rings=6, nu=48, nv=110)
    # Two small eyes higher up: this is a bug.
    for y, z, r in ((0.15, 0.66, 0.075), (0.33, 0.80, 0.055)):
        C.ball(f'small{s}{y}', (0.62 - z * 0.10, s * y, z), r, ember, nu=24, nv=18)
F.aim(CAM)

sc = S.cycles(SIZE, SIZE, SMP)
if os.environ.get('THREADS'):
    sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ['THREADS'])
# The film curve of the game's pictures turns hot orange into peach; an icon wants it loud.
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'
sc.view_settings.exposure = -1.15
S.world((0.08, 0.10, 0.2), 0.35)
S.light('AREA', 'key', (4.6, -2.2, 3.8), (0.4, 0, 0.1), 560, 1.4, (1.0, 0.90, 0.84))
S.light('AREA', 'under', (4.2, 0.6, -2.6), (0.6, 0, -0.2), 300, 2.0, (1.0, 0.36, 0.08))
S.light('AREA', 'rimL', (-2.0, -4.0, 2.2), (0, 0, 0.4), 2600, 1.2, (1.0, 0.62, 0.22))
S.light('AREA', 'rimR', (-2.0, 4.0, 2.2), (0, 0, 0.4), 2600, 1.2, (0.26, 0.70, 1.0))
S.camera(tuple(CAM), (0.3, 0, 0.24), 74)
S.render(OUT)
