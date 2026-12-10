"""Makes a raw depth map ready for the 3D parallax (kit/depth.js), so the warp moves the subject as one piece and never
tears or doubles an edge.

    uv run --with numpy --with pillow --with scipy python depth_prep.py raw.png photo-depth.png --mask subject.png --shift 80

raw.png      scripts/depth.py's output (white = near); 16 or 8 bit
--mask       the subject (white = subject, or a cut-out's alpha). With it: the subject is lifted to 0.55..1 (its own
             relief kept), the backdrop pressed to 0..0.35, and the step between them placed OUTSIDE the subject's
             outline and spread wider than the largest shift, where stretching only shows the backdrop. Without it,
             the model's depth is only smoothed.
--cutout     for a cut-out drawn on its own layer: the subject's depth is carried out over the whole frame, so every
             pixel of its soft edge moves with the subject
Either way the subject's depth is smoothed to a quarter of --shift, so thin parts (a railing, hair) move with what they
belong to instead of tearing.
--shift      the largest move in px at the hero's full width (default 80)
--ramp       how wide the step outside the outline is, in --shift (default 1.5). The backdrop inside that band bends
             with the subject: on a smooth backdrop (sky, a wall, a studio) nobody sees it; on a textured one (rain,
             reflections, leaves, brick) its lines curl round the subject. A narrower ramp (1.0) bends less but folds
             (an edge drawn twice) if the move outgrows it: then lower the shift too.
--width      the map's width (default 1440): the map is smooth, so a larger one only costs download
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

a = sys.argv[1:]
if len(a) < 2:
    sys.exit(__doc__)
src, out = a[0], a[1]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
shift, width, ramp_k = float(opt('--shift', 80)), int(opt('--width', 1440)), float(opt('--ramp', 1.5))
mask_path, cutout = opt('--mask', None), '--cutout' in a

im = Image.open(src)
h = round(im.height * width / im.width)
d = np.asarray(im.resize((width, h), Image.Resampling.BILINEAR)).astype(np.float64)
d /= 65535 if d.max() > 255 else 255
lo, hi = np.percentile(d, 1), np.percentile(d, 99.5)
d = np.clip((d - lo) / (hi - lo + 1e-9), 0, 1)

if mask_path:
    m = Image.open(mask_path)
    m = m.getchannel('A') if m.mode in ('RGBA', 'LA') else m.convert('L')
    m = np.asarray(m.resize((width, h), Image.Resampling.BILINEAR)).astype(np.float64) / 255
    inside = m > 0.5
    if inside.sum() < 50:
        sys.exit('the mask has no subject in it')
    # the subject: its own relief, lifted to 0.55..1
    s_lo, s_hi = np.percentile(d[inside], 2), np.percentile(d[inside], 99.5)
    subj = 0.55 + 0.45 * np.clip((d - s_lo) / (s_hi - s_lo + 1e-9), 0, 1)
    # carried outward: every pixel outside takes the depth of the subject nearest to it
    idx = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    subj = subj[idx[0], idx[1]]
    # thin parts (a railing, a strand of hair) must move with what they belong to: detail finer than a quarter of the
    # largest shift is smoothed away, or the warp tears it into jagged pieces
    subj = ndimage.gaussian_filter(subj, max(3, shift / 4))
    if cutout:
        D = subj
    else:
        b_hi = np.percentile(d[~inside], 99) if (~inside).any() else 1
        back = 0.35 * np.clip(d / (b_hi + 1e-9), 0, 1)
        # full subject depth to `grow` px outside the outline, gone by grow + ramp: the step sits in the backdrop
        grow, ramp = 0.25 * shift, ramp_k * shift
        g = ndimage.distance_transform_edt(~inside)
        w = np.clip(1 - (g - grow) / ramp, 0, 1)
        w = w * w * (3 - 2 * w)
        D = back * (1 - w) + subj * w
    D = ndimage.gaussian_filter(D, 2)
else:
    D = ndimage.gaussian_filter(d, max(2, shift / 6))

Image.fromarray((np.clip(D, 0, 1) * 255 + 0.5).astype(np.uint8), 'L').save(out, optimize=True)
print(out, f'{width}x{h}', 'min', round(float(D.min()), 2), 'max', round(float(D.max()), 2))
