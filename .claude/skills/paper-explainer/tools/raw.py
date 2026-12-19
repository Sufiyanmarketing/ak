#!/usr/bin/env python3
"""The real AI picture behind the editor sticker, lined up with the sticker: whole, with the sticker punched out, and the cut line."""
import cv2, json, numpy as np, os
D = os.environ.get("PAPER_SRC", os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + "/"  # folder holding src/06_editor_a.png
raw = cv2.imread(D + "src/06_editor_a.png"); st = cv2.imread("assets/img/editor.webp", cv2.IMREAD_UNCHANGED)
f = raw.astype(np.float32); ex = f[..., 1] - np.maximum(f[..., 0], f[..., 2]); m = ((ex < 30) * 1).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); n, lab, s, _ = cv2.connectedComponentsWithStats(m, 8)
i = 1 + np.argmax(s[1:, 4]); print("subject", s[i])
sub = cv2.erode((lab == i).astype(np.uint8), np.ones((25, 25), np.uint8)); ga = st[..., :3].astype(np.float32); ga = cv2.copyMakeBorder(ga, 60, 300, 60, 300, cv2.BORDER_CONSTANT)
best = None
for z in np.arange(.522, .5325, .0008):
    R = cv2.resize(raw, None, fx=z, fy=z, interpolation=cv2.INTER_AREA); mk = cv2.resize(sub, (R.shape[1], R.shape[0]), interpolation=cv2.INTER_NEAREST) > 0
    ys, xs = np.nonzero(mk); ys, xs = ys[::37], xs[::37]; t = R[ys, xs].astype(np.float32)
    for dx in range(-50, -24):
        for dy in range(-18, 12):
            e = np.abs(ga[ys + dy + 60, xs + dx + 60] - t).mean()
            if best is None or e < best[0]: best = (e, z, dx, dy, R)
v, z, dx, dy, R = best; print("match %.3f scale %.4f offset %d %d size %s" % (v, z, dx, dy, R.shape))
H, W = R.shape[:2]; a = np.zeros((H, W), np.float32); sil = (st[..., 3] > 235).astype(np.uint8)
sil = cv2.morphologyEx(sil, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); cs, _ = cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
c = max(cs, key=cv2.contourArea); full = np.zeros_like(sil); cv2.drawContours(full, [c], -1, 1, -1)
M = np.float32([[1, 0, -dx], [0, 1, -dy]]); hole = cv2.GaussianBlur(cv2.warpAffine(full.astype(np.float32), M, (W, H)), (0, 0), .8)
cv2.imwrite("assets/img/raw.jpg", R, [cv2.IMWRITE_JPEG_QUALITY, 92])
cv2.imwrite("assets/img/rawhole.webp", np.dstack([R, ((1 - hole) * 255).astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 90])
P = c[:, 0, :].astype(np.float32); P = np.roll(P, -int(np.argmax(P[:, 1] - P[:, 0] * .8)), axis=0)
sm = np.stack([np.convolve(np.r_[P[-9:, k], P[:, k], P[:9, k]], np.ones(19) / 19, "valid") for k in (0, 1)], 1)
if sm[len(sm) // 8, 1] > sm[0, 1] - 5: sm = sm[::-1]
pts = sm[np.linspace(0, len(sm) - 1, 220).astype(int)]
json.dump({"dx": int(dx), "dy": int(dy), "w": W, "h": H, "pts": [[round(float(x), 1), round(float(y), 1)] for x, y in pts]}, open("assets/img/raw.json", "w"))
