# Halden's pictures

Original renders of an invented lamp, made for this page. Nothing here is a
photograph and nothing is taken from anyone else's work.

```bash
blender -b -P lamp.py -- hero out/hero.png 1280 800 48        # hero | five | seven | nine | eleven | detail | finishes
python3 denoise.py out/hero.png out/hero-dn.png               # then save as WebP into ../img/
```

Blender 4.0.2, Cycles on the CPU, fixed seed, no built-in denoiser (this
build has none), so `denoise.py` does a small edge-preserving pass. The four
hours are one scene with four light settings: 4000, 3200, 2700 and 1900 K,
and a window that goes from daylight to dark.
