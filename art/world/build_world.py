"""Renders the world props with Blender (pip `bpy`).

  python build_world.py <outdir> [name ...]     SMP=samples PPU=px per unit
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, props

OUT = sys.argv[1]
ONLY = sys.argv[2:]
for name, f in props.ALL.items():
    if ONLY and name not in ONLY:
        continue
    kit.render_prop(name, f(), OUT, shadow=name not in props.FLAT, samples=int(os.environ.get('SMP', 96)), ppu=float(os.environ.get('PPU', kit.PPU)))
