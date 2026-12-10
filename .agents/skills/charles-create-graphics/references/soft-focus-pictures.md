# Soft focus: the photograph

The one photograph a soft focus sheet is made of: what it must be, where it comes from, how it is chosen and
cropped. [soft-focus.md](soft-focus.md) step 2 sends you here; step 3 turns what you bring back into the ground.

**Contents:** What it must be · Where it comes from · Choose on the blurred sheet · The crop · When it fails

## What it must be

The blur keeps only three things of a photograph: its colours, its big shapes and the light inside them. So it is
chosen for those, never for its sharpness or its subject's detail.

- **Flowers close up, a sky, a field, leaves or water, in colour.** Never a person, a building or a product. Why:
  out of focus a face is a smear with eyes, and a product is a brand's colour with no shape.
- **One flower colour against what is behind it,** the sky or the green (lilac on pale blue, pink on sky, hot pink
  on green). Why: the blur mixes neighbours. One flower colour stays clean against sky or leaves; two flower colours
  side by side mix to a third that nobody chose, and one colour alone blurs to a flat field.
- **Three to six big shapes,** each a tenth of the sheet or more once cropped. A meadow of small flowers blurs to
  an even speckle, which reads as a gradient.
- **Light and dark inside the shapes:** petals that turn from pale to deep. Why: a flat, clipped flower blurred to
  what a critic called "a soft-edged cog".
- **Nothing dark and thin:** stems, soil, a bee, a fence, a wire. Why: each turns to a grey smudge that reads as
  dirt on the sheet.
- **Size hardly matters.** The part you keep needs 400 px across; a phone picture is enough, and so is one a little
  out of focus already.

## Where it comes from

```
Did they give a photograph of their own (their farm, their garden, their street's trees)?
├── Yes → use it, whatever its sharpness. Record it in pic/sources.json as theirs.
└── No  → Wikimedia Commons through the kit, public domain or CC0 only. Three candidates into work/.
```

```bash
node <kit>/print.mjs source search commons 'pink dahlia incategory:"CC-Zero"' --limit 24      # CC0 files only
node <kit>/print.mjs source search commons 'lupine meadow hastemplate:"PD-USGov-NPS"'         # US National Park Service: public domain
node <kit>/print.mjs source thumbs commons 'tulip field incategory:"CC-Zero"' --out <dir>/work/thumbs   # a contact sheet to look at
node <kit>/print.mjs source get commons <id> --out <dir>/work     # work/commons-<id>.jpg and its record in work/sources.json
```

- **Put the licence in the search.** `incategory:"CC-Zero"` and `hastemplate:"PD-USGov-NPS"` return only files
  `source get` will take. Why: most flower photographs on Commons are CC BY-SA, which `get` refuses, and a plain
  search spends its results on them.
- Search the flower and the setting ("tulip field", "poppy meadow", "magnolia sky"), then the colour ("pink
  dahlia"). The kit spaces its calls to Commons 6.5 s apart: a search takes a few seconds, never retry in a loop.
- Move the photograph you keep to `pic/` and its record from `work/sources.json` to `pic/sources.json`. A photograph
  from anywhere else is recorded by hand in the same shape: `file`, `title`, `maker`, `date`, `collection`, `url`
  (the page, not the file), `licence` in the site's own words, `fetched`. Never a picture whose page states no
  licence.
- **Never a generated photograph, and never two photographs joined.** With nothing they own and nothing free that
  fits, say so in one line and ask for a photograph. Why: the look is a real photograph's light; a generated flower
  blurred is the computed gradient this look exists to avoid.

## Choose on the blurred sheet

```bash
python3 <style>/ground.py --tries work/a.jpg work/b.jpg work/c.jpg --out work/tries.jpg
```

It writes one sheet with each candidate cropped to the poster's shape and defocused, numbered in the order given.
Choose there, never on the sharp frames. Why: the best sharp photograph is rarely the best blurred one; a busy,
detailed bloom wins sharp and loses blurred. A candidate must pass, in this order:

1. **You can name what it is of,** looking only at its blurred tile.
2. **One flower colour and what is behind it,** each over a fifth of the tile.
3. **A plain area a third of the tile or more** where a headline of three lines could sit, light enough for ink or
   deep enough for white.
4. **No grey or brown smudge** anywhere in it.

If none passes, search again with other words before loosening a test. If two pass, keep the one whose plain area
is on the side the idea needs (soft-focus.md, step 1: the lines' centre takes the other side).

## The crop

`--box x,y,w,h` is the part of the photograph the sheet uses, as fractions of the photograph;
`node <kit>/print.mjs grid pic/<name>.jpg` prints a labelled grid to read them off. The tool then takes the sheet's
shape (its `--size`) from the middle of the box.

- **Tight on the flower:** each petal, cloud or band of field a tenth of the sheet or more. A box 40 to 45% of a
  landscape photograph's width is usual.
- **Crop out what would smudge** (a stem, the soil line, a neighbour's dark leaf) before trying to blur it away.
- **Keep the horizon or the flower's heart off the sheet's centre,** unless the idea puts the lines' centre there.
- `--flip` mirrors the photograph when the plain area is on the wrong side; `--rot 90` turns one that was taken
  sideways. Never flip a place a viewer could recognise.
- Run `--tries` again with `--box` to see the crop blurred before making the ground.

## When it fails

| On `pic/ground-330.jpg` you see | Because | Do |
| --- | --- | --- |
| A smooth gradient: nothing can be named | the box is too loose, or the blur too wide | tighten `--box` until a petal is a tenth of the sheet; `--blur 0.026` |
| A "soft-edged cog": one flat rosette | the flower has no tone inside its petals | another photograph, lit from the side |
| Grey or brown patches | stems, soil or an insect inside the box | crop them out; if they are everywhere, another photograph |
| Colour that looks heavy or dull | the photograph was underexposed | `--lift 0.1 --gain 1.1`; `--wb r,g,b` to take a cast off |
| The dots show no shapes | the photograph is one brightness all over | `--dots floor=0.1`, or keep the dots to a band (`vfrom` to `vgone`) |
