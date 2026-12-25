"""The recordings everything is made from, by name: cc0('gunshot-1'), fluid('Gun'), doom('shotgn'). See README.md."""
import functools
import glob
import os
import struct
import subprocess
import sys
from fractions import Fraction

import numpy as np
from scipy.signal import resample_poly

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../music'))
from dsp import SR  # noqa: E402

HOME = os.environ.get('SFX_SOURCES', '/tmp/sfx-sources')


def at_sr(x, sr):
    r = Fraction(SR, int(sr)).limit_denominator(2000)
    return resample_poly(x, r.numerator, r.denominator) if r != 1 else x


def begin(x, thr=0.2):
    """From where the sound sets in."""
    a = np.abs(x)
    return x[max(0, int(np.argmax(a > thr * a.max())) - int(0.0008 * SR)):]


@functools.cache
def cc0(name):
    """From the collection of CC0 recordings (Kenney, OpenGameArt)."""
    path = glob.glob(f'{HOME}/collection/public/sounds/*/{name}.mp3')
    assert path, f'{name}: run fetch.sh first'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path[0], '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], check=True, capture_output=True).stdout
    return begin(np.frombuffer(raw, np.int16) / 32768)


@functools.cache
def _library():
    with open(f'{HOME}/deb/usr/share/sounds/sf2/FluidR3_GS.sf2', 'rb') as f:
        b = f.read()

    def chunk(tag):
        i = b.find(tag)
        return i + 8, struct.unpack('<I', b[i + 4:i + 8])[0]

    data, _ = chunk(b'smpl')
    head, n = chunk(b'shdr')
    out = {}
    for k in range(head, head + n - 46, 46):
        start, end, _, _, sr = struct.unpack('<5I', b[k + 20:k + 40])
        out[b[k:k + 20].split(b'\0')[0].decode('latin1')] = (sr, b[data + 2 * start:data + 2 * end])
    return out


@functools.cache
def fluid(name):
    """A raw recording out of the Fluid (R3) GS sound library."""
    sr, raw = _library()[name]
    return begin(at_sr(np.frombuffer(raw, np.int16) / 32768, sr))


@functools.cache
def _wad():
    with open(f'{HOME}/deb/usr/share/games/doom/freedoom2.wad', 'rb') as f:
        b = f.read()
    n, at = struct.unpack('<ii', b[4:12])
    out = {}
    for i in range(n):
        off, size, name = struct.unpack('<ii8s', b[at + 16 * i:at + 16 * i + 16])
        if name.startswith(b'DS') and size > 40 and b[off:off + 2] == b'\3\0':
            _, sr, count = struct.unpack('<HHI', b[off:off + 8])
            out[name.split(b'\0')[0].decode()[2:].lower()] = (sr, b[off + 24:off + 8 + count - 16])
    return out


@functools.cache
def doom(name):
    """A sound of Freedoom."""
    sr, raw = _wad()[name]
    return begin(at_sr(np.frombuffer(raw, np.uint8) / 128 - 1, sr))
