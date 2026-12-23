# App icon

The hive queen, face to face: what the game looks like on a phone's home screen and in a browser tab.
Needs `pip install bpy pillow numpy` in a venv. Two minutes on 4 cores.

```sh
SIZE=1024 SMP=64 python icon.py face.png     # the head, see-through behind it
python pack.py face.png ../../public          # backdrop, glow, all sizes
```

`icon-mask-512.png` is for phones that cut icons to a circle or a drop: the face is smaller there, so
nothing gets lost.
