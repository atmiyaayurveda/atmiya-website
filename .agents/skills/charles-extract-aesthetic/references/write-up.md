# Writing it up

**Contents:** STYLE.md · Good and bad lines · essence.json · The page

## STYLE.md

The maker reads this and nothing else, so it carries every decision and no explanation the maker doesn't need.
Under 150 lines, in this order:

```markdown
# <The look's name>: style guide

Feels: <one line: what a viewer feels, and why>

## The rules
1. <one line, with a number>. Why: <one clause>.
   (3 to 8 rules, each held by at least 80% of the set)

## What changes per piece
- <the variable>: <its range>. Decided by <the subject / the idea / the format>.

## How to make one
1. <the first decision, and what it's read from>
2. ...
   (the order the set implies: often the idea, then the picture, then colour, then type, then texture)

## Materials
- Type: <role>: <face> (free swap: <face>), weight, size as a share of the width, tracking.
- Colour: <role>: <hex> / oklch(...), its share.
- Texture: <recipe, with numbers, and where it goes>.
- Pictures: <where real ones come from, with their licence>. Generated only as a fallback, from a prompt built from
  the measured camera, light, lens, grade and texture, never from the look's or the maker's name.

## Avoid
- <a tell a critic caught, or one from blind-rounds.md's list that the set contradicts>, and what to do instead.

## Never
- The source's name, logo, words, watermark or pictures. Never a reference image given to an image model.
```

- **The rules are the essence, not a description.** Each one is a decision a capable model gets wrong (SKILL.md,
  step 4). A rule any good designer follows anyway is deleted.
- **"How to make one" is a process, not a layout.** Every position is read off this piece's own picture and idea.
  Why: a guide with positions in it produces one layout, and three of those side by side read as a template.
- **Picture prompts come from measurements:** "shot from knee height on a long lens, one hard light from the left,
  shadows to near-black, a cool grade, fine grain on the darks". Why: a model given a look's name reproduces its
  clichés, and one given a style's own words ("moody, cinematic") reproduces what everyone else gets.

## Good and bad lines

| Bad | Good |
| --- | --- |
| Use moody, cinematic lighting. | One hard light from the side, with shadows down to L 0.10. Never fill them. Why: the shadow carries half the shape. |
| Lots of negative space. | 50 to 60% of the canvas is flat ground, and the subject sits in its lower third. Why: one small object in a big quiet field reads as expensive. |
| Small, elegant type. | One type size, 1.9% of the width, weight 580, tracking −0.018em, flush left in two columns on the margin. Why: quiet type lets the picture be loud. |
| A vintage feel. | Fine film grain, σ 4/255, clumping 0.6, on the darks only, and none on flat colour. Why: grain everywhere reads as a filter. |
| Bold accent colour. | One accent, oklch(0.62 0.21 29) #E0402F, under 8% of the area, used three times at three sizes. Why: repetition makes it a system, not a highlight. |

## essence.json

The one data file. `E check` validates it, and `E page` builds the page from it. Fill it as you go. Every field
except `name` and `refs` is optional, and a section is left out of the page when its field is empty.

```
name, also[], source, feels, essence (one paragraph)
lineage[] {text, url}              neighbours[] {name, difference}
refs[] {id, file, source, maker, date, note}
pieces[] {id, looks[] {look, role, why}, axes {picture, camera, light, colour, type, layout, texture, marks, idea},
          effects[] {fx, where, box, scale, seen, probe}, checked {fx: "absent: … | present: …"}}
rules[] {rule, why, holds, evidence[] {ref, box, scale}}
variables[] {what, range, driven_by}
palette[] {role, hex, oklch, share, where}
type[] {role, face, swap, weight, size, tracking, case, sample}
effects[] {fx, on, recipe, evidence[]}     not_found[] {fx, text}
moves[] {name, how, examples[]}            keep[], swap[]
avoid[] {tell, seen_in}
rounds[] {n, verdict, caught, ours_mean, real_mean, controls, notes, sheet}
terms {fx: {name, def, test}}
```

A box is `[x0, y0, x1, y1]` in fractions of the image. `holds` is a count ("17 of 20").

## The page

`E page <work>` writes `page/index.html`, which opens from disk. It holds:
- the set as a wall, then where the look comes from and what it isn't;
- the rules with their crops, and the palette as a strip by share;
- the type, the effects with their crops and definitions, and what was looked for and not found;
- what changes, the moves, keep and swap;
- what to avoid, the rounds, and a glossary.

Read it as the person will, top to bottom, at phone width too. It shows the source's pieces, so it stays local or is
published privately to the person who asked. Never publish it publicly.
