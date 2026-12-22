#!/usr/bin/env python3
"""Cut the background out of food photos, so dishes and ingredients can float on the page.

    python3 tools/cutout.py raw/shrimp.jpg raw/chili.jpg
    -> shrimp.webp, chili.webp  (transparent, trimmed to the subject; saved beside a folder named raw, else beside the photo)

Needs the free, open-source rembg library once:   pip install "rembg[cpu]"
(The first run downloads its model, about 170 MB.) No Python on this computer? Use Canva's background remover on
canva.com instead and download the PNG: same result.

Works best on photos shot from above or on a plain background, with the whole dish in frame.
"""
import os
import sys

try:
    from PIL import Image
    from rembg import new_session, remove
except ImportError:
    sys.exit('rembg is not installed. Run:  pip install "rembg[cpu]"   (or use Canva\'s background remover)')

files = [a for a in sys.argv[1:] if not a.startswith('--')]
if not files:
    sys.exit(__doc__)

# isnet-general-use gives clean edges on food, plates and herbs. Alpha matting smooths fine edges (basil, steam).
session = new_session('isnet-general-use')
for path in files:
    src = Image.open(path).convert('RGB')
    out = remove(src, session=session, alpha_matting=True, alpha_matting_foreground_threshold=240,
                 alpha_matting_background_threshold=12, alpha_matting_erode_size=8)
    box = out.getbbox()
    if box:
        out = out.crop(box)
    # Save next to the raw folder's parent: photos-in/<slug>/raw/x.jpg -> photos-in/<slug>/x.png
    folder = os.path.dirname(os.path.abspath(path))
    if os.path.basename(folder) == 'raw':
        folder = os.path.dirname(folder)
    name = os.path.splitext(os.path.basename(path))[0] + '.webp'
    out.thumbnail((1400, 1400))
    out.save(os.path.join(folder, name), quality=86)
    print(f'✓ {name}  {out.size[0]}x{out.size[1]}')
