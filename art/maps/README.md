# Map pictures

The pictures on the mission screen and in the co-op room are taken in the real game: a staged fight on
every map, without the HUD. Take them again after a map changes:

```sh
node art/maps/shots.mjs /tmp/shots [map...]     # needs Playwright's Chromium
python art/maps/pack.py /tmp/shots src/assets   # needs pillow
```

`src/mapPics.ts` holds the order of the thumbnail sheet and the short names.
