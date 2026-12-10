#!/usr/bin/env python3
"""Visual essence kit: measure what makes a set of images look like itself, then test the description blind.

  python3 -I essence.py fetch <x-status-url | post-id | image-url>... --out DIR
  python3 -I essence.py search "<the look's name, or what it looks like>" --out DIR [--n 40] [--min 800]
  python3 -I essence.py frames <video> --out DIR [--fps 2] [--scenes 0.3]
  python3 -I essence.py sheet <img-or-folder>... --out FILE [--cols N] [--width 2400] [--labels]
  python3 -I essence.py grid <img> --out FILE [--step 100]
  python3 -I essence.py zoom <img> BOX --scale N --out FILE
  python3 -I essence.py probe <img> BOX
  python3 -I essence.py palette <img> [BOX] [--k 8]
  python3 -I essence.py ink <img> BOX [--below V | --above V] [--rows]
  python3 -I essence.py set <img-or-folder>... [--json FILE]
  python3 -I essence.py shot <html-file-or-url> --size WxH [--scale 2] [--wait 4000] [--digest FILE] --out FILE
  python3 -I essence.py site <digest.json>
  python3 -I essence.py blind --real <img>... --ours <img>... [--weak <img>...] --out DIR --key FILE
                              [--width 1080] [--phone 780] [--aspect auto|W:H] [--trim F] [--seed N] [--match [--match-video CRF]]
  python3 -I essence.py score --key FILE --rank "c a f b e d" [--called "a=hand b=templated"] --caught "b f"
                              [--log FILE]
  python3 -I essence.py reply <agent-output-file>
  python3 -I essence.py page <work-dir>
  python3 -I essence.py check <work-dir>

BOX is x0,y0,x1,y1: fractions of the image (every value <= 1) or pixels. Images are read as sRGB (ICC profiles
converted, EXIF rotation applied, transparency flattened onto white). Colours are OKLab / OKLCH. Every writer takes --out.

fetch    X/Twitter posts by URL or id through the syndication API (token=a, else the real token computed with node):
         photos at ?name=orig as <id>-<n>.jpg (.png when the original is PNG), each video's best mp4 as <id>-<n>.mp4,
         the quoted post's media as q<quoted-id>-<n>.*. Other http(s) URLs are saved as they are. One entry per file
         goes into DIR/refs.json (re-fetching a file replaces its entry); DIR/.gitignore keeps the images out of git.
         1 s between requests; stops on HTTP 429.
search   Cosmos's public search, signed out, in headless Chrome: each result's full-size file in the order shown
         (cosmos-01.jpg...), skipping videos and files under --min px on the long side; DIR/search.json (file, source,
         page, note) and DIR/sheet.jpg to choose from. Pinterest answers automated searches with no pins, so it isn't
         searched. Nothing joins the set by itself: copy the pieces you choose into refs/ with their refs.json entries.
frames  one frame every 1/fps s, or with --scenes T the first frame plus each frame whose scene score is above T
         (--fps unused then), with each kept frame's time.
sheet    contact sheet: every tile keeps its aspect inside equal cells; --labels writes the file stem under it.
grid     the image with lines every --step px (cyan x, magenta y) and their pixel values, for picking boxes.
zoom     nearest-neighbour crop, so pixels stay square. Save it as .png.
probe    texture verdict for one box of plain tone (avoid edges and type); a lead to confirm at the zoom, not proof.
palette  k-means in OKLab on a copy at most 400 px long, near-duplicates merged (dE_OK < 0.03).
ink      bbox of pixels darker than --below (default 110) or lighter than --above, in px, as a BOX and in % of the
         image; --rows adds each run of inked rows (its height is the cap height on caps-only lines; pitch is top
         to top), in px and % of the width.
set      one row per image, then median [min-max] per column; --json writes rows and summary. Measured on a copy
         512 px on its long side: L and C (OKLCH), top 3 colours (k 6), flat (8x8 blocks with L std < 0.01), mass
         (centroid of gradient magnitude, x,y fractions), edge (mean |grad L| per px), black (L < 0.08) and white
         (L > 0.97). At full size: grain sigma and r on near-flat 32 px blocks (the 9x9-smoothed grey varies < 2 levels
         over the block plus 8 px); '–' when no block is flat. Grain sigma under 1 means clean digital flats.
shot     a screenshot with Chrome's command line (--wait is its virtual time budget). Chrome lays pages out at least
         500 px wide: a narrower local file is forced to the width, a URL is cropped. --digest FILE runs site.js in a
         local HTML file and saves its JSON. A live URL needs a browser tool: evaluate site.js in the tab and save the
         string it returns.
site     readable summary of a site.js digest.
blind    a blind round for a critic subagent: --trim F off every side, centre-crop to one aspect (auto = median of
         --real; warns past 20% area lost), resize to --width, sRGB JPEG q 88 without metadata, letters a.jpg... in a
         seeded shuffle, phone copies (--phone 0 skips), sheet.jpg. Max 26 images. --out must be new or empty, and the
         key must live outside it. --match first shrinks --ours and --weak to the reals' median long side and saves
         them once as JPEG (--match-quality, default 80), so every piece has one file history. --match-video CRF
         (originals that are stills from a reel) first passes them once through H.264 in 4:2:0 at that CRF.
score    a round's two critics against the key. The ranking critic (--rank best first, --called) has no control: a
         good copy may out-rank weaker originals. Quality holds if ours' mean rank <= real's, ours are called generated
         or templated no more often than the real pieces, and none of ours is last among real and ours. The same-hand
         critic (--caught, the letters it picked as not by the designer) has two controls: every weak piece caught, and
         under half the real pieces accused; essence holds if the share of ours caught <= the share of real accused.
         VOID if a control failed (run one new same-hand critic); PASS if quality and essence both hold; INCOMPLETE
         with one critic only. With --log it compares the round with the best earlier one: a PASS first, then the
         smaller share of ours caught, then the smaller rank gap.
reply    the final reply of an agent that starts none of its own, read from its transcript (the output path its launch
         returned): prints its last message and exits 0 once it has finished, prints nothing and exits 1 until then.
         Wait in Monitor with: until E reply <path> > <file>; do sleep 30; done
page     <work-dir>/essence.json -> <work-dir>/page/index.html and page/img/ (opens from disk, no network).
check    validates <work-dir>/essence.json, prints every problem and exits 1 if there are any.

probe measures (grey 0-255; JPEG files skip the 8x8 block peaks at 8, 4 and 2.7 px on the axes):
  periodic  strongest frequency in the fine detail (picture removed with a 9x9 box blur), periods 2.2-16 px, divided
            by the median of its own frequency ring, so smooth and blurred textures don't fake a peak. Random
            texture stays under ~5. "+90°" is the same ratio a quarter turn round: a dot screen has both, lines one.
  noise     std of the 3x3 high-pass residual. Film grain on a photo about 4 to 15; clean flat under 2; 1-bit dither
            and threshold art 60+.
  levels    grey levels covering 95% of the box. Threshold / 1-bit dither: 2 to 6 (more with JPEG halo).
  colours   distinct colours after 5-bit rounding, for posterize and flat spot inks.
  bimodal   share of pixels near the darkest or lightest end. Dither and threshold: above 0.8.
  r         lag-1 autocorrelation of the 9x9 residual, mean of horizontal and vertical: near 0 is per-pixel digital
            noise, 0.4-0.7 film-like clumped grain, below -0.3 pixel checkerboards (ordered dither).
  patchy    std / mean of the residual's strength over 16 px tiles: grain and screens are even (under 0.35), edges,
            type and picture detail are patchy (0.4-1.3).
  verdict, first match: flat if noise < 1.5 · dither if ratio >= 15 on the 8 px pixel lattice with r < -0.3 ·
            regular screen if patchy < 0.35 and (ratio >= 50, or ratio >= 15 with +90° >= 8) · dither or threshold if
            bimodal >= 0.8 and levels <= 24 · grain if ratio < 15, patchy < 0.35 and noise < 20 · look at the zoom.
            A "regular screen" can be lines (engraving, scanlines) when +90° is low: check the zoom.
probe calibration, synthetic 400 px images, box 0.1,0.1,0.9,0.9:
  image                                  period  ratio    +90°     noise  levels  bimodal  r      patchy  verdict
  45° halftone, 3 px, JPEG q 85          3.00    1495     1494     70.4   171     0.66     0.06   0.13    screen
  45° halftone, 4 px, JPEG q 85          4.00    2130     2129     62.3   159     0.73     0.34   0.10    screen
  45° halftone, 6 px, JPEG q 85          5.99    2520     2520     48.0   140     0.82     0.62   0.12    screen
  45° halftone, 7.8 px downscaled to 2.6 2.60    2730     2728     70.4   177     0.60    -0.12   0.18    screen
  Floyd-Steinberg dither, PNG            2.26    7.2      1.8      123    2       1.00    -0.41   0.09    dither
  Bayer 4x4 dither, PNG                  2.82    4.5e6    3.8e6    119    2       1.00    -0.59   0.08    dither
  Gaussian noise blurred 0.8 px (film)   -       3.6      2.1      4.9    33      0.21     0.62   0.06    grain
  Gaussian noise unblurred (digital)     -       3.7      2.7      9.4    33      0.23    -0.01   0.05    grain
  flat field, PNG and JPEG               -       -        -        0.0    1       -        -      -       flat
  The same dithers as JPEG q 85 still read dither (11-15 levels, bimodal 1.00); 1-bit halftones read screen.
  On real JPEG posters: a 4 px 45° halftone after downscaling scored 18-45 with an equal +90° peak; grain 4-13;
  pixel squares, type and UI gave on-axis peaks up to ~90 that patchy 1.1+ ruled out; concrete, rock and leaves
  gave "look at the zoom".
"""
import argparse
import html
import io
import json
import math
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms, ImageDraw, ImageFont, ImageOps

HERE = Path(__file__).resolve().parent
LANCZOS, NEAREST = Image.Resampling.LANCZOS, Image.Resampling.NEAREST
SRGB = ImageCms.createProfile("sRGB")
LUMA = np.array([0.299, 0.587, 0.114])
RATIOS = {"1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "2:3": 2 / 3, "9:16": 9 / 16, "16:9": 16 / 9, "3:5": 3 / 5}


def load(path, hint=None):
    im = Image.open(path)
    icc, mode = im.info.get("icc_profile"), im.mode
    if hint and im.format == "JPEG":
        im.draft("RGB", hint)
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info:
        im = Image.alpha_composite(Image.new("RGBA", im.size, "white"), im.convert("RGBA"))
    if im.mode not in ("RGB", "CMYK"):
        im = im.convert("RGB")
    if icc and mode in ("RGB", "RGBA", "CMYK"):
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), SRGB, outputMode="RGB")
    return im.convert("RGB")


IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".tif", ".tiff", ".bmp")


def image_paths(items):
    """Each argument as given, or a folder's image files, sorted (videos and JSON are skipped)."""
    out = []
    for item in items:
        p = Path(item)
        out += sorted(str(f) for f in p.iterdir() if f.suffix.lower() in IMAGE_EXTS) if p.is_dir() else [item]
    if not out:
        sys.exit(f"no images in {' '.join(items)}")
    return out


def save(im, path, quality=90):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix.lower() in (".jpg", ".jpeg"):
        im.save(path, "JPEG", quality=quality)
    else:
        im.save(path)
    return path


def parse_box(box, W, H):
    v = [float(t) for t in (re.split(r"[,\s]+", box.strip()) if isinstance(box, str) else box)]
    if len(v) != 4:
        raise ValueError(f"a BOX is x0,y0,x1,y1, got {box!r}")
    if max(v) <= 1:
        v = [v[0] * W, v[1] * H, v[2] * W, v[3] * H]
    x0, y0, x1, y1 = (int(round(t)) for t in v)
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    if x1 <= x0 or y1 <= y0:
        raise ValueError(f"box {box} is empty inside a {W}x{H} image")
    return x0, y0, x1, y1


def box_blur(a, k):
    p = np.pad(a, k // 2, mode="edge")
    c = np.pad(p.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def lag1(a, mask=None):
    rs = []
    for u, v, m in ((a[:, :-1], a[:, 1:], None if mask is None else mask[:, :-1] & mask[:, 1:]),
                    (a[:-1], a[1:], None if mask is None else mask[:-1] & mask[1:])):
        if m is not None:
            u, v = u[m], v[m]
        u, v = u.ravel() - u.mean(), v.ravel() - v.mean()
        d = math.sqrt((u * u).sum() * (v * v).sum())
        rs.append((u * v).sum() / d if d else math.nan)
    return float(np.mean(rs))


def oklab(rgb):
    c = np.asarray(rgb, float) / 255
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    lms = np.cbrt(lin @ np.array([[0.4122214708, 0.2119034982, 0.0883024619],
                                  [0.5363325363, 0.6806995451, 0.2817188376],
                                  [0.0514459929, 0.1073969566, 0.6299787005]]))
    return lms @ np.array([[0.2104542553, 1.9779984951, 0.0259040371],
                           [0.7936177850, -2.4285922050, 0.7827717662],
                           [-0.0040720468, 0.4505937099, -0.8086757660]])


def srgb8(lab):
    lms = np.asarray(lab, float) @ np.array([[1, 1, 1], [0.3963377774, -0.1055613458, -0.0894841775],
                                             [0.2158037573, -0.0638541728, -1.2914855480]])
    lin = np.clip((lms ** 3) @ np.array([[4.0767416621, -1.2684380046, -0.0041960863],
                                         [-3.3077115913, 2.6097574011, -0.7034186147],
                                         [0.2309699292, -0.3413193965, 1.7076147010]]), 0, 1)
    c = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    return np.clip(np.round(c * 255), 0, 255).astype(int)


def hexc(lab):
    return "#{:02X}{:02X}{:02X}".format(*srgb8(lab))


def oklch(lab):
    L, a, b = lab
    return f"oklch({L:.3f} {math.hypot(a, b):.3f} {math.degrees(math.atan2(b, a)) % 360:.0f})"


def kmeans(lab, k, merge=0.03):
    rng = np.random.default_rng(1)
    if len(lab) > 40000:
        lab = lab[rng.choice(len(lab), 40000, replace=False)]
    cen = [lab[rng.integers(len(lab))]]
    for _ in range(k - 1):
        d = ((lab[:, None] - np.array(cen)[None]) ** 2).sum(-1).min(1)
        if not d.sum():
            break
        cen.append(lab[rng.choice(len(lab), p=d / d.sum())])
    cen = np.array(cen)
    for _ in range(40):
        idx = ((lab[:, None] - cen[None]) ** 2).sum(-1).argmin(1)
        new = np.array([lab[idx == j].mean(0) if (idx == j).any() else cen[j] for j in range(len(cen))])
        if np.allclose(new, cen):
            break
        cen = new
    groups = [[c, n] for c, n in zip(cen, np.bincount(idx, minlength=len(cen)).astype(float)) if n]
    while len(groups) > 1:
        d, i, j = min((np.linalg.norm(groups[i][0] - groups[j][0]), i, j)
                      for i in range(len(groups)) for j in range(i + 1, len(groups)))
        if d >= merge:
            break
        (ci, ni), (cj, nj) = groups[i], groups[j]
        groups[i] = [(ci * ni + cj * nj) / (ni + nj), ni + nj]
        del groups[j]
    total = sum(n for _, n in groups)
    return sorted(((c, n / total) for c, n in groups), key=lambda g: -g[1])


def font(size):
    return ImageFont.load_default(size=max(10, int(size)))


def fit_text(draw, text, fnt, width):
    while text and draw.textlength(text, font=fnt) > width:
        text = text[:-2] + "…"
    return text


# fetch ---------------------------------------------------------------------------------------------------------------

LAST = [0.0]


def get(url):
    time.sleep(max(0.0, LAST[0] + 1 - time.time()))
    LAST[0] = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
            return r.read(), r.headers.get_content_type()
    except urllib.error.HTTPError as e:
        if e.code == 429:
            sys.exit(f"HTTP 429 from {urllib.parse.urlsplit(url).netloc}: rate limited, stopped here. Wait before fetching more.")
        raise


def tweet(tid):
    why = ""
    for token in ("a", "computed"):
        if token == "computed":
            if not shutil.which("node"):
                raise ValueError(f"post {tid}: token=a failed ({why}) and node is not installed to compute the real token")
            js = f"process.stdout.write(((Number('{tid}')/1e15)*Math.PI).toString(36).replace(/(0+|\\.)/g,''))"
            token = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout
        try:
            body, _ = get(f"https://cdn.syndication.twimg.com/tweet-result?id={tid}&lang=en&token={token}")
        except urllib.error.HTTPError as e:
            why = f"HTTP {e.code}"
            continue
        t = json.loads(body) if body.strip() else {}
        if t.get("__typename") == "Tweet":
            return t
        why = t.get("__typename") or "empty answer"
    raise ValueError(f"post {tid}: the syndication API returned no post ({why})")


def tweet_media(t):
    out = []
    for m in t.get("mediaDetails", []):
        if m["type"] == "photo":
            url = m["media_url_https"]
            out.append((url + "?name=orig", url.rsplit(".", 1)[-1].lower()))
        else:
            mp4 = [v for v in m["video_info"]["variants"] if v.get("content_type") == "video/mp4"]
            out.append((max(mp4, key=lambda v: v.get("bitrate", 0))["url"], "mp4"))
    return out


def cmd_fetch(a):
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / ".gitignore").write_text("*\n!.gitignore\n!refs.json\n")
    log = out / "refs.json"
    refs = json.loads(log.read_text()) if log.exists() else []

    def keep(name, data, info):
        (out / name).write_bytes(data)
        refs[:] = [r for r in refs if r["file"] != name] + [{"file": name, **info}]
        log.write_text(json.dumps(refs, indent=1, ensure_ascii=False) + "\n")
        print(f"  {out / name}  {len(data) // 1024} KB")

    failed = 0
    for item in a.items:
        m = re.search(r"(?:twitter|x)\.com/[^/]+/status(?:es)?/(\d+)", item)
        tid = m.group(1) if m else item if item.isdigit() else None
        try:
            if tid:
                t = tweet(tid)
                for prefix, p in [("", t)] + ([("q", t["quoted_tweet"])] if t.get("quoted_tweet") else []):
                    user = p["user"]["screen_name"]
                    info = {"source": f"https://x.com/{user}/status/{p['id_str']}", "maker": user, "date": p["created_at"][:10],
                            "likes": p.get("favorite_count"), "text": p.get("text", "")[:200]}
                    media = tweet_media(p)
                    print(f"{info['source']}: {len(media)} media, {info['likes']} likes, {info['date']}")
                    for n, (url, ext) in enumerate(media, 1):
                        keep(f"{prefix}{p['id_str']}-{n}.{ext}", get(url)[0], info)
            elif item.startswith(("http://", "https://")):
                data, ctype = get(item)
                name = re.sub(r"[^A-Za-z0-9._-]", "_", Path(urllib.parse.urlsplit(item).path).name) or "image"
                if not Path(name).suffix:
                    name += {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}.get(ctype, "")
                print(item)
                keep(name, data, {"source": item, "maker": None, "date": None, "likes": None, "text": None})
            else:
                raise ValueError(f"{item}: not an X/Twitter status URL, a post id or an http(s) URL")
        except (ValueError, urllib.error.URLError) as e:
            print(f"error: {item}: {e}")
            failed += 1
    print(f"refs: {log} ({len(refs)} entries)")
    if failed:
        sys.exit(1)


def cmd_search(a):
    exe = chrome()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / ".gitignore").write_text("*\n!.gitignore\n!search.json\n")
    page = "https://www.cosmos.so/search/elements/" + urllib.parse.quote(a.query)
    with tempfile.TemporaryDirectory() as profile:
        dom = subprocess.run([exe, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--window-size=1280,2400",
                              f"--virtual-time-budget={a.wait}", "--dump-dom", page],
                             capture_output=True, text=True, timeout=300).stdout
    found, seen = [], set()
    for tile in dom.split('data-elt-id="')[1:]:
        img = re.search(r'<img[^>]*data-testid="element-image-img"[^>]*>', tile)
        uid = img and re.search(r"cdn\.cosmos\.so/([0-9a-f-]{36})", img.group(0))
        if uid and uid.group(1) not in seen:
            seen.add(uid.group(1))
            alt = re.search(r'alt="([^"]*)"', img.group(0))
            found.append((tile.split('"', 1)[0], uid.group(1), html.unescape(alt.group(1)) if alt else ""))
    if not found:
        raise ValueError(f"{page} showed no results: try other words, or a longer --wait")
    print(f"{page}: {len(found)} results, downloading up to {a.n}")
    rows = []
    for eid, uid, note in found[:a.n]:
        url = f"https://cdn.cosmos.so/{uid}"
        try:
            data, _ = get(url)
            im = Image.open(io.BytesIO(data))
        except (urllib.error.URLError, OSError) as e:
            print(f"  skipped {url}: {e}")
            continue
        if max(im.size) < a.min:
            print(f"  skipped {url}: {im.width}x{im.height}, under {a.min} px on its long side")
            continue
        name = f"cosmos-{len(rows) + 1:02d}." + {"PNG": "png", "WEBP": "webp", "GIF": "gif"}.get(im.format, "jpg")
        (out / name).write_bytes(data)
        rows.append({"file": name, "source": url, "page": f"https://www.cosmos.so/e/{eid}", "search": page,
                     "size": list(im.size), "note": note})
        print(f"  {out / name}  {im.width}x{im.height}")
    (out / "search.json").write_text(json.dumps({"query": a.query, "results": rows}, indent=1, ensure_ascii=False) + "\n")
    if rows:
        cols = math.ceil(math.sqrt(len(rows)))
        ims = [load(out / r["file"], (2 * 2400 // cols,) * 2) for r in rows]
        sheet = contact(ims, [Path(r["file"]).stem for r in rows], cols, 2400, max(14, 2400 // cols // 16))
        print(f"sheet: {save(sheet, out / 'sheet.jpg')} ({len(rows)} pieces); list: {out / 'search.json'}")


# frames, sheet, grid, zoom --------------------------------------------------------------------------------------------

def cmd_frames(a):
    ff = shutil.which("ffmpeg")
    if not ff:
        raise ValueError("ffmpeg is not installed")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    if a.scenes is None:
        vf, pattern, extra = f"fps={a.fps},showinfo", "frame-%04d.jpg", []
    else:
        vf, pattern, extra = f"select='eq(n,0)+gt(scene,{a.scenes})',showinfo", "scene-%03d.jpg", ["-fps_mode", "vfr"]
    r = subprocess.run([ff, "-hide_banner", "-nostats", "-y", "-i", a.video, "-vf", vf, *extra, "-q:v", "2", str(out / pattern)],
                       capture_output=True, text=True)
    if r.returncode:
        raise ValueError(r.stderr.strip().splitlines()[-1])
    times = [float(t) for t in re.findall(r"pts_time:\s*([-\d.]+)", r.stderr)]
    if a.scenes is None:
        print(f"{len(times)} frames at {a.fps} fps, {1 / a.fps:g} s apart: {out / 'frame-0001.jpg'} .. frame-{len(times):04d}.jpg")
    else:
        print(f"{len(times)} frames (the first, then scene score > {a.scenes}):")
        for i, t in enumerate(times, 1):
            print(f"  {out / f'scene-{i:03d}.jpg'}  {t:7.2f} s")


def contact(ims, labels, cols, width, label_px):
    cols = min(cols, len(ims))
    gap = max(6, width // 240)
    cw = (width - gap * (cols + 1)) // cols
    ch = round(cw * float(np.median([im.height / im.width for im in ims])))
    lh = round(label_px * 1.6) if labels else 0
    sheet = Image.new("RGB", (width, gap + math.ceil(len(ims) / cols) * (ch + lh + gap)), (232, 231, 227))
    d, fnt = ImageDraw.Draw(sheet), font(label_px)
    for i, im in enumerate(ims):
        x, y = gap + i % cols * (cw + gap), gap + i // cols * (ch + lh + gap)
        t = ImageOps.contain(im, (cw, ch), LANCZOS)
        sheet.paste(t, (x + (cw - t.width) // 2, y + (ch - t.height) // 2))
        if labels:
            d.text((x + cw / 2, y + ch + lh / 2), fit_text(d, labels[i], fnt, cw), fill=(25, 25, 25), font=fnt, anchor="mm")
    return sheet


def cmd_sheet(a):
    a.images = image_paths(a.images)
    cols = a.cols or math.ceil(math.sqrt(len(a.images)))
    cell = 2 * a.width // cols
    ims = [load(p, (cell, cell)) for p in a.images]
    sheet = contact(ims, [Path(p).stem for p in a.images] if a.labels else None, cols, a.width, max(14, a.width // cols // 16))
    print(f"{save(sheet, a.out)}: {len(ims)} images, {min(cols, len(ims))} columns, {sheet.width}x{sheet.height}")


def cmd_grid(a):
    im = load(a.img)
    w, h, s = *im.size, a.step
    d = ImageDraw.Draw(im)
    lw, fnt = max(1, round(max(w, h) / 1500)), font(min(s * 0.3, max(11, max(w, h) / 90)))
    for x in range(0, w, s):
        d.line([(x, 0), (x, h)], fill=(0, 225, 255), width=lw)
    for y in range(0, h, s):
        d.line([(0, y), (w, y)], fill=(255, 0, 200), width=lw)
    for x in range(0, w, s):
        for y in range(0, h, 4 * s):
            d.text((x + 4, y + s / 2), str(x), fill=(0, 225, 255), font=fnt, anchor="lm", stroke_width=2, stroke_fill=(0, 0, 0))
    for y in range(s, h, s):
        for x in range(2 * s, w, 4 * s):
            d.text((x + 4, y + 3), str(y), fill=(255, 80, 220), font=fnt, anchor="lt", stroke_width=2, stroke_fill=(0, 0, 0))
    print(f"{save(im, a.out)}: {w}x{h} px, lines every {s} px (cyan x, magenta y)")


def cmd_zoom(a):
    im = load(a.img)
    x0, y0, x1, y1 = parse_box(a.box, *im.size)
    z = im.crop((x0, y0, x1, y1))
    z = z.resize((z.width * a.scale, z.height * a.scale), NEAREST)
    print(f"{save(z, a.out)}: box {x0},{y0},{x1},{y1} px of {im.width}x{im.height}, x{a.scale} -> {z.width}x{z.height}")


# probe ---------------------------------------------------------------------------------------------------------------

def probe(rgb, jpeg):
    q = rgb.astype(int) // 8
    colours = len(np.unique(q[..., 0] * 1024 + q[..., 1] * 32 + q[..., 2]))
    g = rgb @ LUMA
    n0, n1 = g.shape
    r3 = g - box_blur(g, 3)
    a = g - box_blur(g, 9)
    tiles = r3[:n0 // 16 * 16, :n1 // 16 * 16].reshape(n0 // 16, 16, n1 // 16, 16).std(axis=(1, 3))
    hist = np.bincount(np.clip(g, 0, 255).astype(int).ravel(), minlength=256)
    lo, hi = np.percentile(g, 2), np.percentile(g, 98)
    span = max(hi - lo, 1)
    p = {"noise": float(r3.std()), "mean": float(g.mean()), "lo": float(lo), "hi": float(hi),
         "levels": int(np.searchsorted(np.cumsum(np.sort(hist)[::-1]), 0.95 * hist.sum()) + 1), "colours": colours,
         "bimodal": float(((g < lo + 0.2 * span) | (g > hi - 0.2 * span)).mean()),
         "patchy": float(tiles.std() / tiles.mean()) if tiles.size >= 4 and tiles.mean() else math.nan,
         "period": math.nan, "angle": math.nan, "ratio": math.nan, "twin": math.nan, "locked": False, "r": math.nan}
    if p["noise"] < 1.5:
        return p
    F = np.abs(np.fft.fftshift(np.fft.fft2(a * np.outer(np.hanning(n0), np.hanning(n1)))))
    fy, fx = np.meshgrid((np.arange(n0) - n0 // 2) / n0, (np.arange(n1) - n1 // 2) / n1, indexing="ij")
    rad = np.hypot(fy, fx)
    band = (rad > 1 / 16) & (rad < 1 / 2.2)
    if jpeg:
        for k in (1, 2, 3):
            band &= ~((np.abs(np.abs(fx) - k / 8) < 1.5 / n1) & (np.abs(fy) < 1.5 / n0))
            band &= ~((np.abs(np.abs(fy) - k / 8) < 1.5 / n0) & (np.abs(fx) < 1.5 / n1))
    idx = np.flatnonzero(band)
    ring = np.round(rad.ravel()[idx] * min(n0, n1)).astype(int)
    order = np.argsort(ring, kind="stable")
    idx, ring, vals = idx[order], ring[order], F.ravel()[idx[order]]
    cuts = np.flatnonzero(np.diff(ring)) + 1
    med = np.repeat([np.median(v) for v in np.split(vals, cuts)], np.diff(np.r_[0, cuts, len(vals)]))
    R = np.zeros(F.size)
    R[idx] = vals / np.maximum(med, 1e-9)
    R = R.reshape(F.shape)
    py, px = np.unravel_index(np.argmax(R), F.shape)

    def vertex(m, c, q):
        return 0.5 * (m - q) / (m - 2 * c + q) if m - 2 * c + q else 0.0

    vy = (py + vertex(F[py - 1, px], F[py, px], F[py + 1, px]) - n0 // 2) / n0
    vx = (px + vertex(F[py, px - 1], F[py, px], F[py, px + 1]) - n1 // 2) / n1
    ty, tx = n0 // 2 + round(vx * n0), n1 // 2 - round(vy * n1)
    p.update(period=1 / math.hypot(vy, vx), angle=math.degrees(math.atan2(-vy, vx)) % 90, ratio=float(R[py, px]),
             twin=float(R[max(ty - 2, 0):ty + 3, max(tx - 2, 0):tx + 3].max()),
             locked=all(abs(8 * abs(v) - round(8 * abs(v))) < 0.03 for v in (vx, vy)), r=lag1(a))
    return p


def verdict(p):
    dither = f"dither or threshold ({p['levels']} levels, bimodal {p['bimodal']:.2f})"
    if p["noise"] < 1.5:
        return "flat"
    if p["ratio"] >= 15 and p["locked"] and p["r"] < -0.3:
        return dither
    if p["patchy"] < 0.35 and (p["ratio"] >= 50 or p["ratio"] >= 15 and p["twin"] >= 8):
        return f"regular screen (halftone or screentone): period {p['period']:.1f} px at {p['angle']:.0f}°"
    if p["bimodal"] >= 0.8 and p["levels"] <= 24:
        return dither
    if p["ratio"] < 15 and p["patchy"] < 0.35 and p["noise"] < 20:
        return f"grain (noise σ {p['noise']:.1f}, clumping r {p['r']:.2f})"
    return "look at the zoom"


def cmd_probe(a):
    src = Image.open(a.img)
    im = load(a.img)
    x0, y0, x1, y1 = parse_box(a.box, *im.size)
    jpeg = src.format == "JPEG"
    if a.width and a.width != im.width:
        s = a.width / im.width
        im = im.resize((a.width, max(1, round(im.height * s))), LANCZOS)
        x0, y0, x1, y1 = (round(v * s) for v in (x0, y0, x1, y1))
        jpeg = False
    if min(x1 - x0, y1 - y0) < 32:
        raise ValueError(f"probe needs a box at least 32 px each way, this one is {x1 - x0}x{y1 - y0}")
    note = ""
    if max(x1 - x0, y1 - y0) > 1024:
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        x0, x1 = max(x0, cx - 512), min(x1, cx + 512)
        y0, y1 = max(y0, cy - 512), min(y1, cy + 512)
        note = "  (measured the central 1024 px)"
    p = probe(np.asarray(im.crop((x0, y0, x1, y1)), float), jpeg)
    at = f", at {a.width} px wide" if a.width else ""
    jpeg = ", JPEG: block periods 8/4/2.7 px on the axes skipped" if jpeg else ""
    print(f"probe {Path(a.img).name} box {x0},{y0},{x1},{y1} px ({x1 - x0}x{y1 - y0}){at}{note}{jpeg}")
    print(f"  tone      mean {p['mean']:.0f}, range {p['lo']:.0f}-{p['hi']:.0f}")
    if p["noise"] < 1.5:
        print("  periodic  no fine texture to measure")
    else:
        print(f"  periodic  period {p['period']:.2f} px at {p['angle']:.0f}°, peak/ring median {p['ratio']:.1f}, "
              f"at +90° {p['twin']:.1f} ({'dots' if p['twin'] >= 8 else 'lines or none'})"
              + ("; on the 8 px pixel lattice" if p["locked"] else ""))
    print(f"  texture   noise {p['noise']:.2f}  levels(95%) {p['levels']}  colours(5-bit) {p['colours']}  "
          f"bimodal {p['bimodal']:.2f}  clumping r {p['r']:.2f}  patchy {p['patchy']:.2f}")
    print(f"verdict: {verdict(p)}")


# edge ----------------------------------------------------------------------------------------------------------------

def edge_rises(g, min_step=40.0, reach=6):
    """The 10-90% rise, in px, of the strongest step in each row and each column of g (grey levels 0-255)."""
    rises, steps = [], []
    for arr in (g, g.T):
        d = np.abs(np.diff(arr, axis=1))
        for r in range(arr.shape[0]):
            j = int(np.argmax(d[r]))
            if j - reach + 1 < 0 or j + reach + 1 > arr.shape[1]:
                continue
            p = arr[r, j - reach + 1:j + reach + 1]
            if p[-1] < p[0]:
                p = p[::-1]
            lo, hi = p[:2].mean(), p[-2:].mean()
            if hi - lo < min_step:
                continue
            t10, t90 = lo + 0.1 * (hi - lo), lo + 0.9 * (hi - lo)
            k = reach - 1
            while k > 0 and p[k] > t10:
                k -= 1
            x10 = k + ((t10 - p[k]) / (p[k + 1] - p[k]) if p[k + 1] != p[k] else 0)
            k = reach
            while k < len(p) - 1 and p[k] < t90:
                k += 1
            x90 = k - 1 + ((t90 - p[k - 1]) / (p[k] - p[k - 1]) if p[k] != p[k - 1] else 1)
            rises.append(x90 - x10)
            steps.append(hi - lo)
    return np.array(rises), np.array(steps)


def cmd_edge(a):
    im = load(a.img)
    x0, y0, x1, y1 = parse_box(a.box, *im.size)
    s = a.width / im.width
    im = im.resize((a.width, max(1, round(im.height * s))), LANCZOS)
    bx = [round(v * s) for v in (x0, y0, x1, y1)]
    if min(bx[2] - bx[0], bx[3] - bx[1]) < 16:
        raise ValueError("edge needs a box at least 16 px each way at the measuring width")
    r, st = edge_rises(np.asarray(im.crop(bx), float) @ LUMA)
    print(f"edge {Path(a.img).name} box {x0},{y0},{x1},{y1} px, measured at {a.width} px wide (box {','.join(map(str, bx))})")
    if len(r) < 10:
        print(f"  only {len(r)} steps of 40 levels or more: put the box over type or a hard edge")
        return
    print(f"  rise 10-90%  median {np.median(r):.2f} px  (p25-p75 {np.percentile(r, 25):.2f}-{np.percentile(r, 75):.2f}) "
          f"over {len(r)} steps, median step {np.median(st):.0f} levels")
    print("  compare it with the same kind of edge on the originals at the same width: about 1 px is a crisp edge, "
          "and a glow, blur or ink spread reads as more")


# palette, ink --------------------------------------------------------------------------------------------------------

def cmd_palette(a):
    im = load(a.img)
    box = parse_box(a.box, *im.size) if a.box else (0, 0, *im.size)
    c = im.crop(box)
    c.thumbnail((400, 400), LANCZOS)
    lab = oklab(np.asarray(c)).reshape(-1, 3)
    print(f"palette of {Path(a.img).name}, box {','.join(map(str, box))} px, k {a.k}, measured at {c.width}x{c.height}")
    for cen, share in kmeans(lab, a.k):
        print(f"  {hexc(cen)}  {oklch(cen):<24} {100 * share:5.1f}%")
    L, C = lab[:, 0], np.hypot(lab[:, 1], lab[:, 2])
    print(f"L p5-p95 {np.percentile(L, 5):.2f}-{np.percentile(L, 95):.2f} · mean chroma {C.mean():.3f} · "
          f"L > 0.9 {100 * (L > 0.9).mean():.1f}% · L < 0.15 {100 * (L < 0.15).mean():.1f}%")


def cmd_ink(a):
    im = load(a.img)
    W, H = im.size
    x0, y0, x1, y1 = parse_box(a.box, W, H)
    reg = np.asarray(im.convert("L"), float)[y0:y1, x0:x1]
    ink = reg > a.above if a.above is not None else reg < a.below
    ys, xs = np.where(ink)
    rule = f"lighter than {a.above:g}" if a.above is not None else f"darker than {a.below:g}"
    if not len(xs):
        print(f"no ink {rule} in box {x0},{y0},{x1},{y1}")
        return
    bx0, by0, bx1, by1 = x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1
    print(f"ink {rule}: bbox {bx0},{by0},{bx1},{by1} px = {bx0 / W:.3f},{by0 / H:.3f},{bx1 / W:.3f},{by1 / H:.3f}")
    print(f"  size {bx1 - bx0} x {by1 - by0} px = {100 * (bx1 - bx0) / W:.1f}% of the width x {100 * (by1 - by0) / H:.1f}% of the height")
    if a.rows:
        on = np.r_[False, ink.any(axis=1), False].astype(int)
        starts, ends = np.where(np.diff(on) == 1)[0], np.where(np.diff(on) == -1)[0]
        print(f"  {len(starts)} run{'s' * (len(starts) != 1)} of inked rows (height = cap height on caps-only lines; pitch is top to top):")
        for i, (s, e) in enumerate(zip(starts, ends)):
            pitch = f"  pitch {s - starts[i - 1]} px ({100 * (s - starts[i - 1]) / W:.2f}% w)" if i else ""
            print(f"    rows {y0 + s}..{y0 + e - 1}  height {e - s} px ({100 * (e - s) / W:.2f}% w){pitch}")


# set -----------------------------------------------------------------------------------------------------------------

def grain(g, B=32, M=8, still=2.0):
    H, W = g.shape
    nby, nbx = H // B, W // B
    if not nby or not nbx:
        return None, None
    s9 = box_blur(g, 9)
    P = np.pad(s9, M, mode="edge")
    k = B + 2 * M
    ys, xs = np.arange(nby) * B, np.arange(nbx) * B

    def window_sums(v):
        c = np.pad(v.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
        return c[np.ix_(ys + k, xs + k)] - c[np.ix_(ys, xs + k)] - c[np.ix_(ys + k, xs)] + c[np.ix_(ys, xs)]

    mean = window_sums(P) / k ** 2
    still_blocks = np.sqrt(np.maximum(window_sums(P * P) / k ** 2 - mean ** 2, 0)) < still
    if not still_blocks.any():
        return None, None
    mask = np.zeros((H, W), bool)
    mask[:nby * B, :nbx * B] = np.kron(still_blocks, np.ones((B, B), bool))
    sigma = float((g - box_blur(g, 3))[mask].std())
    return sigma, (lag1(g - s9, mask) if sigma >= 0.3 else None)


def ratio_name(w, h):
    name = min(RATIOS, key=lambda n: abs(w / h / RATIOS[n] - 1))
    return name if abs(w / h / RATIOS[name] - 1) <= 0.03 else ""


def measure(path, width=None):
    full = load(path)
    if width:
        full = full.resize((width, max(1, round(full.height * width / full.width))), LANCZOS)
    W, H = full.size
    s = 512 / max(W, H)
    lab = oklab(np.asarray(full.resize((max(1, round(W * s)), max(1, round(H * s))), LANCZOS)))
    L, C = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2])
    h8, w8 = L.shape[0] // 8 * 8, L.shape[1] // 8 * 8
    gy, gx = np.gradient(L)
    G = np.hypot(gx, gy)
    yy, xx = np.mgrid[:L.shape[0], :L.shape[1]] + 0.5
    sigma, r = grain(np.asarray(full, float) @ LUMA)
    return {"image": Path(path).name, "width": W, "height": H, "aspect": round(W / H, 4), "ratio": ratio_name(W, H),
            "L_mean": float(L.mean()), "L_p5": float(np.percentile(L, 5)), "L_p95": float(np.percentile(L, 95)),
            "C_mean": float(C.mean()), "C_p95": float(np.percentile(C, 95)),
            "flat": float((L[:h8, :w8].reshape(h8 // 8, 8, w8 // 8, 8).std(axis=(1, 3)) < 0.01).mean()),
            "mass_x": float((G * xx).sum() / G.sum() / L.shape[1]) if G.sum() else None,
            "mass_y": float((G * yy).sum() / G.sum() / L.shape[0]) if G.sum() else None,
            "edge": float(G.mean()), "grain_sigma": sigma, "grain_r": r,
            "black": float((L < 0.08).mean()), "white": float((L > 0.97).mean()),
            "top": [{"hex": hexc(c), "oklch": oklch(c), "share": round(sh, 4)} for c, sh in kmeans(lab.reshape(-1, 3), 6)[:3]]}


SET_COLS = [("aspect", "aspect", "{:.3f}"), ("L_mean", "L mean", "{:.2f}"), ("L_p5", "L p5", "{:.2f}"),
            ("L_p95", "L p95", "{:.2f}"), ("C_mean", "C mean", "{:.3f}"), ("C_p95", "C p95", "{:.3f}"),
            ("flat", "flat", "{:.2f}"), ("mass_x", "mass x", "{:.2f}"), ("mass_y", "mass y", "{:.2f}"),
            ("edge", "edge", "{:.4f}"), ("grain_sigma", "grain σ", "{:.2f}"), ("grain_r", "grain r", "{:.2f}"),
            ("black", "black", "{:.3f}"), ("white", "white", "{:.3f}")]


def cmd_set(a):
    a.images = image_paths(a.images)
    rows = [measure(p, a.width) for p in a.images]
    if a.width:
        print(f"measured at {a.width} px wide, the size the critics see")
    f = lambda v, spec: "–" if v is None else spec.format(v)
    w = max(len(r["image"]) for r in rows)
    print(f"{'image':<{w}}  {'size':>9}  aspect      L mean p5-p95   C mean p95    flat  mass x,y   edge    grain σ r   "
          f"black white  top colours (k 6)")
    for r in rows:
        print(f"{r['image']:<{w}}  {r['width']:>4}x{r['height']:<4}  {r['aspect']:.3f} {r['ratio']:<4}  "
              f"{r['L_mean']:.2f} {r['L_p5']:.2f}-{r['L_p95']:.2f}   {r['C_mean']:.3f} {r['C_p95']:.3f}  "
              f"{r['flat']:.2f}  {f(r['mass_x'], '{:.2f}')},{f(r['mass_y'], '{:.2f}')}  {r['edge']:.4f}  "
              f"{f(r['grain_sigma'], '{:4.1f}')} {f(r['grain_r'], '{:5.2f}')}  {r['black']:.3f} {r['white']:.3f}  "
              + " ".join(f"{t['hex']} {100 * t['share']:.0f}%" for t in r["top"]))
    summary = {}
    print(f"\nsummary over {len(rows)} images: median [min-max]")
    for key, label, spec in SET_COLS:
        v = [r[key] for r in rows if r[key] is not None]
        if v:
            summary[key] = {"median": float(np.median(v)), "min": float(min(v)), "max": float(max(v)), "n": len(v)}
            print(f"  {label:<8} {spec.format(np.median(v))} [{spec.format(min(v))}-{spec.format(max(v))}]"
                  + (f"  ({len(v)} of {len(rows)} have it)" if len(v) < len(rows) else ""))
    ratios = {}
    for r in rows:
        ratios[r["ratio"] or "other"] = ratios.get(r["ratio"] or "other", 0) + 1
    print("  ratios   " + ", ".join(f"{k} x{n}" for k, n in sorted(ratios.items(), key=lambda kv: -kv[1])))
    if a.json:
        Path(a.json).parent.mkdir(parents=True, exist_ok=True)
        Path(a.json).write_text(json.dumps({"rows": rows, "summary": summary}, indent=1) + "\n")
        print(f"json: {a.json}")


# shot, site ----------------------------------------------------------------------------------------------------------

def chrome():
    for p in ("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium",
              shutil.which("google-chrome"), shutil.which("chromium"), shutil.which("chromium-browser"), shutil.which("chrome")):
        if p and Path(p).exists():
            return p
    raise ValueError("no Chrome or Chromium found: take the screenshot with a browser tool instead")


def cmd_shot(a):
    exe = chrome()
    w, h = (int(v) for v in a.size.lower().split("x"))
    out = Path(a.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    base = [exe, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--window-size={w},{h}", f"--virtual-time-budget={a.wait}"]
    shoot = base + [f"--force-device-scale-factor={a.scale}", f"--screenshot={out}"]
    if re.match(r"https?://", a.page):
        if a.digest:
            raise ValueError("--digest reads local HTML files only: on a live URL, evaluate site.js with a browser tool "
                             "and save the string it returns")
        subprocess.run(shoot + [a.page], check=True, capture_output=True, timeout=300)
        print(f"shot: {out} ({w}x{h} CSS px at scale {a.scale})"
              + ("; Chrome lays pages out at least 500 px wide, so this one is cropped from a 500 px layout" if w < 500 else ""))
        return
    src = Path(a.page).resolve()
    extra = ""
    if w < 500:
        extra += f"<style>html,body{{width:{w}px!important;max-width:{w}px!important;overflow-x:hidden!important}}</style>"
    if a.digest:
        extra += ("<script>window.addEventListener('load',()=>setTimeout(()=>{const r=(0,eval)("
                  + json.dumps((HERE / "site.js").read_text()) + ");const p=document.createElement('pre');"
                  "p.id='__site_digest';p.style.display='none';p.textContent=r;document.body.appendChild(p);},400));</script>")
    target = src
    if extra:
        page = src.read_text()
        target = src.with_name(f".{src.stem}.shot.html")
        target.write_text(page.replace("</body>", extra + "</body>") if "</body>" in page else page + extra)
    try:
        subprocess.run(shoot + [target.as_uri()], check=True, capture_output=True, timeout=300)
        print(f"shot: {out} ({w}x{h} CSS px at scale {a.scale})")
        if a.digest:
            dump = subprocess.run(base + ["--dump-dom", target.as_uri()], capture_output=True, text=True, timeout=300).stdout
            m = re.search(r'<pre id="__site_digest"[^>]*>(.*?)</pre>', dump, re.S)
            if not m:
                raise ValueError("site.js returned nothing: the page may need a longer --wait")
            digest = {**json.loads(html.unescape(m.group(1))), "url": src.as_uri()}
            Path(a.digest).parent.mkdir(parents=True, exist_ok=True)
            Path(a.digest).write_text(json.dumps(digest, indent=1, ensure_ascii=False) + "\n")
            print(f"digest: {a.digest} ({digest['walked']} elements, {len(digest['textStyles'])} text styles)")
    finally:
        if target != src:
            target.unlink()


def cmd_site(a):
    d = json.loads(Path(a.digest).read_text())
    vw, vh = d["viewport"]
    print(f"{d['title']}  {d['url']}")
    print(f"viewport {vw}x{vh}, page {d['scrollHeight']} px tall, {d['walked']} elements walked"
          + (" (capped)" if d["capped"] else "") + (f", {d['crossOriginSheets']} cross-origin sheets skipped" if d["crossOriginSheets"] else ""))
    print("\ntype styles, largest first:")
    for t in d["textStyles"][:40]:
        lh = t["lineHeight"] if t["lineHeight"] == "normal" else f"{float(t['lineHeight'][:-2]) / t['size']:.2f}"
        tr = t["letterSpacing"] if t["letterSpacing"] == "normal" else f"{float(t['letterSpacing'][:-2]) / t['size']:+.3f}em"
        print(f"  {t['size']:5.1f}px {t['weight']:>4} {t['family'][:26]:<26} lh {lh:<6} tr {tr:<9} {t['transform']:<10} "
              f"{t['style']:<7} x{t['count']:<4} {' '.join(c['value'] for c in t['colors'])}  {', '.join(c['value'] for c in t['tags'])}  "
              f"\"{t['sample']}\"")
    print("\nfonts in use: " + "; ".join(f"{f['family']} {'/'.join(map(str, f['weights']))} x{f['count']}" for f in d["fonts"]))
    if d["fontFaces"]:
        print("font faces loaded: " + "; ".join(f"{f['family']} {f['weight']} {f['style']} ({f['status']})" for f in d["fontFaces"]))
    print("\ncolours by use:")
    for use in ("text", "background", "border"):
        print(f"  {use:<10} " + "  ".join(f"{c['value']} x{c['count']}" for c in d["colors"][use]))
    for key, label in (("radii", "radii"), ("shadows", "shadows"), ("gradients", "gradients"), ("maxWidths", "max-widths"),
                       ("gaps", "gaps"), ("paddings", "paddings")):
        if d[key]:
            print(f"\n{label}:")
            for v in d[key]:
                print(f"  x{v['count']:<4} {v['value']}")
    if d["transitions"]:
        print("\ntransitions (property, duration, easing):")
        for v in d["transitions"]:
            print(f"  x{v['count']:<4} {v['property']}  {v['duration']}  {v['easing']}")
    if d["animations"]:
        print("\nanimations:")
        for v in d["animations"]:
            print(f"  {v['name']} x{v['count']}  {v['duration']} {v['easing']} {v['iterations']}")
            print("    " + (v["keyframes"] or "(keyframes not readable)").replace("\n", "\n    "))
    if d["rootVars"]:
        print("\nroot variables:")
        for k, v in d["rootVars"].items():
            print(f"  {k}: {v}")


# blind, score --------------------------------------------------------------------------------------------------------

def video_pass(im, crf):
    """One frame through H.264 in 4:2:0 and back, the way a reel stores a poster: softer edges, smeared colour."""
    if not shutil.which("ffmpeg"):
        raise ValueError("--match-video needs ffmpeg on the PATH")
    im = im.convert("RGB").crop((0, 0, im.width // 2 * 2, im.height // 2 * 2))
    with tempfile.TemporaryDirectory() as tmp:
        src, mid, out = Path(tmp, "in.png"), Path(tmp, "frame.mp4"), Path(tmp, "out.png")
        im.save(src)
        for args in (["-i", str(src), "-c:v", "libx264", "-crf", str(crf), "-pix_fmt", "yuv420p", "-frames:v", "1",
                      str(mid)], ["-i", str(mid), "-frames:v", "1", str(out)]):
            subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True, stdin=subprocess.DEVNULL)
        return Image.open(out).convert("RGB")


def cmd_blind(a):
    out, key = Path(a.out).resolve(), Path(a.key).resolve()
    if key == out or out in key.parents:
        raise ValueError("--key must be outside --out: the critic reads that folder")
    if out.exists() and any(out.iterdir()):
        raise ValueError(f"{out} is not empty: give each round a new folder")
    items = [("real", p) for p in a.real] + [("ours", p) for p in a.ours] + [("weak", p) for p in a.weak]
    if len(items) > 26:
        raise ValueError(f"{len(items)} images: a round holds 26 at most")
    if not 0 <= a.trim <= 0.2:
        raise ValueError("--trim is a fraction from 0 to 0.2")
    ims = []
    for _, p in items:
        im = load(p)
        t = round(a.trim * im.width), round(a.trim * im.height)
        ims.append(im.crop((t[0], t[1], im.width - t[0], im.height - t[1])))
    if a.match_video and not a.match:
        raise ValueError("--match-video goes with --match")
    if a.match:
        side = float(np.median([max(im.size) for im, (role, _) in zip(ims, items) if role == "real"]))
        for i, (role, _) in enumerate(items):
            if role == "real":
                continue
            im = ims[i]
            if max(im.size) > side:
                s = side / max(im.size)
                im = im.resize((round(im.width * s), round(im.height * s)), LANCZOS)
            if a.match_video:
                im = video_pass(im, a.match_video)
            buf = io.BytesIO()
            im.convert("RGB").save(buf, "JPEG", quality=a.match_quality)
            buf.seek(0)
            ims[i] = Image.open(buf).convert("RGB")
        how = f"through H.264 at CRF {a.match_video} in 4:2:0, then " if a.match_video else ""
        print(f"matched ours and weak to the real pieces' file history: long side at most {side:.0f} px, {how}saved once "
              f"as JPEG q {a.match_quality}")
    if a.aspect == "auto":
        aspect = float(np.median([im.width / im.height for im, (role, _) in zip(ims, items) if role == "real"]))
    else:
        w, h = (float(v) for v in a.aspect.split(":"))
        aspect = w / h
    seed = a.seed if a.seed is not None else int(time.time())
    order = list(range(len(items)))
    random.Random(seed).shuffle(order)
    out.mkdir(parents=True, exist_ok=True)
    if a.phone:
        (out / "phone").mkdir()
    letters, full, phone, tiles = {}, [], [], []
    size = (a.width, round(a.width / aspect))
    for letter, i in zip("abcdefghijklmnopqrstuvwxyz", order):
        role, src = items[i]
        im = ims[i]
        cw, ch = (round(im.height * aspect), im.height) if im.width / im.height > aspect else (im.width, round(im.width / aspect))
        if 1 - cw * ch / (im.width * im.height) > 0.2:
            print(f"warning: {src} loses {100 * (1 - cw * ch / (im.width * im.height)):.0f}% of its area to the {aspect:.3f} crop")
        im = im.crop(((im.width - cw) // 2, (im.height - ch) // 2, (im.width - cw) // 2 + cw, (im.height - ch) // 2 + ch)).resize(size, LANCZOS)
        im.save(out / f"{letter}.jpg", "JPEG", quality=88)
        full.append(out / f"{letter}.jpg")
        if a.phone:
            im.resize((a.phone, round(a.phone / aspect)), LANCZOS).save(out / "phone" / f"{letter}.jpg", "JPEG", quality=88)
            phone.append(out / "phone" / f"{letter}.jpg")
        letters[letter] = {"role": role, "src": str(src)}
        tiles.append(im)
    cols = min(len(tiles), 6 if len(tiles) > 8 else 4)
    contact(tiles, list(letters), cols, 2400, 2400 // cols // 7).save(out / "sheet.jpg", "JPEG", quality=88)
    key.parent.mkdir(parents=True, exist_ok=True)
    key.write_text(json.dumps({"seed": seed, "aspect": round(aspect, 4), "width": a.width, "letters": letters}, indent=1) + "\n")
    print(f"blind round: {len(items)} images, aspect {aspect:.3f}, {size[0]}x{size[1]}, seed {seed}")
    print("full size:\n" + "\n".join(f"  {p}" for p in full))
    if phone:
        print(f"phone ({a.phone} px):\n" + "\n".join(f"  {p}" for p in phone))
    print(f"sheet: {out / 'sheet.jpg'}\nkey: {key} (keep it away from the critic)")


def cmd_reply(a):
    """An agent's final reply from its transcript. A step waits on this, never on a notification (which can reach the
    session above it) or on a report file (a subagent's Write of one can be refused)."""
    p = Path(a.transcript)
    entries = []
    if p.exists():
        for line in p.read_text(errors="replace").splitlines():
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if isinstance(e, dict) and e.get("type") == "assistant" and isinstance(e.get("message"), dict):
                entries.append(e["message"])
    if not entries:
        sys.exit(1)
    last = [m for m in entries if m.get("id") == entries[-1].get("id")] if entries[-1].get("id") else entries[-1:]
    blocks = [b for m in last for b in (m.get("content") if isinstance(m.get("content"), list) else [])]
    text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text").strip()
    if last[-1].get("stop_reason") != "end_turn" or any(b.get("type") == "tool_use" for b in blocks) or not text:
        sys.exit(1)
    print(text)


def cmd_score(a):
    key = json.loads(Path(a.key).read_text())
    role = {k: v["role"] for k, v in key["letters"].items()}
    if a.rank is None and a.caught is None:
        raise ValueError("give --rank (the ranking critic), --caught (the same-hand critic), or both")
    roles = lambda r: [x for x in role if role[x] == r]
    ours, real, weak = roles("ours"), roles("real"), roles("weak")
    controls, essence_gap, rank_gap, held = {}, None, None, []
    entry = {"time": time.strftime("%Y-%m-%dT%H:%M:%S"), "key": str(a.key), "seed": key["seed"]}

    if a.rank is not None:
        rank = re.split(r"[\s,]+", a.rank.strip())
        dupes = sorted({x for x in rank if rank.count(x) > 1})
        missing, extra = sorted(set(role) - set(rank)), sorted(set(rank) - set(role))
        if dupes or missing or extra:
            raise ValueError(f"--rank must hold every letter once: duplicated {dupes}, missing {missing}, unknown {extra}")
        called = None
        if a.called:
            called = dict(tok.split("=", 1) for tok in a.called.split())
            if set(called) - set(role):
                raise ValueError(f"--called names letters not in the key: {sorted(set(called) - set(role))}")
        pos = {x: i + 1 for i, x in enumerate(rank)}
        mean = lambda xs: sum(pos[x] for x in xs) / len(xs)
        flagged = lambda x: called is not None and called.get(x, "").lower() in ("generated", "templated")
        print("ranking critic, best first:")
        for x in rank:
            print(f"  {pos[x]:>2}  {x}  {role[x]}" + (f"  called {called[x]}" if called and x in called else ""))
        print(f"  ours mean rank {mean(ours):.2f} ({', '.join(f'{x} {pos[x]}' for x in sorted(ours, key=pos.get))})")
        print(f"  real mean rank {mean(real):.2f} ({', '.join(f'{x} {pos[x]}' for x in sorted(real, key=pos.get))})")
        if weak:
            print(f"  weak places: {', '.join(f'{x} {pos[x]}' for x in sorted(weak, key=pos.get))} (no control)")
        ours_called = [x for x in ours if flagged(x)]
        real_called = [x for x in real if flagged(x)]
        last = [x for x in rank if role[x] != "weak"][-1]
        rank_gap = round(mean(ours) - mean(real), 2)
        quality = (rank_gap <= 0 and len(ours_called) / len(ours) <= len(real_called) / len(real)
                   and role[last] != "ours")
        print(f"  called generated or templated: ours {len(ours_called)} of {len(ours)}, real {len(real_called)} of "
              f"{len(real)}" + ("" if called is not None else " (no --called)"))
        print(f"  last among real and ours: {last} ({role[last]})")
        print(f"  quality: {'holds' if quality else 'fails'} (rank gap {rank_gap:+.2f}, 0 or less; ours called no more "
              f"often than real; none of ours last)")
        held.append(quality)
        entry.update(rank=rank, called=called, ours_mean=round(mean(ours), 2), real_mean=round(mean(real), 2),
                     weak_places=[pos[x] for x in weak], ours_called=ours_called, real_called=real_called, last=last,
                     rank_gap=rank_gap)

    if a.caught is not None:
        caught = [] if a.caught.strip().lower() in ("", "none", "-") else re.split(r"[\s,]+", a.caught.strip())
        if set(caught) - set(role):
            raise ValueError(f"--caught names letters not in the key: {sorted(set(caught) - set(role))}")
        share = lambda xs: sum(x in caught for x in xs) / len(xs)
        print("same-hand critic, picked as not by the designer: " + (" ".join(f"{x} ({role[x]})" for x in caught) or "none"))
        print(f"  ours caught {sum(x in caught for x in ours)} of {len(ours)}, real accused {sum(x in caught for x in real)} "
              f"of {len(real)}, weak caught {sum(x in caught for x in weak)} of {len(weak)}")
        controls["every weak caught"] = ("held" if all(x in caught for x in weak) else "failed") if weak \
            else "not run (no weak pieces)"
        controls["under half the real accused"] = "held" if share(real) < 0.5 else "failed"
        essence_gap = round(share(ours) - share(real), 2)
        print(f"  essence: {'holds' if essence_gap <= 0 else 'fails'} (essence gap {essence_gap:+.2f}: ours caught share "
              f"minus real accused share; 0 or less holds)")
        held.append(essence_gap <= 0)
        entry.update(caught=caught, ours_caught=sum(x in caught for x in ours), real_accused=sum(x in caught for x in real),
                     weak_caught=sum(x in caught for x in weak), essence_gap=essence_gap)

    for name, state in controls.items():
        print(f"same-hand control, {name}: {state}")
    void = any(s == "failed" for s in controls.values())
    v = "VOID" if void else ("PASS" if all(held) else "FAIL") if len(held) == 2 else "INCOMPLETE"
    if void:
        print("verdict: VOID: run one new same-hand critic on the same blind folder; if it is VOID too, score with "
              "--rank alone and go on")
    else:
        print(f"verdict: {v}" + (" (one critic only)" if v == "INCOMPLETE" else ""))

    if a.log:
        log = Path(a.log)
        past = [json.loads(l) for l in log.read_text().splitlines() if l.strip()] if log.exists() else []
        entry.update(roles={x: role[x] for x in sorted(role)}, controls=controls, verdict=v)

        # The best round: a PASS first, then the smallest share of ours caught, then the rank gap. Not the essence gap
        # first: when the critic catches all of ours, that gap moves only with the originals it also accused, which
        # measures the critic, not ours.
        def standing(e):
            n = sum(r == "ours" for r in (e.get("roles") or {}).values())
            share = e["ours_caught"] / n if n and e.get("ours_caught") is not None else e["essence_gap"]
            return (e["verdict"] != "PASS", share, e.get("rank_gap") or 0, e["essence_gap"])

        scored = lambda e: e.get("verdict") in ("PASS", "FAIL") and e.get("essence_gap") is not None
        best = min((e for e in past if scored(e)), key=standing, default=None)
        if scored(entry):
            better = best is None or standing(entry) < standing(best)
            entry["beats_best"] = better
            print("beats the best round so far: " + ("yes" if better else
                  f"no (best: {best['verdict']}, ours caught {best.get('ours_caught')}, rank gap "
                  f"{(best.get('rank_gap') or 0):+.2f}, {best['key']})"))
        log.parent.mkdir(parents=True, exist_ok=True)
        with open(log, "a") as f:
            f.write(json.dumps(entry) + "\n")
        print(f"logged: {log}")


# page ----------------------------------------------------------------------------------------------------------------

CSS = """
:root{--ink:#161616;--soft:#5d5c57;--line:#d6d4cc;--paper:#f4f3ee;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
main{max-width:1100px;margin:0 auto;padding:44px 20px 120px}
a{color:inherit;text-underline-offset:3px}
h1{font-size:clamp(40px,8vw,84px);line-height:.95;letter-spacing:-.03em;margin:0;overflow-wrap:anywhere}
.meta{margin:16px 0 0;color:var(--soft);font-size:15px}
.feels{font-size:clamp(24px,3.6vw,38px);line-height:1.18;letter-spacing:-.015em;margin:44px 0 0;max-width:24em}
.essence{font-size:18px;max-width:40em;margin:22px 0 0}
section{margin-top:76px;border-top:1px solid var(--ink);padding-top:12px}
h2{font-size:13px;letter-spacing:.09em;text-transform:uppercase;margin:0 0 30px;display:flex;gap:14px}
h2 span{color:var(--soft);font-family:var(--mono);letter-spacing:0}
h3{font-size:19px;line-height:1.3;margin:0 0 6px}
h4{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--soft);margin:34px 0 12px}
code,.mono{font-family:var(--mono);font-size:13px}
p{margin:0 0 10px}
.soft{color:var(--soft)}
figure{margin:0}
figure img{display:block;width:100%;height:auto;background:#e4e2da;box-shadow:0 0 0 1px rgba(0,0,0,.08)}
figcaption{font:12px/1.4 var(--mono);color:var(--soft);margin-top:6px}
.wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:18px 12px}
.row{display:grid;grid-template-columns:5fr 7fr;gap:32px;padding:26px 0;border-top:1px solid var(--line)}
.row:first-of-type{border-top:0;padding-top:0}
.rule{font-size:22px;line-height:1.28;font-weight:600;letter-spacing:-.01em;margin:0 0 12px}
.tag{display:inline-block;font:600 12px/1 var(--mono);border:1px solid var(--ink);padding:5px 7px;margin:2px 0 14px}
.naive{color:var(--soft);font-size:15px;border-left:2px solid var(--ink);padding-left:12px;margin-top:14px}
.crops{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;align-content:flex-start}
.crops figure{max-width:100%}
.crops img{width:auto;height:auto;max-width:100%;max-height:260px;image-rendering:pixelated}
.strip{display:flex;height:92px;margin-bottom:22px;box-shadow:0 0 0 1px rgba(0,0,0,.08)}
.strip div{min-width:3px}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:15px}
th{text-align:left;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--soft);font-weight:600;padding:0 16px 8px 0;border-bottom:1px solid var(--ink);white-space:nowrap}
td{padding:11px 16px 11px 0;border-bottom:1px solid var(--line);vertical-align:top}
td.mono{white-space:nowrap}
.chip{display:inline-block;width:14px;height:14px;vertical-align:-2px;margin-right:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:44px}
ul.plain{list-style:none;padding:0;margin:0}
ul.plain li{padding:10px 0;border-bottom:1px solid var(--line)}
.examples{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px;margin-top:12px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:10px;max-width:760px}
.brief{margin-bottom:40px}
dl{margin:0;display:grid;grid-template-columns:minmax(150px,1fr) 3fr;column-gap:28px}
dt{padding:12px 0;border-top:1px solid var(--line);font-weight:600}
dd{margin:0;padding:12px 0;border-top:1px solid var(--line)}
dd p{margin:0 0 4px}
@media (max-width:720px){
 main{padding-top:28px}
 .row,.two{grid-template-columns:1fr;gap:20px}
 dl{grid-template-columns:1fr}
 dd{border-top:0;padding-top:0}
 .rule{font-size:20px}
 section{margin-top:56px}
 thead{display:none}
 table,tbody,tr,td{display:block}
 tr{padding:12px 0;border-bottom:1px solid var(--line)}
 td,td.mono{border:0;padding:3px 0 3px 104px;position:relative;white-space:normal}
 td:empty{display:none}
 td::before{content:attr(data-label);position:absolute;left:0;top:7px;width:96px;font:600 11px/1.2 var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--soft)}
}
"""


def cmd_page(a):
    work = Path(a.work_dir)
    e = json.loads((work / "essence.json").read_text())
    out, img = work / "page", work / "page" / "img"
    img.mkdir(parents=True, exist_ok=True)
    (out / ".gitignore").write_text("*\n")
    defs = {**json.loads((HERE / "vocab.json").read_text()), **e.get("terms", {})}
    refs = {r["id"]: r for r in e["refs"]}
    esc = lambda s: html.escape(str(s))
    cache = {}

    def picture(src, name, width):
        if name not in cache:
            im = load(work / src, (2 * width, 2 * width))
            im = im.resize((width, round(im.height * width / im.width)), LANCZOS)
            save(im, img / name, 85)
            cache[name] = im.size
        w, h = cache[name]
        return f'<img src="img/{esc(name)}" width="{w}" height="{h}" loading="lazy" alt="">'

    def thumb(rid, width=480):
        return picture(refs[rid]["file"], rid + ".jpg", width)

    def crop(ev):
        rid, scale = ev["ref"], int(ev.get("scale", 1))
        head = Image.open(work / refs[rid]["file"])
        size = head.size[::-1] if head.getexif().get(0x0112, 1) in (5, 6, 7, 8) else head.size
        x0, y0, x1, y1 = parse_box(ev["box"], *size)
        name = f"{rid}-{x0}-{y0}-{x1}-{y1}-x{scale}.png"
        if name not in cache:
            c = load(work / refs[rid]["file"]).crop((x0, y0, x1, y1))
            s = max(1, min(scale, 900 // c.width))
            c = c.resize((c.width * s, c.height * s), NEAREST) if c.width * s <= 900 else c.resize((900, round(c.height * 900 / c.width)), LANCZOS)
            save(c, img / name)
            cache[name] = c.size
        w, h = cache[name]
        return (f'<figure><img src="img/{esc(name)}" width="{w}" height="{h}" loading="lazy" alt="">'
                f'<figcaption>{esc(rid)} · x{scale}</figcaption></figure>')

    def crops(evs):
        return f'<div class="crops">{"".join(crop(ev) for ev in evs)}</div>' if evs else ""

    def name_of(fx):
        return defs.get(fx, {}).get("name", fx)

    sections = []

    def section(title, body):
        if body:
            sections.append(f'<section><h2><span>{len(sections) + 1:02d}</span>{esc(title)}</h2>{body}</section>')

    def table(head, rows):
        if not rows:
            return ""
        cell = lambda h, v, c: f'<td data-label="{esc(h)}"' + (f' class="{c}"' if c else "") + f">{v}</td>"
        return ('<div class="scroll"><table><thead><tr>' + "".join(f"<th>{esc(h)}</th>" for h in head) + "</tr></thead><tbody>"
                + "".join("<tr>" + "".join(cell(h, v, c) for h, (v, c) in zip(head, r)) + "</tr>" for r in rows)
                + "</tbody></table></div>")

    def td(v, cls=""):
        return ("" if v in (None, "") else esc(v)), cls

    def link(item):
        return f'<a href="{esc(item["url"])}">{esc(item["text"])}</a>' if item.get("url") else esc(item["text"])

    section("The set", '<div class="wall">' + "".join(
        f'<figure title="{esc(" · ".join(str(r[k]) for k in ("maker", "date", "source") if r.get(k)))}">{thumb(r["id"])}'
        f'<figcaption>{esc(r["id"])}</figcaption></figure>' for r in e["refs"]) + "</div>")

    lineage = "".join(f"<li>{link(item)}</li>" for item in e.get("lineage", []))
    neighbours = "".join(f'<li><b>{esc(n["name"])}</b><br><span class="soft">{esc(n["difference"])}</span></li>' for n in e.get("neighbours", []))
    if lineage or neighbours:
        section("Lineage", '<div class="two">'
                + (f'<div><h3>Where it comes from</h3><ul class="plain">{lineage}</ul></div>' if lineage else "<div></div>")
                + (f'<div><h3>Not to be confused with</h3><ul class="plain">{neighbours}</ul></div>' if neighbours else "<div></div>")
                + "</div>")

    section("Rules", "".join(
        f'<div class="row"><div><p class="rule">{esc(r["rule"])}</p><span class="tag">holds in {esc(r["holds"])}</span>'
        f'<p>{esc(r["why"])}</p>' + (f'<p class="naive">The naive version: {esc(r["naive"])}</p>' if r.get("naive") else "")
        + f'</div>{crops(r.get("evidence", []))}</div>' for r in e.get("rules", [])))

    pal = e.get("palette", [])
    if pal:
        total = sum(p.get("share", 0) for p in pal) or 1
        section("Palette", '<div class="strip">' + "".join(
            f'<div style="flex:{p.get("share", 0) / total:.4f} 0 0;background:{esc(p["hex"])}" title="{esc(p["hex"])}"></div>' for p in pal)
            + "</div>" + table(["colour", "oklch", "role", "share", "where"], [
                [(f'<span class="chip" style="background:{esc(p["hex"])}"></span>{esc(p["hex"])}', "mono"),
                 td(p.get("oklch"), "mono"), td(p.get("role")), td(f'{p["share"]:g}%' if p.get("share") is not None else ""),
                 td(p.get("where"))] for p in pal]))

    section("Type", table(["role", "face", "swap", "weight", "size", "tracking", "case", "sample"], [
        [td(t.get(k), "mono" if k in ("weight", "size", "tracking") else "") for k in
         ("role", "face", "swap", "weight", "size", "tracking", "case", "sample")] for t in e.get("type", [])]))

    fx_rows = "".join(
        f'<div class="row"><div><h3>{esc(name_of(f["fx"]))} <code class="soft">{esc(f["fx"])}</code></h3>'
        f'<p class="soft">{esc(defs.get(f["fx"], {}).get("def", ""))}</p>'
        + (f'<span class="tag">on {esc(f["on"])}</span>' if f.get("on") else "")
        + (f'<p><b>Recipe.</b> {esc(f["recipe"])}</p>' if f.get("recipe") else "")
        + f'</div>{crops(f.get("evidence", []))}</div>' for f in e.get("effects", []))
    not_found = "".join(f'<li><b>{esc(name_of(n["fx"]))}</b> <code class="soft">{esc(n["fx"])}</code><br>'
                        f'<span class="soft">{esc(n["text"])}</span></li>' for n in e.get("not_found", []))
    section("Effects", fx_rows + (f'<h4>Looked for, not found</h4><ul class="plain">{not_found}</ul>' if not_found else ""))

    section("What changes", table(["what", "range", "driven by"], [
        [td(v.get("what")), td(v.get("range")), td(v.get("driven_by"))] for v in e.get("variables", [])]))

    section("Moves", "".join(
        f'<div class="row"><div><h3>{esc(m["name"])}</h3><p>{esc(m["how"])}</p></div><div class="examples">'
        + "".join(f'<figure>{thumb(x)}<figcaption>{esc(x)}</figcaption></figure>' for x in m.get("examples", []))
        + "</div></div>" for m in e.get("moves", [])))

    keep, swap = e.get("keep", []), e.get("swap", [])
    if keep or swap:
        section("Keep and swap", '<div class="two">' + "".join(
            f'<div><h3>{title}</h3><ul class="plain">{"".join(f"<li>{esc(x)}</li>" for x in xs)}</ul></div>'
            for title, xs in (("Keep", keep), ("Swap", swap))) + "</div>")

    naive = "".join(
        f'<div class="brief"><div class="pair"><figure>{picture(n["file"], "naive-" + n["id"] + ".jpg", 480)}'
        f'<figcaption>naive {esc(n["id"])}</figcaption></figure>'
        + (f'<figure>{thumb(n["beside"])}<figcaption>real {esc(n["beside"])}</figcaption></figure>' if n.get("beside") else "<div></div>")
        + f'</div><p class="soft">Brief: {esc(n.get("brief", ""))}</p></div>' for n in e.get("naive", []))
    avoid = "".join(f'<li>{esc(v["tell"])}' + (f' <span class="soft mono">seen in {esc(v["seen_in"])}</span>' if v.get("seen_in") else "")
                    + "</li>" for v in e.get("avoid", []))
    if naive:  # runs from before 8 Dec 2026 made naive copies first; newer runs have only the list
        section("Naive against real", naive + (f'<h4>Avoid</h4><ul class="plain">{avoid}</ul>' if avoid else ""))
    elif avoid:
        section("Avoid", f'<ul class="plain">{avoid}</ul>')

    rounds = e.get("rounds", [])
    section("Rounds", table(["round", "verdict", "caught", "ours mean", "real mean", "controls", "notes"], [
        [td(r.get("n"), "mono"), (f'<b>{esc(r.get("verdict", ""))}</b>', ""), td(r.get("caught")),
         td(r.get("ours_mean"), "mono"), td(r.get("real_mean"), "mono"), td(r.get("controls")), td(r.get("notes"))]
        for r in rounds])
        + "".join(f'<h4>Round {esc(r["n"])} sheet</h4><figure>{picture(r["sheet"], "round-" + str(r["n"]) + ".jpg", 1100)}</figure>'
                  for r in rounds if r.get("sheet")))

    used = {f["fx"] for p in e.get("pieces", []) for f in p.get("effects", [])} | {k for p in e.get("pieces", []) for k in p.get("checked", {})}
    used |= {f["fx"] for f in e.get("effects", [])} | {n["fx"] for n in e.get("not_found", [])}
    section("Glossary", "<dl>" + "".join(
        f'<dt>{esc(name_of(k))}<br><code class="soft">{esc(k)}</code></dt><dd><p>{esc(defs.get(k, {}).get("def", "not defined"))}</p>'
        + (f'<p class="soft">Test: {esc(defs[k]["test"])}</p>' if defs.get(k, {}).get("test") else "") + "</dd>"
        for k in sorted(used, key=name_of)) + "</dl>" if used else "")

    head = (f'<header><h1>{esc(e["name"])}</h1>'
            + (f'<p class="meta">Also called {esc(", ".join(e["also"]))}</p>' if e.get("also") else "")
            + (f'<p class="meta">{esc(e["source"])}</p>' if e.get("source") else "")
            + (f'<p class="feels">{esc(e["feels"])}</p>' if e.get("feels") else "")
            + (f'<p class="essence">{esc(e["essence"])}</p>' if e.get("essence") else "") + "</header>")
    (out / "index.html").write_text(
        f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        f'<title>{esc(e["name"])}</title><style>{CSS}</style></head><body><main>{head}{"".join(sections)}</main></body></html>\n')
    print(f"page: {out / 'index.html'} ({len(sections)} sections, {len(cache)} images in {img})")


# check ---------------------------------------------------------------------------------------------------------------

def cmd_check(a):
    work = Path(a.work_dir)
    problems = []
    e = json.loads((work / "essence.json").read_text())
    defs = {**json.loads((HERE / "vocab.json").read_text()), **e.get("terms", {})}
    if not e.get("name"):
        problems.append("name is missing")
    refs = {r.get("id"): r for r in e.get("refs", [])}
    if not refs:
        problems.append("refs is missing or empty")
    if len(refs) < len(e.get("refs", [])):
        problems.append("refs: ids repeat")
    for r in e.get("refs", []):
        if not (work / r.get("file", "")).is_file():
            problems.append(f"refs {r.get('id')}: file {r.get('file')} does not exist")
    if not (work / "refs" / ".gitignore").is_file():
        problems.append("refs/.gitignore does not exist (other people's images must never be committed)")

    def box_ok(where, b):
        if not (isinstance(b, list) and len(b) == 4 and all(isinstance(v, (int, float)) for v in b)):
            problems.append(f"{where}: needs a box [x0,y0,x1,y1]")
        elif b[2] <= b[0] or b[3] <= b[1] or min(b) < 0:
            problems.append(f"{where}: box {b} is empty or negative")

    def fx_ok(where, key):
        if key not in defs:
            problems.append(f"{where}: effect key {key!r} is in neither vocab.json nor terms")

    def ref_ok(where, rid):
        if rid not in refs:
            problems.append(f"{where}: ref {rid!r} is not in refs")

    for p in e.get("pieces", []):
        ref_ok(f"pieces {p.get('id')}", p.get("id"))
        for i, f in enumerate(p.get("effects", [])):
            where = f"pieces {p.get('id')} effects[{i}]"
            fx_ok(where, f.get("fx"))
            box_ok(where, f.get("box"))
            if not str(f.get("seen", "")).strip():
                problems.append(f"{where}: no seen text")
        for k in p.get("checked", {}):
            fx_ok(f"pieces {p.get('id')} checked", k)
    for i, r in enumerate(e.get("rules", [])):
        if not re.search(r"\d", r.get("rule", "")):
            problems.append(f"rules[{i}]: the rule has no number in it ({r.get('rule', '')[:60]!r})")
        if not str(r.get("why", "")).strip():
            problems.append(f"rules[{i}]: no why")
        if not re.fullmatch(r"\d+ of \d+", str(r.get("holds", "")).strip()):
            problems.append(f"rules[{i}]: holds must read 'N of M', got {r.get('holds')!r}")
    for field in ("rules", "effects"):
        for i, item in enumerate(e.get(field, [])):
            for j, ev in enumerate(item.get("evidence", [])):
                ref_ok(f"{field}[{i}] evidence[{j}]", ev.get("ref"))
                box_ok(f"{field}[{i}] evidence[{j}]", ev.get("box"))
    for i, f in enumerate(e.get("effects", [])):
        fx_ok(f"effects[{i}]", f.get("fx"))
    for i, n in enumerate(e.get("not_found", [])):
        fx_ok(f"not_found[{i}]", n.get("fx"))
    for m in e.get("moves", []):
        for x in m.get("examples", []):
            ref_ok(f"moves {m.get('name')!r}", x)
    for n in e.get("naive", []):
        if not (work / n.get("file", "")).is_file():
            problems.append(f"naive {n.get('id')}: file {n.get('file')} does not exist")
        if n.get("beside"):
            ref_ok(f"naive {n.get('id')} beside", n["beside"])
    for r in e.get("rounds", []):
        if r.get("sheet") and not (work / r["sheet"]).is_file():
            problems.append(f"rounds {r.get('n')}: sheet {r['sheet']} does not exist")

    def walk(v, path):
        if isinstance(v, dict):
            for k, x in v.items():
                walk(x, path + [k])
        elif isinstance(v, list):
            for x in v:
                walk(x, path)
        elif isinstance(v, str) and re.search(r"\brefs/", v) and path[0] not in ("refs", "pieces") and "evidence" not in path:
            problems.append(f"{'.'.join(map(str, path))}: points into refs/ ({v}); only refs, pieces and evidence may")

    walk(e, [])
    for p in problems:
        print(p)
    print(f"{len(problems)} problem{'s' * (len(problems) != 1)} in {work / 'essence.json'}")
    if problems:
        sys.exit(1)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("fetch", help="download X/Twitter media or plain image URLs, logging refs.json")
    s.add_argument("items", nargs="+", metavar="url-or-id")
    s.add_argument("--out", required=True)
    s = sub.add_parser("search", help="download a signed-out Cosmos search's results, with a sheet to choose from")
    s.add_argument("query")
    s.add_argument("--out", required=True)
    s.add_argument("--n", type=int, default=40, help="results to download, in the order shown")
    s.add_argument("--min", type=int, default=800, help="skip files under this many px on the long side")
    s.add_argument("--wait", type=int, default=12000, help="virtual time budget in ms")
    s = sub.add_parser("frames", help="frames from a video")
    s.add_argument("video")
    s.add_argument("--out", required=True)
    s.add_argument("--fps", type=float, default=2)
    s.add_argument("--scenes", type=float, help="keep the first frame and scene changes above this score (--fps unused)")
    s = sub.add_parser("sheet", help="contact sheet")
    s.add_argument("images", nargs="+")
    s.add_argument("--out", required=True)
    s.add_argument("--cols", type=int)
    s.add_argument("--width", type=int, default=2400)
    s.add_argument("--labels", action="store_true")
    s = sub.add_parser("grid", help="labelled pixel grid")
    s.add_argument("img")
    s.add_argument("--out", required=True)
    s.add_argument("--step", type=int, default=100)
    s = sub.add_parser("zoom", help="nearest-neighbour crop")
    s.add_argument("img")
    s.add_argument("box")
    s.add_argument("--scale", type=int, required=True)
    s.add_argument("--out", required=True)
    s = sub.add_parser("probe", help="halftone / dither / grain / flat verdict for one box")
    s.add_argument("img")
    s.add_argument("box")
    s.add_argument("--width", type=int, help="measure at this width (1080: as the critics see it); BOX stays in the image's own px")
    s = sub.add_parser("edge", help="how soft the edges of type or marks are, at the critics' width")
    s.add_argument("img")
    s.add_argument("box")
    s.add_argument("--width", type=int, default=1080)
    s = sub.add_parser("palette", help="OKLCH palette by share")
    s.add_argument("img")
    s.add_argument("box", nargs="?")
    s.add_argument("--k", type=int, default=8)
    s = sub.add_parser("ink", help="ink bbox and text rows")
    s.add_argument("img")
    s.add_argument("box")
    g = s.add_mutually_exclusive_group()
    g.add_argument("--below", type=float, default=110)
    g.add_argument("--above", type=float)
    s.add_argument("--rows", action="store_true")
    s = sub.add_parser("set", help="one row of measures per image, then median [min-max]")
    s.add_argument("images", nargs="+")
    s.add_argument("--json")
    s.add_argument("--width", type=int, help="measure each image at this width (1080: as the critics see it)")
    s = sub.add_parser("shot", help="screenshot with Chrome's command line")
    s.add_argument("page", metavar="html-file-or-url")
    s.add_argument("--size", required=True, help="CSS px, e.g. 1440x900")
    s.add_argument("--scale", type=float, default=2)
    s.add_argument("--wait", type=int, default=4000, help="virtual time budget in ms")
    s.add_argument("--digest", help="local HTML only: run site.js and save its JSON here")
    s.add_argument("--out", required=True)
    s = sub.add_parser("site", help="summary of a site.js digest")
    s.add_argument("digest")
    s = sub.add_parser("blind", help="build a blind round for a critic")
    s.add_argument("--real", nargs="+", required=True)
    s.add_argument("--ours", nargs="*", default=[], help="leave out for the critic's reading of the originals alone")
    s.add_argument("--weak", nargs="+", default=[])
    s.add_argument("--out", required=True)
    s.add_argument("--key", required=True)
    s.add_argument("--width", type=int, default=1080)
    s.add_argument("--phone", type=int, default=780)
    s.add_argument("--aspect", default="auto")
    s.add_argument("--trim", type=float, default=0)
    s.add_argument("--seed", type=int)
    s.add_argument("--match", action="store_true", help="give ours and weak the reals' size and one JPEG save first")
    s.add_argument("--match-quality", type=int, default=80)
    s.add_argument("--match-video", type=int, default=0, metavar="CRF",
                   help="with --match: pass ours and weak through H.264 at this CRF first (reel stills; 28 is typical)")
    s = sub.add_parser("score", help="score a round's two critics against the key")
    s.add_argument("--key", required=True)
    s.add_argument("--rank", help="the ranking critic's letters, best first")
    s.add_argument("--called", help="the ranking critic's calls, like a=hand b=templated")
    s.add_argument("--caught", help="the same-hand critic's picks, like \"b f\", or none")
    s.add_argument("--log")
    s = sub.add_parser("reply", help="an agent's final reply, read from its transcript once it has finished")
    s.add_argument("transcript", help="the output path the agent's launch returned")
    s = sub.add_parser("page", help="essence.json -> page/index.html")
    s.add_argument("work_dir", metavar="work-dir")
    s = sub.add_parser("check", help="validate essence.json")
    s.add_argument("work_dir", metavar="work-dir")
    a = ap.parse_args()
    try:
        globals()[f"cmd_{a.cmd}"](a)
    except ValueError as e:
        sys.exit(f"error: {e}")


if __name__ == "__main__":
    main()
