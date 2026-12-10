# Assets: depth maps, cut-outs, strokes, sheets

Contents: depth map · cut-out · brush strokes · a picture of a sheet · photos and fonts.

`<skill>` is this skill's folder. Each Python script runs with uv (https://docs.astral.sh/uv/, one install), which
fetches its packages into a cache the first time; nothing is installed into the system Python.

## Depth map (3D parallax)

A greyscale picture of the photo where white is near. Two ways to make it, same model (Depth Anything V2 Small,
Apache-2.0, free for commercial use):

```bash
# with Python (best edges)
uv run --with torch --with transformers --with pillow --with numpy python <skill>/scripts/depth.py img/photo.jpg img/depth-raw.png
# without Python: the same model in headless Chrome (WebGPU)
npm init -y && npm i -D playwright-core && node <skill>/scripts/depth-web.mjs img/photo.jpg img/depth-raw.png
```

| | First run | Later runs | Downloads |
| --- | --- | --- | --- |
| `depth.py` on a Mac (M-series GPU) | about 45 s | about 10 s | PyTorch about 140 MB (Linux with CUDA: over 2 GB, so use depth-web there), the model 99 MB |
| `depth-web.mjs` in Chrome | about 9 s | about 6 s | the model and runtime about 50 MB, kept in `~/.cache/charles-hero-effects/chrome` (about 275 MB with Chrome's own files); `depth_prep.py` still needs uv (numpy, pillow and scipy: about 40 MB to download) |

Measured on 2 Dec 2026 on an Apple M-series Mac mini, a 1792 x 2240 photo. `depth.py` runs the model at about 1036 px
and gives crisper edges; `depth-web.mjs` runs it at 518 px. Either map goes through `depth_prep.py` before a page
uses it: used raw, the browser's map tore a cab's wing mirror at the parallax's full move. Never pass
`--model base` or `large` for a page anyone sells from: those weights are CC-BY-NC-4.0 (non-commercial).

A cut-out (a PNG with transparency) is judged on mid grey by `depth.py`, so its outline doesn't read as a cliff.

Then make it ready for the warp:

```bash
uv run --with numpy --with pillow --with scipy python <skill>/scripts/depth_prep.py img/depth-raw.png img/photo-depth.png --mask img/mask.png --shift 86
```

With `--mask` the subject is lifted to 0.55..1 with its own relief, the backdrop pressed to 0..0.35, and the step
between them moved outside the subject's outline and spread 1.5 times wider than `--shift`, the largest move you'll use
in px at 1440 wide. The subject's own depth is smoothed to a quarter of `--shift`: finer detail tore a tower's railings
into jagged pieces once it moved. Without a mask the map is only smoothed. `--cutout` spreads the subject's depth over
the whole frame, for a cut-out drawn on its own layer. Look at the result: the subject should read as one lit shape with its own
modelling, the backdrop dark and calm.

## Cut-out (anything behind the subject)

Needed for text, clouds or rays between the backdrop and the subject, or a new backdrop. For a page that only needs the
parallax, skip it: the depth map moves the whole photo.

```bash
# macOS: Vision first (about 2 s, nothing to download)
swift <skill>/scripts/cutout.swift img/photo.jpg img/mask-vision.png
uv run --with numpy --with pillow --with scipy python <skill>/scripts/prep.py img/photo.jpg img/mask-vision.png \
  img/subject.webp --check img/cut-check.jpg
# when the check picture shows a part missing, add rembg's mask (and off a Mac, use rembg's alone)
uvx --from "rembg[cpu,cli]" rembg i -m u2net img/photo.jpg img/cut-rembg.png
uv run --with numpy --with pillow --with scipy python <skill>/scripts/prep.py img/photo.jpg img/mask-vision.png \
  img/subject.webp --mask img/cut-rembg.png --drop-shadow --check img/cut-check.jpg
```

Open `img/cut-check.jpg` at full size before building anything on the cut-out: the subject's outline on the photo,
beside the cut-out on magenta. Each model fails in its own way and neither says so. On a dancer in front of a light
wall, Vision dropped her whole head (dark hair) and rembg kept the head but cut her cast shadow off the wall with her.

- **Something missing** (a head, a hand, hair, feet): pass a second mask with `--mask`. Vision's first and rembg's
  second is the pair that covers both failures above. A part neither finds: paint a mask of it (white = subject) and
  add that too.
- **Something extra** (a cast shadow, a piece of the wall): `--drop-shadow` drops the pieces the second mask adds that
  are only the backdrop in shade (its own colour, darker) and keeps the ones that are the subject. What it leaves goes
  with `--cut "x,y x,y x,y"`, a polygon in the photo's px read off the check picture's grid (repeat it for more).
- **A straight edge along the outline** is the photo's frame cropping the subject. Keep it: that side goes past the
  hero's edge or under the interface (effects.md, 3D parallax), never into open sky.
- On Windows and Linux there is no Vision: run `prep.py` on rembg's mask alone and remove its cast shadow with `--cut`.

Vision needs macOS 14+ and finds nothing in a landscape, a wave or smoke. rembg (MIT) with u2net: the first run about
85 s and two downloads, its Python packages (87 of them, about 1.1 GB in uv's cache) and the model (176 MB, kept in
`~/.rembg`); later runs about 13 s. `prep.py` keeps the
photo's size and framing, so the cut-out lies exactly on the photo when both are drawn with the same `position`, and it
un-mixes the edge pixels from the old backdrop, so no halo shows on a new one.

## Brush strokes

Ready to use, both AI-generated brushwork keyed onto transparency: `<skill>/assets/enso.webp` (an ensō, 1091 x 1100) and
`<skill>/assets/swoosh.webp` (a rising sweep, 1397 x 782), each with its `.json` path; `<skill>/assets/brush.webp` is
a calligraphy brush (870 x 900) whose tip is at `[0, 900]` (`brush.json`). Copy them into the page's `img/`.

Your own stroke: paint it in black ink on white paper (or generate one: "a single stroke of black sumi ink on plain
white paper, dry-brush texture, no splatter"), photograph it flat in even light, then:

```bash
uv run --with numpy --with pillow --with scipy python <skill>/scripts/stroke_prep.py scan.jpg img/stroke.webp [--ink "#1b1917"] [--reverse]
```

It keys the ink (its darkness becomes its alpha, so dry streaks stay), drops specks flung clear of the stroke, crops,
and writes `img/stroke.json` with the path: a circle for a ring, otherwise the stroke's centre line. The brush starts
at the heavier end (a loaded brush presses hardest first); `--reverse` flips it. A stroke cut off by the paper's edge
needs that end off the page or under something.

## A picture of a sheet (3D bend)

```bash
node <skill>/scripts/shots.mjs index.html --element '#sheet' --save img/sheet.png --query 'flat=1'
```

Renders the sheet as the page draws it (at 2x, transparent around it) with `?flat=1`, which the page uses to skip the
bend. Run it again after any change to the sheet.

## Photos and fonts

- Photos: the person's own, or ones they hold a licence for. Never another company's product, logo or a real person
  they have no release for.
- Fonts: Google Fonts. Every family there is free to use and embed on a website, under its own open licence: most
  the SIL Open Font License, some Apache-2.0 or the Ubuntu Font Licence (each family's page names it). Link them, or
  download the woff2 files next to the page.
