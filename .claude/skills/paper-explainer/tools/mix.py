#!/usr/bin/env python3
"""voice.wav: your narration take at its own speed, placed by line. bed.wav: the music, extended on the beat and ducked under him."""
import subprocess, numpy as np, wave
SR, B, END = 48000, .493, 708 * 1001 / 30000; N = int(END * SR)
def rd(f, af="anull", ch=1): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-af", af, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "f4").reshape(-1, ch).astype("f8")
def wr(f, a):
    w = wave.open(f, "wb"); w.setnchannels(a.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes()); w.close()
v = rd("vo/take1.wav", "highpass=f=70,acompressor=threshold=-26dB:ratio=3:attack=8:release=140:makeup=2,equalizer=f=3200:t=q:w=1.2:g=1.5,loudnorm=I=-15.5:TP=-2:LRA=9:linear=false")
out = np.zeros((N, 1))                                  # every split below sits in a natural pause
for a, b, off in ((0, 3.15, .12), (3.15, 15.70, .24), (15.70, 17.32, .44), (17.32, 19.56, .75)):
    s = v[int(a * SR):int(b * SR)].copy(); f = int(.012 * SR); s[:f] *= np.linspace(0, 1, f)[:, None]; s[-f:] *= np.linspace(1, 0, f)[:, None]
    i = int((a + off) * SR); s = s[:N - i]; out[i:i + len(s)] += s
wr("assets/audio/voice.wav", np.repeat(out, 2, 1))
m = rd("assets/audio/music.wav", ch=2); J, K, x = int(16 * B * SR), int(8 * B * SR), int(.03 * SR)
r = np.linspace(0, np.pi / 2, x)[:, None]                # beats 8-16 play twice, so the song's own ending lands on the last shot
L, F = int(28 * B * SR), int(4 * B * SR)                # ...and beats 24-28 once more, so the ending lands after the CTA card
bed = np.vstack([m[:J], m[J - K:L], m[L - F:]]); bed[J - x:J] = m[J - x:J] * np.cos(r) + m[J - K - x:J - K] * np.sin(r)
M = J + L - (J - K); bed[M - x:M] = m[L - x:L] * np.cos(r) + m[L - F - x:L - F] * np.sin(r)
bed = np.vstack([bed, np.zeros((N, 2))])[:N]
h = 480; e = np.array([np.abs(out[i:i + h]).max() for i in range(0, N, h)]) > .02; k = 30
d = np.array([e[max(0, i - 25):i + k].any() for i in range(len(e))]).astype(float); g = np.zeros(len(d)); y = d[0]
for i, q in enumerate(d): y += (q - y) * (.12 if q > y else .045); g[i] = y
g = np.interp(np.arange(N), np.arange(len(g)) * h, g)
wr("assets/audio/bed.wav", bed * (.36 * (1 - g) + .22 * g)[:, None])
b2 = np.abs(bed).mean(1); w = int(.1 * SR); en = [b2[i:i + w].mean() for i in range(0, N - w, w)]
print("music stops %.2f" % (next(i for i in range(len(en) - 1, 0, -1) if en[i] > .05) * .1 + .1))
print("voice ends %.2f, film %.2f" % (np.nonzero(np.abs(out) > .02)[0][-1] / SR, END))
