# Bitmap poster: the picture

One photograph of the theme's most literal sign, printed as its own grainy tones in the tint's dark ink with a light
screen laid over its darks, as if run through a cheap copier, and big enough to be cut by the trim. Read this at
step 2 of [bitmap-editorial.md](bitmap-editorial.md). The tool is `<style>/bitmap.py` (python3 with Pillow and NumPy;
`<style>` is the skill's `style/bitmap-editorial/` folder).

**Contents:** What the picture must be · Where it comes from · Print it · A generated picture: the brief · Repairs ·
How to tell it worked

## What the picture must be

- **The theme's most literal sign, one thing:** a phone for low battery, a sneaker for ten thousand steps, a lamp
  for a festival of lights. Never a scene that needs explaining, never a montage.
- **One that bleeds off the sheet, or one whose subject stands on its own plain ground,** so `--white` cuts it out.
  Never cut a subject out of a busy photograph by hand. Inside the sheet the main picture never shows a straight edge
  (bitmap-editorial.md, step 4).
- 1,500 px or more on its long side: the sheet may show it as wide as itself, at 2x.

## Where it comes from

```
Does the person have a photograph of the sign?
├── Their own                                          → use it. Record it in pic/sources.json as theirs.
└── None
    ├── an open collection has one (public domain or CC0: met, aic, cma, commons, rijks, nasa, loc, ia)
    │     node <kit>/print.mjs source thumbs commons "<two or three words> haswbstatement:P275=Q6938433" --out <dir>/work
    │     node <kit>/print.mjs source get commons <id> --out <dir>/pic     → the credit goes in pic/sources.json
    └── none fits after two short searches              → a generated photograph, by generated-pictures.md and
                                                           the brief below, said so in the delivery line
```

Why real first: a generated picture is the part of a sheet a viewer distrusts first. On Commons,
`haswbstatement:P275=Q6938433` keeps only CC0 files; two or three plain words answer best, and long queries come back
empty.

## Print it

Keep the untouched photograph in `<dir>/work/` and write the print into `<dir>/pic/main.png`, at the 2x size of the
box it fills on the sheet (a 700 x 800 box is `--size 1400x1600`). The paper stays transparent, so the grid, the tint
shape and the second layer show through its lights.

```bash
python3 -I <style>/bitmap.py work/<photo> --out pic/main.png --size <2x box> --method tone --ink "<picture ink>" --grain 0.6 --holes 18
```

| The photograph | How it prints | Settings at 2x |
| --- | --- | --- |
| People, soft photographs | grainy tone with a light dot screen knocked out of its darks | `--method tone --holes 14 to 22` |
| A close-up | grainy tone with scanlines | `--method tone --scan 8 to 10` |
| A plant, a place | grainy tone alone | `--method tone` |
| A hard-lit object on a plain ground, on a salmon sheet | a black photocopy threshold | `--method threshold --ink "#121211"` |
| A second picture or a drawn sprite (only there) | a coarse pixel dither | `--method ordered --cell 8 to 10` |

- **The picture is the photograph's own tones in the tint's picture ink,** blotchy with grain, its darkest 1 to 5%
  at L 0.24 to 0.36 and its lights bare paper. The bitmap is a texture over that tone, never the whole picture.
  `--ink`: teal `#1A3C39`, pink `#463841`, mint `#173730`, a red sheet's picture `#1C2A2F`; black `#121211` only for
  the photocopy on a salmon sheet. Why: four of his five pictures are grainy tinted photographs; ours, built from a
  clean 45-degree dot lattice, were called "one even halftone screen".
- **Grain is always on,** `--grain 0.6 to 0.9`.
- **A subject on a black ground** (the Moon, a flame): `--ground dark`, never a negative, whose light would turn to
  ink.
- **Never `--method diffuse`, and never `dots` or `squares` as the whole picture:** critics read the diffusion dither
  as a computer's maze ("worm dither", "even, computer-made"), and a clean lattice as "one even halftone screen".
- **A second picture in grid cells** prints the same way as the main one, each cell its own crop.
- The tool prints the ink's share of the box, so a picture that came out mostly ink or mostly paper is caught before
  the page. Check at phone size that the tone, the grain and the screen all read.

## A generated picture: the brief

Only when no real one exists, by generated-pictures.md:

```
a black-and-white photograph of <the sign>, hard daylight from one side, deep shadows, the subject alone on a plain
white ground far behind it so that no shadow falls on the ground, no text, numbers, logos or watermarks anywhere
```

Round 4's phone needed "far behind it so that no shadow falls on the ground": without it the ground carried a big
cast shadow. Never ask for dots, grain, dither, a halftone or a poster: `bitmap.py` does all of that, and a baked-in
screen can't be printed again.

The phone's whole request, as an example of wording that worked (GPT Image 2.6, quality high), not a template to
copy word for word:

> A black-and-white photograph of a hand holding up a smartphone with a blank black screen facing the camera, the
> phone in the upper half of the frame and the bare wrist and forearm rising from the bottom edge of the frame, hard
> daylight from one side, deep shadows on the hand, the subject alone on a plain white ground far behind it so that no
> shadow falls on the ground, no text, numbers, logos or watermarks anywhere.

## Repairs

- **`--white` cuts only a ground lighter than the subject in grey.** Where a coloured ground is as dark as the
  subject (a white shoe on a blue sky), print from the colour channel in which the ground is lightest, as round 4's
  sneaker was printed from its blue channel.
- **The picture came out mostly ink:** the ground printed grey. Lower `--white` (tones lighter than it go to paper)
  until the ground is bare.

## How to tell it worked

At feed size the sign reads in one look. At 3x the picture is a grainy, blotchy tone in the tint's ink, its darkest
tone near L 0.24 to 0.36 and its lights bare paper, with the screen laid lightly over its darks; no lattice of
identical dots shows on flat tone.
