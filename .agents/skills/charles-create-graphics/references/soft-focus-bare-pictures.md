# Soft focus, the bare way: the photograph

The one photograph a bare-way sheet is made of: what it must be, where it comes from, how it is chosen and cropped.
[soft-focus-bare.md](soft-focus-bare.md) step 2 sends you here; step 3 turns what you bring back into the ground.
The licences and the record's shape are as in [soft-focus-pictures.md](soft-focus-pictures.md), "Where it comes
from"; this page says where the bare way differs.

**Contents:** What it must be · Where it comes from · Choose on the blurred sheet · The crop · When it fails

## What it must be

The blur keeps a photograph's colours, its big shapes and the light and dark inside them; a sweep also keeps the
fine edges that lie across its streaks. So the photograph is chosen for daylight, for shapes with light and dark in
them, and for fine detail, never for its subject's sharpness.

- **Nature in daylight, in colour:** sun through leaves against a pale sky, a canopy or a meadow at midday, a
  treeline, a field, flowers lit where they grow, open sky with clouds. Never a person, a building or a product.
  Why: every original (13 of 13) is one of these, and none shows a person or a thing made.
- **Mid-tones, spread edge to edge, with darks and lights kept.** Blurred, its mean is L 0.47 to 0.77, at most 55%
  of it darker than L 0.40, and its L p5 to p95 spans 0.42 or more (leaves, fields, flowers) or 0.25 or more (open
  sky). Never night, dusk, deep shade, a glow rising from one edge, or point lights (sun glints in dark leaves,
  lamps), which a lens turns into round discs. Why: round 1's two dark sheets, a dusk sky lit from its bottom edge
  and bokeh on near-black, were the first copies a critic caught; round 2's pale meadow with no darks (span 0.14)
  read as "a texture, not a photo".
- **Shapes big enough to survive the blur, and the right blur for them.** A lens only on sky, clouds or foliage
  (this way's three lens originals); a field or flowers, whose shapes are small, takes a sweep, which keeps them as
  streaks with dark gaps between. A zoom needs bright detail to pull (flowers, sunlit leaves), never a plain sky.
- **Fine detail across the planned sweep:** sunlit leaves, thin branches, grass, petals' edges. Why: a sweep keeps
  edges as sharp as 0.2 to 0.3% of the width across its streaks (9 of 13 originals); a photograph with nothing fine
  in it goes soft both ways, and that reads as a filter, not a camera.
- **One or two colour families:** greens (7 of 13), blue sky (2), warm flowers (4).
- **A calm stretch at the centre,** where the mark and the line go, at L 0.70 or darker under the line so white
  stays readable (8 of the originals' 10 lines and marks sit on 0.70 or darker).

## Where it comes from

```
Did they give a photograph of their own (their orchard, their trail, the sky over their studio)?
├── Yes → use it, whatever its sharpness. Record it in pic/sources.json as theirs.
└── No  → Wikimedia Commons through the kit, public domain or CC0 only: five or six candidates into work/.
```

```bash
node <kit>/print.mjs source search commons 'birch sun Unsplash' --limit 24      # two words and "Unsplash"
node <kit>/print.mjs source get commons <id> --out <dir>/work                   # the file and its record
```

- **Two words and "Unsplash".** Commons' search matches every word, so four-word queries return a handful of hits;
  its Unsplash uploads are photographs and mostly CC0, while a bare `incategory:"CC-Zero"` search returned paintings
  and scans for these subjects, and without "Unsplash" most hits were CC BY-SA. Read each record's licence and keep
  only CC0 or public domain. The kit spaces its calls 6.5 s apart: never retry in a loop, and fetch five or six over
  two or three commands, as one can outrun a command's time limit.
- **Five or six candidates, not three.** Why: three were too few to find one that passed every test below.
- The photograph you keep goes in `pic/`, its record in `pic/sources.json`.
- **Never a generated photograph, and never two photographs joined.** With nothing they own and nothing free that
  fits, say so in one line and ask for one.

## Choose on the blurred sheet

```bash
python3 <style>/bare.py tries work/a.jpg work/b.jpg work/c.jpg work/d.jpg work/e.jpg \
  --out work/tries.jpg --sweep angle=-9,len=0.12        # the blur you planned, or --lens r=0.05
```

Each candidate is cropped to the sheet's shape and blurred as given, numbered in the order given. Choose there,
never on the sharp frames: the best sharp photograph is rarely the best blurred one. `tries` takes one `--box` for
every photograph and ignores `--rot` and `--flip`, so crop or turn each candidate by hand first when they differ. A
candidate must pass, in this order:

1. **You can name what it is of,** looking only at its tile.
2. **Daylight with darks:** no dark band over half the tile, no glow from one edge, no discs, and not one even mid
   tone all over.
3. **One or two colour families,** each over a fifth of the tile.
4. **A calm stretch at the centre** for the words.

If none passes, search again with other words before loosening a test.

## The crop

`--box x,y,w,h` is the part of the photograph the sheet uses, as fractions of it; the tool then takes the sheet's
shape (its `--size`) from the middle of the box. `--rot 90` turns a photograph taken sideways and `--flip` mirrors it;
both apply before `--box`.

- **Crop out what would smudge** (a dark trunk across the centre, a fence, a road) before trying to blur it away.
- **Take in some shade** when the span of light and dark falls short: a darker band of leaves, the gaps between
  stems, the ground under a field.

## When it fails

| On `pic/ground-330.jpg` you see | Because | Do |
| --- | --- | --- |
| Nothing you can name: a smooth gradient | the sweep too long or the lens too wide for the crop | shorten `len` toward 0.06, or `r` toward 0.045; tighten `--box` |
| An even scatter of blobs, one tone all over | a lens on small flowers, or no shade in the crop | a sweep instead; a crop with darks in it (span 0.42 or more) |
| Soft both ways at 4x across the streaks | nothing fine across the sweep | a photograph with sunlit leaves or thin branches, or a shorter sweep |
| A sharp ghost of a trunk or branch | the held start too long | `pause` 0.08, never over 0.15 |
| Mean L under 0.47, or over 55% dark | a shaded or dusk photograph | `--gain 1.15` to `1.4`, or a brighter photograph |
| Mean L over 0.77 | pale flowers in full sun | `--gain 0.85` to `1.0` |
| Round discs | point lights through a lens | another photograph, or a sweep instead of the lens |
| Smudged clouds | a zoom on a plain sky | a lens on that sky, or a zoom on flowers or leaves |
