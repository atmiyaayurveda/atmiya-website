# charles-launch-videos

![Three frames from the kit's cinematic example: the tap on Copy with an amber streak through it, the whip to the Mac smeared by the shutter, the paste landing sharp on the beat](examples/ferry-lens.jpg)

Makes launch films for software that look like the ones the best product teams post: your app's real interface,
rebuilt and filmed like a car commercial by a camera that moves around it in 3D, through a lens with depth of field
and motion blur, every cut and hit on the beat of your song. Words only for the name, a few features and the close.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-launch-videos
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Finds the chorus or the drop in your song, fits a beat grid to it, and gives its hardest hits the film's biggest
  moments
- Rebuilds your app's real screens and films them close: raked and tracking shots, whips that smear, focus that
  racks, and one signature light the camera follows from the first frame to the end card
- Keeps the words to the few a picture can't carry and checks they're held long enough to read, then critiques its
  own frames against your reference films (every hit frame sharp, nothing doubled) and fixes them before it hands
  anything over
- On request, a text-led cut instead, with a feature card before each proof
  ([the example film in that style](examples/ferry.jpg))

## Try it

```text
/charles-launch-videos a 20 s launch film for my menu bar app, cut to song.mp3 from the chorus
/charles-launch-videos storyboard a launch video like this one (link) for our CLI before you build it
```

## Needs

Node 18+, ffmpeg, [uv](https://docs.astral.sh/uv/) for the beat grid, and Chrome or Remotion's own headless browser.
Everything runs on your machine; nothing costs money.

## Pairs with

- [charles-3d-explainers](../charles-3d-explainers/) when a feature needs a 3D cutaway of how it works
- [charles-reel-plans](../charles-reel-plans/) for the post's caption and the rest of the launch

## Credits

Inspiration from launch films by [Anthropic](https://x.com/claudeai/status/2127510153205608636), [Google Gemini](https://x.com/GeminiApp/status/2115845164824711247), [Meta](https://x.com/alexandr_wang/status/2104925780547399986) and [Glisse](https://x.com/kelvinzhg/status/2127449712064172086), studied frame by frame; built on [Remotion](https://www.remotion.dev/).
