"""Pads the generated 3:4 pictures into exact 1440x1800 backgrounds, by repeating their plain edges."""
from PIL import Image, ImageFilter
import numpy as np, pathlib
D = pathlib.Path(__file__).parent
W, H = 1440, 1800
def fit(name, scale, x, y):
    im = Image.open(D / f'{name}.jpg'); w = round(W * scale); h = round(w * im.height / im.width)
    a = np.asarray(im.resize((w, h), Image.LANCZOS))
    ys = np.clip(np.arange(H) - y, 0, h - 1); xs = np.clip(np.arange(W) - x, 0, w - 1)
    full = Image.fromarray(a[ys][:, xs])
    # Repeated edges leave streaks, so only the padded area is blurred.
    soft = full.filter(ImageFilter.GaussianBlur(24)); mask = np.zeros((H, W), 'uint8')
    mask[max(y, 0):min(y + h, H), max(x, 0):min(x + w, W)] = 255
    m = Image.fromarray(mask).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(4))
    Image.composite(full, soft, m).save(D / f'{name}-bg.jpg', quality=94)
fit('apple', .84, 115, 60)
fit('implant', 1, 0, -120)
fit('aligner', .96, 29, -120)
fit('model', 1, 70, -120)
