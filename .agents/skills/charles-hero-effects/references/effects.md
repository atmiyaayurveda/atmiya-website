# Effect recipes

Contents: the effect contract · grainy gradient · prism · 3D parallax · background text · 3D bend · brush stroke ·
clouds · god rays · more effects (text behind the subject, halftone, dithering, water caustics) · browsers.

Each number below says where it worked: on a page in Charles' reel (1440 x 960, every step blind-tested against the
state before it) or on this kit's own example pages (`examples/`). Sizes in px are at 1440 wide: scale them by
`hero.clientWidth / 1440`, or use the fractions given.

## The effect contract

```js
{ name: 'Grainy gradient', dur: 0.85, ease: ease.soft, apply(p) { /* p: 0 = before, 1 = after */ } }
```

`apply` must be idempotent: `createHero` calls `apply(0)` on load and jumps call `apply(1)` without the frames between.
Set state from `p` alone, never by adding to what the last call did. Anything that moves every frame (the parallax, a
drifting layer) reads a variable that `apply` sets (`amount = p`) inside one `loop()`. The page ends with
`await ready(); ladder.play();`, which plays the steps once, in order, when a visitor opens it (with reduced motion it
opens on the last state).

## Grainy gradient

**What you see:** the backdrop takes the colours of the brand's light, with film grain: a pale sand wall deepening to
amber, a dusk sky.

**Build.** Paper's `grain-gradient` in its own layer above the backdrop. Over a textured backdrop (plaster, paper,
concrete) multiply it, so the texture and the subject's shadow stay; as a new sky or field behind a cut-out, lay it at
normal blend under the subject.

```js
import { paper } from './kit/paper.js';
import { bloom, ease } from './kit/hero.js';
const el = document.getElementById('paint');          // #paint { mix-blend-mode: multiply } over a textured wall
await paper(el, 'grain-gradient', { fit: 'cover', colors: ['#fbf1dc', '#f1d59b', '#e2ad5e', '#c98a3e'], colorBack: '#c98a3e',
  shape: 'corners', softness: 1, intensity: 0.2, noise: 0.75, scale: 1.1, rotation: 180, offsetX: -0.2, offsetY: -0.1, speed: 0 });
const gradient = { name: 'Grainy gradient', dur: 0.85, ease: ease.soft, apply: (p) => bloom(el, 0.9, 0.08, p, 900) };
```

`bloom(el, x, y, p, soft)` spreads it from where the light comes (x, y as fractions of the hero). Shapes: wave, dots,
truchet, corners, ripple, blob, sphere. Keep it still (`speed: 0`): moving grain shimmers in a video and reads as
noise.

**Numbers that passed (Maison Ndar):** four stops from pale sand `#fbf1dc` behind the subject's head to amber
`#c98a3e` at the foot; intensity 0.2, noise 0.75; the clean page is the same wall desaturated (`saturate(0.12)
brightness(1.24)`), so the step is "the wall gets its colour".

**As a sky behind a cut-out (the kit's test page, a lookout tower):** `colors: ['#f3dcb4', '#c9c7bd', '#7f9db6',
'#3e6488']`, `shape: 'corners'`, `rotation: 200`, `intensity: 0.25`, `noise: 0.25`, spread with `bloom` from the left.
On an open sky, noise above 0.4 shows as speckle at full size; multiplied into a texture it hides.

**Never:** as a grade over the photograph (a critic: "pushes the orange into the stock teal-and-orange grade... a
vignette"); the subject's own skin hue right behind the head (it "loses its snap"); a gradient into near-black under a
subject's shadow, where its edges drown.

## Prism

**What you see:** a pane of reeded glass standing in the scene, bending what's behind it into ribs.

**Build.** `flutedGlass` (kit/glass.js) runs Paper's `fluted-glass` with its `prism` distortion over a canvas you
repaint with whatever lies under the pane, so the ribs bend the live backdrop and its shadows.

```js
import { flutedGlass, coverRect } from './kit/glass.js';
const hero = document.getElementById('hero'), pane = document.getElementById('pane');   // #pane: absolute, e.g. right 8%, width 22%
const wall = new Image(); wall.src = 'img/wall.jpg'; await wall.decode();                 // the backdrop, drawn with object-position POS
const under = document.createElement('canvas');
const paint = () => {                                            // the backdrop exactly as it lies under the pane
  under.width = pane.clientWidth * 2; under.height = pane.clientHeight * 2;
  const c = under.getContext('2d'), r = coverRect(wall.naturalWidth, wall.naturalHeight, hero.clientWidth, hero.clientHeight, POS);
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.drawImage(wall, r.x - pane.offsetLeft, r.y - pane.offsetTop, r.w, r.h);
};
paint();
const glass = await flutedGlass(pane, under, { size: (200 - pane.clientWidth / 44) / 195, distortion: 0.78, distortionShape: 'prism',
  shape: 'lines', blur: 0.03, edges: 0.08, shadows: 0.45, highlights: 0.3, grainMixer: 0.06, grainOverlay: 0.04,
  colorShadow: '#4a2a14', colorHighlight: '#fff3d6' });
pane.querySelector('canvas').style.cssText += ';position:absolute;inset:0';
// over a backdrop that moves (the 3D parallax, drifting clouds), repaint from the live layer every frame instead:
//   loop(() => { paintFrom(under, photo.canvas, pane, photoEl); glass.update(); });   // paintFrom: kit/glass.js
```

Painted once from the still photo, a pane over a parallax shows a still world while everything round it moves (a
test page caught it at once); `paintFrom` copies the warped photo layer as it is drawn.

`size` sets the rib width: `(200 - paneWidth / ribPx) / 195` gives ribs about `ribPx` wide. Make it an object: a dark
frame edge with a 1.5 px sunlit line on the lit side, a soft shade on the backdrop beside it, and the photo's own
perspective (a worm's-eye shot: `perspective(1100px) rotateX(8deg)`, verticals leaning in). It arrives by sliding in
from the frame's edge, 0.7 s, `ease.swift`. Over the pink pleats of a dancer's dress (a kit check) the ribs read as
glass at once: bright, sharp edges are what they need.

**Honest record:** in the reel this step lost to the page without it in every form tried (a band across the robe, a
pane, the number in glass, window light, a facade, a framed screen). The critics' reasons: at phone size the ribs read
as "window blinds or a rendering seam", it put "a third texture right behind her face", and ribs over a flat wall
"refract nothing". So: only where glass belongs to the brand, beside the subject and never over a face or the type,
over a backdrop with strong edges to bend, never the last step, and check it hardest.

## 3D parallax

**What you see:** the photograph becomes a 3D scene. The subject comes forward off the page and turns with your
pointer against a backdrop that stays still; on a phone it sways slowly by itself.

**Build.** `depthLayer` (kit/depth.js) draws the photo and moves every pixel by its depth; `follower` (kit/hero.js)
gives a pointer that trails like a hand.

```js
import { depthLayer } from './kit/depth.js';
import { follower, loop, ease } from './kit/hero.js';
const POS = [0.62, 0.5];                                         // object-position: the subject stays in frame on a phone
const photo = await depthLayer(photoEl, { src: 'img/photo.webp', depth: 'img/photo-depth.png', position: POS });
const subject = await depthLayer(subjectEl, { src: 'img/subject.webp', depth: 'img/photo-depth.png', position: POS, edge: 'clear' });
const PAR = { shift: 0.06, zoom: 0.18, anchor: [0.62, 0.95], drift: 0.03 };
let amount = 0;
const ptr = follower(hero);
loop((now) => {
  ptr.tick(now);
  const w = hero.clientWidth, ax = -ptr.x * amount, ay = -ptr.y * amount;
  for (const l of [photo, subject]) l.set({ shift: [ax * PAR.shift * w, ay * PAR.shift * w * 0.4], zoom: PAR.zoom * amount, anchor: PAR.anchor });
  backEl.style.transform = `translate(${-ax * PAR.drift * w}px, ${-ay * PAR.drift * w * 0.3}px)`;   // backdrop effects drift the other way
});
const parallax = { name: '3D parallax', dur: 0.75, ease: ease.swift, apply: (p) => { amount = p; } };
```

- **Shift:** a point at depth 1 moves `shift` x the hero's width; the backdrop (depth near `focus`, 0.1) stays still.
  6% (86 px at 1440) is the default. 2% (30 px) read as nothing on a phone; 5.5% (80 px) on a subject with no relief
  of its own "slides like a cut-out", so keep the depth map's relief inside the subject.
- **Zoom:** the near parts grow about `anchor` (put it at the subject's base, so it grows away from the headline): 0.1
  to 0.28. This is what reads in a still: "it pops off the screen".
- **Drift:** layers that aren't in the photo (clouds, a gradient sky) move 2 to 5% the other way, so the subject turns
  against them. Each one runs past the hero by more than its drift (`inset: -6%`), or its edge shows. The type never
  moves: two critics asked for it to stay put.
- **A cut-out on a new backdrop** (a product, a building on a generated sky): draw it on a layer that covers the hero
  and place it with `rect`, so it has room to move and grow. The kit's test page:

  ```js
  const rect = (W, H) => { const h = H * 1.06, w = h * 0.8; return [(W * 0.97 - w) / W, 0.17, w / W, h / H]; };   // a 4:5 picture
  const tower = await depthLayer(el, { src: 'img/tower.webp', depth: 'img/tower-depth.png', edge: 'clear', rect });
  // depth from depth_prep.py --mask img/tower.png --cutout --shift 86; shift 0.06, zoom 0.16, anchor [0.72, 1], drift 0.03
  ```

  Leave room above it for the zoom: it grows about `anchor`, and a tower that started at 3% of the height ran into
  the nav once it came forward.
- **Where the photo's frame crops the subject** (a tower cut by the bottom of the picture, a dress by its top), that
  edge sits past the hero's edge or under the interface, and stays there at the parallax's largest move. A straight
  slice in open sky gives the cut-out away at once: a test page placed a dancer whose dress the photo cut at the top
  with that edge mid-sky, and it read as a mistake before anything else. The tower above is cut at its foot, so its
  `rect` runs below the hero's bottom (0.17 + 1.06 of the height).
- **Stills:** with `?state=n` the follower starts at its `pose` ([0.5, -0.3]), so renders show the parallax displaced;
  `shots.mjs` also renders the final state with the pointer at the four corners (`extremes.jpg`).
- **A textured backdrop bends.** The depth map's step sits just outside the subject's outline, so the warp never tears
  the subject; the price is that the backdrop within about two shifts of the subject bends with it. On a smooth
  backdrop (sky, a wall, a studio) nobody sees it. On a textured one (rain, wet reflections, leaves, brick, text) its
  straight lines curl round the subject and swim as it sways: a test page's rain bent into arcs round a cab's mirror.
  Check `extremes.jpg`, and when lines curl, take one of these, in this order:
  1. a smaller move: `shift` 0.03 and `zoom` at most 0.1 (the bend shrinks with the move);
  2. a narrower ramp: `depth_prep.py --ramp 1.0` (less backdrop bends; past about 0.8 the warp folds and draws an edge
     twice, so check `move-<n>.jpg` again);
  3. a clean plate: the backdrop photographed without the subject (or filled in an editor), drawn flat or drifting as
     one plane, with the cut-out (`depth_prep.py --cutout`) moving over it. Nothing bends, and the plate must hold up
     where the subject's move uncovers it.
- **Depth map:** keep every step in it wider than the largest move, or the warp folds and draws an edge twice
  (`depth_prep.py --shift` does this). A rigid object gets one depth with a slight dome: a berg whose tip and hidden
  mass had different depths split at the waterline, "two layers sliding".

## Background text

**What you see:** words that belong to the brand appear in the backdrop: an inscription brushed on the sheet, a
giant word standing behind the subject.

**Build.** Text in `#behind`, between the backdrop and the subject's cut-out, so the subject stands in front of it. Ink
on paper multiplies (`mix-blend-mode: multiply`) so the paper's fibres show through. Bring it in the way it was
written: a wipe along the reading direction, 0.7 s, `ease.inOut`.

```js
import { wipe, ease } from './kit/hero.js';
const words = document.getElementById('words');
const text = { name: 'Background text', dur: 0.7, ease: ease.linear, apply: (p) => wipe(words, 90, ease.inOut(p), 12) };   // 90: top to bottom
```

- One line of real words from the brand's world, in its language: a motto, a place, a date, a name. The reel's
  calligraphy school had 一期一会 ("this meeting happens once") and a cinnabar seal pressed once the column was written.
- A giant word behind a subject: set it as if the subject stepped in front afterwards, evenly spaced; the subject may
  hide one letter of a word that stays readable, never more. Never open a gap in the word for the subject.
- **Never:** a wall of repeated words as texture (a critic: "wallpaper" that "competes with the stroke"); a brush
  font for calligraphy (use a picture of brushwork: a scan, or a generated stroke keyed with stroke_prep.py).

## 3D bend

**What you see:** a sheet on the page (a scroll, a poster, a label, a ticket) curls away from you at both ends, its
edges bending in perspective, while its middle stays flat.

**Build.** `bendSheet` (kit/bend.js). Its default engine is the kit's own roll (kit/roll.js): it bends a picture of the
sheet in WebGL, so the sheet's outline really curves, and it runs in every browser. Make the picture once from the
page with `node <skill>/scripts/shots.mjs index.html --element '#sheet' --save img/sheet.png --query 'flat=1'` (have
the page skip `bendSheet` when `?flat` is set, so the picture shows the plain sheet).

```js
import { bendSheet } from './kit/bend.js';
const bend = await bendSheet(document.getElementById('sheet'), { picture: 'img/sheet.png', ends: 'x', zone: 0.22, angle: 80,
  perspective: 0.9, fade: 0.5, behind: '#0b0806' });
const bendFx = { name: '3D bend', dur: 0.85, ease: ease.linear, apply: (p) => bend.set(p) };
```

- Keep the sheet's aspect fixed (CSS `aspect-ratio`) or its picture plain (paper, a colour): the roll stretches the
  picture to the sheet's box, which shows on type or a drawing when the layout changes shape.
- `zone` 0.22 and `perspective` 0.9 of the sheet's length, `angle` 80. `behind` is the colour of what's behind the
  sheet: the turned-away parts fade toward it. Never let a rolled end show a flat colour that isn't there: the reel's
  first bend filled them with the page's flat brown and read as "dirt or a recessed box".
- Rolled, each end pulls in by about a third of its zone: make the sheet that much wider than the type column, so its
  rolled edges still meet the column's edges.
- It is a small change at phone size: never the last step. The roll bends a still picture, so anything that appears on
  the sheet later (background text, a brush stroke) sits on its own layer above the sheet, inside the flat middle,
  where the sheet doesn't move.
- **Canvas UI's Bend** (`engine: 'canvas-ui'`, installed with `bash <skill>/scripts/install-canvas-ui.sh vendor/canvas-ui
  bend-vanilla`): it folds the sheet's live HTML over virtual edges inside an outline that stays square, the way a
  scrolling page folds at its top and bottom. In the reel it read as "a vignette, not a curl". It needs Chrome's
  HTML-in-Canvas API (desktop Chrome only) and falls back to the roll elsewhere. Use it for content that scrolls.

## Brush stroke

**What you see:** a brush paints one stroke across the page in a single move: fast where it's light, slow where it
presses, lifting off dry. The ink stays.

**Build.** `brushStroke` (kit/stroke.js) lays a picture of brushwork along its own path while the brush's tip rides
the front of the ink, smeared by its speed only while it moves. For sheet, print and type-led pages only (SKILL.md,
step 2).

```js
import { brushStroke } from './kit/stroke.js';
const enso = await (await fetch('img/enso.json')).json();              // from stroke_prep.py, or assets/enso.json
const s = await brushStroke(document.getElementById('front'), {
  ink: 'img/enso.webp', path: enso.path, rotate: 0,
  box: (W, H) => [W * 0.28, H * 0.14, W * 0.33],                       // left, top, width in the layer: a function follows the layout
  brush: { src: 'img/brush.webp', tip: [0, 900], height: 560, poised: [1000, 366], rest: [26, -22] },
});
const stroke = { name: 'Brush stroke', dur: 0.95, ease: ease.linear, apply: (p) => s.set(p) };
```

- The brush is poised over the page from the clean page on (it is the page's subject), or flies in from off-frame (leave
  out `poised`). Where it stays, it rests by the stroke's dry end: a critic caught a brush resting 130 px away, "so the
  brush didn't make the mark". Where resting would put it over the nav or the type, it lifts back out of the frame (a
  `rest` offset past the frame's edge), as in `examples/atelier/`.
- `#front .ink { mix-blend-mode: multiply }` so the ink soaks into the paper.
- 0.95 s, `ease.linear` (the stroke's own pace is inside: slow in the middle where it presses).
- Put the stroke where nothing moves under it (on a bent sheet, inside its flat middle) and clear of everything an
  earlier step added: a stroke painted over the background text covers it, which breaks the stacking rule.
  `examples/atelier/` lays the swoosh beside the word, both inside the sheet's flat middle.
- **Never:** droplets or splatter ("clip-art splatter"), glossy highlights ("wet acrylic, not ink in paper"), a stroke
  cut straight at one end ("a ruler-straight vertical cut"), a brush font.

## Clouds

**What you see:** thin high cloud drifts across the sky.

**Build.** Canvas UI's Clouds, installed into the project with `bash <skill>/scripts/install-canvas-ui.sh` (Canvas UI's
own `npx shadcn@latest add @canvas-ui/clouds-vanilla`, built to `vendor/canvas-ui/clouds.js`). It needs only WebGL2,
so it runs in every browser.

```js
import { createClouds } from './vendor/canvas-ui/clouds.js';
const CL = { layer: 'foreground', scale: 1.6, speed: 0.25, direction: 180, cover: 0.26, density: 1.2, softness: 1, billow: 0.1,
  shading: 0.25, color: [0.88, 0.92, 0.95], lightColor: [0.99, 0.99, 0.98], shadeColor: [0.7, 0.78, 0.86], opacity: 0.7,
  shadow: 0, wind: 0 };
const clouds = createClouds({ output: document.getElementById('clouds-canvas') }, { ...CL, opacity: 0, cover: 0.2 });
const cloudsFx = { name: 'Clouds', dur: 1.0, ease: ease.soft, apply(p) {
  cloudsEl.style.opacity = part(p, 0, 0.5); clouds.setOptions({ opacity: lerp(0, CL.opacity, p), cover: lerp(0.2, CL.cover, p) }); } };
```

- Never brighter than the sky behind a white subject (white cloud behind a white peak "whited it out"). Thin, high,
  cool: a half-sky patch with a visible mask edge and a full overcast both lost to the plain sky.
- Mask it clear of the logo and the nav (`mask-image` gradients) and thin toward the horizon.
- `wind: 0` whenever the pointer drives a parallax: its wind smeared the clouds into streaks under the pointer.
- If the layer drifts with the parallax, make it 90 px bigger than the hero on each side, or its edge shows.

## God rays

**What you see:** shafts of light from a source you can name (the sun behind the subject, light through water) reach
across the scene, and what they touch lights up.

**Build.** Paper's `god-rays` on its own layer, screen-blended, masked to where light can fall.

```js
// sun in air, from above the frame (examples/wendel/)
const RAYS = { fit: 'cover', scale: 1, offsetX: -0.05, offsetY: -0.62, colorBack: '#00000000', colorBloom: '#ffd9a0',
  colors: ['#ffe6b8cc', '#ffd59a99', '#fff4e080'], density: 0.35, spotty: 0.25, midSize: 0.2, midIntensity: 0.8, intensity: 1,
  bloom: 0.6, speed: 0.4 };
const rays = await paper(raysEl, 'god-rays', { ...RAYS, intensity: 0 }, { preset: 'Linear' });   // #rays { mix-blend-mode: screen }
const raysFx = { name: 'God rays', dur: 1.2, ease: ease.soft, apply(p) {
  raysEl.style.opacity = part(p, 0, 0.3); rays.set({ intensity: lerp(0, RAYS.intensity, p) }); } };
```

- `offsetX` and `offsetY` place the source (-1..1, beyond the frame is fine: a sun above it); its colours are the
  light's own. Light through water (the reel's iceberg, its biggest step): `scale: 1.6, offsetX: -0.2, offsetY: -0.8,
  colorBloom: '#9eeaf2', colors: ['#ffffff8c', '#d6fbff73', '#9eeaf255'], density: 0.24, spotty: 0.35, midSize: 0,
  midIntensity: 0, intensity: 0.95, bloom: 0.05`. A source low on one side lit almost nothing: shafts show where they
  cross a mid-tone sky, not over white cloud.
- When the light should land on the subject (the reel's biggest step: the rays light the whole hidden iceberg), work
  backwards from a photo that is already lit. `scripts/darken.py` makes the picture for the states before the light,
  pressing the area the light will reach down toward the scene's shadow colour; the rays step cross-fades back to the
  photo:

  ```bash
  uv run --with numpy --with pillow --with scipy python <skill>/scripts/darken.py img/photo.jpg img/photo-dark.webp \
    --mask img/light-area.png --to "#04141f" --amount 0.78
  ```

  ```js
  const scene = await depthLayer(el, { src: 'img/photo-dark.webp', lit: 'img/photo.jpg', depth: 'img/photo-depth.png' });
  // in the god rays step: scene.set({ lit: p });
  ```

  `--to` is the darkest colour in the scene, never black; 0.78 left the reel's underwater ice a dim ghost. The mask is
  white where the light lands (a cut-out's alpha, or painted). A photo shot dark can't be lit this way: painting light
  onto it is the glow critics call fake.
- Fade them out before the edges and keep them off the headline: the rays lifted the open water "to a milky haze".
  Two masks, intersected: a vertical fade (full to 30%, gone by 68%) and a soft hole around the headline. On a phone
  the headline moves, so the hole moves with it in a media query; a full hole there took the step away (no visible
  change at 390 px), so the phone's hole only dims the shafts to 35%.
- The light must have a reason the page states: "Now you can see the whole iceberg".

## More effects

- **Text behind the subject:** the headline grown giant behind the subject's cut-out, the moment the subject grows. The
  word stays readable with at most one letter hidden. It passed every blind test it was in ("type and image lock into
  one poster").
- **Halftone** (Paper `halftone-dots`): print a backdrop shape (a sky behind a building) in dots of the page's ink.
  Never halftone the photograph of the subject: it "halftones the tower into a dull grey-and-navy silhouette".
- **Dithering** (Paper `dithering`): a one-bit ramp in 12 px cells rising as a solid ground under the small type,
  dissolving upward. 4 px cells read as a flat colour on a phone. If the page also has halftone, the dither rises from
  the other end so it never covers it.
- **Water caustics** (Paper `water`, `image` a black picture, screen-blended): the net of light on things just under a
  sunlit surface, fading with depth. Over open water it reads as a swimming pool.

## Browsers

Checked on 2 Dec 2026 on a Mac in Chrome 158, Safari's engine (WebKit 26.6, and Safari 27.0.1's own) and Firefox
155: every effect in the kit, and Canvas UI's Clouds, draws the same in all of them. Canvas UI's Bend draws only in
desktop Chrome, the one with the HTML-in-Canvas API, which is why the kit's roll is the bend's default. Phones use the
same engines (WebKit in every iPhone browser, Chromium on Android; Canvas UI turns its Bend off on Android itself); the
kit wasn't checked on a phone itself, so open the page on one before you ship it.
