# Experimental poster: the picture

The one photograph a sheet is made of: found, never stock, a person in part or one object close, in its own light,
pushed through one hard treatment that acts the line out. Read this at step 2 of
[experimental-poster.md](experimental-poster.md). The tool is `<style>/treat.py` (python3 with Pillow and NumPy;
`<style>` is the skill's `style/experimental-poster/` folder, and the tool's first lines explain every mode).

**Contents:** What the picture must be · Where it comes from · Frame it · The treatment · Repairs · How to tell
it worked

## What the picture must be

Every tested sheet used a real photograph, picked to read found:

- **It acts the line out:** what the line says happens is what the photograph shows, before any treatment (on all 12
  sheets tagged in depth, the picture does what the line says). Why: a picture that would fit any line reads as a
  caption added afterwards.
- **A person in part, or one object close:** cropped through the face, turned away, from behind, blurred in motion,
  back-lit or small (35 of the set's 38 sheets with a person). Why: a whole person, plain and evenly lit, is on 3 of
  the 49, and under a filter reads as a copy.
- **Light from a source in the frame or from one side, falling off across it:** a flash at night, one window,
  backlight, flat overcast. Never even studio light or a sunset postcard. Why: every treatment pushes the light the
  photograph already has, and under even light a burn or a threshold has nothing to push.
- **An ordinary moment:** never a model's pose, a smile at the camera, a product, a landmark, words or a logo. Why:
  the set's pictures are moments from someone's day; a pose, a product or a landmark reads as stock.
- **A calm field where the words lie:** a sky, a wall, a floor, a dark. Why: the line lies on the picture
  (experimental-poster.md, step 4) and needs a field it can be read on.
- **Its own texture:** its film's or sensor's grain, kept. A smooth photograph (a plain wall, a sky) takes a
  treatment that prints a texture (a screen, a threshold), never dust or grain laid over it. Why: fine grain laid on
  vanishes once the piece is compressed for a feed, and specks "sprinkled evenly over a smooth photo" read as fake.
- **Large enough:** the crop at least 1.5 times the size it renders at (`frame` warns when it is less).

## Where it comes from

By generated-pictures.md's "When", a photograph the person owns or may use comes first. Otherwise:

```
Is there a photograph the person owns or may use?
├── Their own                                      → use it. Record it in pic/sources.json as theirs.
└── None
    ├── a found photograph (every tested sheet)    → Commons, two plain words and "Unsplash":
    │     node <kit>/print.mjs source thumbs commons '<words> Unsplash' --limit 24 --out <dir>/work/find-1
    │     node <kit>/print.mjs source get commons <id> --out <dir>/pic      → the credit goes in pic/sources.json
    └── none acts the line out after six searches  → untested: a generated photograph (below)
```

- **Two plain words for what the frame holds, and "Unsplash".** Commons matches every word, so long queries come back
  empty; its Unsplash uploads are contemporary photographs, mostly CC0. Look at each `thumbs.jpg` 1200 px wide.
  Three to six searches, one at a time, each in a new folder (`find-2`, `find-3`): an empty folder means drop a word,
  never run a loop of searches.
- **CC0 or public domain only.** `thumbs` also shows files under licences `get` refuses: read the licence before you
  pick.
- Write in `<dir>/work/notes.md` why this photograph acts the line out.
- **Untested: a generated photograph.** No tested sheet used one. When generated-pictures.md's "When" leads to one,
  `treat.py photo --camera <kind> --crop "<how the frame cuts the subject>"` writes a request in the set's own camera
  and light (`flash`, `film`, `macro`, `far`, `window`, `night`, `studio`) to `<dir>/pic/specs.json`. Send it to the
  session's image model, ask for the plain photograph and make every treatment with treat.py, then say so on delivery.

## Frame it

```bash
python3 -I <style>/treat.py frame <dir>/pic/<found>.jpg --out <dir>/pic/a.png --box <W>x<H> --focus 0.5,0.5 --zoom 1
```

`--box` is the box the picture fills on the template's canvas, in CSS px (the whole canvas when it bleeds). `--focus
x,y` is the point of the photograph to hold, as fractions of its width and height; `--zoom 1` the largest crop of that
shape (2 is half as wide); `--flip` mirrors it. It writes the crop at twice the box and prints the crop's size in the
photograph. Frame for the line: the face cut where the line needs it, the figure small in a wide field, the object
close, and the calm field kept where the words will lie.

## The treatment

```bash
python3 -I <style>/treat.py <mode> <dir>/pic/a.png --out <dir>/pic/<name>.png [options] --seed <n>
```

What the line says happens decides the mode (experimental-poster.md, step 1). The set's count is in brackets.

| What the picture does | Mode | Its settings |
| --- | --- | --- |
| Seen through, lit up, gone to light (9) | `burn`: the lights, or a figure, burned to clipped white, light spilling round it | `--matte` for a figure, else `--at` the lights; `--halo 0.035 --spill 0.8 --rest 0.8`; `--tint` the spill's colour; `--mono` the rest in grey |
| Printed, copied, stark (8) | `threshold`: one ink on paper at two levels, the edges rounded like toner | `--ink --paper --level auto --soften 0.0012 --noise 0.02`; `--invert` prints the lights |
| Printed in a screen (8) | `screen`: one ink in round dots, a mesh, or a checker over the darks | `--kind dots --cell 0.006 --angle 45 --ink --paper` |
| Felt as a colour (10) | `map`: the tones replaced by colours, darkest first | `--stops "<dark>,<hue>,<light>" --black 0.05 --white 0.95`: two stops a duotone, three a map |
| Apart, missing, left (8) | `cut`: a flat silhouette, the figure's shape cut out of the picture, or the figure alone | `--fill "#hex"`, `--hole "#hex"` or `--keep`; `--grow 0.002` |
| Vanishing, out of reach (5) | `blur`: a lens blur, one window kept sharp | `--radius 0.03`; `--window x,y,w,h`; `--grey` |
| Coming apart (3) | `pixel`: mosaic blocks on the subject only, never a grid across the sheet | `--cell 0.025 --matte` (or `--region x,y,w,h`); `--levels` |
| Remembered, faded (3) | `wash`: a washed print | `--lift 0.35 --fade 0.5 --cool` |

- **One treatment, two at most,** and a new `--seed` on every seeded mode (threshold, screen, dust), so no two
  sheets carry the same marks.
- **Burn and cut take a matte,** its box (fractions of the picture) tight round the figure, the figure filling most
  of it: a loose box gave "mitten hands". It needs about 10 GB of memory, so make one at a time. `cut --fill` and
  `--hole` harden the matte's edge and grow it, so no rim of the photographed figure shows outside the flat.

  ```bash
  uv run <kit>/fusion/matte.py <dir>/pic/a.png --out <dir>/pic/figure.png --matte <dir>/pic/matte.png --box x0,y0,x1,y1 --pull 6
  ```

- **A cut-out never stands in for its treatment:** the photograph round it is pushed too (6 of the set's 8) or found
  with a strong cast (the other 2). Never a clean grey map. A burned figure spills onto what is beside it (burn's
  halo).
- **A burned figure keeps its form.** **Untested:** `--ghost 0.2 --clip 0.4`, the defaults, keep its folds and any
  screen laid on before the burn, and clip only part of its tones to white. At `--ghost 1` a large figure goes to one
  flat white, which the tested sheet's critics called "a featureless blob" and "a flat mask with lumpy edges and a
  uniform glow".
- **`dust` is wear, never texture:** film dust and hair-thin scratches laid into the picture, never on a flat or the
  type, and never to give a smooth photograph its grain.

## Repairs

- **The hands and the head at 4x,** wherever a matte cut them: mitten fingers, or the old background's dark fringe
  left on an arm, mean a loose box. Make the matte again, tighter.
- **The photograph comes out on its side:** the file stores its camera's turn, which treat.py does not apply. Turn it
  upright before `frame`:

  ```bash
  python3 -I -c "import sys; from PIL import Image, ImageOps; ImageOps.exif_transpose(Image.open(sys.argv[1])).save(sys.argv[2])" <in> <out>
  ```

- **A subject and its ground one grey in different colours** (blue stage light on a dark crowd, a green sprout on
  brown peat): `map` and `threshold` read the photograph's grey alone and print the two as one. Take another
  photograph or another treatment. Two pieces that first pulled out a colour channel of their own got shapes the
  critics called generated.
- **A figure with one very dark part** (hair, a coat): `burn --matte` sets its dark end at the figure's own darkest
  2%, so that part prints as one flat grey. Frame it out, or burn another figure.
- **`wash` has no white point:** its lights stay grey. Where they must meet a pale ground as one white
  (experimental-poster.md, step 3), take another treatment.

## How to tell it worked

- On the phone copy the picture and what was done to it carry the sheet from across a room; the words read only up
  close.
- At 2x beside the untouched photograph, every shape in the treated picture is one a camera could make.
- `check.py` passes the grade against the set's: the darkest 1%, the median and the chroma of the lights
  (experimental-poster.md, step 9).
- What critics still caught on the best tested sheets: a dot screen "coarse and perfectly regular" with "no ink
  spread, scratches or scan dirt", and a flat shape on it leaving "stray dots around its rim"; a pink map "with no
  true black or paper white", called "a stock duotone"; a burned figure in "pure flat white" while "the screen and
  grain stop dead at its edge". In the two later rounds, which scored worse: "only a high-key grade", "a cut-out
  traced with a thin white contour", and shapes no camera makes (a stem that dissolves into specks, hands of light
  with no body, a melted corner), each called generated.
