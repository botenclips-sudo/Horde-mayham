"""Small sound kit for band.py: filters, an amp, rooms, saws, struck metal. Everything is mono float at SR."""
import numpy as np
from scipy.signal import butter, fftconvolve, firwin2, lfilter, minimum_phase, resample_poly, sosfilt

SR = 44100
TAU = 2 * np.pi


def rng(seed):
    return np.random.default_rng(seed)


def ts(secs):
    return np.arange(int(secs * SR)) / SR


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR * 0.49), 'low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def bp(x, f0, f1, order=2):
    return sosfilt(butter(order, [f0, min(f1, SR * 0.49)], 'band', fs=SR, output='sos'), x)


def peak(x, f, db, q=1.0):
    """A bell in the frequency curve (RBJ cookbook)."""
    a = 10 ** (db / 40)
    w = TAU * f / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * a, -2 * np.cos(w), 1 - al * a]
    c = [1 + al / a, -2 * np.cos(w), 1 - al / a]
    return lfilter(np.array(b) / c[0], np.array(c) / c[0], x)


def norm(x, top=0.9):
    return x * (top / max(1e-9, np.max(np.abs(x))))


def fade(x, a=0.002, b=0.02):
    x = x.copy()
    n, m = max(1, int(a * SR)), max(1, int(b * SR))
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m) ** 2
    return x


def curve(points, taps=1023):
    """A minimum-phase filter with this loudness curve: [(Hz, dB), ...]. That is all a speaker cabinet is."""
    f = np.array([0] + [p[0] for p in points] + [SR / 2]) / (SR / 2)
    g = 10 ** (np.array([points[0][1] - 24] + [p[1] for p in points] + [-90]) / 20)
    # Squared, because minimum_phase takes the root.
    return minimum_phase(firwin2(taps, f, g ** 2, window='hann'), method='homomorphic')


CAB = curve([(45, -20), (75, -4), (105, 3.5), (150, 3), (230, 1), (400, -2), (700, -1.5), (1100, 0.5), (1600, 2), (2200, 4),
             (2900, 4.5), (3600, 3), (4400, -1), (5400, -9), (6500, -20), (8500, -34), (12000, -54)])


def amp(x, gain, tight=170, push=6, second=5.0, bias=0.12, cab=True):
    """A high-gain amp: tightened, pushed in the middle, two stages of distortion, a closed cabinet."""
    x = lfilter([1, -1], [1, -np.exp(-TAU * tight / SR)], x)
    x = peak(x, 800, push, 0.7)
    x = resample_poly(x, 4, 1)
    x = np.tanh(x * gain + bias) - np.tanh(bias)
    x = lfilter([1, -1], [1, -0.9995], x)
    x = np.tanh(x * second - bias) + np.tanh(bias)
    x = resample_poly(x, 1, 4)
    x = lfilter([1, -1], [1, -0.998], x)
    return fftconvolve(x, CAB)[:len(x)] if cab else x


def hall(x, secs=2.2, wet=0.3, seed=5, dark=5200, early=True):
    """A big room, baked in: every band of a burst of noise fades at its own pace."""
    r = rng(seed)
    n = int(secs * SR)
    t = np.arange(n) / SR
    ir = np.zeros(n)
    for f0, f1, k in [(90, 250, 1.0), (250, 700, 1.0), (700, 1800, 0.85), (1800, 4200, 0.6), (4200, 9000, 0.35)]:
        if f0 > dark:
            continue
        ir += bp(r.normal(size=n), f0, min(f1, dark), 2) * 10 ** (-3 * t / (secs * k)) * np.sqrt(1000 / (f1 - f0)) ** 0.5
    ir *= np.minimum(1, t / 0.012)
    if early:
        for d, g in [(0.013, 0.7), (0.021, -0.55), (0.034, 0.45), (0.047, -0.35), (0.061, 0.28)]:
            ir[int(d * SR)] += g * np.max(np.abs(ir)) * 3
    ir /= np.sqrt(np.sum(ir ** 2))
    dry = np.pad(x, (0, n))
    w = fftconvolve(x, ir)
    w = np.pad(w, (0, len(dry) - len(w)))[:len(dry)]
    return dry * (1 - wet * 0.4) + w * wet * 1.4


def saws(midi, secs, voices, seed, spread=12, vib=(5.4, 8), top=9000, late=0.25):
    """Many slightly different players on one note: detuned saws, each with a vibrato of its own that sets in late."""
    r = rng(seed)
    t = ts(secs)
    out = np.zeros(len(t))
    for v in range(voices):
        # One of them leads a little: a whole section of equals keeps cancelling itself out.
        f = hz(midi) * 2 ** ((r.normal(0, spread / 2) if v else 0) / 1200)
        rate = vib[0] * r.uniform(0.85, 1.15)
        deep = vib[1] * r.uniform(0.6, 1.3) * np.clip((t - late * r.uniform(0.5, 1.5)) / 0.4, 0, 1)
        drift = np.interp(t, np.linspace(0, secs, 8), r.normal(0, spread / 5, 8))
        ph = TAU * np.cumsum(f * 2 ** ((deep * np.sin(TAU * rate * t + r.uniform(0, TAU)) + drift) / 1200)) / SR + r.uniform(0, TAU)
        n = int(min(top, SR * 0.45) / f)
        w = np.zeros(len(t))
        for k in range(1, n + 1):
            w += np.sin(k * ph) / k
        out += w * (r.uniform(0.8, 1.2) if v else max(1, voices * 0.42))
    return out / voices


def adsr(n, a, r, hold=1.0):
    """Swells in over a seconds, out over the last r."""
    t = np.arange(n) / SR
    end = n / SR
    return np.clip(t / a, 0, 1) ** 1.5 * np.clip((end - t) / r, 0, 1) ** 1.5 * hold


def modes(secs, parts, seed=1):
    """Struck metal and skin: [(Hz, loudness, seconds until it is gone), ...]."""
    r = rng(seed)
    t = ts(secs)
    out = np.zeros(len(t))
    for f, g, d in parts:
        if f < SR * 0.47:
            out += g * np.sin(TAU * f * t + r.uniform(0, TAU)) * np.exp(-6.9 * t / d)
    return out


def sweep(f0, f1, tau, secs, decay):
    """A drum skin: the pitch falls from f0 to f1, the sound fades with it."""
    t = ts(secs)
    f = f1 + (f0 - f1) * np.exp(-t / tau)
    return np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / decay)
