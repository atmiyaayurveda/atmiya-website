# Soft focus, the bare way

The bare way of the soft focus look: one real daylight photograph of nature, swept by a slow shutter or thrown out
of focus to its edges, with film grain on it and one small white thing dead centre: a mark, a line, or the mark and
its line. Nothing else lies over the photograph. [soft-focus.md](soft-focus.md) sends you here when the sheet
carries no headline and no facts to act on; read this page whole before making one.

**Contents:** Goal · 1. The thing, the words and the idea · 2. The photograph · 3. The blur and the ground · 4. The
one thing dead centre · 5. The mark · 6. Type and words · 7. Render, check, measure · A set · Never · Deliver

## Goal

A sheet that looks like a photograph of leaves or sky taken from a moving train, or through a lens focused on
nothing, signed in a whisper: calm from across a room, and you can still say what it is of. The photograph is the
poster; the type only punctuates it. It is judged on a phone beside the posters it was studied from, and blind
critics told copies apart from them in five ways:

- **The wrong light.** A dusk sky lit from its bottom edge, and lens bokeh on near-black, where the originals are
  daylight in the mid-tones, spread edge to edge.
- **A ground with no structure.** A lens on a meadow of small flowers became "an even scatter of round pastel blobs
  ... no darks, no horizon": "a texture, not a photo". The originals keep their light: bright sky over darker
  ground, dark gaps between bright petals.
- **The wrong voice.** A serif line "twice the designer's largest text" over tracked capitals; and a caption in a
  regular weight, which read as "loose" beside the originals' slightly heavier one.
- **A mark from an icon set.** A kite on a string ("an icon-library mark"); a leaf in thick tilted bars with long
  see-through trails and a stalk of dots ("a comet, not a leaf"), where the originals' mark is one silhouette in fine
  level bars.
- **An empty or missed centre, and digital grain.** A caption alone at the foot and a group 25 px low; per-pixel
  speckle, grain that fades in the shadows, and heavy grain on a pale sky ("the same per-pixel noise everywhere").

`<kit>` is the skill's `kit/` folder (`<kit>/README.md` lists every command and component). This way's own parts are
in the skill's `style/soft-focus/` folder (`<style>` below), beside the screened way's: `bare.py` (the blur, the
tones and the grain, and the sheet of blurred candidates), `bare.css` (the type, placed on one vertical axis),
`bare.js` (the one mark, `<bare-mark>`) and `template/bare.html`. Finding and choosing the photograph is in
[soft-focus-bare-pictures.md](soft-focus-bare-pictures.md). What every poster in the newer looks shares is in
[words-sets-checks.md](words-sets-checks.md); this page points at it where it applies.

## Steps

### 1. The thing, the words and the idea

```bash
node <kit>/print.mjs new <dir> --format poster
cp <style>/bare.css <style>/bare.js <dir>/
cp <style>/template/bare.html <dir>/piece.html
```

Sizes in px on this page are CSS px on the template's canvas: on another sheet, scale them by the ratio of the
widths, and give `bare.py` the sheet at 2x as `--size`.

Answer "Whose facts" in words-sets-checks.md first. Then write in `<dir>/notes.md`: the thing's own name, and two to
five words that name what the eye will see (its colour, the blur, the moment), say what the thing is, or say its
promise plainly in a way the blur acts out. Then the idea as one line: *the photograph is ___ blurred by ___, so the
words ___*.

- **No facts to act on:** no date, time, price, address or link; a year or a place at most. Why: none of the 13
  originals carries more; the sheet sells a feeling, and a date turns it into a notice. A sheet that must carry one
  is the screened way's.
- **A line ends with a full stop.** No twist, no pun, no call to action: words-sets-checks.md, "Words".

### 2. The photograph

One real colour photograph of nature in daylight, with shapes that keep their light and dark: sun through leaves
against a pale sky, a canopy or a meadow at midday, a treeline, flowers lit where they grow, sky with clouds. Never a
person, a building or a product, never generated and never two joined. Theirs first; otherwise Commons, CC0 or
public domain, five or six candidates, chosen on the blurred sheet:
[soft-focus-bare-pictures.md](soft-focus-bare-pictures.md).

### 3. The blur and the ground

The camera blurs the whole photograph, never a filter, and the idea and the photograph pick how:

```
What does the idea do, and what is the photograph?
├── it moves: forward, running, wind, growing          → a SWEEP, a slow shutter: --sweep angle=A,len=0.04 to 0.20,
│   (and every field or flower)                           curve=5 to 14 (or tilt)
├── it holds still: air, haze, noon; and the           → a LENS focused on nothing: --lens r=0.045 to 0.06
│   photograph is sky, clouds or foliage
└── it pulls in to one point, under a mark alone, on   → a ZOOM: --zoom amount=0.12 with --lens r=0.02 (layout D only)
    flowers or leaves with bright detail
```

```bash
python3 <style>/bare.py ground work/<photo>.jpg --out pic/ground.png --sweep angle=-9,len=0.12,curve=8 --grain fine
```

- **A sweep keeps some edges sharp across its streaks:** as sharp as 0.2 to 0.3% of the width (9 of the 13
  originals are swept). Its angle comes from the way the idea moves: level (0 ± 3 degrees), falling a little (-8 to
  -12), rising (+15 to +27) or straight up (90). Real sweeps swing: `curve` or `tilt` 5 to 14 degrees. Why: a
  Gaussian blur, soft both ways, reads as a computed gradient; a sweep reads as a camera that moved.
- **A lens only on sky, clouds or foliage,** with no edge narrower than 2% of the width (`r` 0.045 or more; 0.03 left
  1.7% on thin bright shapes). On this way's originals a lens blurs only those (3 of 3); every flower or field is
  swept or zoomed. Why: a lens turns a meadow of small flowers into an even scatter of blobs.
- **A zoom never on a plain sky.** Its streaks need bright detail to pull; on clouds it made "airbrushed smudges".
- **Nothing on the sheet is sharp but the type and the mark.** Never one sharp subject on a blurred backdrop, or a
  glow round it.
- **Daylight in the mid-tones, spread edge to edge.** The tool prints a tones line after every ground, and every
  number must sit in its range: mean L 0.47 to 0.77; at most 55% of the sheet darker than L 0.40; L p1 0.12 or more
  (no black); L p99 under 0.95 (white is the type's); mean chroma 0.04 to 0.13, p99 under 0.20. A mean under 0.47:
  `--gain 1.15` to `1.4`, or a brighter photograph; over 0.77, as pale flowers are: `--gain 0.85` to `1.0`. Why:
  round 1's two dark sheets (mean L 0.35 and 0.39) were caught for their light before anything else.
- **Its darks and lights kept:** measured on the ground at 270 px wide, L p5 to p95 spans 0.42 or more on leaves, a
  field or flowers (the originals: 0.42 to 0.75, 9 of 9), and 0.25 or more on an open sky (0.26 and 0.34). Short of
  it, sweep instead of the lens, or crop to take in shade. Why: the meadow that read as "no darks, no horizon ... a
  texture, not a photo" spanned 0.14.
- **Film grain, `--grain fine`, on every sheet:** on the photograph only, clumped, nearly even across its tones (at
  the 1080 copy the originals' fine grain measures noise 5 to 6.7, clumping 0.43 to 0.90, the shadows keeping 0.4 to
  0.95 of the mid-tones' grain; the tool does exactly this). `heavy` only on a mid-tone field, never on a pale sky.
  The type and the mark carry none. Why: per-pixel speckle and grain that faded in the shadows were called digital
  noise, and heavy grain on a pale sky "static", on a copy and on an original alike.
- Open `pic/ground-330.jpg` and say what it is of. If you can't, shorten the blur or tighten `--box`.

### 4. The one thing dead centre

Each sheet takes one of three layouts, and each puts one thing dead centre (8 of the 11 originals of this way):

```
What does the subject have to show?
├── a shape of its own, and a line to say           → A. THE MARK AND ITS LINE
├── no shape: only words                             → B. ONE LINE (or one word and its definition)
└── a shape, and nothing to say but its name        → D. THE MARK ALONE
```

- **A. The mark and its line:** the mark 20 to 26% of the width and no taller than 120 px (the originals' horse is
  216 x 119); 43 px (3.2% of the height) from its foot to the line's cap top; the group's middle at 0.50; the
  thing's name at the foot, its baseline 76 px (5.6%) above the bottom. The template's A places all of this. Why
  the height: a leaf 287 px tall over a line was "the size of a mark that stands alone".
- **B. One line:** two to five words. Or one word in capitals (`.caps`, 21 px), 33 px from its baseline to the cap
  top of a definition of one or two lines in smaller capitals (18 px, lines 22 px apart), the whole block within
  0.47 to 0.53 of the height. No name. Why: capitals over a larger sentence with no space under them were caught;
  the original sets a full line of space and smaller capitals.
- **D. The mark alone:** dead centre, 24 to 40% of the width when the mark is open (a ring, a stroked figure), about
  30% when it is solid; a registered sign is its only word.
- **Its middle sits on the sheet's middle, 675 ± 7 px.** At most the name sits at the foot, on the same axis. Why:
  a group 25 px low, and a caption alone at the foot with an empty centre, were both caught.
- **Words and the mark cover at most 4% of the sheet** (a line alone is about 0.05%; the horse and its line 0.35%).
  The photograph is the rest.
- **Type and mark are flat warm white `#F6F5F0`, straight on the photograph** (11 of 13): no box, card, pill,
  shadow, glow, vignette or darkened band behind a word. White sits only where the photograph under the line
  averages L 0.70 or darker (8 of the originals' 10 lines and marks); the ink `#3D352D` is for one word on the
  palest sky. Why: white on L 0.73 to 0.75 "dissolves" at phone size, and an original's line on 0.83 was "nearly
  gone"; a seat or a shadow says the designer didn't trust the picture.

### 5. The mark

Only when the subject has a shape to show (layouts A and D): one closed silhouette, the subject's own, drawn as one
path with no loose parts (no dots, pills or string beside it), as each of the originals' three marks is (a horse, a
figure, a ring).

```html
<bare-mark d="M10 40 C 20 10 ..." box="0 0 100 55" w="216"></bare-mark>                   <!-- solid -->
<bare-mark d="..." box="0 0 100 100" w="300" stroke="10"></bare-mark>                    <!-- one stroke -->
<bare-mark d="..." box="0 0 100 55" w="216" bars="17" angle="0" fill="0.55" trail="0"></bare-mark>   <!-- in bars -->
```

- **Check it alone at 120 px, white on grey.** If it could come from an icon set, take layout B instead. Why: a kite
  on its string was "an icon-library mark".
- **Bars, as the originals' horse has them:** horizontal whatever the sweep (`angle="0"`: level on a level sweep, a
  diagonal one and a lens sky alike), one every 7 px (`bars` = the mark's height in px / 7: 17 for 119 px), each
  0.55 of the pitch, 3 to 4 px (`fill="0.55"`), and no trails (`trail="0"`). Only on a swept sheet, and on one sheet
  of a set at most. Why: 11 px bars every 20 px, tilted 9 degrees, read as a striped comet; and the tool's trails run
  long off the trailing end, where the horse has only a few short faint dashes at its leading edge, so they read as
  smudges. Five stacked bars with no shape are a speed icon, not a mark.
- Flat white, never an outline, a shadow or a glow.

### 6. Type and words

words-sets-checks.md, "Words", holds for every line. This way's own:

- **One grotesk caption, Geist 500, sentence case, default spacing.** bare.css sets 400, so add `.line, .name, .caps
  { font-weight: 500; }` to the page's `<style>`. The line is 25 px (`.line`, cap height 17.7 px: 1.3 to 1.7% of
  the width in the originals), the name at the foot one step smaller, 21 px (`.name`), a registered sign with
  `<span class="reg">®</span>`. One or two sizes a sheet. Why: measured at the same 1080 copy, the originals' "Run
  free." is 104 px wide with Geist 500 to 550's stroke; Geist 400 is a fifth lighter.
- **No serif, no tracked capitals, no second voice, no headline, no bold.** Capitals only in layout B's definition
  form. A second line may be quieter, 74% white (`.dim`).
- The line is two to five words; most sheets carry 2 to 6 words in all, a definition up to a dozen.
- Every size here meets words-sets-checks.md's furniture floor (18 px), and nothing here is a line to act on.

### 7. Render, check, measure

```bash
node <kit>/print.mjs render <dir>          # out/piece.png (at 2x) and out/piece-phone.png
```

1. At 330 px wide, name what the photograph is of. Cover the words: is it a photograph or a gradient?
2. At phone size, read every word. A line you can't read sits on ground paler than L 0.70: choose another crop.
3. Measure at 1080: the line's cap height 14 to 18 px; the centred thing's middle at 0.50 of the height, ± 0.005
   (A's group: 0.502); the words' and the mark's ink at most 4% of the sheet; the ground's L p5 to p95 (step 3).
4. At full size, crop the type: clean white edges, no grain on it, no shadow. A sweep, cropped at 4x across the
   streaks: some edges still sharp. Soft both ways means the photograph had no fine detail across the streaks:
   take one with sunlit leaves or thin branches, or shorten the sweep.
5. Walk words-sets-checks.md, "Render and check". In its three-second test on `out/piece-phone.png`, the answers
   are: what the photograph is of, the mark or the line, the name.

## A set

Write words-sets-checks.md's table first; its second column here is three things: the layout, the blur (a sweep's
angle, the lens or the zoom) and the colour family (greens, sky, warm flowers). A set of three takes layouts A, B
and D once each; two of the three are swept, at different angles (9 of the 13 originals are swept); no two share a
colour family. What holds the set together is the one voice, the warm white, the centre and one fine grain: keep
those identical, as the originals' own series does.

## Never

- **Never a generated photograph, two photographs, or a photograph of a person, a building or a product.**
- **Never anything over the photograph but grain and the one thing:** no dot screen, contour lines, glass card or
  chip (those are the screened way's), no button, tag or arrow, no grid of facts.
- **Never a dark sheet or a flat one:** night, dusk, deep shade, a glow rising from an edge, sun glints that a lens
  turns into round discs; or a ground with no darks at all.
- **Never a smooth two-colour ramp for a sky, a vignette, or a darkened band behind the words.**
- **Never bold, condensed, outlined or serif type,** tracked capitals, a headline, or a shadow, glow or gradient on
  type.
- **Never paper, folds, a finish, sparkles, neon, emoji or 3D shapes.** The surface is the photograph's grain.

## Deliver

What words-sets-checks.md lists under "Deliver", plus the idea as its one line from step 1, and the ground's command
line, its tones line and its L p5 to p95 span (in notes.md), so the ground can be remade.
