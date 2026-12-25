"""Builds the recorded sounds of the game: python kit.py OUT [name ...]

Shots, blasts, voices, gore and metal, each layered from a few recordings (sources.py) and pressed together so that a
phone's speaker can play them. Writes src/assets/sfx/kit.mp3 and src/sfx/bank.ts; with names it only writes those sounds
as wav files to listen to.
"""
import os
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

from sources import SR, begin, cc0, doom, fluid
from dsp import hall, hp, lp, modes, norm, rng
from dsp import fade as _fade

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')


# ---------------------------------------------------------------- tools

def secs(x):
    return len(x) / SR


def fade(x, a=0.002, b=0.02):
    return _fade(x, min(a, secs(x) * 0.3), min(b, secs(x) * 0.6))


def fast(x, r):
    """Played r times as fast, which makes it higher too."""
    return np.interp(np.arange(int(len(x) / r)) * r, np.arange(len(x)), x)


def bend(x, points):
    """Played faster and slower on the way: [(share of the way, speed), ...]."""
    v = np.interp(np.linspace(0, 1, len(x)), [p[0] for p in points], [p[1] for p in points])
    at = np.cumsum(np.r_[0, 1 / v])[:-1]
    return np.interp(np.interp(np.arange(int(at[-1])), at, np.arange(len(x))), np.arange(len(x)), x)


def mix(*layers):
    """[(sound, level, seconds until it starts), ...], every sound brought to the same peak first."""
    out = np.zeros(max(int(at * SR) + len(x) for x, _, at in layers))
    for x, g, at in layers:
        i = int(at * SR)
        out[i:i + len(x)] += norm(x, 1) * g
    return out


def press(x, k):
    """Driven into a soft ceiling: denser and louder without clipping."""
    return resample_poly(np.tanh(k * resample_poly(norm(x, 1), 4, 1)) / np.tanh(k), 1, 4)


def cast(k, *layers):
    return press(mix(*layers), k)


def fall(x, points, win=0.03):
    """Gives a sound this loudness over time: [(second, dB), ...]."""
    w = int(win * SR)
    h = np.hanning(w) / np.hanning(w).sum()
    e = np.sqrt(np.convolve(np.pad(x ** 2, (w // 2, w - w // 2 - 1), 'edge'), h, 'valid')) + 1e-3 * np.abs(x).max()
    return x / e * 10 ** (np.interp(np.arange(len(x)) / SR, [p[0] for p in points], [p[1] for p in points]) / 20)


def shiver(x, f0, f1):
    """Cut into pulses, f0 of them a second at first and f1 at the end: a throat that clicks."""
    ph = np.cumsum(np.linspace(f0, f1, len(x))) / SR
    return x * (0.1 + 0.9 * np.abs(np.sin(np.pi * ph)) ** 2.5)


def air(x, level=0.1):
    """Adds the highs that an old recording has lost: hiss that follows the sound."""
    w = int(0.003 * SR)
    e = np.convolve(np.abs(x), np.ones(w) / w, 'same')
    return x + hp(rng(9).normal(size=len(x)), 4500) * e * level


def first(x, s):
    return x[:int(s * SR)]


def shots(name, gap):
    """The single shots of a recording that has several."""
    x = cc0(name)
    w = int(0.002 * SR)
    e = np.convolve(np.abs(x), np.ones(w) / w, 'same')
    out, i = [], 0
    while i < len(e):
        if e[i] > 0.25 * e.max():
            out.append(max(0, i - int(0.004 * SR)))
            i += int(gap * SR)
        else:
            i += 1
    return [x[a:b] for a, b in zip(out, out[1:] + [len(x)])]


#: A pistol out of doors, three single shots with everything that comes back from around it.
FIELD = [begin(x) for x in shots('gunshot-1', 0.15)[:3]]
#: Small guns up close: hardly more than the crack.
CRACK = [begin(x) for x in shots('gunshot-2', 0.15)[:5] + shots('gunshot-3', 0.15)[:2]]
#: A heavy machine gun, round by round.
BELT = [fade(first(x, 0.1), 0.0003, 0.02) for x in shots('turret-1', 0.09)[:15]]
#: A big gun with a long boom.
BIG = fluid('Gun')
THUNDER = lp(first(fluid('Thunder(L)')[:200000] + fluid('Thunder(R)')[:200000], 2.4), 700)


SOUNDS = {}


def sound(name, takes=1):
    """Marks a recipe. With several takes it is called with 0, 1, 2 ... and has to make a different one each time."""
    def mark(f):
        for i in range(takes):
            SOUNDS[name + ('BCDEFG'[i - 1] if i else '')] = (lambda i=i: f(i)) if takes > 1 else f
        return f
    return mark


# ---------------------------------------------------------------- guns
# What makes a shot a shot is the crack and the way it dies away out of doors. So nothing here is cut short, and no low
# note is put under it: that turns a gun into a drum.

@sound('pistol', 3)
def pistol(i):
    return fade(first(cast(1.6, (fast(FIELD[1 + i % 2], (1.15, 1.12, 1.1)[i]), 1, 0), (CRACK[(5, 1, 6)[i]], 0.35, 0)), 0.32), 0.0002, 0.1)


@sound('smg', 4)
def smg(i):
    return fade(first(cast(2.2, (hp(fast(FIELD[1 + i % 2], 1.4 + 0.05 * (i % 3)), 200), 0.9, 0), (fast(BELT[3 + i * 3], 1.3), 0.6, 0)), 0.22), 0.0002, 0.08)


@sound('rifle', 4)
def rifle(i):
    return fade(first(cast(2.2, (fast(FIELD[1 + i % 2], 0.95 + 0.03 * i), 1, 0), (fast(BIG, 1.2), 0.35, 0)), 0.42), 0.0002, 0.2)


@sound('minigun', 6)
def minigun(i):
    return fade(first(cast(2.2, (fast(BELT[1 + i * 2], 0.95), 1, 0), (fast(FIELD[i % 3], 1.05), 0.5, 0)), 0.13), 0.0002, 0.05)


@sound('shotgun', 2)
def shotgun(i):
    return fade(first(cast(1.4, (fast(FIELD[i], 0.85), 1.4, 0), (fast(BIG, 1.05 + 0.05 * i), 0.3, 0)), 1.1), 0.0002, 0.35)


@sound('autoshotgun', 3)
def autoshotgun(i):
    return fade(first(air(cast(2, (fast(BIG, 1.05 - 0.04 * i), 0.8, 0), (fast(FIELD[i], 0.95), 1.2, 0)), 0.14), 0.6), 0.0002, 0.3)


@sound('sniper')
def sniper():
    return fade(first(air(cast(1.4, (fast(FIELD[2], 0.75), 1.4, 0), (fast(BIG, 1.05), 0.6, 0)), 0.08), 1.5), 0.0002, 0.6)


@sound('thunk', 2)
def thunk(i):
    """A grenade leaves its tube."""
    x = first(fast(doom('rlaunc'), 1.2 - 0.15 * i), 0.4)
    x = x * np.exp(-np.arange(len(x)) / (0.07 * SR))
    return fade(cast(2, (x, 1, 0), (first(fast(cc0('impactPlate_heavy_004'), 0.8), 0.3), 0.7, 0), (first(fast(FIELD[2], 0.8), 0.1), 0.4, 0)), 0.0003, 0.12)


@sound('rocket')
def rocket():
    n = int(1.2 * SR)
    burn = np.pad(fast(cc0('thrusterFire_001'), 1.6), (0, n))[:n]
    hiss = first(fast(cc0('spray-2'), 0.9), 1.2)
    return fade(first(cast(1.8, (doom('rlaunc'), 1, 0), (FIELD[2], 0.5, 0), (fall(burn, [(0, -30), (0.08, -6), (0.3, -3), (1.2, -40)]), 0.5, 0),
                           (fall(hiss, [(0, -20), (0.1, -8), (0.5, -14), (1.2, -50)]), 0.4, 0)), 1.2), 0.0003, 0.3)


@sound('bow', 3)
def bow(i):
    """A string that cracks like a whip, and the bolt is gone."""
    snap, level, gone, speed, much, dies, k = [(1.1, 1.2, 'whoosh-5', 0.8, 1, 0.1, 2.2), (1.1, 0.8, 'whoosh-2', 2.4, 0.3, 0.05, 2.2), (1.4, 0.4, 'whip-1', 1.2, 0.6, 0.18, 1.3)][i]
    w = first(fast(cc0(gone), speed), 0.35)
    w = w * np.exp(-np.arange(len(w)) / (dies * SR))
    return fade(first(cast(k, (first(fast(cc0('whip-1'), snap), 0.25), level, 0), (w, much, 0.04)), 0.4), 0.0003, 0.12)


# ---------------------------------------------------------------- blasts

def debris(length, seed, n=26, lo=0.25):
    """Bits of wall and glass that come down again."""
    r = rng(seed)
    out = np.zeros(int(length * SR))
    src = [cc0(k) for k in ('ground_slam-2', 'ground_slam-5', 'twig_snap-1', 'twig_snap-2', 'ground_slam-4')]
    for _ in range(n):
        t = lo + (length - lo - 0.12) * r.beta(1.2, 2.6)
        s = src[r.integers(len(src))]
        m = int(r.uniform(0.03, 0.09) * SR)
        a = r.integers(0, max(1, len(s) - m))
        b = fade(fast(s[a:a + m], r.uniform(0.7, 1.6)), 0.001, 0.02)
        i = int(t * SR)
        b = b[:len(out) - i]
        out[i:i + len(b)] += b * r.uniform(0.2, 1) * (1 - t / length)
    return out


def blast(length, body, crack, rumble, bits, seed, curve=((0, 2), (0.02, 0), (0.12, -5), (0.3, -11), (0.7, -20), (1.3, -32), (1.9, -60))):
    n = int(length * SR)
    b = fall(np.pad(mix(*body), (0, n))[:n], curve)
    low = first(THUNDER, length)
    low = low * 10 ** (-3 * np.arange(len(low)) / SR / 2.2)
    x = cast(1.8, (b, 1, 0), (crack, 0.9, 0), (low, rumble, 0.04), (debris(length - 0.1, seed), bits, 0))
    return fade(first(air(x, 0.12), length), 0.0002, length * 0.3)


@sound('boom', 3)
def boom(i):
    if i == 0:
        return blast(1.7, [(fast(BIG, 0.5), 1, 0), (fast(fluid('Explosion'), 0.8), 0.6, 0)], FIELD[2], 0.25, 0.3, 3)
    if i == 1:
        return blast(1.7, [(fast(fluid('Explosion'), 0.65), 1, 0), (fast(BIG, 0.62), 0.6, 0)], fast(FIELD[1], 0.9), 0.3, 0.3, 7)
    return blast(1.7, [(fast(doom('rlaunc'), 0.8), 1, 0), (fast(BIG, 0.5), 0.7, 0), (fast(fluid('Explosion'), 0.7), 0.5, 0)], FIELD[0], 0.3, 0.35, 11)


@sound('nuke')
def nuke():
    """The one that clears the screen."""
    x = blast(3.0, [(fast(BIG, 0.38), 1, 0), (fast(fluid('Explosion'), 0.5), 0.9, 0), (fast(doom('barexp'), 0.45), 0.5, 0.02)], FIELD[0], 0.7, 0.4, 13,
              ((0, 2), (0.03, 0), (0.3, -4), (0.8, -9), (1.6, -18), (2.4, -30), (3.0, -60)))
    return x


@sound('slam')
def slam():
    """Something very heavy meets the street."""
    return blast(1.0, [(fast(BIG, 0.42), 1, 0), (fast(cc0('ground_slam-1'), 0.7), 0.9, 0)], fast(cc0('ground_slam-5'), 0.8), 0.4, 0.55, 17,
                 ((0, 0), (0.08, -1), (0.2, -7), (0.5, -18), (0.8, -32), (1, -60)))


# ---------------------------------------------------------------- voices

def voice(length, k, *layers, low=60, room=0.0, end=0.25):
    x = hp(first(cast(k, *layers), length), low)
    if room:
        x = first(hall(x, 1.1, room, 31, 3800), length + 0.35)
    return fade(norm(x), 0.004, end)


RATTLE = hp(fast(doom('vilatk'), 0.62), 900)


@sound('roar', 2)
def roar(i):
    if i == 0:
        return voice(1.7, 1.8, (fast(doom('mansit'), 0.68), 1, 0), (fast(doom('dmact'), 0.8), 0.8, 0.05), (fast(doom('kntdth'), 0.6), 0.45, 0.1), (RATTLE, 0.2, 0.1), room=0.1)
    return voice(1.8, 1.8, (bend(doom('mansit'), [(0, 0.8), (0.4, 0.7), (1, 0.5)]), 1, 0), (fast(doom('cybdth')[:int(0.9 * SR)], 0.7), 0.5, 0.05), (fast(doom('mandth'), 0.6), 0.6, 0.3), (RATTLE, 0.2, 0.2), room=0.1)


@sound('arrive')
def arrive():
    """A boss comes: it breathes in, then the whole street hears it."""
    return voice(2.9, 1.8, (first(fast(doom('cybsit'), 0.75), 1.2), 0.45, 0), (fast(doom('mansit'), 0.55), 1, 0.75), (fast(doom('kntdth'), 0.5), 0.7, 0.85), (fast(doom('dmact'), 0.65), 0.7, 0.8),
                 (RATTLE, 0.25, 0.9), room=0.25, end=0.7)


@sound('howl')
def howl():
    """The pack calls, somewhere behind the houses."""
    return fade(first(norm(fast(cc0('scream-1'), 0.42)), 2.3), 0.03, 0.7)


@sound('screech')
def screech():
    x = bend(fluid('Scream'), [(0, 1), (0.2, 1.3), (0.8, 1.2), (1, 0.8)])
    return voice(1.05, 1.7, (x, 0.6, 0), (fast(doom('dmpain'), 1.9), 0.8, 0), (fast(doom('dmpain'), 1.7), 0.6, 0.3), (fast(doom('vildth'), 1.9), 0.5, 0.05), low=200, end=0.2)


@sound('snarl', 3)
def snarl(i):
    a, ra, b, rb = [('skesit', 0.85, 'bgact', 1.0), ('dmpain', 0.95, 'pepain', 1.0), ('skeact', 1.05, 'bgsit1', 1.1)][i]
    return voice(0.8, 1.6, (first(fast(doom(a), ra), 0.8), 1, 0), (fast(doom(b), rb), 0.6, 0.03), low=90)


@sound('chitter', 4)
def chitter(i):
    """What the swarm says to itself: throats that click."""
    n, r, f0, f1 = [('skedth', 1.8, 18, 30), ('pepain', 1.4, 40, 26), ('spisit', 1.1, 30, 30), ('dmact', 1.8, 22, 38)][i]
    x = shiver(first(fast(doom(n), r), 0.55), f0, f1)
    clicks = fast(cc0('chain-1')[int(0.35 * i * SR):int((0.35 * i + 0.3) * SR)], 0.55 + 0.04 * i)
    return voice(0.55, 1.5, (x, 1, 0), (clicks, 0.12, 0.02), low=160, end=0.2)


@sound('moan', 4)
def moan(i):
    n, r = [('zombie-3', 0.9), ('zombie-5', 0.95), ('zombie-2', 1), ('zombie-4', 0.9)][i]
    return voice(0.8, 1.4, (fast(cc0(n), r), 1, 0), low=90)


# ---------------------------------------------------------------- flesh and shell

SQUISH = [cc0(f'squish-{i}') for i in (1, 3, 4, 5)]
SPLASH = [cc0('splash-2'), cc0('splash-5')]
SHELL = [cc0(k) for k in ('twig_snap-1', 'twig_snap-2', 'ground_slam-5', 'ground_slam-2')]


@sound('bug', 5)
def bug(i):
    """A bug bursts: the shell cracks, the inside comes out, and it squeals."""
    n, r0, r1 = [('pepain', 1.9, 1.2), ('bgdth1', 1.7, 1.1), ('dmpain', 2.1, 1.3), ('mandth', 2.2, 1.5), ('sgtdth', 1.8, 1.1)][i]
    squeal = first(bend(doom(n), [(0, r0), (1, r1)]), 0.26)
    x = cast(1.9, (first(SHELL[i % 4], 0.2), 0.7, 0), (first(hp(SHELL[(i + 1) % 4], 1500), 0.12), 0.5, 0.035), (fast(SQUISH[i % 4], 0.85 + 0.07 * i), 0.75, 0.015),
             (first(fast(SPLASH[i % 2], 1.1 + 0.05 * i), 0.35), 0.45, 0.05), (fade(squeal, 0.004, 0.13), 0.4, 0.01), (cc0(f'impactPunch_medium_00{i}'), 0.5, 0))
    return fade(first(hp(x, 70), 0.45), 0.0003, 0.12)


@sound('splat', 3)
def splat(i):
    guts = doom('slop')[int(0.12 * i * SR):int((0.12 * i + 0.3) * SR)]
    x = cast(1.9, (fast(SQUISH[i], 0.7), 1, 0), (fast(SPLASH[i % 2], 0.85), 0.8, 0.02), (guts, 0.5, 0.02), (first(cc0(f'impactPunch_heavy_00{i}'), 0.3), 0.4, 0))
    return fade(first(hp(x, 60), 0.5), 0.0005, 0.15)


@sound('hit', 4)
def hit(i):
    x = cast(1.8, (first(cc0(f'impactPunch_medium_00{i}'), 0.12), 0.8, 0), (first(fast(SQUISH[i], 1.35), 0.12), 0.8, 0), (first(hp(SHELL[i % 2], 2000), 0.05), 0.35, 0))
    return fade(first(hp(x, 90), 0.14), 0.0003, 0.06)


# ---------------------------------------------------------------- metal and glass

def steel(kind, i):
    return cc0(f'impactMetal_{kind}_00{i % 5}')


@sound('plate', 3)
def plate(i):
    return fade(first(cast(1.7, (cc0(f'impactPlate_light_00{i}'), 1, 0), (fast(steel('medium', i), 0.8), 0.35, 0), (fast(steel('heavy', i), 1.3), 0.2, 0.004)), 0.36), 0.0003, 0.1)


@sound('casing', 3)
def casing(i):
    """Brass on the street: it bounces a few times, never at the same pitch."""
    seed = (32, 42, 48)[i]
    r = rng(seed)
    parts = []
    for k, (at, g) in enumerate(((0, 1), (0.075 + 0.02 * i, 0.6), (0.13 + 0.03 * i, 0.35), (0.165 + 0.035 * i, 0.2))):
        tones = np.array([3150, 4720, 5480, 7350, 9100, 11800]) * r.uniform(0.94, 1.06)
        ring = modes(0.12, [(f, 1 / (1 + j * 0.35), 0.05 + 0.05 * r.random()) for j, f in enumerate(tones)], seed + i * 7 + k)
        parts += [(ring, g, at), (hp(r.normal(size=int(0.004 * SR)), 3500), g * 0.3, at)]
    return fade(norm(mix(*parts)), 0.0002, 0.05)


@sound('glass', 2)
def glass(i):
    x = cast(1.4, (cc0(('ground_slam-4', 'ground_slam-2')[i]), 1, 0), (cc0(('impactGlass_heavy_000', 'impactGlass_medium_001')[i]), 0.4, 0), (hp(debris(0.5, 21 + i, 14, 0.02), 2500), 0.5, 0.05))
    return fade(first(x, 0.5), 0.0003, 0.1)


# ---------------------------------------------------------------- sparks, blades, steam and slime

@sound('arc', 3)
def arc(i):
    """Current jumps the gap: a hard crack, then one with every half wave until it breaks off."""
    r = rng(10 + i)
    n = int(0.3 * SR)
    fire = cc0('campfire-2')
    x, t, k = np.zeros(n), 0.0, 0
    while t < 0.29:
        a, m = r.integers(0, len(fire) // 3), 2 * int(r.uniform(0.002, 0.009) * SR)
        b = fade(fast(fire[a:a + m], 2 * r.uniform(0.8, 1.3)), 0.0001, 0.003)
        at = int(t * SR)
        b = b[:n - at]
        x[at:at + len(b)] += norm(b, 1) * r.uniform(0.25, 1) * np.exp(-t / 0.16)
        t += (r.uniform(0.9, 1.1) if k > 5 else r.uniform(0.1, 0.5)) / 120
        k += 1
    x = hp(x, 1500)
    w = int(0.004 * SR)
    hiss = hp(r.normal(size=n), 3000) * np.convolve(np.abs(x), np.ones(w) / w, 'same')
    return fade(first(cast(2.2, (x, 1, 0), (hp(CRACK[i], 1200), 1, 0), (hiss, 0.35, 0)), 0.3), 0.0002, 0.08)


@sound('saw', 2)
def saw(i):
    """A blade goes on its way, still spinning."""
    x = first(fast(cc0('sawing-1')[int((0.15 + 0.2 * i) * SR):], 1.7), 0.5)
    x = x * np.exp(-np.arange(len(x)) / (0.3 * SR))
    return fade(first(cast(2.2, (x, 1, 0.01), (first(fast(cc0('drawKnife3'), 0.7), 0.4), 0.5, 0)), 0.5), 0.0004, 0.2)


@sound('swish')
def swish():
    """Something large flies past."""
    return fade(first(norm(fluid('Car Crash1')), 0.95), 0.004, 0.3)


@sound('gloop')
def gloop():
    return fade(norm(fluid('bubbles')), 0.001, 0.15)


@sound('steam')
def steam():
    """A valve opens."""
    return fade(first(hp(cast(1.1, (first(fast(cc0('spray-2'), 0.9), 1.2), 1, 0), (first(fast(cc0('whoosh-1'), 0.7), 1.2), 0.3, 0)), 400), 1.2), 0.004, 0.4)


@sound('void')
def void():
    """A black hole: the street breathes in, and then it is all gone."""
    s = 0.8
    back = first(fast(BIG, 0.6), s)[::-1]
    pull = first(fast(cc0('whoosh-5'), 0.35), s)[::-1]
    x = cast(1.5, (fade(back * np.linspace(0, 1, len(back)) ** 2, 0.05, 0.004), 0.8, 0), (fade(pull * np.linspace(0, 1, len(pull)) ** 1.5, 0.05, 0.004), 0.8, 0),
             (first(fast(BIG, 0.6), 1.0), 1, s), (first(THUNDER, 1.0), 0.5, s), (first(fast(cc0('lowFrequency_explosion_000'), 0.8), 1.0), 0.3, s))
    return fade(first(x, s + 0.8), 0.02, 0.4)


@sound('wagon')
def wagon():
    """One wagon over one joint in the rails."""
    return fade(norm(fluid('train')), 0.01, 0.1)


@sound('heart')
def heart():
    return fade(norm(fluid('HeartBeat')), 0.002, 0.06)


# ---------------------------------------------------------------- the soldier's hands

@sound('magout')
def magout():
    return fade(norm(mix((first(cc0('reload-2'), 0.4), 1, 0), (cc0('metalLatch'), 0.6, 0.02)))[:int(0.36 * SR)], 0.0005, 0.08)


@sound('magin')
def magin():
    return fade(first(cast(1.5, (cc0('reload-2')[int(0.86 * SR):], 1, 0), (first(cc0('impactPlate_medium_001'), 0.15), 0.35, 0.05)), 0.36), 0.0005, 0.08)


@sound('bolt')
def bolt():
    return fade(first(cast(1.4, (cc0('reload-1'), 1, 0)), 0.42), 0.0005, 0.08)


@sound('pump')
def pump():
    return fade(first(cast(1.5, (cc0('reload-4'), 1, 0), (doom('sgcock'), 0.5, 0)), 0.42), 0.0005, 0.08)


@sound('dry')
def dry():
    return fade(first(norm(mix((cc0('lever-2'), 1, 0), (cc0('reload-3'), 0.6, 0))), 0.16), 0.0005, 0.04)


# ---------------------------------------------------------------- the ground, and what is out there

@sound('stone', 4)
def stone(i):
    """A rubber sole on concrete."""
    return fade(first(cast(1.3, (cc0(f'footstep_concrete_00{i}'), 1, 0), (first(cc0(f'footstep0{(3, 8, 4, 9)[i]}'), 0.14), 0.35, 0)), 0.15), 0.0005, 0.05)


@sound('grass', 4)
def grass(i):
    return fade(first(cast(1.3, (first(cc0(f'footstep_grass_00{i}'), 0.3), 1, 0)), 0.3), 0.001, 0.1)


@sound('snow', 4)
def snow(i):
    return fade(first(cast(1.3, (cc0(f'footstep_snow_00{i}'), 1, 0)), 0.32), 0.001, 0.1)


def far(x, top, room, length, wet=0.5):
    """Behind the houses: no highs, no edges, a lot of street in between."""
    n = int(length * SR)
    y = hall(np.pad(lp(x, top), (0, n))[:n], room, wet, 41, 3000)
    return norm(fade(first(y, length), 0.01, length * 0.35))


@sound('gust')
def gust():
    """The wind finds a gap to whistle through."""
    return far(cc0('wind-3'), 6000, 1.2, 1.9, 0.1)


@sound('crow')
def crow():
    return far(mix((cc0('crow-1'), 1, 0), (fast(cc0('crow-1'), 0.94), 0.6, 0.55)), 3500, 1.2, 1.7, 0.35)


@sound('dog')
def dog():
    a, b = cc0('dog-2'), cc0('dog-3')
    return far(mix((a, 1, 0), (b, 0.8, 0.3), (fast(a, 0.96), 0.9, 0.85)), 2000, 1.3, 1.9, 0.45)


@sound('siren')
def siren():
    x = fade(cc0('siren-1')[int(1.0 * SR):int(3.8 * SR)], 0.7, 1.2)
    return far(x, 1300, 1.5, 3.0)


@sound('train')
def train():
    return far(cc0('steam_whistle-1'), 5000, 1.8, 2.6, 0.15)


@sound('drip', 3)
def drip(i):
    """One drop into a puddle, with a whole tunnel around it."""
    return far(fast(cc0(('bubbles-3', 'bubbles-5', 'bubbles-3')[i]), (1.5, 1.8, 1.25)[i]), 9000, 1.3, 0.8, 0.12)


@sound('clang')
def clang():
    return far(fast(cc0('clang-1'), 0.7), 2600, 1.6, 1.8, 0.4)


@sound('ice')
def ice():
    """The lake works under its weight."""
    return far(fast(cc0('ice-1'), 0.5), 900, 1.4, 2.2, 0.3)


# ---------------------------------------------------------------- loops

def ring(x, length, blend=0.25):
    """Closes a sound into a circle: its end runs into its beginning."""
    n, m = int(length * SR), int(blend * SR)
    a = x[:n + m].copy()
    w = np.linspace(0, 1, m)
    a[:m] = a[:m] * np.sqrt(w) + a[n:n + m] * np.sqrt(1 - w)
    return a[:n]


@sound('rotor')
def rotor():
    """A helicopter overhead."""
    return norm(ring(hp(fast(first(cc0('helicopter-3'), 4), 1.5), 60), 1.6, 0.2))


@sound('flame')
def flame():
    """The flamethrower: fire that roars and flutters, with fat spitting in it."""
    n = int(2.6 * SR)
    r = rng(28)
    roar = hp(lp(r.normal(size=n), 1400, 1), 110) * np.interp(np.arange(n), np.linspace(0, n, 57), r.uniform(0.1, 1, 57))
    spit = hp(first(fast(np.tile(cc0('frying_sizzle-1'), 4), 1.4), 2.6), 900)
    return norm(ring(cast(1.2, (roar, 1, 0), (spit, 1, 0)), 2.0))


# ---------------------------------------------------------------- pack

def loud(x):
    """How loud the loudest tenth of a second is to an ear, in dB: high notes count more than low ones."""
    y = hp(x, 38) + 0.585 * hp(x, 1500, 1)
    n = int(0.1 * SR)
    c = np.cumsum(np.r_[0, y * y, np.zeros(n)])
    return 10 * np.log10(np.max(c[n:] - c[:-n]) / n)


GAP = 0.05
#: A click to find the start by: every browser adds a different bit of silence in front of an mp3.
CLICK = 0.1
#: As loud as the table makes every sound, so that the game's own levels mean the same for all of them.
EVEN = -14


#: These run in circles, so the file goes on a little before and after them: an mp3 smears the edge of a sound.
LOOPS = {'rotor', 'flame'}


def pack(sounds):
    out = [np.zeros(int(CLICK * SR)), np.array([0.95, -0.95, 0.95, -0.95]), np.zeros(int(0.3 * SR) - 4)]
    n = sum(map(len, out)) - int(CLICK * SR)
    rows = {}
    for name, x in sounds.items():
        x = norm(x, 0.88)
        m = int(0.06 * SR) if name in LOOPS else 0
        rows.setdefault(name.rstrip('BCDEFG'), []).append(f'[{round((n + m) / SR, 4)}, {round(secs(x), 4)}, {round(10 ** ((EVEN - loud(x)) / 20), 3)}]')
        out += [x[len(x) - m:], x, x[:m], np.zeros(int(GAP * SR))]
        n += len(x) + 2 * m + int(GAP * SR)
    y = np.concatenate(out + [np.zeros(int(0.1 * SR))])
    os.makedirs(f'{ROOT}/src/assets/sfx', exist_ok=True)
    wavfile.write('/tmp/kit.wav', SR, (y * 32767).astype(np.int16))
    mp3 = f'{ROOT}/src/assets/sfx/kit.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/kit.wav', '-c:a', 'libmp3lame', '-q:a', '5', '-ac', '1', mp3], check=True)
    os.makedirs(f'{ROOT}/src/sfx', exist_ok=True)
    with open(f'{ROOT}/src/sfx/bank.ts', 'w') as f:
        f.write('// Made by art/sfx/kit.py: where every take of a recording lies in kit.mp3.\n\n'
                '/** Counted from the opening click, in seconds. The level makes it as loud as all the others. */\n'
                'export type Take = [start: number, length: number, level: number];\n\n'
                'export const BANK = {\n')
        for name, takes in rows.items():
            f.write(f'  {name}: [{", ".join(takes)}],\n')
        f.write('} satisfies Record<string, Take[]>;\n')
    print(f'{len(sounds)} sounds, {secs(y):.1f} s, {os.path.getsize(mp3) / 1024:.0f} KB')


if __name__ == '__main__':
    to, only = sys.argv[1], sys.argv[2:]
    os.makedirs(to, exist_ok=True)
    made = {n: f() for n, f in SOUNDS.items() if not only or any(n.startswith(o) for o in only)}
    for name, x in made.items():
        assert np.isfinite(x).all(), name
        wavfile.write(f'{to}/{name}.wav', SR, (norm(x, 0.95) * 32767).astype(np.int16))
    if not only:
        pack(made)
