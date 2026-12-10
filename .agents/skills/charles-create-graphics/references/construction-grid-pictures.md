# Visible grid: the picture

One black-and-white photograph of the subject's own world, greyed back until black type and black lines read across
it, so it is a field of the grid and not a picture on it. Read this at step 3 of
[construction-grid.md](construction-grid.md). Only a title on the lines carries one (fields filled carries fragments
of one); a build or a structural plan has none.

**Contents:** What the picture must be · Where it comes from · Turn it grey · Place it · A generated picture: the brief
· Repairs · How to tell it worked

## What the picture must be

- **A real photograph of the subject's own world,** cropped hard: part of a hall, a tower, a pier, a span. No whole
  building and no whole face. Why: a whole thing centred in a frame reads as a picture on the grid.
- **Nothing readable on it:** a sponsor's banner, a shop sign or a maker's mark is painted out (words-sets-checks.md,
  "Fiction"). Round 3's diving tower had its sponsor's banner blanked.
- Never a cut-out, and never a picture with geometry drawn on it (12 of 12).

## Where it comes from

```
Does the person have a photograph of the subject?
├── Their own                                   → use it, and record it in pic/sources.json as theirs
├── No: a real one from an open collection      → node <kit>/print.mjs source search|thumbs|get <provider> ...
│                                                 (loc, commons, met, aic, cma, rijks, nasa, ia): an archive
│                                                 photograph of the kind of place, never of a named real venue
│                                                 passed off as the invented one
└── Nothing fits                                → generate it by the brief below, and say so when delivering
```

Every round's photographs came from open collections; none was generated (round 3's tower is a CC0 Commons
photograph).

- `source get` takes only public domain and CC0: it refuses Commons files under CC BY-SA (most of the pool
  photographs round 3 found) and pictures whose rights wording it can't read (a HAER bridge survey, for one).
  Search on, or take another provider.
- The Library of Congress answers 503 and drops HTTP/2 connections at times: wait a minute and try again before
  giving up on a picture.

## Turn it grey

```html
<div class="at pic" style="--x:1;--y:1;--w:4;--h:6"><print-photo src="pic/x.jpg" mode="mono" grain="0.03" pos="50% 50%"></print-photo></div>
```

- `mode="mono"` prints it in one ink, `var(--photo)`: `#707070` on white, `#666666` on pale grey. Its darkest tone
  measures L 0.42 to 0.61, never black (4 of the 5 originals with a photograph). Why: black type and lines must read
  across it.
- `grain="0.03"`, never the default: the default prints a film grain of about ±20 of 255, and the originals'
  photographs are smooth (a plain area σ under 1.3 of 255).
- The sheet's `<print-grain>` goes first in the sheet, under the photograph, as round 3's sheets put it; the template
  has it last, where it roughened a plain sky to σ 1.7 to 2.0.
- Neutral grey only: no sepia and no tint.

## Place it

- **In whole cells,** its straight edges on grid lines or the trim, never a drawn diagonal, running from a line off
  two or three edges of the sheet, or filling it.
- **Its sky:** either the photograph fills the sheet edge to edge, with the grid and the type over it, or its sky
  is the paper, so its edge inside the sheet is the subject's own silhouette, with its ground, water or far shore
  kept. The default levels blow a pale sky to the paper; if the sky stays grey, raise `white` until it is the paper.
- **Under the grid and the type:** the lines run over it unbroken, and the lattice is complete over its field. Where
  it meets a giant line, its subject may cover part of a letter or two (2 of 3 title sheets with a photograph).
- In fields filled, fragments of one photograph fill whole fields, one face split across two stacked fields; a
  halftone screen only there (1 of 12).

## A generated picture: the brief

By [generated-pictures.md](generated-pictures.md)'s rules, at the sheet's shape, in these words:

> a black-and-white photograph on medium-format film, close and low at a three-quarter angle, cropped hard, against
> a pale overcast sky, soft daylight, deep focus, no text, numbers, logos or watermarks anywhere

Then grey it like any photograph (above). Make three and keep one, after counting what has a known count. No round
has tested a generated picture in this look.

## Repairs

| What you see | Do |
| --- | --- |
| The sky prints as a grey slab behind the title | raise `white` until the sky is the paper, or fill the sheet with the photograph |
| The darkest tone is under L 0.42, and type on it is lost | keep `mode="mono"` with `var(--photo)`; crop away the deepest shadow |
| Film grain on the sky | `grain="0.03"`, and `<print-grain>` first in the sheet |
| A hard rectangle with its edge between lines | move it to whole cells, or run it off the trim |
| A banner, sign or mark readable | paint it out before the photograph goes in |

## How to tell it worked

At phone size the photograph reads as a pale field the grid runs over, and every black line and letter reads across
it; at full size its plain areas are smooth, its darkest tone is a mid grey, and its edges inside the sheet are grid
lines or the subject's own outline.
