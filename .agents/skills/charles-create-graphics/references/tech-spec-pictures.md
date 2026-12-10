# Tech spec: the picture

The thing's picture and the depth behind it: a line drawing on white, a photograph of its world faded into grey, or a
photograph or render lit on black. Read this at step 3 of [tech-spec.md](tech-spec.md). `<style>` is the skill's
`style/tech-spec/` folder, `<kit>` its `kit/` folder.

**Contents:** What the picture must be · Where it comes from · A line drawing · A faded photograph · A photograph or
render on black · Repairs · How to tell it worked

## What the picture must be

One kind a sheet, and it decides the ground (tech-spec.md, step 2):

```
What is there to show?
├── the object, drawn                         → white: a line drawing, one view or two (front, side, top), white on
│                                                an accent panel or ink on the white, 15 to 45% of the sheet; the same
│                                                file again at 1.5 to 3 times as its ghost
├── the subject's world (where it works,      → grey: a photograph of that world faded into the ground, tones 180 to
│   what it is made from or runs on)             235 of 255, under a giant ghost word; never the subject itself
├── the object, photographed or rendered      → dark: in a window over 25 to 50% of the sheet (25% beside a glow), cut
│                                                on a diagonal or chamfered, brackets at its corners, cropping it
└── nothing you can show (a program, a        → icons on white, or no picture: a glow rising on dark, or the accent's
    protocol)                                    own grainy field
```

- **A giant block is printed across it,** or across its ghost or glow (tech-spec.md, step 4). Type beside the
  picture in open ground was the second thing critics named.
- **The object is cropped,** by its window, a panel's edge or the sheet's edge, never whole and floating in an
  upright frame or a band. Why: critics called a crisp render in a plain frame "a product shot pasted on".
- **The subject's own photograph keeps its full range,** near-black to near-white. Only its world is faded. Why: a
  photograph of the subject squeezed into pale greys read as washed out.
- **1.6 times the CSS px it is shown at** on the sheet (the render is 2x). A generated render 1920 px wide shows
  at most 1200 CSS px wide; smaller is soft under the grain.

## Where it comes from

```
Does the person have a picture of the subject?
├── Their own (a drawing, a CAD view, a photograph, a render)  → use it, as the kind above; record it in
│                                                                 pic/sources.json as theirs
├── The subject is real, and an agency or a collection holds    → node <kit>/print.mjs source search nasa|loc|commons
│   its photograph in the public domain                            "<words>", then source get <provider> <id>
│                                                                   --out <dir>/pic (the credit goes in sources.json)
└── Neither, or a drawing nobody has made                       → generate it, by generated-pictures.md and the
                                                                   briefs below: at most 2 generated pictures a
                                                                   poster, retries included
```

Check what `source get` saved before using it: the Library of Congress serves a 50% JPEG when an item's master is a
JP2, whatever `--max` asks, so read its pixel size against the 1.6x rule and fetch the full file from the same
service if it falls short. Commons may refuse a burst of requests (HTTP 429): wait and ask again. Judge a photograph's
tones on the render, never on the file: some Commons PNGs declare a gamma that Chrome obeys and Pillow ignores, so
the file measures darker than it shows.

## A line drawing

The brief, word for word with the object filled in: "A technical line drawing of <the object>, <front | side | top>
elevation, orthographic, no perspective. Thin uniform black lines on a pure white background; every panel seam,
bolt, hinge, vent and cable drawn; no shading, no fills, no text, no labels, no dimension lines, no frame. The whole
object in view with white space on all four sides, centred, filling 75% of the frame."

Then make it a mask, so one file is both the white drawing and the pale ghost:

```bash
python3 -I <style>/lines.py pic/front-raw.png --out pic/front.png --trim
```

```html
<div class="lines" style="left:600px;top:260px;width:400px;height:420px;--src:url(pic/front.png);color:var(--on-accent)"></div>
<div class="lines ghost" style="left:-120px;top:300px;width:900px;height:900px;--src:url(pic/front.png)"></div>
```

- **Dense, every seam and fastener.** A sparse drawing of a few dozen strokes reads as clip art: make it again.
- **The ghost is the same file.** Two files read as "two different machines".
- A generated drawing is a likeness, not a measured elevation: print no dimension that reads off it.

## A faded photograph

The grey sheet's ground is a photograph of the subject's world: the road a battery's car drives, the domes a
receiver listens from. The ghost word lies across it, then grain, then the panels and the type.

```html
<div class="faded" style="left:0;top:0;width:1080px;height:1350px"><img src="pic/world.jpg" alt="" data-bleed></div>
<print-grain amount="0.1" size="1.1"></print-grain>      <!-- after the photograph and the ghost, before the panels -->
```

- `.faded` squeezes a full-range photograph into tones 180 to 235 of 255 round the grey ground. Set `--fade` on the
  element to change the filter (its default is `grayscale(1) contrast(0.125) brightness(1.63)`): a flat photograph,
  mostly sky, comes out as one grey; give it more contrast.
- `data-bleed` tells the kit the sheet's edges cut this photograph on purpose.
- The ghost word sits 3 to 9% lightness off the ground round it, and that ground changes with the photograph:
  measure it where the word lies (over sky and over land differ), and adjust `--fade` until it holds.

## A photograph or render on black

The render's brief: "a close three-quarter studio photograph of <the object> on pure black, one hard light from the
upper left, deep blacks, crisp specular highlights, shallow depth of field". Ask for it plain: the grain, the glow and
the cut are made in code.

An example of wording that worked, for a finished sheet's made-up headset (GPT Image 2.6, quality high). Read it
for how the object fills the brief, its visible parts named in brackets, not as a template to copy word for word:

> A close three-quarter studio photograph of a virtual-reality headset seen from its lens side (two large round glass
> lenses set in a slim matte-black visor, a soft fabric face cushion, a woven head strap; no logo, no lettering) on
> pure black, one hard light from the upper left, deep blacks, crisp specular highlights, shallow depth of field.

```html
<div class="window lit" style="left:300px;top:260px;width:480px;height:760px;clip-path:polygon(40% 0,100% 0,60% 100%,0 100%)">
  <img src="pic/render.jpg" alt="">
  <print-grain amount="0.22" size="1.2"></print-grain>
</div>
<ts-brackets w="480" h="760" len="20" stroke="2" style="left:300px;top:260px"></ts-brackets>
```

- `class="window lit"` lifts the picture's blacks to the ground's tone inside the window, so no seam shows where its
  black meets the near-black sheet. Critics found that seam on a copy at once.
- Keep the glow off the window: nothing shows through the picture. Why: a rover whose darks let the glow through
  read as half dissolved.
- Grain 0.15 to 0.3 inside the window, and none outside it but the glow's own.

## Repairs

- **The model cut the object at the frame** though asked for space round it: put the cut under a panel's edge or off
  the sheet's edge, or ask once more (it counts toward the two).
- **A cut-out with transparency:** show it as an `<img>`, never `<print-photo>`, which reads transparent pixels as
  black.
- **Too few pixels:** enlarge with Lanczos and no sharpening (generated-pictures.md), or show it smaller.
- **Grey shading in a line drawing** though asked for none: `lines.py` turns it into faint tone, which holds on an
  accent panel; on white, make it again.
- **Lettering on the object, or a part it can't have:** generated-pictures.md, "Count before you keep".

## How to tell it worked

At phone size the picture reads as the thing at a glance, the ghost reads as depth and not as a second picture, and
no edge of a photograph shows as a pasted rectangle. Critics still caught copies by pictures left as they came: a
whole drawing sitting in its box, a pale flat photograph, a glossy render in a rectangle with a hard corner on the
grain. The originals crop the picture into a hard shape that a giant block crosses, and print it with grain and
contrast.
