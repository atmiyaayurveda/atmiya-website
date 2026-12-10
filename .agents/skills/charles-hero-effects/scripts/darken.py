"""The picture for the states before the light comes: the lit photo with the area the light will reach pressed down
toward the scene's shadow colour. The god rays step then cross-fades from this dark picture back to the photo
(depthLayer({ src: dark, lit: photo }), set({ lit: p })), so the light lands on real detail instead of a painted glow.

    uv run --with numpy --with pillow --with scipy python darken.py photo.jpg photo-dark.webp --mask area.png
        [--to "#04141f"] [--amount 0.78] [--feather 24]

--mask     white where the light will land (a cut-out's alpha works, or a mask painted by hand); without it, the whole
           picture
--to       the shadow colour: the darkest colour in the scene, not black (the reel's iceberg: navy #04141f)
--amount   how far toward it: 0.78 hid the reel's underwater ice as a dim ghost that the light then revealed
--feather  px of softening on the mask's edge"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

a = sys.argv[1:]
if len(a) < 2:
    sys.exit(__doc__)
src, out = a[0], a[1]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
to = opt('--to', '#04141f')
amount, feather = float(opt('--amount', 0.78)), float(opt('--feather', 24))
P = Image.open(src).convert('RGBA')
I = np.asarray(P).astype(np.float64) / 255
if '--mask' in a:
    m = Image.open(opt('--mask', None))
    m = m.getchannel('A') if m.mode in ('RGBA', 'LA') else m.convert('L')
    M = np.asarray(m.resize(P.size, Image.Resampling.LANCZOS)).astype(np.float64) / 255
    M = ndimage.gaussian_filter(M, feather / 2) if feather else M
else:
    M = np.ones(I.shape[:2])
C = np.array([int(to[i:i + 2], 16) for i in (1, 3, 5)], np.float64) / 255
w = (M * amount)[..., None]
I[..., :3] = I[..., :3] * (1 - w) + C * w
img = Image.fromarray((np.clip(I, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
img.save(out, quality=90, method=6) if out.lower().endswith('.webp') else img.save(out)
print(out, P.size, f'{amount:.2f} toward {to} over {M.mean() * 100:.0f}% of the picture')
