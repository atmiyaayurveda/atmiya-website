# kit

`essence.py` needs Python 3 with Pillow and NumPy (run it as `python3 -I essence.py ...`), Chrome for `shot` and `search`, ffmpeg for `frames`, and node only when X refuses `fetch`'s default token. BOX is `x0,y0,x1,y1`, as fractions of the image or as pixels. A folder given to `sheet` or `set` means its image files, so videos and `refs.json` are skipped. `python3 -I essence.py -h` has the details and the probe's calibration.

- `fetch <x-status-url | post-id | image-url>... --out DIR`: collecting the set. Saves each post's photos and videos (the quoted post's too) with maker, date and likes in `refs.json`, and a `.gitignore` that keeps other people's images out of git.
- `search "<the look's name, or what it looks like>" --out DIR [--n 40] [--min 800]`: when the set has under 12 pieces. Runs Cosmos's search signed out in headless Chrome and saves each result at full size, in the order shown, with `search.json` (source and page) and `sheet.jpg` to choose from. Nothing joins the set until you copy it into `refs/`. Pinterest shows a script no pins, so it isn't searched.
- `frames <video> --out DIR [--fps 2] [--scenes 0.3]`: when a reference is a video. Pulls stills at a steady rate, or one per cut with `--scenes`.
- `sheet <img-or-folder>... --out FILE [--cols N] [--width 2400] [--labels]`: seeing the whole set at once, to spot what repeats.
- `grid <img> --out FILE [--step 100]`: before `zoom`, `probe`, `palette` or `ink`, to read off the box you want.
- `zoom <img> BOX --scale N --out FILE`: looking at a texture or an edge pixel by pixel before you name an effect.
- `probe <img> BOX [--width 1080]`: telling halftone, dither, grain and flat apart on a patch of plain tone. Confirm its verdict at the zoom. `--width 1080` measures the grain as the critics see it, which is how ours and the originals compare.
- `edge <img> BOX [--width 1080]`: how soft the edges of type or marks are: the 10 to 90% rise across the strongest step in each row and column of the box, at the critics' width. About 0.8 px is crisp type; a glow, blur or ink spread reads as more. Compare the same kind of edge (a display letter, a line of the smallest type) on ours and on the originals.
- `palette <img> [BOX] [--k 8]`: the colours of one piece or region, with shares, in hex and OKLCH.
- `ink <img> BOX [--below V | --above V] [--rows]`: measuring type and marks: their box, cap height and line pitch as a share of the width.
- `set <img-or-folder>... [--json FILE] [--width 1080]`: finding what holds across the set: aspect, lightness, chroma, empty ground, where the detail sits, grain.
- `shot <html-file-or-url> --size WxH [--scale 2] [--wait 4000] [--digest FILE] --out FILE`: screenshotting a page, ours or a reference. `--digest` also saves a local page's design facts.
- `site <digest.json>`: reading a page's type styles, colours, radii, shadows, motion and variables from `site.js`'s JSON.
- `blind --real <img>... --ours <img>... [--weak <img>...] --out DIR --key FILE [--width 1080] [--phone 780] [--aspect auto|W:H] [--trim F] [--seed N] [--match [--match-video CRF]]`: before each critic round, and with no `--ours`, for the critic's reading of the originals alone. With `--match`, ours and the weak pieces first get the originals' size and one JPEG save, for originals that are web or reel copies; `--match-video 28` adds one pass through H.264 in 4:2:0 first, for stills from a reel. Writes lettered images of one size and aspect with no metadata, phone copies and a sheet, and keeps the key out of the critic's folder.
- `score --key FILE --rank "c a f b e d" [--called "a=hand b=templated"] --caught "b f" [--log FILE]`: after both critics answer. Checks the same-hand critic's two controls, measures quality (rank gap, and ours called generated or templated no more often than the originals) and essence (ours caught against real accused), gives PASS, FAIL, VOID or INCOMPLETE, and with `--log` says whether the round beat the best one so far.
- `reply <agent-output-file>`: an agent's final reply, read from its transcript (the output path its launch returned) once it has finished; exits 1 until then. A round waits on it in Monitor, never on a notification.
- `page <work-dir>`: turning `essence.json` into the page people read, with crops cut from the evidence boxes.
- `check <work-dir>`: before `page` and before sharing, to list every problem in `essence.json`.

`site.js` reads a live page: evaluate it in the tab with a browser tool and save the string it returns. `shot --digest` does this for local HTML files.
