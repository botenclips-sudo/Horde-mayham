"""Renders gun models. Usage: VIEW=side|top SMP=40 python build_guns.py <out dir> <gun> [gun...]"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
import models

out, names = sys.argv[1], sys.argv[2:]
os.makedirs(out, exist_ok=True)
for n in names:
    kit.start()
    models.GUNS[n]()
    box = kit.shoot(f'{out}/{n}_{kit.VIEW}.png', int(os.environ.get('W', 700 if kit.VIEW == 'side' else 7)))
    if box:
        json.dump([*box, kit.GRIP[0]], open(f'{out}/{n}_top.json', 'w'))
    print('rendered', n)
