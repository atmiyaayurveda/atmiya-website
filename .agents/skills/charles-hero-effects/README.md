# charles-hero-effects

![The lookout tower's page in four steps: the clean page; a grainy blue sky with clouds; the tower coming forward in 3D; sunbeams falling behind it](examples/ladder.jpg)

Gives your landing page's hero live effects that arrive one at a time and stack, until the page feels like a real
object.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-hero-effects
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Starts from your clean page and picks three effects from what your hero has (a subject, a sky, a sheet of paper)
- Builds them as real code that runs in the browser, on phones too: when someone opens the page, they arrive one at a
  time, smallest first, biggest last, and stack, so nothing an earlier step added disappears
- Renders every step at desktop size and phone size, opens the page the way a visitor does, and checks each step is a
  visible improvement

The effects, and what you see:

- **Grainy gradient**: the backdrop takes the colours of the light, with film grain
- **Prism**: a pane of reeded glass stands in the scene and bends what's behind it
- **3D parallax**: the photo turns into a 3D scene, and your subject comes forward and turns with your pointer
- **Background text**: words from your brand appear in the backdrop, behind your subject or brushed onto the page
- **3D bend**: a sheet on the page curls away from you at both ends
- **Brush stroke**: a brush paints one stroke across the page in a single move, and the ink stays
- **Clouds**: thin high cloud drifts across the sky
- **God rays**: shafts of sunlight fall through the scene
- Also halftone, dithering, text behind the subject and water caustics

The trick behind all of them: make your page feel like a real object.

## Examples

![The lookout tower's page opening and levelling up by itself: a plain sky, then a grainy blue sky with clouds, then the tower coming forward and swaying in 3D, then sunbeams falling behind it](examples/ladder.avif)

The tower page at the top, opening the way a visitor sees it: each step arrives by itself.

![A paper school's page in four steps: a blank sheet on a dark table; the word Ink pressed pale into the paper; the sheet's ends curling away; a brush painting one black stroke beside the word](examples/atelier.jpg)

The same kit on a sheet of paper: background text, then the 3D bend, then the brush stroke.

Both pages are in `examples/`. To run them, in this folder:

```bash
bash scripts/install-canvas-ui.sh examples/wendel/vendor/canvas-ui clouds-vanilla   # the tower's clouds, from Canvas UI
node scripts/serve.mjs .                                                            # then open /examples/wendel/ or /examples/atelier/
```

## Try it

```text
/charles-hero-effects add effects to the hero on my landing page
/charles-hero-effects make my product photo pop off the page with 3D parallax
/charles-hero-effects three effects for my bakery's hero, biggest last
```

## Needs

Node 20+, Google Chrome (the skill renders every step to check it) and [uv](https://docs.astral.sh/uv/), which runs
the image scripts. Nothing to pay for:

- **3D parallax** needs a depth map of your photo. With uv on a Mac, the first one takes about 45 seconds and
  downloads about 240 MB (PyTorch and the model), then about 10 seconds each. To skip PyTorch, the same model runs in
  Chrome (about 50 MB once); its map still goes through a short prep script.
- **Clouds** come from Canvas UI, which installs into your project with its own `npx shadcn` line.
- **Cutting out your subject** uses macOS's built-in Vision (a second, nothing to download). When Vision misses a
  part, or off a Mac, it adds rembg: about 1.3 GB the first time (its packages and model).

I checked every effect in Chrome, Safari and Firefox. The skill draws the 3D bend itself: the whole sheet curls, its
edges bending in perspective like a rolled poster, and it runs everywhere. Canvas UI's own Bend looks different (the
sheet keeps its square outline and its ends fold under, shaded) and only runs in desktop Chrome.

## Pairs with

[charles-unreasonable-craft](../../design/charles-unreasonable-craft/) to design the page itself first,
[charles-ux-animation](../../design/charles-ux-animation/) for how the rest of the page moves, and
[charles-polish](../../design/charles-polish/) for the last pass on the details.

## Credits

The shaders are [Paper Shaders](https://shaders.paper.design) (Apache-2.0, included with their licence). Clouds
come from [Canvas UI](https://canvasui.dev) by David Haz, installed from Canvas UI itself, since its licence doesn't
allow passing it on. Depth maps come from [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2)
Small (Apache-2.0), in the browser through [transformers.js](https://github.com/huggingface/transformers.js).
Cut-outs off a Mac use [rembg](https://github.com/danielgatis/rembg). The tower, the paper, the ensō, the swoosh and
the brush are AI images I made for these pages.
