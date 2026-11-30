# A small edge-preserving denoise (a joint bilateral on a blurred guide), for
# low-sample Cycles renders where the built-in denoiser is not available.
import sys, numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1], sys.argv[2]
R = int(sys.argv[3]) if len(sys.argv) > 3 else 4
sig = float(sys.argv[4]) if len(sys.argv) > 4 else 0.07
im = Image.open(src).convert('RGB')
a = np.asarray(im, dtype=np.float32) / 255
# first knock out fireflies: clamp each pixel to the 3x3 median +- a margin
med = np.asarray(im.filter(ImageFilter.MedianFilter(3)), dtype=np.float32) / 255
a = np.clip(a, med - 0.10, med + 0.10)
guide = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32) / 255
acc = np.zeros_like(a); wsum = np.zeros(a.shape[:2] + (1,), np.float32)
for dy in range(-R, R + 1):
    for dx in range(-R, R + 1):
        sh = np.roll(a, (dy, dx), (0, 1)); gs = np.roll(guide, (dy, dx), (0, 1))
        d = ((gs - guide) ** 2).sum(2, keepdims=True)
        w = np.exp(-d / (2 * sig * sig)) * np.exp(-(dx * dx + dy * dy) / (2 * (R / 1.5) ** 2))
        acc += sh * w; wsum += w
out = acc / wsum
out = out * 0.88 + a * 0.12       # keep a little grain: it reads as film
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(dst)
