Contents: One family · Choreography and answers · Durations · Text · Camera · Cursor and touch · Landings · Data · Transitions · Never

# Motion

## One family

Every move in the film comes from one small set of curves (`kit/src/kit/ease.ts`), so the film moves like one thing
and not like parts assembled from different places:

| Curve | For |
|---|---|
| `E.out` (0.16, 1, 0.3, 1) | Arrivals: words, cards, the interface answering. Covers most of the way at once, then glides in |
| `E.outSoft` | Heavy arrivals: a window, a device, a number counting up |
| `E.inOut` | Moving from one place to another; the cursor between stops |
| `E.camera` (0.45, 0, 0.15, 1) | The camera between subjects: an unhurried start and a long landing, so it settles on the beat instead of stopping |
| `E.in` | Exits that leave the frame |
| `E.fall` (t^2.2) | A slam: a lid shutting or anything dropped, faster every frame until it lands on the hit |
| `settle` (spring, about 3% overshoot) | Small objects landing: a tile, a tick, a badge, the mark. Never text |
| `glide` (spring, no overshoot) | Interface state changes and anything with text in it |

## Choreography and answers

Two kinds of move, two timings:

- **Choreography** (the film's own moves: the camera travelling to a new subject, a card arriving, words entering)
  starts early and *lands* on the beat, with `E.inOut`, `E.camera` or `E.out`.
- **An answer** (the interface or the camera responding to a click, a key press or a tap) *starts* on the input's
  beat and eases out (`E.out`, or `E.outSoft` for the camera), so it moves on the very next frame, and lands on the
  next eighth (about 14 frames at 126 BPM). An answer timed like choreography reads as lag: the click lands and
  nothing moves for a third of a second. Keep a camera answer small (a reframe of a third of the frame at most); a
  bigger move is choreography, and lands on a beat.

## Durations

At 60 fps, and in beats at 120 to 130 BPM (a beat is 28 to 30 frames):

| Move | Frames | Beats |
|---|---|---|
| One word arriving | 14 to 18 | about half |
| Gap between words | 4 to 6 (70 to 100 ms) | |
| Second line after the first | | 1 |
| A card or window arriving | 24 to 36 | 1 |
| A camera move | 30 to 60 | 1 to 2, landing on a beat |
| A cursor hop | 24 to 48 | 1 to 1.5 |
| A whip, or a slam | 10 to 16 | about half, landing on the beat |
| A click: press, then release | 3 + 9 | |
| An exit | 8 to 12 | or a hard cut |

Faster than these reads as a glitch; slower drags against the music.

## Text

- Words arrive one by one where they will rest, so nothing reflows while a line builds. Each rises a few pixels
  (`reveal="rise"`) or fades (`"fade"`); `"blur"` gives a softer, dreamier arrival. The newest word can arrive dim and
  brighten (`fresh`), which reads as live text being written.
- Letter by letter only for typed input and a command-line tool's name (typing is its own gesture); any other name
  arrives in one move.
- A claim *lands* on its beat: its first word is already legible on the cut frame (`Statement` starts the words
  `lead` frames early, 0.1 s by default), and the second line lands on the next beat (`secondAt`). Nothing in the
  film shows empty ground on a cut.
- A line's words cascade 5 frames apart and land as one gesture. A line that should carry the beat (the hook, the
  tagline, a list) lands one word per eighth instead (`stagger={G.len(0.5)}`): each word is a hit, and the line is
  read as it builds.
- Leave with a hard cut on the next beat, or word by word in reading order (`out`). Never fade a claim slowly.
- In a cinematic film, words hit rather than build. `Slam` lands a whole line on its beat (`drop` from oversize,
  `slide` in at speed, `cut`, or `rise` for the end card), and the line leaves with the camera: `through` the lens as
  the camera flies into the product, or `slide` out against a pan.
- Once landed, text holds still, but the frame keeps moving: wrap the claim in `Push` (a 3 to 5% zoom over the shot).
  A push alone doesn't keep a screen alive, though: within two beats of the last word landing, something else lands
  (the subhead on the backbeat, the accent lighting on the next downbeat with `accentAt`) or the film cuts. A screen
  that sits finished for longer is dead air however well it drifts; `measure.py --still` lists those spans.

## Camera

Treat the scene as a set the camera films: lay the interface out at real size in scene pixels and move the camera,
not the interface. Every key's frame is where the move lands: put it on a beat.

A cinematic film shoots the set in three dimensions with `Space` and `camAt`, and cinematic.md has its rules
("Camera", "Shutter"):

- every view raked, turned and rolled a little;
- macros at 6 to 10x;
- the camera at rest on every hit;
- one fast move a shot, smeared by `Exposed`;
- a shake only when a hit lands.

The cards style keeps the camera flatter, with the kit's `Camera`:

- **Macro crops** at 2 to 3x on the thing that changes. Cutting text off at the frame edge is fine; cutting through a
  phone's notch or a window's title is not.
- **Push** slowly through holds; **travel** between places in one to two beats, with motion blur (the `Camera`'s
  `shutter`); zoom moves feel even because the kit interpolates zoom in log space.
- **Tilt** (`rx` 8 to 14 degrees) only for a hero reveal, settling flat.
- No handheld shake, no roll except inside a whip, no zooming in and out for energy.
- A move that answers a click takes `ease: E.outSoft` on its key and starts on the click frame (see above), with
  `shutter` about 0.2: an ease-out is fastest on its first frames, and a full shutter smears the interface just as
  the viewer looks for the answer. When a key could show past the edge of the set, pass the scene's `bounds` to
  `Camera`.

## Cursor and touch

- The cursor is the protagonist: the macOS arrow, 50 to 80 px tall on screen after the zoom, moving on a slight arc
  (`arc`), easing between stops.
- It arrives a beat early, hovers four to eight frames, then clicks on the beat. The interface answers on the click
  frame: the button dips, the row arrives, the panel opens.
- A feature that is a property (speed, simplicity, privacy) has no button of its own: the protagonist starts it or
  opens the result (return pressed on both runs of a race, a click that opens the finished export), and the change
  itself is choreography on the beat.
- On a phone, a `Tap` on the beat instead of a cursor. Shortcuts as `Keys` that press down on the beat the result
  appears, and leave within about half a beat (`hold`), before the camera's next move.

## Landings

Objects land on beats; several objects land on successive beats or eighths, never all at once and never at random
offsets. A landing is `settle` for small things and `E.outSoft` for big ones. A mark or icon can arrive huge and
settle into place (`useLand`), carrying the eye into the shot.

An arrival on `E.out` or `E.outSoft` reads as landed when it is about 95% of the way there, long before its ramp
ends: an 18-frame `E.out` is there 10 frames early, so a card or a notification whose ramp merely ends on the beat
arrives early. Start it with `landStart(beat, dur, ease)`, which puts that point on the beat, and check it in the
hits sheet, whose rows begin 8 frames before the beat. `E.inOut` and `E.camera` spend their last frames settling
rather than travelling, so a move or a camera key keeps its key on the beat.

## Data

Numbers count up in tabular figures with `E.outSoft` over 0.6 to 1.2 s and stop on a beat: a count looks finished
when its last digit stops changing, long before its ramp ends, so start it with `landStart(beat, dur, E.outSoft,
1 - 0.5 / to)`. Rings and bars fill over the same time. A number that matters gets a shot of its own; a number inside a proof is part of the proof.
Show a count with `Math.round` (a floored minutes figure lands frames late) and key it a frame early when its last
digit must read on the beat. A total over bars or rows adds each one as it lands, never on a ramp of its own ahead
of them.
A race may run its clocks faster than real time to fit the beat, as long as both run at one rate so the ratio on
screen stays true (0.6 s against 1.5 s is still 2.5×); say so in STORYBOARD.md.
A list that re-sorts or swaps its rows: the old rows clear in about 6 frames on `E.out` and the new ones enter from 4
frames after the input, so the two never print over each other.

## Transitions

- **Hard cut:** on the beat. The default.
- **Camera travel:** one `Camera` across both places, the move landing on the beat the action happens.
- **Whip:** `Whip` centred on the cut frame; 12 frames, 60 px of blur at its fastest.
- **Land:** `useLand(at, 5)`: the object enters at five times its size and shrinks onto its place, evenly (in log
  space) and without dipping under its size. An opaque card landing over a busy frame lands with no fade
  (`useLand(at, 1.45, 0.6, 0)`): a fade double-exposes the two.
- **Scroll away:** move the whole shot up by the frame's height over 10 to 14 frames with `E.in`, cutting on the beat.
- **Insert:** the rows below the gap glide down (`glide`), then the new row settles into the gap a beat later.

## Never

Bouncing or rotating text, letters flying in from off screen, scaling text up from zero, elastic overshoots bigger
than 5%, several unrelated things moving at once, a move that lands between beats (an answer lands on the next
eighth), motion that loops while the viewer reads, slow-motion for padding, a camera still moving on a hit's frame,
a shutter over something that steps (a caret, a count), a white flash.
