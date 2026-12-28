"""Every instrument of the soundtrack, one note at a time: python band.py OUTDIR [name...]

Writes OUTDIR/<name>.wav, and with no names also src/assets/music/band.mp3 + src/music/bank.ts (see README.md).
Drums, guitars, piano, strings, brass, choir and the bell start as recordings (real.py); amps, rooms, synths and the
steel things somebody hits are calculated here (dsp.py)."""
import os
import re
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve

import real as r_
from dsp import SR, TAU, adsr, amp, bp, fade, hall, hp, hz, lp, modes, norm, peak, rng, saws, sweep, ts
from real import real

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../..'))
BANK = {}


def note(name, midi=None):
    """Adds a sound. A name that ends in B or C (before the key) is another take of the same note: the band plays them in
    turn, because the very same recording twice in a row sounds like a machine."""
    def add(f):
        BANK[name] = (f, midi)
        return f
    return add


# ---------------------------------------------------------------- guitars

def chord(inst, midi, secs, seed):
    """Root, fifth and octave, picked a hair apart like a hand does."""
    r = rng(seed)
    out = np.zeros(int(secs * SR))
    for i, (up, g) in enumerate([(0, 1.0), (7, 0.85), (12, 0.6)]):
        s = bend(real(inst, midi + up, secs), r.uniform(-4, 4))
        d = int(r.uniform(0.002, 0.0045) * i * SR)
        out[d:] += g * s[:len(out) - d]
    return norm(out)


def bend(x, cents):
    """The same sound at another pitch: `cents` is one number, or one for every moment."""
    at = np.cumsum(np.broadcast_to(2 ** (np.asarray(cents, float) / 1200), len(x))) - 1
    return np.interp(at, np.arange(len(x)), x, right=0)


def open_chord(inst, midi, seed, **k):
    """A power chord left to ring: it blooms, then slowly thins out."""
    secs = 2.0
    t = ts(secs)
    x = amp(chord(inst, midi, secs, seed), **k)
    x = x * (0.82 + 0.18 * np.exp(-t / 0.05)) * np.exp(-t / 3.2)
    pick = hp(rng(seed).normal(size=len(t)), 2500) * np.exp(-t / 0.006) * 0.1
    return fade(norm(x) + pick, 0.001, 0.35)


def mute(inst, midi, seed, **k):
    """The same chord under the heel of the hand: a short chug."""
    secs = 0.3
    t = ts(secs)
    dry = chord(inst, midi, secs, seed)
    if inst != r_.MUTED_GUITAR:
        dry = norm(dry * np.exp(-t / 0.12))
    x = norm(amp(dry, **k)) * np.exp(-t / 0.11)
    thump = np.sin(TAU * np.cumsum(88 + 40 * np.exp(-t / 0.012)) / SR) * np.exp(-t / 0.05) * 0.1
    tick = bp(rng(seed + 3).normal(size=len(t)), 1800, 5200) * np.exp(-t / 0.004) * 0.25
    return fade(x + thump + tick, 0.0008, 0.06)


# Two guitarists: another guitar, another amp, and never the same stroke at the same time.
ONE = dict(gain=14, tight=100, push=5, second=2.8)
TWO = dict(gain=14, tight=130, push=6, second=2.8)
for i, m in enumerate((33, 37, 41, 45, 49)):
    note(f'gtr{m}', m)(lambda m=m, i=i: open_chord(r_.STEEL_GUITAR, m, 20 + i, **ONE))
    note(f'gtrB{m}', m)(lambda m=m, i=i: open_chord(r_.CLEAN_GUITAR, m, 30 + i, **TWO))
    note(f'mute{m}', m)(lambda m=m, i=i: mute(r_.MUTED_GUITAR, m, 40 + i, **ONE))
    note(f'muteB{m}', m)(lambda m=m, i=i: mute(r_.CLEAN_GUITAR, m, 50 + i, **ONE))
    note(f'muteC{m}', m)(lambda m=m, i=i: mute(r_.MUTED_GUITAR, m, 60 + i, **TWO))


def solo(midi, seed):
    """A singing lead: one string, fully driven, with a vibrato that sets in once the note stands."""
    secs = 2.2
    t = ts(secs)
    x = real(r_.CLEAN_GUITAR, midi, secs)[:len(t)]
    x = bend(x, -90 * np.exp(-t / 0.018) + 24 * np.clip((t - 0.28) / 0.35, 0, 1) * np.sin(TAU * 5.6 * t))
    # Held up by feedback: a string on its own dies long before the note is over.
    x = x / np.maximum(0.04, np.sqrt(lp(x * x, 6, 1).clip(0))) * 0.35
    x = amp(norm(x), 9, tight=220, push=8, second=2.6, bias=0.2)
    x = lp(x, 5600) * (0.86 + 0.14 * np.exp(-t / 0.04))
    pick = hp(rng(seed).normal(size=len(t)), 2200) * np.exp(-t / 0.005) * 0.1
    return fade(norm(hall(norm(x) + pick, 1.5, 0.16, seed)[:len(t)]), 0.002, 0.3)


for i, m in enumerate((63, 69, 75, 81)):
    note(f'solo{m}', m)(lambda m=m, i=i: solo(m, 60 + i))


def twang(midi, seed):
    """A clean guitar through an old spring reverb and a slow tremolo."""
    secs = 1.8
    t = ts(secs)
    x = norm(real(r_.CLEAN_GUITAR, midi, secs)[:len(t)]) + 0.35 * norm(real(r_.STEEL_GUITAR, midi, secs)[:len(t)])
    x = np.tanh(peak(peak(hp(norm(x), 90), 2600, 7, 0.8), 420, -2, 0.8) * 1.5)
    x = lp(x, 6500) * (1 - 0.2 * (0.5 - 0.5 * np.cos(TAU * 5.1 * t)) * np.clip(t / 0.25, 0, 1))
    # The spring: a few late, chirping echoes.
    n = int(0.9 * SR)
    r = rng(seed)
    u = np.arange(n) / SR
    ir = np.zeros(n)
    for k in range(1, 9):
        at = int((0.034 * k + r.uniform(0, 0.004)) * SR)
        c = np.arange(int(0.03 * SR)) / SR
        chirp = np.sin(TAU * (700 * c + 0.5 * (3600 - 700) / 0.03 * c * c)) * np.exp(-c / 0.012)
        ir[at:at + len(chirp)] += chirp[:n - at] * 0.75 ** k * (-1) ** k
    ir += r.normal(size=n) * np.exp(-u / 0.16) * 0.012
    wet = bp(fftconvolve(x, ir)[:len(x)], 300, 3800)
    return fade(norm(norm(x) + 0.22 * norm(wet)), 0.001, 0.3)


for i, m in enumerate((47, 54, 61, 68, 76)):
    note(f'twang{m}', m)(lambda m=m, i=i: twang(m, 80 + i))


# ---------------------------------------------------------------- basses

def bass(midi, seed):
    """A picked bass: a clean low end, and a driven growl on top that a phone can play."""
    secs = 0.9
    t = ts(secs)
    x = norm(real(r_.PICKED_BASS, midi, secs)[:len(t)])
    low = lp(x, 260, 2)
    growl = hp(amp(x, 3, tight=60, push=2, second=1.6), 250)
    pick = bp(rng(seed).normal(size=len(t)), 1500, 4500) * np.exp(-t / 0.004) * 0.12
    y = norm(low) * 0.6 + norm(growl) * 0.8 * np.exp(-t / 0.5) + pick
    return fade(norm(peak(hp(np.tanh(y * 1.3), 36), 46, -4, 0.9)), 0.001, 0.12)


for i, m in enumerate((22, 27, 32, 37)):
    note(f'bass{m}', m)(lambda m=m, i=i: bass(m, 100 + i))


def reese(midi, seed):
    """A synth bass: detuned saws through a filter that snaps shut."""
    secs = 0.5
    t = ts(secs)
    x = saws(midi, secs, 4, seed, spread=16, vib=(5, 0), top=6000)
    f0 = hz(midi)
    out = np.zeros(len(t))
    # The filter sweep in small steps, crossfaded.
    n = 12
    edges = np.linspace(0, len(t), n + 1).astype(int)
    cuts = 260 + 3400 * np.exp(-np.linspace(0, secs, n) / 0.07)
    w = int(0.012 * SR)
    for k in range(n):
        a, b = edges[k], edges[k + 1]
        g = np.zeros(len(t))
        g[a:b] = 1
        g = np.convolve(g, np.ones(w) / w, 'same')
        out += peak(lp(x, cuts[k], 3), cuts[k] * 0.85, 9, 2.5) * g
    out = hp(np.tanh(norm(out) * 2.6) + 0.3 * np.sin(TAU * f0 * t), 36)
    return fade(norm(out) * np.exp(-t / 0.42), 0.002, 0.08)


for i, m in enumerate((24, 29, 35)):
    note(f'reese{m}', m)(lambda m=m, i=i: reese(m, 120 + i))


def pluck(midi, seed):
    """A short synth note for fast runs."""
    secs = 0.42
    t = ts(secs)
    x = saws(midi, secs, 3, seed, spread=14, vib=(5, 0), top=12000)
    sq = np.sign(np.sin(TAU * hz(midi) * t)) * 0.35
    x = norm(x) + lp(sq, 7000)
    y = lp(x, 1400, 2) * np.exp(-t / 0.13) + hp(lp(x, 6500, 2), 1400) * np.exp(-t / 0.045) * 1.3
    return fade(norm(hall(y, 0.9, 0.18, seed)[:len(t)]), 0.001, 0.1)


for i, m in enumerate((61, 68, 75, 82)):
    note(f'pluck{m}', m)(lambda m=m, i=i: pluck(m, 130 + i))


# ---------------------------------------------------------------- drums

def kick(seed, up):
    secs = 0.3
    t = ts(secs)
    # Kept short, so that it can be quick, with a beater that a phone can play.
    x = norm(bend(real(r_.KIT, r_.KICK, secs, 120)[:len(t)], up)) * np.exp(-t / 0.11)
    beater = bp(rng(seed).normal(size=len(t)), 2000, 7500) * np.exp(-t / 0.005) + modes(secs, [(2700, 0.5, 0.03), (3900, 0.4, 0.022), (5200, 0.2, 0.016)], seed + 1)
    x = np.tanh((x + sweep(680, 150, 0.012, secs, 0.03) * 0.3 + beater * 0.6) * 1.6)
    return fade(norm(peak(peak(hp(x, 38), 330, -4, 0.8), 3600, 4, 0.8)), 0.0005, 0.08)


note('kick')(lambda: kick(1, 0))
note('kickB')(lambda: kick(5, -25))


def stroke(seed, up, bright):
    """One hit of the snare drum."""
    secs = 0.5
    t = ts(secs)
    x = norm(bend(real(r_.KIT, r_.SNARE, secs, 120)[:len(t)], up))
    crack = hp(rng(seed).normal(size=len(t)), 3000) * np.exp(-t / 0.0022)
    x = np.tanh((x + crack * 0.25) * 1.8)
    return fade(norm(peak(hall(x, 0.5, 0.3, seed + 3, dark=6000)[:len(t)], 4200, bright, 0.8)), 0.0005, 0.12)


note('snare')(lambda: stroke(3, 0, 2.5))
note('snareB')(lambda: stroke(4, -45, 1))
note('snareC')(lambda: stroke(5, 30, 3.5))


@note('clap')
def clap():
    """The big back beat of the slow songs: a snare and hands, a plate and a hall."""
    secs = 0.9
    t = ts(secs)
    x = norm(real(r_.KIT, r_.SNARE, secs, 127)[:len(t)]) + 0.7 * norm(real(r_.KIT, r_.CLAP, secs, 120)[:len(t)])
    x = np.tanh(x * 1.5) + modes(secs, [(612, 0.2, 0.3), (1480, 0.16, 0.22), (2230, 0.1, 0.2)], 8) * 0.6
    return fade(norm(hall(x, 1.3, 0.5, 9)[:len(t)]), 0.0005, 0.3)


def struck(name, key, secs, low, out, up=0, tilt=0, short=9):
    """A cymbal of the kit as it is. `up`, `tilt`, `short`: another spot on it, in cents, dB and seconds."""
    def f():
        x = bend(real(r_.KIT, key, secs, 118)[:int(secs * SR)], up)
        return fade(norm(hp(peak(x, 7500, tilt, 0.6), low) * np.exp(-ts(secs) / short)), 0.0005, out)
    note(name)(f)


struck('hat', r_.HAT, 0.16, 500, 0.06)
struck('hatB', r_.HAT, 0.16, 700, 0.06, 60, -3, 0.08)
struck('hatC', r_.HAT, 0.16, 400, 0.06, -70, 2, 0.12)
struck('open', r_.OPEN_HAT, 0.42, 420, 0.16)
struck('crash', r_.CRASH, 2.0, 260, 0.8)
struck('crashB', r_.CRASH2, 2.0, 260, 0.8)
struck('ride', r_.RIDE, 0.7, 260, 0.3)
struck('rideB', r_.RIDE, 0.7, 320, 0.3, 25, -3, 0.5)

for name, key, f in (('tom1', 48, 148), ('tom2', 45, 108), ('tom3', 41, 76)):
    @note(name)
    def tom(key=key, f=f):
        secs = 0.6
        t = ts(secs)
        x = norm(real(r_.KIT, key, secs, 122)[:len(t)])
        # What a phone can play of it: the stick, and the skin right after.
        stick = bp(rng(int(f)).normal(size=len(t)), 900, 5200) * np.exp(-t / 0.008)
        skin = modes(secs, [(f * 4.6, 0.3, 0.09), (f * 6.1, 0.22, 0.07), (f * 8.3, 0.14, 0.05)], int(f) + 1)
        x = hall(np.tanh((x + stick * 0.35 + skin * 0.8) * 1.6), 0.7, 0.3, int(f))[:len(t)]
        return fade(norm(peak(hp(x, 45), 3200, 4, 0.7)), 0.0005, 0.15)


@note('taiko')
def taiko():
    secs = 1.5
    t = ts(secs)
    x = norm(real(r_.TAIKO, 48, secs, 122)[:len(t)]) + 0.8 * norm(real(r_.BIG_DRUM, 48, secs, 122)[:len(t)]) + 0.5 * sweep(210, 101, 0.02, secs, 0.12)
    skin = bp(rng(22).normal(size=len(t)), 260, 2600) * np.exp(-t / 0.014)
    return fade(norm(hall(np.tanh((norm(x) + skin * 0.4) * 1.6), 1.9, 0.42, 23)[:len(t)]), 0.0008, 0.5)


def plate(secs, seed, n, f0, f1, d0, d1):
    """A thin plate rings in many places at once, the high ones shortest."""
    r = rng(seed)
    f = np.exp(r.uniform(np.log(f0), np.log(f1), n))
    t = ts(secs)
    out = np.zeros(len(t))
    for q in f:
        k = np.log(q / f0) / np.log(f1 / f0)
        out += np.sin(TAU * q * t + r.uniform(0, TAU)) * np.exp(-t / (d0 + (d1 - d0) * k)) * r.uniform(0.3, 1) * (0.5 + k)
    return out / np.sqrt(n)


@note('pipe')
def pipe():
    """Somebody hits a pipe with a wrench."""
    secs = 0.55
    t = ts(secs)
    x = modes(secs, [(437, 0.5, 0.5), (1141, 0.9, 0.42), (2210, 0.8, 0.34), (3547, 0.5, 0.24), (5180, 0.35, 0.14), (7010, 0.2, 0.1)], 24)
    x += bp(rng(25).normal(size=len(t)), 1500, 8000) * np.exp(-t / 0.003) * 1.6
    return fade(norm(hall(np.tanh(x * 1.2), 0.9, 0.28, 26)[:len(t)]), 0.0004, 0.15)


@note('anvil')
def anvil():
    """And a steel door with a hammer."""
    secs = 0.9
    t = ts(secs)
    x = plate(secs, 27, 46, 170, 6200, 0.26, 0.09) + modes(secs, [(212, 0.7, 0.8), (367, 0.5, 0.6), (893, 0.4, 0.45)], 28) * 0.5
    x = norm(x) + bp(rng(29).normal(size=len(t)), 500, 6000) * np.exp(-t / 0.005) * 0.8
    return fade(norm(hall(np.tanh(x * 1.8), 1.2, 0.35, 30)[:len(t)]), 0.0005, 0.25)


def shake(seed, late, dark):
    """Sand in a tube: forth, and a little softer back."""
    t = ts(0.11)
    return fade(norm(bp(rng(seed).normal(size=len(t)), 4800 - dark, 12500 - dark) * np.clip(t / late, 0, 1) ** 2 * np.exp(-np.clip(t - late - 0.008, 0, None) / 0.016)), 0.002, 0.02)


note('shaker')(lambda: shake(31, 0.022, 0))
note('shakerB')(lambda: shake(32, 0.03, 900))


# ---------------------------------------------------------------- moments

@note('riser')
def riser():
    """Two seconds of something coming, then nothing: the bar that follows has to answer it."""
    secs = 2.0
    t = ts(secs)
    k = t / secs
    r = rng(33)
    n = r.normal(size=len(t))
    x = np.zeros(len(t))
    for f0, f1, c in [(300, 900, 0.1), (900, 2400, 0.4), (2400, 6000, 0.7), (6000, 13000, 0.95)]:
        x += norm(bp(n, f0, f1)) * np.exp(-((k - c) / 0.28) ** 2)
    f = 110 * 2 ** (k * 2)
    s = sum(np.sin(TAU * np.cumsum(f * m * d) / SR) / m for m in range(1, 9) for d in (0.996, 1.004))
    x = norm(x) + norm(s) * 0.45 * k
    trem = 1 - 0.5 * k * (0.5 - 0.5 * np.cos(TAU * np.cumsum(4 + 14 * k) / SR))
    return fade(norm(x * trem * (0.05 + 0.95 * k ** 2.2)), 0.05, 0.012)


@note('braam', 38)
def braam():
    """The horn of something far too big: all the low brass there is, and an engine under it."""
    secs = 2.8
    t = ts(secs)
    brass = sum(g * norm(real(i, k, secs, 127)[:len(t)]) for i, k, g in [
        (r_.TUBA, 26, 0.8), (r_.TROMBONE, 38, 1), (r_.TROMBONE, 45, 0.6), (r_.HORNS, 38, 0.8), (r_.BRASS, 50, 0.5)])
    engine = saws(26, secs, 6, 35, spread=14, vib=(4, 3), top=3000) + saws(38, secs, 8, 36, spread=16, vib=(4.4, 5), top=5000)
    swell = np.clip(t / 0.07, 0, 1) * np.exp(-np.clip(t - 0.35, 0, None) / 0.85)
    y = np.tanh((norm(brass) + norm(lp(engine, 420, 3)) * 0.6 + norm(lp(engine, 2600, 2)) * swell ** 1.5 * 0.3) * 2.2) * swell
    y = peak(y, 520, 3, 0.8)
    return fade(norm(hall(y, 2.0, 0.34, 38)[:len(t)]), 0.004, 0.7)


# ---------------------------------------------------------------- strings, voices, organ

def front(midi, high, low):
    """Who sits in front of the section and is heard on their own: [(instrument, how loud, cents off, seconds late)]."""
    viola = (r_.VIOLA, low, -5, 0.02)
    return [(r_.CELLO, low, 3, 0.012), viola] if midi < 60 else [(r_.VIOLIN, high, 3, 0.01), viola] if midi < 72 else [(r_.VIOLIN, high * 1.3, 3, 0.01)]


def together(players, midi, secs, vel, way=lambda x: x):
    """Several of them on one note."""
    n = int(secs * SR)
    x = np.zeros(n)
    for inst, g, cents, late in players:
        d = int(late * SR)
        y = norm(way(bend(real(inst, midi, secs, vel), cents)))[:n - d]
        x[d:d + len(y)] += g * y
    return x


def ensemble(midi, seed):
    """Strings, bowed long."""
    secs = 3.4
    n = int(secs * SR)
    x = together([(r_.STRINGS, 1, -3, 0), *front(midi, 0.6, 0.6)], midi, secs, 112)
    x = norm(peak(hp(x, 110), 3000, 3, 0.8)) * adsr(n, 0.16, 0.7)
    return fade(norm(hall(x, 2.2, 0.32, seed)[:n]), 0.01, 0.5)


for i, m in enumerate((57, 64, 71, 78)):
    note(f'str{m}', m)(lambda m=m, i=i: ensemble(m, 140 + i))


def bite(x):
    """Cuts off the slow start of a bowed note."""
    e = np.sqrt(np.convolve(x * x, np.ones(400) / 400, 'same'))
    return x[np.argmax(e > e.max() * 0.4):]


def spiccato(midi, seed, up, bright):
    """The same players, bouncing the bow: short and hard."""
    secs = 0.5
    t = ts(secs)
    x = together([(r_.STRINGS, 1, up, 0), *((who, g, c + up, late / 3) for who, g, c, late in front(midi, 1, 0.6))], midi, secs, 125, bite)
    bow = bp(rng(seed).normal(size=len(t)), 1800, 8000) * np.exp(-t / 0.012) * 0.2
    x = (norm(peak(hp(x, 120), 2800, bright, 0.8)) + bow) * np.clip(t / 0.005, 0, 1) * np.exp(-t / 0.13)
    return fade(norm(hall(x, 1.3, 0.34, seed)[:len(t)]), 0.001, 0.2)


# The bow goes down, and up again.
for i, m in enumerate((60, 66, 73)):
    note(f'spic{m}', m)(lambda m=m, i=i: spiccato(m, 150 + i, 0, 5))
    note(f'spicB{m}', m)(lambda m=m, i=i: spiccato(m, 155 + i, -6, 4))


def choir(midi, seed):
    """Men and women on an "aah" in a stone hall."""
    secs = 3.4
    n = int(secs * SR)
    x = norm(real(r_.CHOIR, midi, secs, 118)[:n]) + 0.45 * norm(bend(real(r_.CHOIR, midi - 1, secs, 118)[:n], 105)) + 0.25 * norm(real(r_.OOHS, midi, secs, 110)[:n])
    x = norm(peak(hp(x, 110), 2800, 4, 0.8)) * adsr(n, 0.14, 0.8)
    return fade(norm(hall(x, 2.8, 0.42, seed)[:n]), 0.01, 0.5)


for i, m in enumerate((55, 62, 69)):
    note(f'choir{m}', m)(lambda m=m, i=i: choir(m, 160 + i))


def organ(midi, seed):
    """Pipes in a church nobody goes to any more."""
    secs = 3.0
    t = ts(secs)
    r = rng(seed)
    x = np.zeros(len(t))
    trem = 1 + 0.0016 * np.sin(TAU * 5.2 * t)
    for ratio, g in [(0.5, 0.55), (1, 1), (1.5, 0.35), (2, 0.8), (3, 0.38), (4, 0.42), (6, 0.18), (8, 0.2)]:
        for d in (-1.6, 1.9):
            f = hz(midi) * ratio * 2 ** ((d + r.normal(0, 0.7)) / 1200)
            ph = TAU * np.cumsum(f * trem) / SR + r.uniform(0, TAU)
            on = np.clip(t / (0.018 + 0.03 / ratio), 0, 1)
            for k, h in ((1, 1), (2, 0.22), (3, 0.12)):
                if f * k < 9000:
                    x += np.sin(k * ph) * g * h * on
    chiff = bp(r.normal(size=len(t)), hz(midi) * 2, hz(midi) * 7) * np.exp(-t / 0.03)
    x = (norm(x) + norm(chiff) * 0.08) * adsr(len(t), 0.004, 0.25)
    return fade(norm(hall(x, 2.6, 0.4, seed)[:len(t)]), 0.004, 0.4)


for i, m in enumerate((57, 63)):
    note(f'organ{m}', m)(lambda m=m, i=i: organ(m, 170 + i))


def glass(midi, seed):
    """A cold pad: glass rubbed with a wet finger."""
    secs = 3.6
    t = ts(secs)
    r = rng(seed)
    x = np.zeros(len(t))
    for ratio, g in [(1, 1), (2.0, 0.42), (3.01, 0.24), (4.02, 0.2), (5.98, 0.08)]:
        for _ in range(3):
            f = hz(midi) * ratio * 2 ** (r.normal(0, 5) / 1200)
            wob = 1 + 0.35 * np.sin(TAU * r.uniform(0.3, 1.1) * t + r.uniform(0, TAU))
            x += np.sin(TAU * f * t + r.uniform(0, TAU)) * g * wob
    air = bp(r.normal(size=len(t)), hz(midi) * 3, hz(midi) * 9) * 0.05
    x = norm(x + air * np.max(np.abs(x))) * adsr(len(t), 0.7, 1.2)
    return fade(norm(hall(x, 2.6, 0.4, seed)[:len(t)]), 0.01, 0.5)


for i, m in enumerate((60, 71)):
    note(f'glass{m}', m)(lambda m=m, i=i: glass(m, 180 + i))


# ---------------------------------------------------------------- keys and bells

def piano(midi, seed):
    """A grand piano in an empty room."""
    secs = 2.8
    n = int(secs * SR)
    x = norm(real(r_.PIANO, midi, secs, 100)[:n])
    return fade(norm(hall(peak(x, 2400, 3, 0.7), 2.0, 0.26, seed)[:n]), 0.001, 0.7)


for i, m in enumerate((62, 69, 76)):
    note(f'piano{m}', m)(lambda m=m, i=i: piano(m, 190 + i))


@note('bell', 60)
def bell():
    """The church bell, heard from the graves."""
    secs = 3.6
    n = int(secs * SR)
    x = norm(real(r_.CHURCH_BELL, 60, secs, 122)[:n]) + modes(secs, [(hz(48) * d, 0.3, 5) for d in (0.9993, 1.0008)], 200)
    return fade(norm(hall(x, 2.4, 0.32, 202)[:n]), 0.0008, 0.9)


for i, m in enumerate((70, 80, 89)):
    @note(f'ice{m}', m)
    def ice(m=m, i=i):
        """A small bell of ice."""
        secs = 1.6
        f = hz(m)
        x = modes(secs, [(f * k, g, s) for k, g, s in [(1, 1, 1.9), (2.0, 0.18, 1.2), (2.756, 0.4, 0.8), (5.404, 0.22, 0.4), (8.933, 0.1, 0.2)]], 210 + i)
        t = ts(secs)
        x = norm(x) + hp(rng(212 + i).normal(size=len(t)), 5000) * np.exp(-t / 0.002) * 0.15
        return fade(norm(hall(x, 2.0, 0.34, 214 + i)[:len(t)]), 0.0005, 0.5)


# ---------------------------------------------------------------- pack

def loud(x):
    """How loud the loudest tenth of a second is to an ear, in dB: high notes count more than low ones."""
    y = hp(x, 38) + 0.585 * hp(x, 1500, 1)
    n = int(0.1 * SR)
    c = np.cumsum(np.r_[0, y * y, np.zeros(n)])
    return 10 * np.log10(np.max(c[n:] - c[:-n]) / n)


def even(sounds):
    """The notes of an instrument all as loud as each other, so that a run of them sounds like one hand."""
    whose = {n: re.sub(r'[BC]?\d*$', '', n) if BANK[n][1] or n[-1] in 'BC' or n + 'B' in BANK else n for n in sounds}
    for inst in dict.fromkeys(whose.values()):
        names = [n for n in sounds if whose[n] == inst]
        levels = [loud(sounds[n]) for n in names]
        to = min(max(levels) - 1, min(levels) + 4)
        for n, was in zip(names, levels):
            x = sounds[n] * 10 ** ((to - was) / 20)
            sounds[n] = x if np.max(np.abs(x)) < 0.95 else np.tanh(x)


GAP = 0.05
#: A click to find the start by: every browser adds a different bit of silence in front of an mp3.
CLICK = 0.1


def pack(sounds):
    out = [np.zeros(int(CLICK * SR)), np.array([0.95, -0.95, 0.95, -0.95]), np.zeros(int(0.3 * SR) - 4)]
    at = CLICK + 0.3
    table = []
    for name, x in sounds.items():
        table.append((name, round(at - CLICK, 5), round(len(x) / SR, 3), BANK[name][1]))
        out += [x * 0.86, np.zeros(int(GAP * SR))]
        at += len(x) / SR + int(GAP * SR) / SR
    y = np.concatenate(out + [np.zeros(int(0.1 * SR))])
    os.makedirs(f'{ROOT}/src/assets/music', exist_ok=True)
    wav = '/tmp/band.wav'
    wavfile.write(wav, SR, (y * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-q:a', '4', '-ac', '1', f'{ROOT}/src/assets/music/band.mp3'], check=True)
    rows = '\n'.join(f"  {n}: [{a}, {d}{'' if m is None else f', {m}'}]," for n, a, d, m in table)
    os.makedirs(f'{ROOT}/src/music', exist_ok=True)
    with open(f'{ROOT}/src/music/bank.ts', 'w') as f:
        f.write('// Made by art/music/band.py. Where each note lies in band.mp3, counted from its opening click:\n'
                '// [start, length, key it was played in], all in seconds and MIDI numbers.\n'
                f'export const BANK: Record<string, [number, number, number?]> = {{\n{rows}\n}};\n')
    print(f'{len(table)} sounds, {len(y) / SR:.1f} s, {os.path.getsize(f"{ROOT}/src/assets/music/band.mp3") / 1024:.0f} KB')


if __name__ == '__main__':
    out, only = sys.argv[1], sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    made = {}
    for name, (f, _) in BANK.items():
        if only and not any(name.startswith(o) for o in only):
            continue
        x = f()
        assert np.isfinite(x).all(), name
        made[name] = x
    even(made)
    for name, x in made.items():
        wavfile.write(f'{out}/{name}.wav', SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    if not only:
        pack(made)
