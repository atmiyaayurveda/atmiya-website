Contents: Files · Time · Shots · Type · Stage · Camera and cursor · Lens · Interface · Mac system interface · Developer tools · Cuts and landings · Music · End card · storyboard.json · Tools · Rendering

# The kit

A Remotion 4 project. Copy it into the project
(`rsync -a --exclude node_modules --exclude out K/ <project>/motion/`), `npm install`, and add films under
`src/films/<film>/`. Everything below is exported from `src/kit/index.ts`.

## Files

```
src/index.ts            registerRoot
src/Root.tsx            one <Composition> per film (add yours to `films`)
src/kit/                the parts below; lens.tsx is the cinematic film's camera, lens and shutter
src/films/ferry/        the example: Ferry.tsx (the cards style), FerryLens.tsx (its first proof, cinematic),
                        index.ts, storyboard.json
src/films/<film>/       yours: <Film>.tsx, index.ts, storyboard.json, STORYBOARD.md, CRITIQUE.md
tools/beats.py          the song's grid, sections and hits
tools/clicktrack.py     a stand-in song at any tempo
tools/check.mjs         checks a storyboard
tools/stills.mjs        frames and contact sheets
tools/measure.py        the accent's share of each still, the size of every line of text, the quiet spans
tools/teardown.js       contact sheets of a reference video, in its page
public/                 the song and any captures (never commit a commercial song)
```

A film folder exports `film = {id, component, fps, width, height, durationInFrames, defaultProps: {bpm}}`;
the stills tool reads `bpm` to label frames in bars and beats. The song needs no start prop: the cut `beats.py --cut`
writes begins on the film's first downbeat, so it plays from 0.

## Time

`const G = makeGrid(bpm, fps)`; frame 0 is the downbeat the song starts on.

- `G.bar(bar, beat = 1)`: the frame of bar.beat (both from 1). `G.bar(3, 2)` is bar 3, beat 2; an eighth is a
  fractional beat (`G.bar(3, 2.5)`). Write every hit's key this way: a sum such as `G.bar(3, 2) + G.len(0.5)` can round
  a frame away from the grid, and `check.mjs` reads only literal grid calls. A key computed from a constant
  (`CUTS.tag + i * 15`) gets a `// key 7.2` comment beside it, so check.mjs can see it.
- `G.b(n)`: the frame of beat n counted from 0; halves and quarters allowed (`G.b(8.5)` is the and after beat 9).
- `G.len(beats)`: a length in frames. `G.s(sec)`: a time in seconds.

## Shots

- `<Shot from to ground bg>`: renders only between two frames, keeping the film's own frame numbers inside (unlike
  `<Sequence>`), so every beat is written against one grid. `ground` (a `GROUND` name) or `bg` (any colour, the
  accent for the full-bleed moment) paints the shot's own ground over the Stage's: light claim cards cutting against
  dark proofs. Text on it takes that ground's ink (`GROUND.cream.ink`).
- `useShot()`: the current shot's `{from, to}`.
- `<Push amount={0.04}>`: a slow zoom over the whole shot; wrap every held claim, card and diagram.

## Type

- `FONT.sans | serif | mono`; `SIZE.hero 0.15 | claim 0.11 | claimLong 0.08 | support 0.045 | label 0.03` (shares
  of the frame's height).
- `fitSize(allClaimLines, {fill: 0.8, min: 0.075, max: 0.16})`: one claim size for the film, the largest that fits
  its longest line in `fill` of the width; pass it as every Statement's `size`. Under 0.10 it warns in the render
  log: that line is too long for a full-text screen, so cut words rather than accept the smaller size. `measure(text, font, weight,
  tracking)` gives a line's width at 100 px, measured in the page.
- `<Statement lines at>`: a claim screen. `at` is the beat it lands on: the words start `lead` frames earlier (0.1 s
  by default), so the first word is legible on the cut frame. Mark-up in lines: `_word_` accent, `*word*` bold,
  `~word~` quiet, `=word=` underlined (mark each word of a phrase, `=every= =save=`, and it draws as one stroke on
  `underAt`); punctuation after the closing mark keeps the line's colour (`_sorted_.`). A feature card is
  `align="left"` (on the left margin, `marginX` 0.075 of the width) with `eyebrow` (mono, 3.5% of the height, on the
  cut frame; `eyebrowColor`, `eyebrowFont`), `lines` (the headline) and `sub` as a list of body lines (the fact, then
  the reason) with `subAt` a list, one beat per line, and `underAt` for the emphasis on the beat after; see Ferry's
  `Claim2`. A captioned proof's words are a Statement too: `align="left"`, `maxWidth` 0.42 (the words in the left
  half, the product large in the right) and `linesAt`, one beat per line, each landing as the product does that
  part. Props: `secondAt` (the
  beat line two lands on; otherwise it follows line one by `lineGap` frames), `linesAt` (a beat per line), `sub` + `subAt` + `subScale` (0.42) +
  `subColor` + `subFont` (a smaller, dimmer subhead under the claim, landing on its own beat; under a mono claim, a
  command-line tool's name, it is set in the sans unless `subFont` says otherwise), `accentAt` (the frame the accent
  word reads lit, in the headline or the subhead: put it on a beat; it arrives in ink until then), `size`, `font`, `weight`, `color`,
  `secondColor`, `accent`, `fresh` (the colour a word arrives in, the subhead's too), `reveal` ('rise' | 'fade' | 'blur' | 'cut'), `stagger` (frames between words, 5),
  `out` + `outMode` ('mirror' | 'fade'), `align`, `y` (vertical centre, 0.47), `maxWidth` (the widest line as a
  share of the width: 0.78 centred, the margins' span on the left).
- `<Words text at accentAt>`: one line of the same, for text inside a scene (`at` is when its first word starts).
- `<Typed text at cps>`: typed input with a caret that blinks only while idle; `fresh` colours the newest letter.
- `<Count from to at dur format>`: a number counting in tabular figures.

## Stage

- `<Stage ground="graphite" | "black" | "cream" | "white" light grain>`: the ground, its soft top light, and grain.
  `GROUND[name]` gives `{bg, ink, dim}` for type on it.
- `<Card x y w h radius dark>`: a floating panel with a hairline edge and layered shadows.
- `<Label text>`: a small pill bottom right naming what's on screen; never carries a claim.

## Camera and cursor

- `<Camera keys={[{f, x, y, s, rx, ry, rz, ease}]} shutter={0.5} bounds={{x1, y1}}>`: lay the scene out in frame
  pixels (s = 1 at the frame's centre is the plain view) and key where the camera looks. Each key's `f` is where that
  move lands. A move answering a click is a small reframe: `ease: E.outSoft` from the click to a key on the next
  eighth. An ease-out looks landed long before its key, so a longer travel after a click is choreography (`E.camera`
  or `E.inOut`, keyed on the beat it lands). Zoom interpolates in log
  space; `shutter` blurs fast moves along their direction (0 turns it off; 0.25 or less when text must stay
  readable through the move, since 0.5 smears it); `bounds` (the set's extent, with optional
  `x0`, `y0`) keeps every key from showing past its edge. The Camera keeps its children in one 3D space
  (`preserve-3d`), so a card tilted with `rotateX` inside it cuts through the plane behind and shows as a thin line:
  wrap a tilted card in a flat box with its own perspective (`transformStyle: 'flat'`, `translateZ(2px)`).
- `<Cursor path={[{f, x, y}]} clicks={[f]} size arc show hand>`: inside the Camera, in scene pixels. Hops ease
  in-out on a slight arc (`arc`, a share of each hop's length); each click dips it.

## Lens

From `kit/src/kit/lens.tsx`: the cinematic film's camera, lens and shutter. cinematic.md says how to use them, and
`FerryLens.tsx` uses most of them.

- `Cam`, `{ax, ay, s, rx, ry, rz, z?, cx?, cy?}`: the camera aims at (`ax`, `ay`) in the subject's own pixels and
  puts that point on the frame's centre, or at (`cx`, `cy`). `s` is the dolly. `rx` tilts (positive: the top leans
  away), `ry` pans (positive: the right side leans away) and `rz` rolls, in degrees; `z` moves toward the lens.
- `<Space cam perspective w h>`: a flat subject, any layout `w` × `h` in its own pixels drawn from its (0, 0), seen
  by the camera. `perspective` is the lens: 1100 is wide, 1500 the default, 2400 long.
- `camAt(frame, [[f, cam, ease?], …])`: the camera through keys, each segment on the ease of the key it ends on.
  The default, `E.camera`, rests at both ends, so a key on a hit leaves that frame still. `camMix(a, b, t)` mixes two
  cameras (the scale in log space). `keys(frame, [[f, value, ease?], …])` keys any other value (`E.inOut` by
  default).
- `project(u, v, cam, W, H, P)`: where a point of the subject lands on the frame, as `{x, y, k, z}`, for anything
  drawn in the frame's own pixels: a streak, a word pinned to the interface.
- `focusBand(cam, u, v, W, H, P, dz)` with `<ScreenFocus band blur render>`: depth of field. The band is where the
  camera's plane of focus crosses the subject through (u, v), `dz` pixels deep. `render` draws the scene, and
  ScreenFocus draws it three times (sharp, soft and out of focus); a null band (the subject square to the lens)
  draws it once, sharp. `<Focus blur from to feather angle>` is a simpler band, in per cent of the subject, inside
  the Space.
- `<Exposed cam cut pts threshold perspective>`: the shutter sized to the camera's move (cinematic.md, "Shutter").
  Under `threshold` (18 px a frame) it draws once. `camMove` and `camSpeed` give the fastest move on screen between
  two frames, for a shutter of your own.
- `<Shutter samples shutter active from>`: the children drawn at `samples` moments across the last `shutter` of a
  frame, with `from` the shot's first frame. `<DirBlur x y>` blurs along one direction.
- `<Lens ca caHits caKick caTau vignette grain flashes flashGain flashLift flashColor>`: wraps the film once, with
  fringes at rest (`ca`) kicked on `caHits` (each a frame, or `[frame, strength]`), a vignette, grain, and exposure
  pushes on `flashes`.
- `<Streak x y intensity length thickness core color>`: an anamorphic flare through a bright point, in frame pixels.
- `<Shake hits amp tau>`: the frame jolted by hits. `impulse(frame, hits, tau)` is 1 on a hit and dies away with a
  time constant of `tau` frames: drive a streak, a fringe or a glow from it.
- `<Slam text at size color mode out outMode outDir accent accentAt x y align font weight tracking lead>`: a line
  that hits on `at`, starting `lead` frames early (7). `mode` is `drop` from oversize, `slide` in from the left,
  `cut` or `rise`. `out` takes it away: `slide` (`outDir` 1 to the right, -1 to the left) or `through` the lens.
  `_word_` takes the accent from `accentAt`, and `size` is a share of the height.
- `<TimeWarp map>`: the children see `map(frame)`. Never put it around a Shutter or `Exposed` (cinematic.md,
  "Shutter").

## Interface

- `<MacWindow x y w h title dark>` and `<Phone x y w screen>`: quiet device chrome; the product's screen goes inside.
- `<Tap x y at>`: a touch on glass, for phones. `<Keys keys={['⌘', 'K']} at x y hold>`: keycaps that rise in `lead`
  frames early (18), press on `at` and leave `hold` frames later (18; end them before the camera's next move). Draw
  them outside the Camera in frame pixels: `x` is the row's centre, `y` its top edge, and `size` defaults to 8% of
  the frame's height, which keeps the label over the 3.5% floor. Keep them in one place all film (bottom centre,
  under the interface), never over the lines they act on: frame every proof that shows keys with its bottom 15% clear
  of interface (a window overlapping another's corner lands right where the caps go). A camera push grows the interface toward
  the caps: at the push's largest scale `s` (centred on the frame), an interface bottom edge `b` must keep
  `540 + (b − 540) × s` under 918, 85% of 1080. Inside a Shot, `at` needs `lead` frames after the Shot's
  start, or the caps pop in on the cut.

## Mac system interface

From `kit/src/kit/mac.tsx`, in scene pixels at twice a Mac's points (menu bar 48 tall):

- Every part takes `theme="light"` (`MAC_LIGHT`) for a Mac in light mode; `MAC` holds the dark colours.
- `<DisplayCorner w h corner="right">`: a display's corner (rim, bezel, rounded screen); the screen's contents go
  inside, from (0, 0). Put it at the scene's origin and pass `displayBounds(w, h).screen` (a crop inside the screen)
  or `.display` (a shot that shows the bezel) as the Camera's `bounds`, so no move shows the stage past the rim.
- `<Wallpaper w h hues base theme>`: the desktop picture, dim light pooling over a dark field (or a pale one, light).
  Only when it shares the film's ground value: a desktop of another value is another ground (look.md, one world).
- `<MenuBar w clock item itemX pressedAt menus bare>`: the bar with the frontmost app's menus (`menus`, its name
  first), the product's item (its glyph and text) just left of the status glyphs, laid out leftwards from the clock so a
  long clock can't run into it (`itemX` pins its centre instead), the status glyphs and the clock,
  spaced and weighted as macOS draws them; `pressedAt` highlights the item for a click. `bare` drops the bar's fill
  and edge, so the items sit straight on the film's ground: the usual way to keep a menu bar app's proofs in the
  claims' world.
- `<Popover at x y w h closeAt>`: drops open on `at`, within two frames of the click; contents laid out inside.
- `<Notification at x y icon title body clickAt>`: slides in from the right, landing on `at`; darkens on the click
  and leaves. `handoff` hands it to what it announced: the banner is gone on the click frame, so a window grown from
  it (start the window as the pressed banner, its words clearing in 6 frames) never has the banner showing over it.
- At 1x the Mac parts' type is under the 3.5% floor (the notification's title and body are 30 and 27 px, 2.8 and
  2.5% of 1080; the menu bar's items 27 px): a proof that asks the viewer to read them needs the camera at 1.3x or
  more.
- `uiType(px, scale = 2)`: the style for interface text at `px` scene pixels, with the optical size of its points
  (`px / scale`). Spread it into every rebuilt label (`style={{...uiType(26), fontWeight: 560}}`); claims keep the
  display cut.

## Developer tools

From `kit/src/kit/code.tsx`:

- `<EditorFrame x y w h file dirty lines size lh codeX codeY>`: an editor with a tab (and the unsaved dot) and a
  gutter; the code goes inside as children, in scene pixels.
- `<CodeMorph before after at size lh x y typing flash ease>`: code that reformats itself, each token flying from its
  old place to its new one in a wave down the file, counted from the first line that moves (so a one-line edit
  answers on `at` itself); it throws if the two differ in more than whitespace. Its `KEYWORDS` cover the C family,
  Swift, TypeScript, Rust, Go and Python. `typing`
  types one line before `at`; `flash` (the accent) lights each token as it leaves and cools it on landing, so the
  eye reads the wave. A second edit is a second CodeMorph, which starts in plain syntax colours: switch to it only
  once the first one's flash has cooled (about 2 × `dur` after its key), or lines change colour on one frame.
- `<TermFrame x y w h title>` with `<Runs runs={[[text, colour], …]}>` lines; `SYN` is a low-chroma syntax palette,
  `colorOf(token)` picks from it, and `monoAdvance()` measures the mono font's advance in the page.
- `<TreeRow x y w name folder open depth lit hot accent>`: one row of a project sidebar, with `FolderGlyph` or
  `FileGlyph`; `lit` marks the file the proof acts on, `hot` is the pointer's hover. Place each row yourself so rows
  can arrive, fold away or close up.

## Cuts and landings

- `<Whip at from to dir dur flash>`: a whip pan centred on the cut frame; `from` and `to` are the two shots'
  elements, not frames; `flash` brightens the cut frame.
- `useLand(at, from = 5, durSec = 0.6, fade = 4)`: `{scale, opacity}` for an object arriving huge and settling;
  `fade = 0` lands it opaque (an opaque card over a busy frame).
- `usePop(at)`: `{scale, opacity}` for a small mark popping in with a slight overshoot.
- `<Draw d at dur stroke width>`: an SVG path drawing itself on; `landAt` in place of `at` starts it so the stroke
  reads as drawn on that beat. `<Tick at size color>`. `<Working color size from>`.
- `<MotionBlur x y id>`: directional blur for anything moving fast.
- Easing: `E.out`, `E.outSoft`, `E.inOut`, `E.camera`, `E.in`, `E.fall` (a slam); `ramp(frame, start, dur, ease)` (0 to 1),
  `settle(frame, start, fps)`, `glide(frame, start, fps)`, `mix`, `mixColor`; `landStart(beat, dur, ease)`: the
  frame to start an arrival so that it reads as landed (95% of the way) on `beat`.

## Music

`<Music src='song-cut.wav'>`: play the cut `beats.py --cut public/song-cut.wav` writes (stereo, starting on the
film's first downbeat to the sample). `volume` defaults to 0.89 (-1 dB, headroom for AAC); `fadeOut` defaults to one
second, the ring-out. `startSec` still trims a whole song inside Remotion, rounded to a whole frame (up to 8 ms
late at 60 fps): use it only for a quick look.

## End card

`<EndCard at mark name line url ink dim accent nameAt lineAt urlAt>`: a lockup at 15% of the height by default
(`size`). The mark settles from `lead` frames before `at`, so the cut frame is never empty; the name slides out from
behind it in one move, landing on `nameAt` (put it on the next beat; with no mark it rises out of a mask), while the
group stays centred on its final layout; then the line and the address, each at least 3.6% of the frame's height.
Sliding needs a solid mark that has settled; for a mark of strokes or an outline, or one landing from huge, use
`reveal="rise"` (the name rises out of a mask beside the mark and never crosses it).
`reveal="type"` types the name instead, its newest letter in the accent: for a command-line tool only. `url` is set
in mono: a URL or an install command, only when the next step needs one. `nameFont` sets the name in its own face
(a command-line tool's name in mono), `nameTracking` its tracking in em, `lineScale` the line's size against the
name's.

- A mark that draws itself must be whole on the cut frame: pass `mark` as a function, `(start) => <Mark from={start
  - 15} />`, which gets the frame the mark starts settling, and finish its drawing by `at`.
- `accentLetters={[6, 7]}` keeps letters in the accent (the "2" of "Ferry 2"); `space={0.34}` narrows a space
  in the name (a mono space is a whole cell); `caret` adds a thin, dim caret to a typed name, as a terminal has.
- `line` as a list (`['Open source.', 'Out now.']`) with `lineAt` as a list of frames lands each phrase on its own
  beat, so the last can take the downbeat after the last bar.

## storyboard.json

```json
{
  "film": "Ferry", "bpm": 120, "fps": 60, "size": [1920, 1080], "bars": 8, "ring": 1.5, "limit": 20,
  "song": {"file": "click-120.wav", "start": 0, "beats": "beats.json"},
  "shots": [
    {"at": "1.1", "kind": "claim", "lines": ["Ferry."], "sub": "Copy on your iPhone. Paste on your _Mac._"},
    {"at": "2.3", "kind": "proof", "shows": "Copy on the phone; the camera travels to the Mac; ⌘V pastes on 3.2"},
    {"at": "4.1", "kind": "claim", "eyebrow": "Privacy", "lines": ["Phone to Mac, directly."],
     "sub": ["Nothing in between.", "Only =your= =devices= see it."], "subAt": ["4.3", "4.4"]},
    {"at": "8.1", "kind": "end", "lines": ["Ferry"]}
  ],
  "hits": [{"at": "3.2", "what": "the paste lands"}]
}
```

`at` is bar.beat; `+` adds half a beat ("2.4+") for hits, never for cuts. `kind` is one of claim, proof, macro,
mechanism, diagram, number, range, human, captioned, tagline, end. Claims and taglines carry `lines` (and a claim
may carry a `sub`, with `subAt` when it lands on a later beat: check.mjs then checks its words against the time
from there to the cut; a feature card adds its `eyebrow`, counted as one word, and gives `sub` and `subAt` as
lists, one per body line); every other shot says what it `shows`, and a captioned proof carries both. Give each
shot its `ground` ("graphite", "cream", "accent", "desktop": what fills the frame behind it): check.mjs warns when
the film shows more than two grounds besides the accent's full-bleed. Keep `hits` in
step with the code: the hits sheet checks the storyboard's beats, and check.mjs warns about a hit with no key
written at its beat in the film's `.tsx` (`G.bar(3, 2)`, `G.b(9)`, or a `// key 3.2` comment beside a computed key). `ring` is the seconds the film runs past its last bar (the downbeat after it rings under the end
card); `limit` is the user's longest length in seconds, checked with the ring included. The film's
`durationInFrames` is `G.bar(bars + 1) + Math.round(ring * fps)`.

A cinematic film sets `"style": "cinematic"` and gives every shot a `camera`: the angle, the scale, the move and where
it rests. check.mjs then holds its words to 10 to 35% of the running time, takes 0.8 s as the shortest hold, and
warns about a shot with no `camera`. Any shot may set `wordsOut` (a bar.beat, or a frame) when its words leave before
the cut, and the hold and the text share count up to there. The direction (`concept`, `signature`, `lens`) may sit
at the top level as plain text, for STORYBOARD.md.

## Tools

- `python3 tools/clicktrack.py --bpm 126 --bars 17 --out public/click.wav`: a stand-in song.
- `uv run --no-project --with librosa --with matplotlib python tools/beats.py song.mp3 [--start s] [--length s]
  [--fps 60] [--bpm hint] [--fit-from s --fit-to s] [--out beats.json] [--plot sections.png]
  [--cut public/song-cut.wav --tail 4]`: `--cut` writes the song from the snapped downbeat as stereo WAV, `--tail`
  seconds past `--length` for the ring-out. It makes the folders it writes to.
- `node tools/check.mjs storyboard.json [--beats beats.json]`: the rules, each claim's words against what its hold
  carries (and a subhead's against the time from its `subAt`), the length with the ring against the limit, the
  phrase downbeats, the hardest hits with what lands on them, and any hit with no key in the film's code; exits 1 on
  a failure.
- `node tools/stills.mjs <Film> [--hits | --beats 1.1,2.3+,7.1- | --every 0.1 | --frames 0,90] [--range 2.3-3.1]
  [--scale 0.5 | --phone] [--cols 4 --rows 3] [--out dir] [--no-labels]`: PNGs labelled with frame, seconds and
  bar.beat, and contact sheets. With no frames given it reads the film's storyboard.json and takes three frames a
  shot; `--hits` takes 8 and 3 frames before, the beat and 3 after for every cut and hit; `--phone` renders tiles 390
  px wide. Each kind writes its own folder (`out/stills/<Film>`, `<Film>-hits`, `<Film>-phone`). A beat can be nudged
  by frames: `7.1-` is the frame before 7.1, `7.1-3f` three before, `7.1+2f` two after. The
  bundle is kept in `out/.bundle` until a file in `src/` or `public/` changes, so only the first run waits for it.
- `uv run --no-project --with numpy --with pillow --with ocrmac --with matplotlib python tools/measure.py <stills
  folder> --accent '#rrggbb' --text`: the accent's share of each frame (over 10% outside the full-bleed moment fails)
  and every line of text with its type size as a share of the height, good to about 10% (under 3.5% is flagged).
  `--text` needs macOS and stills at `--scale 0.5` or more.
- `uv run --no-project --with numpy python tools/measure.py out/<film>.mp4 --still --bpm <bpm> --bars <bars>`: the
  quiet spans, where nothing lands, lights, answers or cuts for more than two beats (a push or a drift doesn't
  count). Each is dead air unless the viewer is still reading a dense proof; the ring-out after the last bar is
  left out.
- `tools/teardown.js`: see `teardown.md`.

## Rendering

- Studio: `npx remotion studio src/index.ts`.
- Final: `npx remotion render src/index.ts <Film> out/<film>.mp4` (H.264, CRF 14, from `remotion.config.ts`).
- Draft or animatic: add `--scale 0.5 --crf 23`; the stand-in click track keeps the timing honest.
- One stretch of a film: `--frames=<from>-<to>`, on the film's own frames. FerryLens is Ferry's 2.3 to 4.1:
  `npx remotion render src/index.ts FerryLens out/ferry-lens.mp4 --frames=180-359`.
- Check: `ffprobe -v error -show_entries format=duration out/<film>.mp4`, and pull frames at hits with
  `ffmpeg -ss <seconds> -i out/<film>.mp4 -frames:v 1 hit.png`.
