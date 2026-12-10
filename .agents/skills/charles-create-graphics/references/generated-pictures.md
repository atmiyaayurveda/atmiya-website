# A generated picture

For the looks whose pictures page allows one: hard tech's machine and a magazine cover's portrait.
That page gives the look's own brief and its own repairs; this page is the rules they share. (The motion blur sports
poster's pictures page carries its own brief for an athlete.)

## When

```
Is there a picture of the subject the person owns or may use?
├── Their own (a photograph, a render, a CAD screenshot)   → use it, never a generated stand-in for it.
│                                                             Record it in pic/sources.json as theirs.
├── A real one under a licence that allows it              → use it. Record the maker, the page and the licence.
└── Neither
    ├── this session has an image model                    → generate, by the rules below, and say so in the
    │                                                        line that delivers the piece
    └── it has none                                        → say so in one line and ask for a picture they may
                                                             use. Never draw a stand-in and call it the picture.
```

Why real first: a generated picture is the part of a sheet a viewer distrusts first, and a judge who spots one stops
believing the type beside it.

## How it is asked for

- **In your own words only.** Never give an image model anyone else's picture, and never a reference poster.
- **Never a real person, by name or likeness; never a real product, brand, team or magazine by name; never a living
  artist's name as a style.** A person in a generated picture does not exist, and the delivery line says so.
- **Ask for the plain picture, sharp, and make every treatment in code:** never ask for blur, grain, a colour grade,
  dots, a halftone, a glow you will draw yourself, a poster, a layout or a design. Why: a baked-in treatment cannot
  be tuned or removed, and the word "poster" brings a layout with it.
- **Never ask for lettering, numbers or a logo,** and end every request with "no text, numbers, logos or watermarks
  anywhere". Why: a model's type is never type, and it stamps garble on shells and labels unasked.
- **A person is asked for candid,** unless the look's page names the pose it needs: caught mid-laugh, glancing
  back, hair across the face, hard direct flash, real skin with pores and uneven tone, no hands near the face. Why:
  judges called posed, symmetrical, evenly lit faces generated, twice, and "a stock head-thrown-back pose" once.
- Ask at the sheet's shape and the model's largest size. Enlarge with Lanczos and no sharpening: sharpening crumples
  generated skin.

## Count before you keep

Make three and keep one. Open each at full size and count everything that has a known count: fingers, toes, the
joints on each finger or limb, wheels, earrings, buttons, the panes of a window. Both halves of anything symmetrical
must agree. Then look for a part the subject cannot have: a machine with toes or nails, a round dark lens on a
housing (it reads as an eye, and the machine as a creature), a shadow wearing a hat its owner is not, an earring
that is a shapeless blob, cloth that melts into lumps at an edge, lettering stamped on a surface.

Why: each of those was named by a judge as "the clearest AI tell" on a sheet that was otherwise ranked first, and
none can be argued with once seen.

What fails the count, in this order:

1. Crop it out of the sheet.
2. Fade it out before it reaches a rule or an edge (a limb that fades above the foot rule reads as a choice; one
   that crosses it reads as unfinished).
3. Paint it out from what surrounds it and put the picture's grain back.
4. Generate again. Never keep a fault that reads on the phone copy.

## Record it

Write the picture into `pic/sources.json`: `file`, `"generated": true`, the model, the full request, and the day. In
the line that delivers the piece, say which picture is generated. Never pass it off as a photograph of a real thing
or person.
