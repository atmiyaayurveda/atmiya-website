# Finding and preparing photographs (editorial brutalism)

Every picture on an editorial brutalism sheet is a real black-and-white photograph of people or things seen close: a
face, hands, a figure, a machine, one object, caught in the act. It is the person's own, or a public domain or CC0
archive photograph: `<kit>/print.mjs source ...` searches, downloads, refuses anything that is not public domain or
CC0, and writes the credit to `sources.json` beside the file. Never a generated picture. Why: every one the rounds
tried was called "synthetic" or "stock" (waxy hands on a mixer, one smooth-skinned sitter shown four times), and in
the round whose pictures were all archive photographs, none was called generated and the critic judging craft
praised the "great archive photos".

**Contents:** Where it comes from · Where to look · Choosing · Preparing · The record · When no archive has the
subject

## Where it comes from

```
Does the person have photographs of the subject (the night, the venue, the work, the people)?
├── Their own                                  → use them: the same choosing, surface and checks as an archive
│                                                photograph. Record each in pic/sources.json as theirs.
└── None
    ├── an open archive has the subject        → the table below
    └── none after two short searches          → "When no archive has the subject", at the end
```

## Where to look

Start with the row that matches the subject. Every row below is a search a maker ran for a real sheet.

| Subject | Best source | Search |
| --- | --- | --- |
| Rehearsals, concerts, dance, jazz, a circus, boxing, crowds, people listening | Nationaal Archief press photographs (Anefo, 1945 to 1989) on Commons, CC0, 1,900 to 4,300 px. Their titles are Dutch: search in Dutch | `source search commons "repetitie"`, `"boksen"`, `"circus"`, `"nachtconcert"`, `"orkest"`, `"luidspreker"` |
| A trade at work: a potter, a printing works, a workshop | Willem van de Poll's series for the Nationaal Archief, on Commons, CC0 | `source search commons "pottenbakker"`, `"rotatiepers"`, `"zetterij"` |
| A city's streets, trams, a station | Anefo and the city archives' photographers on Commons (Jacob Olie for Amsterdam) | `source search commons "tram"` |
| Machines, engines, test rigs, people at desks of dials | NASA and NACA photographs | `source search nasa "<thing> <decade>"` |
| People at work, mills, railways, 1935 to 1945 | Farm Security Administration and Office of War Information photographs, on Commons | `source search commons "<photographer> <subject>"` |

- Search one or two words: every word must match a record, so a plain sentence returns nothing. Commons first; nasa,
  ia and loc take the same search.
- `source get --max 1920` brings a file in seconds, into a folder of candidates (`<dir>/work/cand/`); copy the ones
  you use into `pic/` with their records. A tight crop needs more: the block check prints each file's enlargement,
  and past 1.4 take `--max 2560` or the original. A larger size asks Wikimedia for the original, which has answered
  429 for minutes a file. Wikimedia allows about ten calls a minute; never run two Commons searches at once.
- `source get loc` refused FSA/OWI photographs marked "No known restrictions": take the copy on Commons.

## Choosing

- **Three candidates for every block, never one,** and judge them at full size. Take the sharpest frame, not the most
  fitting: a soft or blocky scan beside the originals' prints reads as generated.
- **One subject through several blocks** (one person, statue or machine in different shots, or one frame at twice the
  scale or as a negative) or **many pictures of one kind**: the subject decides. Each a different shot; never two
  near-identical crops of one frame.
- **Close or medium range, caught in the act, never posed:** hands on a press, a cymbal mid-strike, a trapeze in the
  air. A wide view only among close ones.
- **A real, named person never stands for an invented one.** A press photograph's record often names its star:
  choose unnamed people, hands and things, or crop to them.
- **Words inside the photograph** (a newspaper's masthead, a drum maker's logo, a sign) are cropped out, or the
  picture is passed over: a readable real name turns the poster into someone's advertisement.
- **Where it meets the dark ground or a black block,** its edge is light or mid-grey there (the set's dark sheets, 3
  of 3): choose the frame or the crop for it. A night photograph's shadows against the black make the cell's edge
  vanish.
- Read each focal point off `node <kit>/print.mjs grid <picture>` and set it as `pos`. The grid shows the picture
  lightened: judge its tone on the render, never on the grid.

## Preparing

Every `<print-photo>` takes the set's surface from `editorial-blocks.js` unless its tag sets an attribute itself:
mode mono, one black ink, contrast 1, `black="-0.06"`, `white="1.06"`, fine grain (`grain="0.35"`, `size="1.1"`),
measured on the originals at 1414 px wide: darkest 5% at L 0.10 to 0.28, lightest 5% at 0.85 or above, grain σ 2 to
7 of 255 with clumping r 0.3 to 0.8.

- Set `pos` and `zoom`, and `invert` for a negative. Then read each photograph's lines in the block check and change
  only what they show:
  - darks lighter than L 0.28: `black="0.02"` to `"0.2"` (a lower `white` lifts the darks too, so raise `black` with
    it). The check prints these darks but raises no PROBLEM for them. A negative or a picture in the accent prints
    lighter by design (L 0.49 and 0.65 in the round that tested these pictures);
  - lights under L 0.85: `white="0.85"`, or 0.6 to 0.75 for a dim frame (the lights clip to paper and the darks stay
    grey);
  - darks under L 0.10: lower `black` (more negative) or the contrast.
- **Full tone only:** mode mono, the default (duotone for one ink). Never a halftone or photocopy screen: the block
  check raises a PROBLEM for any other mode. Why: screened pictures crushed to two tones, and their blacks ran into the
  black blocks so the cells' edges vanished.
- **Never shown past 1.4 sheet px per pixel of its file:** the block check prints each photograph's enlargement and
  raises a PROBLEM past 1.4, where a picture prints soft and blocky beside the originals' scans. Fetch a larger file,
  zoom out, or give it a smaller block.
- **A picture in the accent:** `ink="var(--pink)"` (or `var(--violet)` for every picture in violet); the palette sits
  on the page's root, so the variable resolves.
- **Type on a photograph:** `bright="0.35"` bleaches it (darks at about L 0.55) so black type reads on it.
- **One photograph through several blocks:** `<eb-window src='pic/a.jpg' blocks='p1 p2' pos='50% 40%'>`, after its
  blocks; it takes every `<print-photo>` attribute.

## The record

`pic/sources.json` keeps each picture's file, provider, title, maker, licence and the archive's own link; the
person's own photographs are recorded as theirs, with the photographer's name. The poster's imprint carries the
credit as "Foto: <archive>", or the photographer's name for their own (in the place's language: "Photo :" in French),
never a licence line. Deliver the record with the piece.

## When no archive has the subject

Some subjects no archive shows: a club night of today, its crowd, a product, a new work. Never a generated stand-in.
In order:

1. **Their own photographs,** if the subject is theirs: ask for them once.
2. **The subject's world, from the archive:** its things, its tools and material, the hands that work them, its room
   or its crowd, never the subject itself. The set's own posters do it: a DJ's night printed one veiled statue in five
   blocks, a film festival cameras, an eye and hands. A club night takes a speaker cone, hands at a desk of dials, a
   crowd; a product, the hands, tools or machines of its trade (the table's second row). Search in the archive's
   language.
3. **One find carried further:** one sharp photograph through several blocks (`<eb-window>`), or one frame shown
   twice at twice the scale or as a negative, as 7 of the 12 originals carry one subject.
4. **Still nothing:** say so in one line and ask for photographs they may use. Never draw or generate a stand-in.
