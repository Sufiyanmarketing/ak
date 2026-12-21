"""Generates a royalty-free festive music bed + SFX for the 40s Funnel Ops ad.

Usage: python3 music.py OUT_DIR
Writes music.wav (music only) and sfx.wav (whooshes, ticks, pops, ding).
"""
import sys, wave
import numpy as np

SR = 44100
DUR = 40.0
N = int(SR * DUR)
t_all = np.arange(N) / SR
rng = np.random.default_rng(3)


def note(n):  # MIDI -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)


def add(buf, start, sig):
    i = int(start * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i]


def env_adsr(n, a, r):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na)
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


BPM = 100
BEAT = 60 / BPM
BAR = 4 * BEAT
# C  Am  F  G  (each 2 bars), voiced for warmth
CHORDS = [[48, 55, 64, 67, 72], [45, 52, 60, 64, 69], [41, 48, 57, 60, 65], [43, 50, 59, 62, 67]]
ROOTS = [36, 33, 29, 31]

music = np.zeros(N)

# --- pad ---
chord_len = 2 * BAR
k = 0
pos = 0.0
while pos < DUR:
    ch = CHORDS[k % 4]
    n = int((chord_len + 0.6) * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for m in ch:
        f = note(m)
        for det in (0.998, 1.002):
            sig += np.sin(2 * np.pi * f * det * tt) + 0.25 * np.sin(4 * np.pi * f * det * tt)
    sig *= env_adsr(n, 0.5, 0.7) * 0.035
    add(music, pos, sig)
    # bass plucks on beats 1 and 3
    for b in range(0, 8, 2):
        nb = int(0.9 * SR)
        tb = np.arange(nb) / SR
        fb = note(ROOTS[k % 4])
        bs = (np.sin(2 * np.pi * fb * tb) + 0.3 * np.sin(4 * np.pi * fb * tb)) * np.exp(-tb * 4) * 0.22
        add(music, pos + b * BEAT, bs)
    # bell arpeggio, 8th notes
    arp = [ch[2] + 12, ch[3] + 12, ch[4] + 12, ch[3] + 12]
    for e in range(16):
        nb = int(1.0 * SR)
        tb = np.arange(nb) / SR
        fb = note(arp[e % 4])
        bell = (np.sin(2 * np.pi * fb * tb) * np.exp(-tb * 5)
                + 0.35 * np.sin(2 * np.pi * fb * 2.76 * tb) * np.exp(-tb * 12))
        acc = 1.0 if e % 4 == 0 else 0.7
        add(music, pos + e * BEAT / 2, bell * 0.05 * acc)
    pos += chord_len
    k += 1

# --- soft kick from 3s ---
nk = int(0.3 * SR)
tk = np.arange(nk) / SR
kick = np.sin(2 * np.pi * (50 * tk + 70 * (1 - np.exp(-tk * 30)) / 30)) * np.exp(-tk * 14) * 0.5
b = 3.0
while b < DUR - 1.5:
    add(music, b, kick)
    b += BEAT

# --- sleigh-bell shaker from 8s ---
ns = int(0.09 * SR)
noise = rng.standard_normal(ns)
shaker = np.diff(np.concatenate([[0], noise])) * np.exp(-np.arange(ns) / SR * 45)
e = 0
b = 8.0
while b < DUR - 1.5:
    add(music, b, shaker * (0.05 if e % 2 == 0 else 0.025))
    b += BEAT / 2
    e += 1

# fades
fi = int(1.0 * SR)
fo = int(2.0 * SR)
music[:fi] *= np.linspace(0, 1, fi)
music[-fo:] *= np.linspace(1, 0, fo)
music /= np.max(np.abs(music)) + 1e-9

# ---------------- SFX ----------------
sfx = np.zeros(N)


def whoosh(at, d=0.5):
    n = int(d * SR)
    x = rng.standard_normal(n)
    y = np.zeros(n)
    acc = 0.0
    for i in range(n):
        c = 0.02 + 0.25 * np.sin(np.pi * i / n)  # sweeping one-pole lowpass
        acc += c * (x[i] - acc)
        y[i] = acc
    y *= np.sin(np.pi * np.arange(n) / n) ** 2
    add(sfx, at - d * 0.6, y * 0.9)


def tick(at):
    n = int(0.25 * SR)
    tt = np.arange(n) / SR
    s = (np.sin(2 * np.pi * 1760 * tt) + 0.5 * np.sin(2 * np.pi * 2640 * tt)) * np.exp(-tt * 22)
    add(sfx, at, s * 0.35)


def pop(at, f=700):
    n = int(0.12 * SR)
    tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * (f * tt + 900 * tt * tt)) * np.exp(-tt * 35)
    add(sfx, at, s * 0.35)


def ding(at):
    n = int(2.0 * SR)
    tt = np.arange(n) / SR
    s = 0
    for m, a in ((88, 1.0), (95, 0.5), (100, 0.3)):
        s = s + a * np.sin(2 * np.pi * note(m) * tt) * np.exp(-tt * 2.2)
    add(sfx, at, s * 0.18)


for at in (3.0, 8.0, 15.0, 24.0, 32.0):
    whoosh(at)
pop(0.05, 500); pop(0.3, 650)
pop(6.85, 300)
pop(8.5); pop(12.0)
ding(15.35)
for i in range(5):
    pop(16.8 + i * 0.18, 800 + i * 60)
for at in (25.6, 26.4, 27.2):
    tick(at)
pop(28.3, 350)
for i in range(5):
    pop(32.6 + i * 0.16, 700 + i * 80)
ding(34.6)

sfx /= np.max(np.abs(sfx)) + 1e-9


def write(path, x):
    x = np.clip(x, -1, 1)
    st = np.stack([x, x], axis=1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype('<i2').tobytes())


out = sys.argv[1] if len(sys.argv) > 1 else '.'
write(f'{out}/music.wav', music * 0.9)
write(f'{out}/sfx.wav', sfx * 0.9)
print('ok')
