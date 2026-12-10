"""A real brush stroke (dark ink on light paper: a scan, a phone photo, a generated picture) made ready for the brush stroke
effect (kit/stroke.js): the ink on nothing, and the path the brush took.

    uv run --with numpy --with pillow --with scipy python stroke_prep.py scan.png stroke.webp [--ink "#1b1917"] [--reverse] [--max 1400]

writes stroke.webp (the ink alone, its darkness as its alpha, so dry-brush streaks and soft edges stay; cropped to the
ink) and stroke.json: { size, path }. path is a circle ({ circle: { centre, r, start, sweep } }, fractions and degrees
clockwise from 12 o'clock) when the ink is a ring like an enso, otherwise its centre line ({ d: "M ... L ..." }, in the
picture's px), plus `width`, the stroke at its widest as a fraction of the picture's width.
The brush starts at the heavier end (a loaded brush presses hardest first); --reverse flips it. Specks flung clear of
the stroke are dropped: splatter reads as clip art."""
import json, sys
import numpy as np
from PIL import Image
from scipy import ndimage

a = sys.argv[1:]
if len(a) < 2:
    sys.exit(__doc__)
src, out = a[0], a[1]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
ink_hex = opt('--ink', '#1b1917')
INK = tuple(int(ink_hex[i:i + 2], 16) for i in (1, 3, 5))

im = Image.open(src)
if im.mode in ('RGBA', 'LA'):
    im = Image.alpha_composite(Image.new('RGBA', im.size, (255, 255, 255, 255)), im.convert('RGBA'))
lum = np.asarray(im.convert('L')).astype(np.float64) / 255
paper, dark = np.percentile(lum, 90), np.percentile(lum, 0.5)
al = np.clip((paper - 0.03 - lum) / max(0.05, paper - 0.03 - dark), 0, 1) ** 0.85

# drop specks flung clear of the stroke: keep only ink within a short reach of the largest body of ink
solid = al > 0.25
lab, n = ndimage.label(solid)
if n > 1:
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    main = lab == (np.argmax(sizes) + 1)
    reach = ndimage.binary_dilation(main, iterations=max(3, int(0.012 * max(al.shape))))
    keep_lab = np.unique(lab[reach & solid])
    near = np.isin(lab, keep_lab[keep_lab > 0])
    near = ndimage.binary_dilation(near, iterations=4)
    al = al * near

ys, xs = np.nonzero(al > 0.04)
pad = 24
x0, y0 = max(0, xs.min() - pad), max(0, ys.min() - pad)
x1, y1 = min(al.shape[1], xs.max() + pad + 1), min(al.shape[0], ys.max() + pad + 1)
al = al[y0:y1, x0:x1]
big = int(opt('--max', 1400))                                       # the longest side, px
if max(al.shape) > big:
    f = big / max(al.shape)
    al = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).resize((round(al.shape[1] * f), round(al.shape[0] * f)),
                    Image.Resampling.LANCZOS)).astype(np.float64) / 255
h, w = al.shape
rgba = np.dstack([np.full_like(al, c) for c in INK] + [al * 255]).astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save(out, quality=92, method=6)

thick = 2 * ndimage.distance_transform_edt(al > 0.35).max()
ys, xs = np.nonzero(al > 0.5)
wt = al[ys, xs]
# a circle through the ink (Kasa fit, weighted by how solid it is)
A = np.column_stack([xs, ys, np.ones_like(xs)]).astype(np.float64)
b = xs.astype(np.float64) ** 2 + ys.astype(np.float64) ** 2
sw = np.sqrt(wt)
cx2, cy2, c = np.linalg.lstsq(A * sw[:, None], b * sw, rcond=None)[0]
cx, cy = cx2 / 2, cy2 / 2
r = float(np.sqrt(max(1e-6, c + cx ** 2 + cy ** 2)))
rad = np.hypot(xs - cx, ys - cy)
ring = np.mean(np.abs(rad - r) < r * 0.25)
ang = (np.degrees(np.arctan2(xs - cx, -(ys - cy))) + 360) % 360
cover = np.bincount(ang.astype(int) % 360, weights=wt, minlength=360)
covered = np.mean(cover > cover.max() * 0.04)
reverse = '--reverse' in a

if ring > 0.85 and covered > 0.6 and r < 2 * max(w, h):
    # an enso: the gap is the longest run of empty degrees; the stroke goes round from one side of it to the other
    sm = np.convolve(np.concatenate([cover[-3:], cover, cover[:3]]), np.ones(7) / 7, 'same')[3:-3]
    thin = sm < sm.max() * 0.04
    best, run, start = (0, 0), 0, 0
    for k in range(720):
        if thin[k % 360]:
            start = k if run == 0 else start
            run += 1
            best = max(best, (run, start))
        else:
            run = 0
    gap_len, gap_start = best
    s_deg, e_deg = (gap_start + gap_len) % 360, gap_start % 360       # clockwise: starts after the gap, ends at it
    sweep = (e_deg - s_deg) % 360
    mass = lambda d0, d1: sum(cover[int(d) % 360] for d in np.arange(d0, d1))
    heavy_start = mass(s_deg, s_deg + 25) >= mass(e_deg - 25, e_deg)
    if heavy_start == reverse:                                          # go the other way round
        s_deg, sweep = e_deg, -sweep
    path = {'circle': {'centre': [round(cx / w, 4), round(cy / h, 4)], 'r': round(r / w, 4), 'start': int(s_deg), 'sweep': int(sweep)}}
else:
    # a sweep or a line: its centre line, from the ink's weighted middle in 28 slices along its main axis
    m = np.array([np.average(xs, weights=wt), np.average(ys, weights=wt)])
    cov = np.cov(np.vstack([xs - m[0], ys - m[1]]), aweights=wt)
    axis = np.linalg.eigh(cov)[1][:, -1]
    t = (xs - m[0]) * axis[0] + (ys - m[1]) * axis[1]
    lo, hi = np.percentile(t, 0.5), np.percentile(t, 99.5)
    edges = np.linspace(lo, hi, 29)
    pts, mass = [], []
    for i in range(28):
        sel = (t >= edges[i]) & (t < edges[i + 1])
        if sel.sum() < 3:
            continue
        pts.append([np.average(xs[sel], weights=wt[sel]), np.average(ys[sel], weights=wt[sel])])
        mass.append(wt[sel].sum())
    pts = np.array(pts)
    k = max(1, len(pts) // 6)
    if (np.sum(mass[:k]) < np.sum(mass[-k:])) != reverse:              # start at the heavier end
        pts = pts[::-1]
    path = {'d': 'M ' + ' L '.join(f'{x:.1f} {y:.1f}' for x, y in pts)}
path['width'] = round(float(thick) / w, 4)
json.dump({'size': [w, h], 'path': path}, open(out.rsplit('.', 1)[0] + '.json', 'w'))
print(out, f'{w}x{h}', 'circle' if 'circle' in path else 'line', path.get('circle', ''), 'width', path['width'])
