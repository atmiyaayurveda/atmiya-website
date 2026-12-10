# charles-claude-editing

![Frames from two of my reels edited with it: the Day 4 title, short captions, screens over the shot, and a popup over a blurred background](examples/reels.jpg)

Edits raw talking-head footage into Reels and TikToks, whether you're reading a list, teaching a fix step by step or
telling a story.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-claude-editing
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Cuts dead space, breaths and stumbles, and keeps the last clean take of each line
- Puts each picture on screen on the word that names it, big enough to see on a phone
- Adds 2-3 word captions, overlays, split screens, green screen, sound effects and music
- Writes a hook title when you ask for one

## Try it

```text
/charles-claude-editing make take.MOV into a reel
/charles-claude-editing add a hook title and music to edit.mp4
```

## Needs

ffmpeg and ffprobe, Python 3 with NumPy (SciPy to level the voice, Pillow for the captions and check sheets), and
[uv](https://docs.astral.sh/uv/) to run faster-whisper. It works in any folder. In my own repository it also uses my
music library and sound effects; anywhere else it asks you for a track and takes sound effects from free online
sources. On a Mac it saves each finished reel to Apple Photos.

## Pairs with

[charles-reel-plans](../charles-reel-plans/) and [charles-scripting-voice](../charles-scripting-voice/) before you
film, and [charles-explainers-assets](../charles-explainers-assets/), [charles-3d-explainers](../charles-3d-explainers/)
and [charles-arcade-assets](../charles-arcade-assets/) for the visuals it asks for.

## Credits

My own rules, from editing my reels. The 40/60 split for landscape footage comes from
@opusjake's reels.
