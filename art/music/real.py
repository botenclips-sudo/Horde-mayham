"""Notes of real instruments, one at a time and dry. They come out of Fluid (R3), a free library of recorded instruments
(MIT licence, see README.md), played by fluidsynth. Every note is kept in /tmp/band-notes once it is made."""
import hashlib
import os
import subprocess
import warnings

import numpy as np
from scipy.io import wavfile

from dsp import SR

LIB = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
KEEP = '/tmp/band-notes'

# Program numbers of General MIDI, as (bank, program).
PIANO = (0, 0)
CLEAN_GUITAR = (0, 27)
STEEL_GUITAR = (0, 25)
MUTED_GUITAR = (0, 28)
PICKED_BASS = (0, 34)
TROMBONE, TUBA, HORNS, BRASS = (0, 57), (0, 58), (0, 60), (0, 61)
CHOIR, OOHS = (0, 52), (0, 53)
CHURCH_BELL = (8, 14)
TAIKO, BIG_DRUM = (0, 116), (8, 116)
STRINGS, VIOLIN, VIOLA, CELLO = (0, 48), (0, 40), (0, 41), (0, 42)
#: Drum kits lie in bank 128; the key says which drum.
KIT = (128, 16)
KICK, SNARE, CLAP, HAT, OPEN_HAT, CRASH, CRASH2, RIDE = 36, 38, 39, 42, 46, 49, 57, 51


def vlq(n):
    out = [n & 127]
    while n := n >> 7:
        out.append(n & 127 | 128)
    return bytes(reversed(out))


def real(inst, midi, secs, vel=110, tail=0.5):
    """One note: held for `secs`, then `tail` seconds of what is left of it."""
    bank, program = inst
    # Without its library fluidsynth quietly takes another one.
    assert os.path.exists(LIB), f'{LIB} is missing, see README.md'
    os.makedirs(KEEP, exist_ok=True)
    at = f'{KEEP}/{hashlib.md5(repr((inst, midi, secs, vel, tail)).encode()).hexdigest()}'
    if not os.path.exists(at + '.wav'):
        ch = 9 if bank == 128 else 0
        ms = lambda s: round(s * 1000)
        ev = [] if bank == 128 else [(0, bytes([0xB0 | ch, 0, bank]))]
        ev += [(0, bytes([0xC0 | ch, program])), (100, bytes([0x90 | ch, midi, vel])), (ms(secs), bytes([0x80 | ch, midi, 0])), (ms(tail) + 100, b'\xff\x2f\x00')]
        track = b'\x00\xff\x51\x03\x0f\x42\x40' + b''.join(vlq(d) + e for d, e in ev)
        with open(at + '.mid', 'wb') as f:
            f.write(b'MThd\x00\x00\x00\x06\x00\x00\x00\x01\x03\xe8MTrk' + len(track).to_bytes(4, 'big') + track)
        subprocess.run(['fluidsynth', '-niq', '-R', '0', '-C', '0', '-g', '0.7', '-r', str(SR), '-O', 'float', '-T', 'wav', '-o', 'synth.dynamic-sample-loading=1',
                        '-o', 'synth.midi-bank-select=gs', '-F', at + '.part.wav', LIB, at + '.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.rename(at + '.part.wav', at + '.wav')
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')  # about a note in the file that says how loud it is
        x = wavfile.read(at + '.wav')[1].astype(float).mean(1)
    n = int((secs + tail) * SR)
    x = x[int(0.1 * SR):][:n]
    # From where the sound begins: some of them were cut with a little air in front.
    on = np.argmax(np.abs(x) > 0.02 * np.max(np.abs(x)))
    x = x[max(0, on - 40):]
    return np.pad(x, (0, n - len(x)))
