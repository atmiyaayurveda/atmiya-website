Contents: A point of view · Ground and accent · Type · Sizes on a phone · Interface · System interface · Developer tools · Depth · Grain · Other sizes · The poster test

# The look

## A point of view

The kit's defaults (graphite, SF Pro at 600, centred, one accent word) are a floor, not a look. A film made of
nothing else reads as a template, and a demanding viewer says so at once. Before the style frames, write the film's
art direction in STORYBOARD.md, three lines:

1. **The ground system.** One ground, or two that take turns: claims on a light card (cream, white or the product's
   tint) cutting against proofs in the dark interface makes every cut a change of value, which is the film's rhythm
   made visible. The product's colour stays for the one full-bleed moment.
2. **The type voice.** The product's own face, or the face of its world: a serif for a warm or editorial product, a
   tight, heavy grotesk for a utility or a developer tool, with mono for that tool's own strings (its name, a command,
   a file name, the eyebrows). One voice for claims, the interface's own type inside the proofs.
3. **The signature.** One device only this product could have, used at least three times (the hook, a transition,
   the end card): a waveform drawing itself for a voice-notes app, a ring closing for a habit tracker, a
   packet crossing between devices for sync, a numbered eyebrow (`01 · Speed`, at 3.5% or more) chaptering the
   features. It is what a viewer remembers and what makes the film this product's. It usually needs one component
   of its own: build it with the style frames. Two grounds taking turns are a `ground` (or `bg`) on each `Shot`. A
   signature never mis-sets the claims' type: a headline with stray spaces or wrong letters for more than a few
   frames reads as a typo in any still. It acts on the product's objects (the code, the rows, the mark), or on the
   type only for an instant.

A cinematic film writes these three lines into cinematic.md's direction (three words, the world, the concept, the
signature). Its ground system is the studio, dark or light, with the accent's one full-bleed frame. Its signature is
the thing the camera follows from the first downbeat to the end card's light.

Then the one-world test: count the grounds the film shows, the interface's surroundings included. A desktop picture,
a bezel strip, a white window filling the frame and the accent's full-bleed each count as one. Two at most, plus the
full-bleed moment: a film that cuts between dark cards, a blue-grey desktop, white windows and the accent looks like
four films stitched together. Put the menu bar and the interface on the film's own ground, in its mode (`MenuBar
bare`, the parts' `theme`), and give each shot its `ground` in the storyboard so check.mjs can count them.

Then the template test: lay the claim screens side by side and imagine another product's words in them. If nothing
else would have to change, the film has no point of view yet: change the ground system, the voice or the
signature, not the words.

## Ground and accent

- **One ground** for the film, two at most (a dark body and a light end card, say): `graphite` (#0C0E12), `black`,
  `cream` (#F4F2EC) or `white`. Dark grounds make light interface glow; cream feels warm and editorial; white feels
  clean and consumer.
- At most one soft light from above (the `Stage` does it), or, in a cinematic film, the studio's rim light along the
  devices. Never mesh gradients, coloured blobs, decorative glows or bokeh balls. The one flare a film may have is
  the streak on its signature and the hits it makes (cinematic.md, "Lens").
- **One accent**: the product's own colour. It marks one word per claim (or, on a light card, the whole headline, when the accent is dark enough to read as text), the key moment in each proof (the clicked
  button, the arriving row, the moving packet) and the mark. Under 10% of any frame. Everything else is ink, dim ink
  and the interface's own colours.
- A light accent (yellow, sand, a pale green) on a light card or a light interface is a fill with dark ink on it,
  never text: as text on white it is unreadable.
- **One full-bleed moment**: once in the film, the accent becomes the ground: the tagline or the end card on the
  product's colour, ink on it, cut in on the tagline's downbeat. It needn't be a phrase downbeat: the 8- and 12-bar
  maps start the tagline on 7.1 and 11.1, and the claim-then-proof order wins over moving it. A film that stays one dark value from start to finish
  feels flat however clean it is; one value change is the film's biggest visual hit.

## Type

- One family is the film's voice. The system sans (SF Pro Display) at weight 600 with tight tracking (−0.02 to
  −0.03 em; the kit's claims use −0.022) is the neutral choice, right for a product of Apple's own world, but not a
  point of view by itself; a serif (New York) suits a warm or editorial brand, mono a command-line tool; the brand's
  own face wins when it has one (load it with `@font-face`, add it to `FONT` in `src/kit/type.tsx`, since the parts
  take `font` as one of its keys, and check it's installed wherever the film renders).
- Headlines in a display face, never all in mono: a mono headline reads as a code sample, not a statement, even for
  a command-line tool. Mono for the product's own strings inside the copy (`swift build`, a file's name), the
  eyebrows, code, commands, diagrams and data.
- Weights: 600 for claims, 500 for support lines, 700 for the name. Leading 1.1 to 1.15. Sentence case.
- One claim size for the whole film: the largest that fits its longest line in 80% of the width (`fitSize`), usually
  10 to 16% of the height. A claim can carry a subhead (`sub`): the same words' reason or detail, smaller (about 40%
  of the claim, kept between 4.5 and 6% of the height) and dim, landing a beat later. Hierarchy, not a second claim. Big type is what makes a claim read as a statement and not a slide; small type centred
  in a dark field reads as a caption that lost its picture.
- Feature cards on the left margin (`align="left"`, 7.5% of the width), the block's centre a little above the middle
  (`y` 0.45 to 0.47); the hook, a one-idea claim and the tagline centred. In a captioned proof the words sit in the
  top third at 7 to 9% with the product below them.

## Sizes on a phone

Launch films are mostly watched in a feed on a phone, where a 1920 px wide frame shows about 390 points wide: every
pixel becomes a fifth of a point.

| Text | Share of frame height | At 1080 px tall |
|---|---|---|
| Claim (full-text screen) | 10 to 16% (`fitSize`) | 108 to 173 px |
| Claim over a proof (captioned proof) | 7 to 9% | 76 to 97 px |
| Tagline, a one-word claim | 11 to 15% | 119 to 160 px |
| A claim's subhead or body | 4.5 to 6% | 49 to 65 px |
| An eyebrow (`01 / 03 · Speed`) | 3.5 to 4% | 38 to 43 px |
| Diagram labels, captions on a proof | 3.5 to 4.5% | 38 to 49 px |
| Interface text the viewer must read, after the camera's zoom | at least 3.5% | 38 px or more |
| Labels nobody needs to read | 2.5% | 27 px |

Anything smaller is texture, not text. When interface text is too small, move the camera closer; don't enlarge the
interface out of proportion. Keep the small labels few: when more than one line in seven on screen is under 3.5%
(`measure.py --text` prints the share), a phone shows grey crumbs. Move closer, or leave out what the shot doesn't need:
axis ticks, the clock, dates, a sidebar, a window behind the subject.

## Interface

- Rebuild the product's real screens in HTML at their true proportions, with real copy taken from the product (or
  realistic copy in its voice). Never lorem ipsum, never invented features. A capture at 2x in an `<Img>` works for
  backgrounds and context.
- Keep the interface's own colours and corner radii; light interface on a dark ground is fine.
- Check the rebuild against a screenshot of the real thing, side by side at the same size (`ffmpeg ... hstack`):
  positions, weights and spacing. Set every interface word with `uiType(px)`, the optical size of its points: Chrome
  otherwise sets SF Pro's display cut above 20 px, and the rebuilt 11 and 13 pt labels come out tighter and darker
  than the real ones, which a viewer who uses the app sees at once.
- Crop close: a proof frame shows one control, one line, one row big, never a whole window held small. The window's
  chrome (`MacWindow`, `Phone`) only when knowing the device matters.
- In a crop, every line the viewer reads sits whole inside the frame with a margin, or is cut decisively (most of
  it out of frame, on purpose). A word clipped at the edge, or a panel jammed against it, reads as a mistake: look
  for it in the hit stills.
- A crop shows the interface whole on the ground with a margin around it, or fills the frame with it: never a
  window's edge partway across the frame with the desktop, a bezel or another surface beyond it. Shadows follow the
  card's shape; a rectangular shadow box behind a rounded card reads as a rendering fault.
- When two shots crop one window (a report, then the card inside it), draw each crop's rectangle on the layout
  first, then place the window's parts so none straddles a crop's edge: a sliver of the next subject at the frame's
  edge reads as a mistake too.

## System interface

A menu bar app, a notification or a popover has no window to frame it. Set the menu bar straight on the film's
ground (`MenuBar bare`: its items on the ground, no bar, no wallpaper), so the proof stays in the claims' world, with
the product's item near the top of the frame (on the upper third line when what opens under it is short, nearer the
top edge when it's tall, so it fits whole) and the popover, the notification or the claim's words filling the frame
under it.
Draw the display's corner (`DisplayCorner`: the rim, the bezel, the rounded screen) only when the device itself is
the point; it adds a ground (the one-world test). The kit's
`MenuBar`, `Popover` and `Notification` (`kit/src/kit/mac.tsx`) are laid out at twice a Mac's points, so a 3x macro
crop stays sharp. The clock, the date and the numbers in every shot must agree with each other and with the calendar
(the weekday of the date shown).

Behind the product, the Mac is in use: the frontmost app's menus on the left of the bar (`MenuBar`'s `menus`) and a
window of real work, in the film's own value and darker than the product so it keeps the focus. A desktop picture
(`Wallpaper`) only when it shares the ground's value; a blue-grey desktop or a white window behind a dark film is
another ground. An empty grey
screen with only the product on it reads as a mockup, and so do grey placeholder boxes or a blurred grey window: the
window behind is a real app with real content (the editor with code in it, the design app with a design, the browser
with a page open), dimmed, never a wireframe. Whatever the product opens (a settings pane, a preview,
an export) is shown as its own window or sheet, with its title bar and the product's layout, not as a chart
floating on the ground. The product's own data is just as specific: rows with names
and uneven values (files, people, amounts), never a row of equal plain bars or round numbers.

## Developer tools

A CLI or a library proves itself in an editor and a terminal: `EditorFrame` (a tab and a gutter), `TermFrame` and
`Runs` (coloured runs of terminal text), and `CodeMorph`, which flies each token from its old place to its new one when
the change only moves whitespace (a formatter, a linter's fix). Measure the mono advance in the page
(`monoAdvance()`): SF Mono is about 0.615 em, and laying out at a guessed 0.6 makes neighbouring tokens collide. Keep
syntax colours low in chroma (`SYN`) so the product's accent stays the only loud colour.

## Depth

Cards and windows float with a hairline edge and layered soft shadows (the kit's `Card` and frames have them). In
the cards style, a hero moment can tilt in 3D and settle flat, and a grid of many things in 3D can blur its far rows
(6 to 12 px) like a lens; nothing else needs depth. In a cinematic film, depth is the lens itself. The camera rakes
everything it sees, so focus falls off with depth (`ScreenFocus` with `focusBand`), and a vignette and grain finish
the frame (cinematic.md, "Lens").

## Grain

Animated grain at 3% on dark grounds keeps gradients from banding after H.264 compression and gives a filmed finish.
In a cinematic film the `Lens` draws it (`grain` 0.04 to 0.06), so turn the Stage's off (`grain={0}`). Render at
CRF 14 to 16.

## Other sizes

The master is 16:9 at 1920x1080 and 60 fps. A 1:1 or 4:5 version is a new layout of the same storyboard, not a crop:
claims at the same share of height (re-wrapped if needed), interface crops tighter. For 9:16, claims carry at most
three words a line.

## The poster test

Pause anywhere. The frame has one focal point, one emphasis, generous margins, and could be printed. If two things
compete, cut one. If it looks like a slide, it needs a crop, a push or the product. If it looks like a template,
it needs the product's own interface, colour and words.
