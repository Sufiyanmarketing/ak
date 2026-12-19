#!/usr/bin/env python3
"""Torn paper sheets with white fibre edges -> assets/img/. Seeded, so a re-run gives the same paper."""
import os, numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); IMG = os.path.join(ROOT, "assets", "img")
rng = np.random.default_rng(11)

def noise(w, step):
    n = rng.random(max(4, int(w / step) + 3)).astype(np.float32) - 0.5
    return cv2.resize(n[None], (w, 1), interpolation=cv2.INTER_CUBIC)[0]

def edge(w, big=1.0):
    return noise(w, 300) * 74 * big + noise(w, 90) * 30 * big + noise(w, 26) * 13 + noise(w, 7) * 6

def grain(h, w, k):
    g = rng.normal(0, 1, (h, w)).astype(np.float32)
    return (cv2.GaussianBlur(g, (0, 0), 0.8) * 1.5 + cv2.GaussianBlur(g, (0, 0), 3) * 4)[..., None] * k

def sheet(tex, top=None, bot=None, fibre=(233, 240, 244), m=70):
    """tex BGR float; top/bot are edge curves (px, added to a margin of m)."""
    h, w = tex.shape[:2]; yy = np.arange(h, dtype=np.float32)[:, None]
    a = np.ones((h, w), np.float32); ink = np.ones((h, w), np.float32)
    for c, sgn in ((top, 1), (bot, -1)):
        if c is None: continue
        d = (yy - (m + c)[None]) if sgn > 0 else ((h - m + c)[None] - yy)      # distance inside the paper
        fib = np.clip(15 + noise(w, 40) * 22 + noise(w, 9) * 9, 4, None)[None]
        a = np.minimum(a, np.clip(d + 0.5, 0, 1)); ink = np.minimum(ink, np.clip((d - fib) / 2.2, 0, 1))
    f = np.array(fibre, np.float32) + grain(h, w, 3.2)
    rgb = tex * ink[..., None] + f * (1 - ink[..., None])
    out = np.dstack([rgb, a * 255]).clip(0, 255)
    sh = cv2.GaussianBlur(a, (0, 0), 14) * 0.5; oa = a + sh * (1 - a)
    out[..., :3] *= (a / np.maximum(oa, 1e-4))[..., None]; out[..., 3] = oa * 255
    return out.astype(np.uint8)

def save(n, im):
    cv2.imwrite(os.path.join(IMG, n + ".webp"), im, [cv2.IMWRITE_WEBP_QUALITY, 90]); print(n, im.shape[1], im.shape[0])

W = 1400
blk = cv2.resize(cv2.imread(ROOT + "/src/05_blackpaper.png"), (W, 2489), interpolation=cv2.INTER_AREA).astype(np.float32)
blk = blk * 1.28 + 5                                             # lift it so the print in the paper reads
e1, e2 = edge(W), edge(W)
save("black_top", sheet(blk[:1200], bot=e1))
save("black_bot", sheet(blk[300:2300], top=e1 * .9 + noise(W, 60) * 14))
save("black_top2", sheet(blk[:1300], top=edge(W), bot=e2))
save("black_bot2", sheet(blk[300:2300], top=e2 * .9 + noise(W, 60) * 14))
cream = np.ones((2760, W, 3), np.float32) * np.array([211, 226, 234], np.float32) + grain(2760, W, 3)
save("sheet_cream", sheet(cream, top=edge(W, 1.3), bot=edge(W, 1.3), fibre=(244, 249, 251)))
def blue(h, w):
    t = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    return (np.array([176, 88, 26], np.float32) * (1 - t) + np.array([216, 146, 74], np.float32) * t) * np.ones((h, w, 3), np.float32) + grain(h, w, 3)
save("sheet_blue", sheet(np.ones((2760, W, 3), np.float32) * np.array([200, 120, 52], np.float32) + grain(2760, W, 3), top=edge(W, 1.3), bot=edge(W, 1.3)))
cv2.imwrite(IMG + "/bluepaper.jpg", blue(2300, 1188).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
# mustard paper sun
R = 270; n = R * 2 + 60; yy, xx = np.mgrid[:n, :n].astype(np.float32); ang = np.arctan2(yy - n / 2, xx - n / 2); rr = np.hypot(xx - n / 2, yy - n / 2)
wob = 4 * np.sin(ang * 5 + 1) + 2.5 * np.sin(ang * 13 + 2) + 1.5 * np.sin(ang * 31)
a = np.clip(R + wob - rr + .5, 0, 1); ink = np.clip((R + wob - 9 - rr) / 2, 0, 1)[..., None]
rgb = (np.array([62, 160, 214], np.float32) + grain(n, n, 4)) * ink + np.array([226, 236, 241], np.float32) * (1 - ink)
save("sun", np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8))
# TV screen shape, measured on the TV cutout
im = cv2.imread(IMG + "/tv.webp", -1); c = im[..., :3].astype(int); mx, mn = c.max(2), c.min(2)
m = cv2.morphologyEx((((mx - mn) < 18) & (im[..., 3] > 200) & (mx > 45) & (mx < 190)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((15, 15), np.uint8))
k, lab, st, _ = cv2.connectedComponentsWithStats(m, 8); i = max(range(1, k), key=lambda i: st[i, 4]); x, y, w, h = [int(v) for v in st[i, :4]]
hull = cv2.convexHull(max(cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea))
mk = np.zeros(m.shape, np.uint8); cv2.fillPoly(mk, [hull], 255); mk = cv2.GaussianBlur(mk, (0, 0), 1.2)[y:y + h, x:x + w]
cv2.imwrite(IMG + "/tvmask.png", np.dstack([mk * 0 + 255] * 3 + [mk])); print("TV SCREEN in tv.webp:", x, y, w, h, im.shape)
im = cv2.imread(IMG + "/laptop.webp", -1); print("laptop", im.shape)
