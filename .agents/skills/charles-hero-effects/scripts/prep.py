"""The subject as a cut-out that can sit on any new backdrop without a halo: the photo and its mask in, a transparent
picture of the subject out, its edge pixels un-mixed from the old backdrop.

    uv run --with numpy --with pillow --with scipy python prep.py photo.jpg mask.png subject.webp --check cut-check.jpg
        [--mask another.png] [--drop-shadow] [--cut "x,y x,y x,y"] [--choke 0.12] [--width 2048]

mask.png: white = subject (scripts/cutout.swift), or any cut-out's alpha (rembg's output works as it is).
--check      writes a picture to look at before anything else: the subject's outline drawn on the photo (with a grid in
             the photo's own px, for --cut), beside the cut-out on magenta. A missing head or hand, a cast shadow cut
             out with the subject, or a straight edge where the photo's frame crops the subject all show there.
--mask       another mask, added to the first: Vision can drop dark hair on a light wall, which rembg keeps. Pass
             Vision's mask first and rembg's here.
--drop-shadow  with --mask: of the pieces the extra mask adds, drop the ones that are the backdrop in shade (rembg keeps
             a subject's cast shadow on the wall) and keep the ones that are the subject (the hair Vision missed)
--cut        a polygon in the photo's px to remove (repeat for more): whatever --drop-shadow can't
An edge pixel is part subject, part old backdrop: I = a F + (1 - a) B. B comes from the backdrop nearest each pixel,
then F = (I - (1 - a) B) / a, so the fringe keeps the subject's colour and loses the old wall's. --choke trims the
faintest edge alpha, where a mask is mostly guesswork. The output keeps the photo's size and framing."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

a = sys.argv[1:]
if len(a) < 3:
    sys.exit(__doc__)
photo, first, out = a[:3]
rest = a[3:]
opt = lambda k, d: rest[rest.index(k) + 1] if k in rest else d
many = lambda k: [rest[i + 1] for i, x in enumerate(rest) if x == k]
choke, width = float(opt('--choke', 0.12)), int(opt('--width', 2048))

P = Image.open(photo).convert('RGB')
W0 = P.width
if P.width > width:
    P = P.resize((width, round(P.height * width / P.width)), Image.Resampling.LANCZOS)
f = P.width / W0                                            # photo px -> working px, for --cut


def load_mask(path):
    m = Image.open(path)
    m = m.getchannel('A') if m.mode in ('RGBA', 'LA') else m.convert('L')
    return np.asarray(m.resize(P.size, Image.Resampling.LANCZOS)).astype(np.float64) / 255


M = load_mask(first)
I = np.asarray(P).astype(np.float64) / 255
lum = lambda x: x @ np.array([0.2126, 0.7152, 0.0722])
chroma = lambda x: x / np.maximum(x.sum(-1, keepdims=True), 1e-4)


def backdrop(mask):
    """The old backdrop at every pixel: the colour of the nearest pixel that is surely backdrop, softened."""
    sure = mask < 0.02
    if not sure.any():
        return I.copy()
    idx = ndimage.distance_transform_edt(~sure, return_distances=False, return_indices=True)
    return np.stack([ndimage.gaussian_filter(I[..., c][idx[0], idx[1]], 6) for c in range(3)], -1)


extras = [load_mask(x) for x in many('--mask')]
union = np.maximum.reduce([M] + extras) if extras else M
B = backdrop(union)
for E in extras:
    add = np.clip(E - M, 0, 1)                              # what this mask finds that the first one didn't
    if '--drop-shadow' in rest:
        # each piece it adds is kept when it is the subject (dark hair, a hand) and dropped when it is the backdrop in
        # shade: near the backdrop's own colour (within 0.1 in chromaticity) and 20 to 95% as bright as it
        k = lum(I) / np.maximum(lum(B), 1e-4)
        same = np.abs(chroma(I) - chroma(B)).sum(-1)
        lab, n = ndimage.label(add > 0.5)
        for c in range(1, n + 1):
            sel = lab == c
            if np.median(same[sel]) < 0.1 and 0.2 < np.median(k[sel]) < 0.95:
                add[ndimage.binary_dilation(sel, iterations=4)] = 0
    M = np.maximum(M, add)
for poly in many('--cut'):
    pts = [tuple(float(v) * f for v in p.split(',')) for p in poly.split()]
    cut = Image.new('L', P.size, 0)
    ImageDraw.Draw(cut).polygon(pts, fill=255)
    M = M * (1 - np.asarray(cut.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float64) / 255)
# specks left behind by the shadow or the cut: keep only pieces at least 0.5% the size of the largest
lab, n = ndimage.label(M > 0.5)
if n > 1:
    sizes = ndimage.sum(np.ones_like(M), lab, range(1, n + 1))
    small = np.isin(lab, np.flatnonzero(sizes < sizes.max() * 0.005) + 1)
    M = np.where(ndimage.binary_dilation(small, iterations=2), 0, M)

B = backdrop(M)
al = np.clip((M - choke) / (1 - choke), 0, 1)
al3 = al[..., None]
F = np.where(al3 > 0.02, (I - (1 - al3) * B) / np.maximum(al3, 0.02), I)
F = np.where(al3 > 0.98, I, np.clip(F, 0, 1))              # the solid inside stays exactly as photographed
rgba = (np.dstack([F, al]) * 255).round().astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
img.save(out, quality=90, method=6) if out.lower().endswith('.webp') else img.save(out, optimize=True)

check = opt('--check', None)
if check:
    w = 900
    s = w / P.width
    small = (w, round(P.height * s))
    left = P.resize(small, Image.Resampling.LANCZOS)
    edge = Image.fromarray(((al > 0.5) * 255).astype(np.uint8)).resize(small).filter(ImageFilter.FIND_EDGES)
    edge = edge.filter(ImageFilter.MaxFilter(3))
    left.paste(Image.new('RGB', small, (0, 255, 90)), (0, 0), edge)
    # a grid every 250 of the photo's own px, labelled, to read --cut coordinates off
    d = ImageDraw.Draw(left)
    step = 250 * f * s
    for i in range(1, int(small[0] / step) + 1):
        d.line([(i * step, 0), (i * step, small[1])], fill=(255, 255, 255), width=1)
        d.text((i * step + 3, 3), str(i * 250), fill=(255, 255, 255))
    for j in range(1, int(small[1] / step) + 1):
        d.line([(0, j * step), (small[0], j * step)], fill=(255, 255, 255), width=1)
        d.text((3, j * step + 3), str(j * 250), fill=(255, 255, 255))
    right = Image.new('RGBA', small, (255, 0, 160, 255))
    right.alpha_composite(img.resize(small, Image.Resampling.LANCZOS))
    sheet = Image.new('RGB', (w * 2 + 12, small[1]), (20, 20, 20))
    sheet.paste(left, (0, 0)); sheet.paste(right.convert('RGB'), (w + 12, 0))
    sheet.save(check, quality=88)
print(out, P.size, f'subject covers {al.mean() * 100:.0f}% of the frame', f'(check: {check})' if check else '')
