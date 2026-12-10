Contents: Direction · Words · Shots · The 8-bar map · Camera · Lens · Shutter · Hits · Devices · Building a shot · Checks · Faults

# The cinematic film

The default style for a launch film or a teaser. The product's real interface is rebuilt and filmed like a car
commercial crossed with a keynote. A camera moves in three dimensions around it: macros, raked and tracking shots,
whips that smear, focus that racks. A lens gives it depth of field, fringes and grain, one signature light runs
through it, and every cut and hit sits on the song's beats. Words appear only where a picture can't speak.

On a real launch it replaced the cards style, which puts a feature card before each proof. With a card for every
feature, that film read as slides: too much text, and nothing cinematic about it. Use the cards style (grammar.md)
only when the user asks for a film that explains in words, such as a walk-through of a release for people who
already use the product.

## Direction

Write these in STORYBOARD.md before the shots, and check every shot against them:

- **Three words** for the film's character, concrete ones (relentless, exact, nocturnal). Never sleek or modern.
- **The world:** where it's shot. Usually a dark studio at night: a near-black ground, rim light on the devices,
  and the interface as the brightest thing on screen.
- **The concept:** the product as an action, in one sentence borrowed from sport, racing or flight. For an app that
  moves work between accounts when one runs out: "Your work runs like a relay team: when one runner tires, the baton
  is already moving to the next."
- **The signature:** one small thing of the product's own that the camera follows through the film, like the baton
  in a relay. It might be the status dot, the cursor, a caret or a notification's light. It's lit on the first
  downbeat and carried across the cuts (a match cut through light hands it from one scene to the next). At the end it
  becomes the light of the end card's mark. The streak and the flares belong to it alone.

## Words

Words fill 10 to 35% of the running time. With `"style": "cinematic"` in storyboard.json, check.mjs holds the film
to that, and warns about any shot with no `camera`. The words come in four kinds:

- **The name and the promise** in the first two seconds. The name drops in on the second beat. The promise follows a
  beat later, at five words or fewer, and its one accent word lights on the next downbeat. Behind them, the product
  is soft and turning. Both leave through the lens as the camera flies through them into the product.
- **A line for each feature that needs one,** two to five words, over the product as it does that thing: "Chats and
  memory follow." as a stopped reply carries on, "Prompt from your phone." as the prompt is typed. A feature the
  picture says plainly (the laptop lid shuts and the work goes on) needs no line. A feature with no picture goes in
  the post's caption.
- **One full-bleed line** on the accent, in the film's one frame where the accent is the ground. It carries the
  reassurance (open source, free, private) and cuts in on a hard hit.
- **The end card:** the name, plus one line or the address.

Each line holds for at least 0.3 s plus 0.2 s a word, plus one frame, and never under 0.8 s. The extra frame is
there because frames rounded to beats can come up a frame short, so check the hold in frames. When a shot's words
leave before its cut, write `wordsOut` (a bar.beat or a frame) on that shot, and check.mjs counts the hold up to
there.

Words arrive with a hit, using `Slam`: `drop` from oversize, `slide` in at speed, `cut` on the frame, or `rise` for
the end card. They leave the way the camera goes: `through` the lens as the camera flies into the product, or
`slide` out against a pan (`outDir`). Never fade words out, and never hold words for more than two beats with
nothing landing around them: the promise cuts in, an accent word lights, the product moves behind.

Feature lines sit on the left margin (x 0.07), in the top or middle third, at 8 to 10% of the frame's height. The
name is 20 to 30%. Read the words in order with no pictures: on their own, they must say what the product is and
what it does.

## Shots

The film is made of these, and most shots are one of the first six.

| Shot | What it is |
|---|---|
| **Macro open** | The signature at 6 to 10x, lit on the first downbeat with a streak through it. The camera eases back over the beat while the rest falls out of focus |
| **Title through the product** | The name drops in over the product, which is soft and turning behind it, and the promise cuts in a beat later. Then the camera flies through the words into the product |
| **Raked proof** | The interface at 3 to 5x, with the camera low and turned (`rx` 15 to 25°, `ry` ±20 to 35°, `rz` ±2 to 6°), drifting along a row or a meter. The hit lands at rest and focus racks to it: a meter climbs into the red, a button is pressed |
| **Reverse angle** | A cut to the other side of the same interface with its angles mirrored (`ry` and `rz` flip sign). It reads as the other account or the other device |
| **Tracking shot** | The camera low beside something that moves, moving with it, then pulling back once it lands |
| **Whip** | The shot's one fast move from one place to the next, smeared by the shutter, braking onto its target at rest on the beat |
| **Throw** | The signature thrown across the frame on an arc, rising and falling as a thrown thing does. The camera whips with it and brakes onto where it lands |
| **Device at three-quarters** | The hardware turned 20 to 35° in the dark studio, rim-lit, with the interface on its screen. Never flat-on |
| **Slam to black** | The hardest hit lands on black: a lid falls, a screen goes off, the room goes dark |
| **Match cut through light** | The last light of one scene, such as the line escaping a closing lid, becomes the first light of the next (a status light in the dark), and the scene comes up around it |
| **Full-bleed frame** | The film's one frame on the accent: ink words, a slow push and one sheen crossing it |
| **Raking macro on a page** | A document or code at a raking angle, gliding along it, with focus racking from its title to the one line that matters |
| **Bookend** | The end opens close in the light the film opened on, then pulls back to find the mark around it. The name and the line rise on beats |

Every cut changes the angle by at least 20° or the scale by at least 2x. Two similar angles side by side read as a
jump cut.

## The 8-bar map

Eight bars from the chorus downbeat and a 1 s ring: 16.2 s at 126 BPM, inside a 20 s limit. Here's the map for a
Mac menu bar app that moves coding chats to another account when one hits its limit. Its words are up 25% of the
time.

| From | Shot | Words | Hits |
|---|---|---|---|
| 1.1 | Macro open on the status dot | | 1.1 the dot lights, with a streak |
| 1.2 | Title through the panel | the name on 1.2, the promise on 1.3 | 2.1 its accent word lights, and the camera flies through |
| 2.2 | Raked proof, reverse angle, tracking shot | | 2.3 the meter hits 100%; 3.1 Switch is clicked; 3.2 the dot lands on the other account |
| 4.1 | A low pass over a chat, whipping down to the stopped reply | Chats and memory follow. | 4.3 the limit line folds away; 4.4 the reply carries on |
| 5.1 | A phone at three-quarters, then a throw | Prompt from your phone. | 5.3 Send throws the dot; 6.1 it lands in the desktop Mac's light |
| 6.2 | A laptop at three-quarters, then a slam to black | | 6.4 the lid slams on the song's hardest hit |
| 6.4 | Black, then a match cut through light | | the light stays lit, and the desktop Mac comes up around it |
| 7.1 | Full-bleed frame, then a raking macro on the licence | Open source. | 7.1 the cut; 7.4 focus racks to the permission line |
| 8.1 | Bookend: the end card | the name on 8.2, the address on 8.3 | 9.1 the light rings out |

The shape holds for any product:

- a macro and the title (5 beats);
- the main feature as two or three fast angles (7 beats);
- the next two features with a line each (about a bar each);
- the biggest physical event on the hardest hit (3 beats, into black);
- the reassurance on the accent (a bar);
- the bookend (a bar, then the ring).

A 12-bar film adds a feature and a number. A 16-bar film adds a sequence on how it works.

## Camera

`Space` puts a flat layout (the interface, the hardware) in front of a `Cam`, and `camAt` keys the camera.

- **Key the camera at rest on every hit.** `camAt` eases into each key and out of it (`E.camera`), so a key on the
  hit's beat leaves that frame sharp. The move happens between hits, so every hit in the shot gets a key.
- **One fast move a shot,** at most. The rest is still, a drift of a few pixels a frame, or a push. Vary the speeds
  across the film with the music: a film where every shot drifts at the same slow speed is the AI tell.
- **Never flat-on.** Rake (`rx`), turn (`ry`) and roll (`rz`) every view of the interface: a flat, centred screen is
  a screen recording. Keep the roll under 6° unless the shot is a throw.
- **Scale:** macro 6 to 10x, close 3 to 5x, a whole device 0.9 to 1.5x. Whatever the viewer must read is at least
  3.5% of the frame's height after the scale and the rake's foreshortening, and inside the focus band.
- **Place the aim point** off the centre, a third of the way in, with `cx` and `cy`, so a raked plane leads the eye
  across the frame.
- **The lens** is the `perspective`: 1100 is a wide lens, for macros that exaggerate depth; 1500 is the default;
  2400 is a long lens that flattens a page of text.
- **A move that answers a click** is a small reframe keyed on the next eighth. A travel is choreography, keyed on the
  beat it lands on.
- **Slams fall.** A lid, or anything dropped, falls on `E.fall` (t^2.2) over 10 to 16 frames and lands on the hit.
  Give the camera's key on the hit the same ease, so the camera drops with it. `E.in`'s last frame is a jump, not a
  fall. Draw the back of anything that turns past edge-on, such as a lid's back face, or it vanishes mid-turn.

## Lens

The look comes from these parts. `Lens` wraps the whole film once, inside the Stage, for the fringes, the exposure,
the grain and the vignette:

- **Depth of field** on every raked shot: `ScreenFocus` with `focusBand(cam, u, v, W, H, P, dz)`. The point (u, v) is
  where focus sits, `dz` of 100 to 160 px is the depth that stays sharp, and `blur` is 8 to 12. To rack focus, move
  (u, v) to land on a beat.
- **Fringes:** `ca` 0.4 to 0.6 at rest, kicked on the hits (`caHits`, each with its strength; `caKick` 5 to 7). Never
  rainbow fringes at rest.
- **Exposure,** not a wash, on the one to three hardest hits (`flashes`). It pushes the picture's brightness, so
  blacks stay black and lights bloom, with only a small lift. A cut from black to the accent is its own flash, so
  that hit takes none.
- **Grain** 0.04 to 0.06, and a **vignette** of 0.4 to 0.55.
- **The streak** (`Streak`, an anamorphic flare drawn where `project(u, v, cam, W, H, P)` puts the point) goes only
  on the signature and on the hits it makes. Its intensity is an `impulse` of the hit, with a tau of 6 to 10 frames,
  over a low resting glow.
- **Shake** on the hits where something lands or slams, scaled by each hit's strength, with `amp` 10 to 16.

## Shutter

Wrap each moving shot in `Exposed cam={cam} cut={shotStart}`. Each frame, it measures how far the fastest point on
screen has moved since the frame before, probing the aim point, four points near the frame's corners and any `pts`
you name, such as a thrown object. Under 18 px a frame it draws once, so a drift stays sharp. Over that, it samples
the moment 3 to 8 times across 0.6 of a frame and blurs along the move, so a whip smears.

- The children must read the frame themselves, in a component that calls `useCurrentFrame`, and `cam` must be a
  function of the frame. An element computed outside is the same in every sample, and nothing smears.
- Never sample anything that steps: a caret blinking, a number ticking, text typing. Each sample shows another step,
  and the frame shows two of them. Keep those shots under the threshold while they step, or draw the stepping part
  outside `Exposed`.
- Keep the film's frames its own: use a `Shot`, never a `<Sequence>` that shifts time or a `TimeWarp` that runs
  ahead. The shutter's samples are Freezes, and Remotion hands a Freeze's children the composition's own frame,
  clamped to its length, so in either of those the samples land at the wrong moment. To render one shot alone,
  render its frames (`--frames=<from>-<to>`; FerryLens is `--frames=180-359`).
- A slam needs a shutter of its own, sized from the edge's travel, because a lid's top edge moves hundreds of pixels
  a frame at the end. Use `Shutter` with its samples set from that speed, inside a `DirBlur` along the fall.

## Hits

List the song's hits by strength (beats.py prints them) and hand out the film's events in that order:

1. The hardest hit gets the biggest physical event: a slam to black, a throw landing.
2. The second gets the name.
3. The third gets the full-bleed cut.

Every other hit still gets something: a landing, a click, a light or a cut. On each, the camera is at rest and the
fringes kick, scaled by the hit's strength. Add a shake when something lands, and an exposure push on the hardest
one to three.

## Devices

Draw the hardware in CSS (a phone, a laptop, a desktop computer) as a dark studio: near-black bodies, a rim light
along one edge, and the screen as the brightest thing. Turn them 20 to 35° and keep a laptop's base in frame, so it
reads as a laptop. Their screens show the rebuilt interface at its real proportions. Another company's app appears
only as plain interface, with no logo.

## Building a shot

Read `kit/src/films/ferry/FerryLens.tsx` first. It's Ferry's first proof filmed this way: the tap sharp with its
streak, the whip smeared, the paste landing at rest with a fringe kick and an exposure push, then a slow push. A
shot looks like this:

```tsx
const cam = (f: number): Cam => camAt(f, [[CUT, A], [HIT1, B], [HIT2, C]]); // a key on every hit
const Scene: React.FC = () => {
  const c = cam(useCurrentFrame()); // reads the frame itself
  return (
    <ScreenFocus band={focusBand(c, c.ax, c.ay, W, H, P, 140)} blur={10}
      render={() => <Space cam={c} w={SUBJECT_W} h={SUBJECT_H} perspective={P}>{/* the interface */}</Space>} />
  );
};
// in the film: words and streaks go outside Exposed, in the frame's own pixels
<Shot from={CUT} to={NEXT}>
  <Exposed cam={cam} cut={CUT} perspective={P}><Scene /></Exposed>
</Shot>
```

## Checks

Run these before critique.md's rubric:

1. Every hit frame is sharp. In the `--hits` sheet, the frame on each beat shows no smear and no double image.
2. Every whip smears along its move, and nothing standing still is blurred. No frame shows two steps of a caret or a
   count.
3. The speeds vary. List each shot's move (still, drift, push, track, whip): no more than two shots in a row share
   one.
4. Every cut clearly changes the angle or the scale.
5. The lens is felt, not seen: fringes show only on hits, flashes land on three hits at most, and the streak stays on
   the signature.
6. Words are up 10 to 35% of the time and each line is held long enough. Nothing the viewer must read is under 3.5%
   of the height or outside the focus band.
7. Black appears only on purpose, as in the slam. No frame is blank because a shot failed to draw.
8. At phone size (`--phone`), the name, each line and the subject of each shot read.
9. Any paused frame has one subject, placed, with depth and light: it could be a poster.

## Faults

| Fault | Fix |
|---|---|
| A hit frame is blurred | Key the camera at rest on that beat |
| A still frame looks soft or doubled | Something steps under the shutter (a caret, a count): draw it outside `Exposed` |
| Every sample shows the same moment | The children don't read the frame: call `useCurrentFrame` inside the sampled component |
| The samples show the wrong moment | A `Sequence` or `TimeWarp` wraps the shutter: use a `Shot` on the film's own frames |
| A drift under a zoom smears | The shutter measured points off screen: use `Exposed`, which counts only what's in the frame |
| The flash washes the frame white | An exposure push (`flashGain`) with a small lift, never a white layer |
| It feels generated | One speed everywhere, orbits with no reason, flares on every beat: vary the moves, keep one fast move a shot, keep the streak on the signature |
| The slam reads as a jump | A fall (`E.fall`) landing on the hit, a shutter of its own, and the back face drawn |
| The words feel pasted on | They arrive with a hit and leave with the camera (`through` or `slide`), with the product soft behind them |
| A cut reads as a jump cut | Change the angle by 20° or more, or the scale by 2x |
