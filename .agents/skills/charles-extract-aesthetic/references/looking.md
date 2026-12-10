# Looking at a piece

**Contents:** The order · The axes · The record · Websites · Video · Taggers and checkers

`E` is `python3 -I <kit>/essence.py`. A BOX is `x0,y0,x1,y1`, as fractions of the image or as pixels.

## The order

1. The piece at full size. Write the first thing your eye lands on and the second: that order is part of the look.
2. `E grid <piece> --out work/grid-<id>.png` to read off boxes.
3. Each axis below, with its numbers.
4. Every surface with texture or small type at 3x to 8x: `E zoom <piece> BOX --scale 6 --out work/crops/<id>-<n>.png`,
   then `E probe <piece> BOX` on the same box. Look at the zoom before reading the probe, and write what you see.

## The axes

Write every axis as a sentence with numbers. "Usually missed" is what copies of a look get wrong most often, so
look for it on purpose.

- **Picture.** The kind (photograph, painting, engraving or plate, 3D render, drawing, pattern, type as the picture,
  none), the subject, its share of the canvas, and how the frame cuts it (whole, cropped into, bleeding off which
  edge). Usually missed: how hard the crop is. Originals crop into the subject further than copies dare.
- **Camera.** Height (eye, low, high, overhead), angle (frontal, three-quarter, profile), lens (wide: lines
  converge and near things loom; long: flat, with the background large behind the subject), distance, depth of
  field, motion (frozen, blurred, panned). Usually missed: the lens. Generated pictures default to a normal lens at
  eye height.
- **Light.** Direction (front, side, back, top), hardness (the shadow's edge, sharp or soft), how dark the shadows
  go (`E palette <piece> BOX` on a shadow), the colour of highlights against shadows, and any source in the frame.
  Usually missed: the shadow's depth and the light's colour. Copies fill the shadows and light everything white.
- **Colour.** `E palette <piece>` on the whole piece: the ground, the second colour and the accent with their
  shares, how many times the accent appears and how big each appearance is, the count of colours besides black,
  white and paper, and what's never used (pure white, pure black, a whole hue family). Usually missed: how small
  the accent is and where it repeats.
- **Type.** The classification (grotesk, neo-grotesk, geometric or humanist sans; transitional, didone or slab
  serif; mono; script) and the face when the letterforms identify it. Compare a, g, R, G, t and 1 with a
  specimen, and write "close to X" when you're unsure. Then every size as a share of the canvas width
  (`E ink <piece> BOX --rows` gives the cap height, and the size is about the cap height ÷ 0.7 for most sans faces),
  the weight, tracking, leading, case, alignment, and how many sizes there are. Usually missed: the gap between the
  largest and the smallest type. Copies shrink it.
- **Layout.** Margins as a share of the width, the grid (columns, and how many vertical edges things align to),
  where the mass sits (`set`'s mass), how much is empty ground (`set`'s flat), symmetry. Usually missed: the empty
  ground. Copies fill it.
- **Texture.** Grain (σ and clumping from `probe`, on flat areas), screens (period and angle), paper (tooth,
  colour), ink (mottle in solids, a darker rim on big shapes), misregistration, finish. Usually missed: where the
  texture is and where it isn't (grain on the darks only, paper only where colour is flat).
- **Marks.** Rules, frames, crosshairs, registration marks, numbers, barcodes, icons, captions, ornaments, and
  whether each says something true (a date, a coordinate, a count) or is decoration. Usually missed: what the small
  marks say.
- **Idea.** What the piece is about in one line, and how the picture says it (a literal name, a pun, a fact made
  visible). Usually missed: the second step, the one turn that makes a picture of the subject into a wink about it.

## The record

One entry per piece in `essence.json` → `pieces`. Every effect carries its box, its scale and what was seen, and
`checked` holds the confusable effects you looked for:

```json
{"id": "r07",
 "looks": [{"look": "neo-swiss", "role": "system", "why": "flush-left grotesk on 6 columns, small data in the corners"}],
 "axes": {"picture": "a black-and-white photograph of a stairwell, cropped into the rail; 70% of the canvas",
          "light": "hard side light from the left; shadows reach L 0.12"},
 "effects": [{"fx": "film-grain", "where": "the grey wall, top left", "box": [0.05, 0.08, 0.2, 0.2], "scale": 6,
              "seen": "soft random speckle over smooth tone, no grid", "probe": "noise 5.2, clumping 0.55, no screen"}],
 "checked": {"halftone": "absent: no lattice at 6x, peak ratio 3 to 6", "dither": "absent: 140 grey levels"}}
```

`role` says what the look does in the piece: `picture` (it made the image), `system` (it set the type and grid) or
`accent` (one element). A piece can carry two looks, and the essence is usually in the system.

## Websites

- **Screens.** `E shot <url> --size 1440x900 --out work/site-1440.png` for the desktop. Take the 390x844 phone
  screen with a browser tool that emulates a phone, because Chrome's command line lays a live page out at 500 px at
  least and `shot` crops it, which isn't the phone layout. Take every distinct screen, plus a hover on the main
  action and one scrolled section.
- **Values.** Evaluate `<kit>/site.js` in the page with any tool that runs JavaScript in a tab, save the string it
  returns as `work/site-<n>.json`, then `E site work/site-<n>.json`. The page's own values beat pixels: type,
  colours, radii, shadows and timings come out exact. Pictures, canvas, WebGL and video are measured as images.
- **Motion.** Every transition and keyframe that runs (the digest lists both), with its duration and easing, and
  what moves on hover or scroll and by how much.

## Video

- `E frames <video> --scenes 0.3 --out refs/frames` gives a still at each cut with its time. The time between cuts
  is the rhythm: write the median shot length and the range.
- Per shot: the camera move (static, push, pan, handheld), how it ends (cut, dissolve, match cut), and how type
  enters, counted in frames at the video's frame rate.
- The grade: `palette` on 3 stills from different shots, plus `probe` on a flat area for grain.

## Taggers and checkers

For a set over 10 pieces (SKILL.md, step 2):

- **A tagger** gets its 5 to 6 pieces, this page, effects.md and the kit. It writes `work/tags/<batch>.json` in the
  record's format, with its crops in `work/crops/`.
- **A checker** is a fresh agent. It gets the same pieces, the tagger's file, effects.md and the kit. For every tag
  it tries to disprove it from a crop and a probe, and for every piece it lists the confusable effects the tagger
  didn't check. It writes `work/verify/<batch>.json`, with each tag marked confirmed, wrong (and what it is
  instead, with the crop) or unsure.
- **Merging:** keep the confirmed tags, and take a correction that comes with a crop. Settle "unsure" yourself at
  the zoom, and write every call you make in LOG.md.
