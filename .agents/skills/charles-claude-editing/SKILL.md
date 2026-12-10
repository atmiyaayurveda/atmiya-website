---
name: charles-claude-editing
description: "Edits Charles' raw talking-head footage into a finished Instagram Reel or TikTok: cuts dead space tight without clipping a word, keeps his last clean take, adds 2-3 word captions, overlays, splits, sound effects, music and a hook title when asked. Use when he shares a talking-head .MOV or .mp4 to edit, cut, caption or \"minoify\", or asks to fix any of that in a reel already cut this way."
compatibility: "Needs ffmpeg and ffprobe, Python 3 with numpy (scipy for level_voice.py, Pillow for the check sheets and captions.py), and uv to run faster-whisper for the voice map. On a Mac, avconvert converts iPhone HDR takes and Photos receives the finished reel. Uses the claude-editing repository's tools/reelkit, formats/, assets/music and assets/sound-effects when it runs there, and works in any folder without them."
---

# Goal

* The goal of editing is to maximize viewer retention. The viewer should constantly have something new to look at, without ever feeling overwhelmed
* Keep it organic, like I made it myself on my phone. Use the real thing over a recreation of it: the actual post, footage, app or website, not a mock-up, stock image or AI version. If something looks like a template or AI slop, don't use it
* If something isn't covered here, do whatever best serves those two goals

This skill runs long. After a context summary or a restart, re-read this file and the video's own notes (its README, `cuts.json`, the edit's plan) before going on.

`<skill>` is this skill's folder. Its scripts run from the video's edit folder with the take at `../footage/raw.mov`, the layout Charles' repositories use; pass `--raw`, `--cuts` and `--work` when yours differs. The frame's numbers (safe area, caption band, slot sizes, pacing, loudness) are in `<skill>/reel-spec.json`, which the other editing skills read too.


# Principles

These decide every edit, whatever the format, including one you haven't seen before. The sections after them say how each is done. When a case isn't covered, decide it with these.

1. **The word is the clock.** Every change on screen (an asset, a step, a label, a highlight, a number) is visible within 2 frames after the start of the word that names it, and never before it. For a name of several words, that's its first word. Why: a change before its word goes unnoticed, and one after it looks like the reel catching up
2. **The reel follows what I said.** I go off script when I film. Captions, labels, cards and their timing follow my words on the take, never the script or the plan's estimate. Why: a caption or card that disagrees with my voice reads as a mistake, and a visual timed to the script lands on the wrong word
3. **A change nobody can see didn't happen.** Look at every change on a phone-size frame (about 300 px wide) in the second after its word, and name what changed. If you can't, make it bigger, make it the only thing moving, mark it (a circle, a highlight, a cursor moving it) or cut it. Why: I watch on my phone, and a change that only shows at full size costs a round
4. **Every new idea gets a new picture, and the picture explains the line.** When I move to a new item, step or idea, something new comes on screen, and it shows what the line means in the reel's own topic, with the real thing. A picture of the line's literal words fails (a calendar for a law about time, in a design reel). Why: the viewer needs re-engaging at each new idea, and a picture that explains the line keeps a viewer with no context following
5. **The payoff gets the time; everything else moves on.** The thing the viewer is waiting for (the result, the reveal, the finished page) stays up while I talk about it, still and whole, with the parts that made it still in view. Everything else follows Pacing. Why: a payoff cut short or zoomed into is the moment they came for, gone
6. **My face is the anchor.** Nothing sits on my eyes or mouth unless the whole frame behind an asset is blurred, an asset I point at appears on the side I point to, and my face is never punched in on or warped. Why: my face keeps people watching, and a covered or warped face reads as a mistake
7. **Tight to my sound and my picture, never a clipped word.** Every breath, stumble, glance and pause goes, unless I asked for that pause; the end of a word never does (Cuts). Why: dead air and a glance at my notes look sloppy, and a clipped word sounds broken
8. **The change is the wow.** One move per asset, nothing decorated on top, nothing flat, and ambient motion is a slow float. Why: added moves read as tacky and pull the eye off the change
9. **The sound tells the same story.** The music's mood follows what the reel is for, and every sound effect has something visible causing it on its frame. Why: a reel scored against its purpose, or a sound with nothing causing it, reads as a mistake
10. **A platform's native effect stays native.** When the edit uses something people know from the app itself (TikTok's green screen, its text with a background), make it the way the app makes it, flaws included, and never "improve" it: no fade, feather, vignette, gradient, soft edge or glow the app wouldn't add. Why: the native look reads as organic and made on my phone, and a polished copy reads as edited by AI


# Decide these first

```
Is it in one of my formats (a playbook in the repository's formats/)?
├── Yes → read the playbook, look at the last posted video in that format (its edit and its export), and edit in
│   that style. The playbook wins wherever it's more specific than this file, except over a "never" here: no playbook,
│   plan or older reel brings back what this file rules out (a rounded card, a push-in on a payoff, captions on my
│   face), because a format's older recipe can predate the rule
└── No → the defaults here

What does each line give the viewer? Read that kind's notes in <skill>/references/formats.md before laying anything out
├── One item of many, said fast (names, or orders of a few words) → Fast list
├── An item named like a headline, then a sentence or two on it → List with explanations
├── One change to one thing that gets better line by line → Step by step
├── Two things named, then what they make together → Setup and payoff
├── A fact, turn or reveal in a story that builds to an answer → Story explainer
├── A claim and its receipt (news, findings, a teardown) → Claim and proof
├── A thing shown working, with my take on it → Showcase
├── A question the viewer answers before I do → Quiz
├── Moments from several clips of people doing something → Multi-clip story
├── The same sentence each round with a new ending → Repeated line
└── None of these → "A format you haven't seen" in the same file. When two kinds fit, follow the one whose beat
    matches what each line gives, and borrow the other's notes where they fit

Is there a plan for it (edit/plan.json, from charles-reel-plans)?
├── Yes → start from it: its script, assets, layout per line, music and caption are the first draft. This file and
│   the format's playbook win wherever the plan disagrees, so change what they call for and tell me what changed.
│   The kind's notes in formats.md don't: they fill in what the plan leaves open
└── No → choose the layouts as you edit (Choosing the Layout)

Is it news (layoffs, announcements, someone else's findings)?
├── Yes → also follow News Videos at the bottom. It wins wherever it disagrees with the defaults
└── No, it's education/entertainment → just the defaults

Did I ask you to open on a split screen?
├── Yes → open on one (see Choosing the Layout)
└── No → open on me
```


# Run it

Walk these in order. Each step leaves a file, so a run that stops can pick up from what's on disk.

1. **Check the take.** `ffprobe -v error -select_streams v:0 -show_entries stream=color_transfer -of csv=p=0 <take>`. `arib-std-b67` is iPhone HLG HDR: convert it to SDR before anything else (`avconvert -p Preset1920x1080 -s <take> -o ../footage/raw.mov` on a Mac, ffmpeg's `zscale` and `tonemap` elsewhere). Why: cut next to my SDR takes, an HDR take looks washed out or blown out.
2. **Map my voice.** `uv run --with faster-whisper --with numpy python <skill>/scripts/voice_map.py --prompt "<the script>"` writes `work/voice_map.json`: every stretch of sound in the take, each transcribed on its own. Why: a transcript of the whole file merges my repeated takes into one or drops them.
3. **Pick the takes.** Write `cuts.json`: one phrase per line I say, in reel order, each the last clean take (General), as `{"text", "in", "out"}` from the stretches. Write each line's text as I said it, not as the script has it, and list every place I left the script in the video's README: those words are what the captions, labels and timings follow (Principles 2). Settle every doubtful word by transcribing its stretch again with no prompt, since the script prompt writes script words over breaths and mumbles, and where a caption, keyword or number hangs on it, by forced alignment of each reading against the sound.
4. **Tighten.** `python3 <skill>/scripts/tighten.py --split`, read what it proposes, then run it again with `--write`. It moves every in and out onto my sound, never past anything that could be my word, keeps breaths and clicks next to a line out of the joins (`avoid`), and cuts every pause of 0.35 s or more inside a line. Put a pause back only when I'm holding a beat looking at the lens. Listen to every line it marks LISTEN, and look for the breaths it can't see (Cuts).
5. **Cut.** `python3 <skill>/scripts/cut_take.py` writes `work/cut.mov` (ProRes, local only), `work/cut_voice.wav` and `work/cut.cuts.json`.
6. **Prove the sound.** `python3 <skill>/scripts/check_cut.py --sheet work/joins_sound.png` must end "every word whole, every join tight". Fix each FAIL the way it says, cut again, check again. Before you show me the cut, run it once more with `--hear` (under `uv run --with faster-whisper --with numpy`) and read what it heard.
7. **Prove the picture.** `python3 <skill>/scripts/check_joins.py`, then look at every row of `work/joins_picture.jpg` (Cuts).
8. **Level my voice.** `uv run --with numpy --with scipy python <skill>/scripts/level_voice.py`: gain only, every line to -16 LUFS while I speak.
9. **Map the beats.** Write `edit/beats.json`: for every line, the word that names its change and that word's start on the cut, what appears on it, and which beat is the payoff. Take the times from a forced alignment of the cut's voice (the repository's `tools/reelkit/align.py` when present), or else from a word-timed transcript of `work/cut_voice.wav`, checking each change word's start on the sound, since transcribers misplace soft first sounds. Why: every change hangs on these times (Principles 1), and a plan's estimates miss my real pace.
10. **Lay out each line** (Choosing the Layout, Image/Video Overlays, Pacing), each change on its beat.
11. **Captions and the hook** (Captions, Hook Title).
12. **Music, then sound effects** (Music, Sound Effects).
13. **Mix**: my levelled voice, the music 8-9 dB under it with no sidechain ducking, the effects at or under my voice, then one gain to -14 LUFS integrated through a look-ahead peak limiter.
14. **Export** (Export), then walk the checklist below.

When the repository has `tools/reelkit/` (Charles' claude-editing), its `reelkit.py` renders steps 10-14 (captions, hook, overlays, splits, sound effects, the encode) and `mix_reel.py` makes the mix. A fix to some lines of a reel it rendered re-renders only those lines (`--range <t0> <t1>`, from the first changed line's first frame) and swaps them in with `splice_range.py`, never the whole reel. Why: a full render took 25 minutes on a busy Mac (5 Dec). Anywhere else, ffmpeg does the rest (`overlay` with `enable='between(t,a,b)'` for each asset, `gblur` for the blurred backdrop, and the mix with `loudnorm` and `alimiter`), then `<skill>/scripts/captions.py` burns the captions and the hook over it and encodes the export.


# Before you show me a cut

* `check_cut.py` ends "every word whole, every join tight", and `--hear` heard every line's first and last word
* Every row of `check_joins.py`'s sheet: nothing kept of me relaxing, glancing at my notes or reaching for the phone, and the first frame isn't a blink
* A transcript of the export, made with no prompt, against `beats.json`: every change visible within 2 frames after its word starts, none before it
* Phone-size frames of the whole export (about 300 px wide, one every 0.5 s or closer) and a full-size frame after every change: each change named at a glance, nothing cut off, nothing flat, no frame that jumps, flashes black or loads half-drawn
* The payoff still and whole while I talk about it, with the parts that made it in view
* Green screen: my matte's edge as it comes, no fade, feather, vignette or darkening anywhere; nothing the viewer needs hidden behind me; where my take is shrunk, its sides end in a straight edge
* Every caption checked against what I said: names, numbers, the comment keyword (caps, quotes, yellow), blocked words censored. Labels and cards say what I said, not the script
* No caption under the platform's header, the username and caption zone, or the button column. A graphic or overlay that overflows into them still has a good chunk of itself (half or more) in the safe area, with the part that carries its point in that half, and the graphic the moment is about sits where General's Safe area puts it (centred over the blur, below the header above me). And no caption over my face unless it's blurred
* Something new on screen every 2-3 s, and nothing still for more than 3 s unless I'm reading it out or it's the payoff
* The reel has sound effects, and every one lands on the frame its event happens
* No credit on screen; the sign-off and each next-item intro on my face; the export ends on my last word's tail, with nothing muted or frozen after it
* The mix: my voice at -16 LUFS while I speak, the music 8-9 dB under it, -14 LUFS integrated
* The export's size, codec and bitrate (Export)
* A reel with a comment ask has its cut without it too (Export): it ends on my last other line, whole, with no frame or caption of the ask, and the music ends cleanly


# General

* Cut any dead space that exists in the video. Stumbles, false starts and the moments after I finish a line all count (see Cuts)
* When I say a line more than once, keep the last take I get through without a stumble or a mixed-up word, and cut the takes before it. I redo a line when I mess it up, so the last clean take is the one I meant
* Safe area (1080x1920): the platform's header covers the top 200 px, the username, caption and audio sit below y 1500, and the like, comment and share buttons run down the right side, right of x 940 from y 840 down
   * Keep text at least 60 px inside both sides, and left of x 940 below y 840. Captions never go in those areas
   * Graphics and basic overlays (a card, a poster, a screenshot, a clip) can overflow into them, as long as a good chunk of the graphic (half of it or more) is still in the safe area. So make a graphic big enough to read instead of shrinking it to fit, and keep the part that carries its point in the safe part. Why: "make some of the assets bigger ... can go into unsafe area"; a graphic shrunk to fit is too small to read on a phone. A reviewer who flags a graphic with half or more inside is wrong here
   * Except the graphic the moment is about (the reel's main visual, like a poster built step by step or a transformation, or its wow): it goes where the eye already is. Over the blur, its middle sits at y 960, the screen's centre; if its bottom comes within 40 px of the captions, move them down, as far as centre y 1450, and a graphic still too tall sits as low as they allow. Above my head, its top sits at y 200 or lower, out of the header: move it down first, until it's 35 px above the captions or my eyes, then shrink it by a tenth at most, and let whatever still overflows stay. Why: a graphic high on the screen makes the eyes climb, which is uncomfortable, so people scroll sooner and the graphic looks less impressive than it is; reels that hold it near the centre do better ("If the photo is too high and away from the viewer's natural point of view where their eyes land, then that distracts from the wow moment", 9 Dec). Only graphics that replace each other in quick succession while my face sits high, leaving little room above it, can stay high and overflow, as above
   * Don't cut off or shift videos and pictures in a weird way because of those areas either: footage and images can still run into them
* No gimmicks: no pop-ins, rounded corners (except for the hook title), black-background splits, emoji tiles, glow rims, lens ripples, card bounces, sparkly shimmers, glitch effects, or fake app chrome laid over the reel (a story progress bar, a loading strip). The change itself is the wow, so nothing gets decorated on top of it
* Nothing flat: a backdrop, panel or field the edit draws gets a texture or a blur of something real that still shows at phone size, never a plain fill. Why: a flat field reads as corporate and unfinished
* Anything that moves while nothing is changing (a mascot, a floating card) moves as a slow, smooth rise and fall. No bounce, hop, wiggle or shake: they read as tacky
* My framing is usually close, with my face filling the middle of the frame. In that case never zoom or punch in on my face. Only add slow zooms between cuts when my face is smaller than the middle third of the frame. Cover jump cuts with B-roll instead
* Never stretch my footage to fill a frame: run it as filmed, or zoom it evenly by at most 6% and shift it. Why: a warped face looks wrong at once
* When I sit higher, lower or further back than the plan's layout assumed, move me (that even zoom and shift), or move the layout's captions and cards with my chin, before you shrink an asset. Measure my eyes and chin on the cut, not on the plan's stand-in
* Never isolate or denoise my voice. It struggles to do that well, and it makes my voice sound processed. Level it with gain only (level_voice.py)
* Only speed me up when I ask or the format's playbook says so (1.05x to 1.2x so far, most often 1.1x). Speed up my take alone, pitch kept, and cut it again from the sped-up take, so the checks prove the joins at that speed; the assets, music and effects run at normal speed. Why: a speed-up shortens every join, and a fade that passed at 1x can end inside the next word
* Keep B-roll or a visual I've already approved. Don't remake it to fit a later change: keep it, or ask. Where my words changed what it says, re-render only its words from its own source. Re-timing it to my words isn't a remake: its look stays and its moments move onto my words
* If I give you a reference reel, copy its structure, pacing and B-roll, but never its caption style. Captions always follow this file
* A note I give on one reel holds for its siblings, the reels of the same format or batch: apply it to each one it fits, and say where. Why: I review them together, and having to ask twice costs a round


# Cuts

* Read a take's sound on the file's own timeline. My phone's takes have holes in their audio timestamps, so decoding closes them and the decoded clock runs up to a second behind the picture. Every script here reads through `timeline_audio.py`; planning cuts on the decoded clock once cut the ends off "poli-" and "touch"
* Cut the sound only in the silence between phrases, never inside one, and never set an in or out by eye or from a transcript's word times. Transcribers end words early on a final "s", "t" or "sh". tighten.py sets them from the sound and check_cut.py proves them
* Cut on the picture as well as the sound. The moment I finish a line I start to relax (ex: looking down at my script, dropping a hand, reaching to stop the recording), and even 0.3 s of that makes a cut look sloppy
* End each clip within 1 frame at 30 fps (0.03 s) of my voice stopping, with the whole last word kept, trailing "s" or "t" included
* If I start to relax before then, end on the frame before it starts. If it starts before the word is over, cut the picture there and start the next clip's picture that many frames early, so the rest of the word plays over it (an L-cut, `"lcut"` in cuts.json, up to 4 frames). If it starts any earlier, or during the reel's last word (there's no next clip for it to play over), use an earlier clean take of the line or cover it with B-roll. Never clip a word to hide a movement
* Never a J-cut (holding frames of me after my sound, or starting my picture late): held frames read as me pausing. When my hand swings into the frame at a line's edge, paint it out of those frames instead
* Never keep a frame of me glancing at my notes: end the clip before the glance, or cover it. In a list of bare names (each item said with nothing explaining it after), leave a short beat after each item while I'm still on the lens: cut 1 frame after the later of two moments, my voice ending (measured from the sound, since transcribers end words early) and the item's example going still, which is about 0.1 s after my word. Hold longer only while the example is still moving; a parked pointer drifting a few px isn't motion. Where a line explains its item, it gets no beat: the join keeps the 0.07 s below. Why: "The 0.27 gap is mostly for lists where I'm not doing an explanation afterwards", then (5 Dec) "make the deadspace just slightly shorter (especially if there's nothing else happening in the animation). Make it snappy. Only if the animation is inherantly longer does it make sense to add a bit more time after I say each point". I glance at my notes 0.2-0.6 s after an item, so the beat ends before the glance starts, even when that makes it shorter. It's the one join allowed more than 0.07 s, so check_cut.py flags it; say so when you show me
* Start each clip 1 frame before I speak. If I'm still settling into place there, use an earlier clean take of the line or cover those frames with B-roll
* So a join keeps at most 0.07 s of silence, measured from my sound, with no breaths, clicks or lip smacks: a breath or a pause before my first word shows me getting ready. A beat I hold, a pause between two sentences, a pause over 0.2 s inside a line and a wait for a title to land are dead space too: cut them. Keep a pause only where I ask for one, or where a format times my lines to a song (its card says where the hold sits). Why: "Cuts need to be A LOT faster ... Just make sure not to cut the actual words I'm saying"
* A word I end softly (a quiet "s", "z" or "n" trailing through a smile) counts as sound on the meter but plays as a pause. Trim its tail toward my usual ending for that sound, measured on my other words in the same take, with a 10-15 ms fade and the picture cut on the same frame; never time-stretch me. Stop at the shortest tail where the word is still whole when heard alone and to the forced aligner: Whisper on the whole line fills a clipped word back in from context, so it can't judge a trim
* My delivery is breathy, and breaths hide where the tools don't look: merged into a line's stretch of sound, at a line's start where the transcriber put my first word on the breath, and between two sentences inside one line. Read every line's start, and every pause inside a line, on the sound: a breath is a broadband hiss with no harmonics. One at a line's start goes into `avoid` with the in moved onto my word. A line with a breath between two sentences becomes two phrases, the breath in `avoid`, and that join keeps the same 0.1 s. Why: check_cut.py only counts a breath at a join, so one inside a line passes it
* The reel's last clip can run up to 0.15 s after my last word, as long as I haven't started to relax, and the export ends there, on my last word's tail: no footage past the cut, no frozen or muted frames, the music ending with it. Prove it on the export: its duration against my last word's end, and its last second's frames. Why: "I start mouthing some words without audio": footage past my last word shows me talking with no sound
* These limits are tight enough to clip a word, which is what check_cut.py is for. It reads every band against my own line, because a final "s", "t" or "f" is quiet below 3 kHz and a broadband loudness test calls it silence. Never lay room tone over the end of a word: start it after my word has died away. check_cut.py's CLIPPED TAIL fails a word still hissing where a line's sound stops; fix it by moving the out or the room tone later. Why: "you cut off the word 'features'" (5 Dec): room tone had covered its last "s" as if it were a breath
* Before you show me a cut, look at the frames on both sides of every join and the reel's last frames (check_joins.py draws them). Redo any join where I visibly start to relax, and never open the reel on a blink: hold the first open-eyed frame over those frames, the sound untouched


# Hook Title (the text caption at the top)

* No hook title unless I explicitly ask for one
* When I do: Helvetica Neue Bold near the top of the video, black text on a white background with rounded borders, inside the 60 px side margins and below the platform's header. Make it look like TikTok's native text with a background: each line is wrapped individually, so the background bends where a shorter line meets a longer one (reelkit's `make_hook`, or `captions.py --hook`)
* Its size: 72 px when a list sits on screen under it, so the two don't compete. With no list under it, a step bigger and bolder: 80 px (`captions.py --hook-size 80`, or reelkit's `hook_size` with the lines given), and a title the plan or playbook sets in Medium (a list format's 56 px) becomes Bold at 62 px. It stays native: the same font and the style it already has (a hook's white boxes; a list format's title keeps its own outlined white), with nothing added, no shadow, gradient or heavier face. Why: "make the text hook slightly bigger and bolder (if I don't have a list beneath them). But keep the native "I edited this on tiktok/ig" kind of feel"
* Where two lines meet, their backgrounds join into one shape. Only the outside corners are rounded, never a corner poking into the join: that reads as boxes that didn't merge
* Two lines max. Three is fine when the hook won't fit in two at full size, or when a CAPS word gets its own line
* Usually keep it up for 3-5 s (my first sentence). It can stay longer as long as there's no overlay or B-roll that should replace it


# Captions

* Helvetica Neue Bold, 66 px, white with a 3 px black outline and a soft shadow. Sentence case, apart from the comment keyword (below) and names, which keep their own styling (ICONS, iPhone, teenage engineering). Amounts and numbers are figures, however I say them ($70 for "seventy bucks", 16x16)
* Centred at y 1380, inside the caption band (y 1320-1500). If an asset sits there, move the captions above or below it, never over it. While a split screen is up, they go on the seam. In green screen (Choosing the Layout), they sit above my head, clear of my hair at its highest in the take
* Never over my face unless everything behind them is blurred. When an asset pushes them up, just under my chin is as high as they go: their top under my chin at its lowest in the take. Placed right under my mouth, they still sat on my chin, and the previews kept showing them on my mouth
* Never on text inside the picture behind them (a page's headline, a document's lines). Over a run of pictures, find one height that's clear on all of them and keep it, rather than jumping between heights
* 2-3 words each line
* No animations/transitions
* Go over the captions yourself to make sure the ones coming back from a transcription service are accurate to the context of what I'm saying. Sometimes transcription services suffer with names too, so fix those
* Captions are my words as I said them, not the script's, with a small word I swallowed put back when the sentence needs it ("But it wasn't originally", where I said "But wasn't originally")
* Censor any words that TikTok may block the video for, in the captions and the hook (ex: say s*****e instead of suicide)
* Caption the comment keyword (the word I ask viewers to comment) in caps, inside quotes, with the word and its quotes in yellow (#FFD60A) and the usual black outline: Comment “SCREENSHOTS”. It's the one word viewers have to type, so it shouldn't blend in with the words around it. In the hook, write it in caps and quotes in the hook's own black (reelkit's `keywords`, or `captions.py --keyword`)
* Words on screen that aren't captions (a label, a tab, a chip, a subtitle) are clear to someone who's never heard the term, fit on one line, and add something my words don't: why it matters, where to use it, or what happens otherwise. Never a definition of what I just said. A chip names what the viewer sees (a brush moving is a "Brush stroke", not "Motion blur"), and never the library or tool behind it
* No credit on screen: never "IB", "via", "by @…" or a source line on a page, card, chip or overlay. Credits go in the caption. Why: "remove the IB in the motion blur overlay (never show that)"


# Image/Video Overlays

* Use these by default unless I explicitly ask not to
* Make sure every asset is relevant to the video. Don't add assets for the sake of adding assets. Loosely related photos/videos are okay in education/entertainment
* Placement, for overlays that don't take over the whole screen with a blurred background:
   * Where my face sits decides it. If my face is closer to the top, put them below my face and move the captions lower with them. If it's closer to the bottom, put them above my eyes
   * When I point at where something appears, it goes on the side I point to (up, left or right), and when I point up across a row, it's one row in the order I point. Read my pointing off the take for every line that has it. Then centre it on that side: my hand sets the side, not the exact spot
   * Never cover my eyes or the captions
   * They can overflow the safe area (General): long screenshots can run off the bottom as long as the highlighted lines stay above y 1500, and so can a card that the captions push down under my chin, or any graphic that reads better bigger. The captions that go with it stay inside
* Centre an asset on its axis (a poster, a pair, a row) by measuring it, not by eye. A few pixels off reads as a mistake
* When assets overlap, none covers what another is there to show (a face, the product, the words)
* Don't blur anything more than it needs, and show assets whole. Don't crop one so part of it gets cut off (ex: the side of a phone screen)
* Never leave black bars around an asset. If it doesn't fill its space (ex: a web page with side margins, a screenshot on a black background), fill the edges with a blur of that same page or asset, or something else related. It's more aesthetic
* Show a capture in the frame people know it from, at its real shape: a real site's landing page or clip in a desktop browser window at 16:9 (a laptop's screen), a portrait page recording in a phone browser's frame, an app in a phone. The browser top is the real kind: the site's favicon and name on its tab, the only one (never a made-up tab such as "Moodboard" or "localhost:3000"), a new-tab plus, window controls and a slim address bar with its real domain, tab titles at least 20 px tall, square outer corners, nothing glossy (the repository's browser-frame script when it has one). A page we made, or a template shown as if it were its own site, goes in bare, with no window, tab or domain. An app may be a web mock of its screen in a phone frame when that's easier than a simulator. Why: a bare clip of a page reads as a random pasted-on photo ("please show fake browser tabs at the top of these landing pages so it looks like it's on a browser"); a window says the site is real ("Remove the mood board and localhost:3000 fake tabs", "If the website don't exist/we created it, remove the browser layout around it ... I don't want a viewer to see it and think it's a real website", 5 Dec)
* A demo of an interaction or effect moves, visibly at phone size, the whole time it's on screen: the site's own video or a recording of it in use, never a still page or a card that barely moves. Why: "barely anything moved on screen. make sure it's actually in motion" (5 Dec)
* You can also place me in front of an image, with an AI cutout of my body in the foreground covering part of it. It adds depth. Only do it when nothing relevant gets covered
* Size images like Instagram stickers rather than full-width slides, so I stay on screen. Tweets, screen recordings and code are the exception, they need to be big enough to read, and so is anything whose detail is the point (a demo, an effect, a before/after): as big as it needs to read on a phone
* If given assets, crop/highlight/adjust them to keep only the relevant parts. Feel free to chop them up to make them more engaging
* Use the best copy of an asset you can find: the highest resolution, with clean contrast. Text the viewer should read (a repo, a post) is cropped until it reads on a phone, or the asset is replaced
* If you're finding assets yourself via the web:
   * No stock images. Prioritize images that feel like they were taken by a regular person on their iPhone. Obviously there are exceptions like logos, etc
   * Anchor on pop culture and trends that the viewer would recognize. We want to invoke a familiarity bias
   * Don't create AI generated photographs unless I explicitly ask, because they create an uncanny feeling. Animations and graphics are fine
   * Screenshots of tweets and other social media are great
   * Make sure it's accurate to what I'm talking about (ex: the current Mac mini, not an older model)
* Web pages: dark mode, starting at the visual part, not the intro text. Keep the content inside the 60 px side margins. Light mode pages w/ text running into the screen edge look ugly
* A screen recording of a tutorial is motion design over real captures of the UI: one continuous camera move, typing rebuilt so it reads, a cursor with rings on its clicks, menus opened from what was tapped. A raw low-frame-rate capture looks broken on a phone
* Record every page or app demo frame-stepped at 60 fps: the page's clock (its animations, video and timers) advanced exactly 1/60 s per captured frame, never a real-time screen grab. Prove it: log the page's clock at each capture (every step 1/60 s, none repeated or skipped) and check the file's frame count is its length x 60. Why: "The screen recording is also really laggy"; a real-time grab repeats and drops frames whenever the page is slow to draw. An effect its site already publishes as a video is that video, downloaded, never a recording of our own copy
* A flashed example clip (a generated video, a demo) opens on its peak, the impact or the leap, never the run-up. Generated clips climax late, so play the slice that holds the peak, at 1x-2x
* A mini gameplay clip (Subway Surfers style) sits small in open background at my face's height, beside the list, never under the captions. Check every frame against my face, and shrink it rather than move it from line to line
* For big claims, show the source (official release, headline) with the words I'm saying highlighted
* Make your own motion graphics and recordings instead of using templates. When I explain a concept, build a visual for it (text, diagrams, graphs, beautiful animations). This is especially potent in educational videos
* When I explain a term, a fix, a technique, a number or a mechanism, ask charles-explainers-assets for the visual at the slot's size, with its text area, my word times and the change words. Place what it returns, and put clicks on its cues. Without that skill, build the visual yourself to the same brief: the real thing changing on my word, readable in the seconds it's up
* If a line says what something does or how it looks ("the edges bend like a lens"), the visual shows exactly that, at phone size. Build it so the line is true, or tell me it can't be
* A before and after that don't differ at a glance on a phone get the change marked (a circle, a highlight, a cursor moving it), or tell me the before needs to be worse in the same way
* When I say a number that's on screen, it cuts in on the frame I start saying it, read from the sound (number words are where aligners slip). No count-up unless the plan has one, and a count that rolls changes each digit only when that digit changes
* When you show a list or sequence as a row of pictures, don't use icons. Use organic-looking images you find online, cropped into squares/rectangles
* Graphs and charts are okay. Screenshots of real ones from other sources are great. If you make one yourself, it has to look professional and clean, and be accurate and detailed, w/ well timed animations. A sloppy one comes across as AI slop
* If I read out a list, put it up as an overlay with blur, each item revealed as I say it (plain caption-style text, not a screenshot). If I read it slowly (more than ~4 s between items), take the overlay down between items and bring it back for the next one, so it stays engaging


# Pacing

* The reel should feel brisk. While I'm talking, something on screen changes or moves every 2-3 s (a new asset, a cut, a move inside an asset, a highlight moving to the next line), and it never goes more than ~4 s without something new. Captions changing don't count
* Brisk isn't frantic. One new thing at a time, landing on the word it belongs to, with at least ~0.5 s between changes, except a run of quick cuts (below). A viewer who can't tell what they're looking at swipes away as fast as a bored one. When I name things closer together than that ("YouTube, Google Maps, Wikipedia"), they're a run of quick cuts, each on its own word
* Anything back to back (images, tweets, clips) is a hard cut with no gap in between. Even a brief stutter isn't back to back
* How long an asset stays up depends on what the viewer gets from it:

```
What does the viewer get from this asset?
├── Words I'm reading out (a tweet, a quote, code) → as long as I'm reading them, with a highlight moving on the words
├── The payoff they're watching for (a demo, a before/after, the result) → as long as I'm talking about it, held
│   still and whole, with the parts that made it still in view. It stays up until the next line's first change lands,
│   never cut away on my last word
├── Proof that something exists or is big (a long list, a page of docs, a pile of examples) → 1-2 s, with a fast scroll or pan
│   across it so it reads as "there's a lot here". The reel never waits for anyone to read or screenshot it: whoever wants
│   it pauses. Put the full thing in the caption or the comment ask
├── Many things of one kind, where how many is the point (ten sites, twenty logos) → a run of quick cuts, 0.3-0.5 s each,
│   in time with my words or the beat
└── Anything else → 1.5-3 s, then a hard cut to the next thing
```

* My face is what keeps people watching, so a layout that takes it away (an overlay with blur, a new screen) has to earn the time:
   * Cut back to me within ~2 s, unless it's words I'm reading out or the payoff itself
   * The sign-off and every line that introduces the next item ("Next up", "This one", "And last") are on my face, unblurred: the last item's demo, its blurred backdrop or a still of it comes off as that line starts, and the next item comes in on its name. A payoff gets at most ~1 s of silence after I finish talking about it. Why: "When I say "Next up", etc ... cut to my face. Don't linger on the product demo bg motion blur", and "When I say happy designing, it should be my face too (not the blurred overlay)"
   * Never hold text over my face that isn't interesting to read. A long list gets 1-2 s with a scroll, or goes in a regular overlay that leaves my face on screen, zoomed in to the 3-6 lines that matter
   * A regular overlay that leaves my face on screen follows the tree above
* Keep most stills moving. A still that sits dead for 2-3 s is where people swipe, and a move gives the eye somewhere to go:
   * A slow push-in, 5-10% over the asset's time, toward what the line is about
   * A pan across anything wider or taller than its slot (a canvas, a grid, a long page), ending on the part I'm naming
   * From the whole thing to the detail I name (the whole window, then the images pasted into it)
   * A busy asset cut into 2-4 crops instead of one long hold: four pages as four 0.6 s cuts, not a 2x2 grid for 2.4 s
* Each asset gets one move with one destination, eased in and out. A push-in stays under ~15%, or it turns into a gimmick; a move from the whole to a detail can go further, because it lands on something
* Leave these still: words I'm reading out, since moving text is harder to read, anything up for under ~1 s, anything the viewer needs whole (ex: a full web page), since a push-in ruins its framing, and the payoff (a finished poster, the final page), since a zoom crops the thing they waited for


# Choosing the Layout

* Every asset goes on screen one of six ways. Pick by what the asset is and what the moment is going for:
   * Regular overlay, no blur: images I just want on screen, which is most of them. Sticker-sized, above or below my face (see Image/Video Overlays)
   * Overlay with blur: an image that takes up a lot of space and has to be seen whole, or a list I'm reading out (each item revealed as I say it). Blur everything behind it, me and any title, list or hook on screen, so only it and the captions stay sharp, and centre it on the screen, its middle at y 960 (General, Safe area). It takes my face off screen, so it follows the limits in Pacing. An overlay without the blur stays off my face
   * Split screen 50/50: another video that's taller (ex: footage from somewhere else, a phone screen recording). It gets half the frame (1080x960) and my face gets the other half, at the top or bottom
   * Split screen 40/60: another video that's landscape (ex: a desktop screen recording, a 16:9 clip). It gets the top 40% at full width (1080x768) and my face gets the bottom 60%
   * A new screen: B-roll or a new vertical video we generate that should be completely immersive. It takes the whole frame (1080x1920) and cuts away from me
   * Green screen: TikTok's own green screen effect, the way the app makes it (Principles 10). The background is removed and I'm put in front of the content, which fills the whole frame. My take can fill the screen, its edges the screen's edges, or sit smaller, the way the app lets you pinch yourself down: shrink and move me whenever I'd cover something the viewer needs to see. Shrunk, my arms and shoulders end in the take's straight edge, which viewers expect from the app, so leave that edge too. Why: "I don't need to fill the entire frame ... it's fine to shrink me down, even if the sides of my arms are cut off ... it's an expected effect". Either way a limb that leaves the take just leaves it. My eyes and mouth stay above y 1500 and clear of the button column; the captions go above my head. Use it when I ask to green screen myself, or when the format puts me over the content. Cut me out with a matting model, never a quick person mask (it leaves a fringe of the room on my hair), and check every cut-out frame against the cut's own. Then leave the matte's edge as it comes: no fade, feather, vignette, gradient, soft edge or darkening on my sides or anywhere behind me, even where a hand or shoulder ends in a hard line or drops out. Why: that's the organic look of the real effect, and smoothing it makes it look edited by AI. A reviewer who calls the hard edge a flaw is wrong here
* In a split, fill the video's panel with real footage, never a black panel with a card in it
* Only make the whole video a split screen when I ask
* Add a transition into and out of a split (ex: a push)
* When I ask you to open on a split (ex: me reading a Reddit post, a video demo showing something cool, tech news with a demo), put my first sentence on the seam as hook text, then the 2-3 word captions on the seam while the split is up
* Motion graphics from charles-arcade-assets, teaching visuals from charles-explainers-assets and 3D cutaways from charles-3d-explainers fit any of these. Pick the layout and slot first, then ask that skill for the asset at that size, with the area its text has to stay inside, and place what it renders. The slot sizes they render to are in reel-spec.json, with the 1280x630 card above my face and the 1280x1550 tall card. Without the skill, build the asset yourself at that size and inside that text area


# Music

* Pick the mood folder that fits the video (chill, emotional storytelling, funny, motivational, suspenseful, upbeat, wholesome) from the repository's `assets/music/` when it has one. Without it, ask me for a track or a folder: never pick a song from memory, because its licence and mood are unknown
* The mood follows what the reel is for, not how light its topic is: an educational reel never gets the funny folder
* Of the tracks that fit, prefer the ones I've used least: the same song on reel after reel makes them blur together
* Exposés and serious news always get suspenseful (conspiracy/suspense-building)
* Move the music around to fit the video better. It doesn't need to begin from the start, so skip quiet intros
* Keep the music 8-9 dB under my voice while I'm talking, with no sidechain ducking. My pauses are too short to duck in and out of, and ducking it harder makes my voice sound isolated
* End it with the reel: on a beat or the song's own stop, or faded over about a second, never chopped


# Sound Effects

* Every edit gets them: a reel with none is unfinished. Put them on its biggest visible changes, and only on something you can see happen on that frame: a camera shutter when a screenshot appears, a pointer click on a highlight or tap, a soft pop as a card lands, a soft whoosh on a big transition. A sound with nothing visible causing it reads as a mistake. Premium and clean, never tacky: soft, short and mid-range, with a high shimmer used rarely. Why: "Continue to add high craft/non tacky sfx to these videos. I feel like we kind of stopped doing that. I like the sfx"
* Take them from the repository's UI kit first, `assets/sound-effects/ui/` (whooshes, a swoosh, a click, a tap, a pop, a tick, a riser, a shimmer, a shutter, each with its hit time in its README), then the clean ones in `assets/sound-effects/` (ding, discord ping, apple pay, metallic riser). Without the repository, use free sources whose licence allows it
* Check that each sound's hit lands on its frame. A sound file that opens with silence lands late by that much: trim the silence, or place the file by its hit, not its start
* Meme sounds from my folder (ex: vine boom, Cinema Sins dun) at most once per video, and only on a punchline
* No more than ~6 per minute: more gets annoying
* Keep them at or under my voice level


# Fixing a Word

* When I misspeak one word and there's no clean take, a clone of my voice can say that one word (ElevenLabs, my voice). One word fits in: a long phrase, sped up to fit, sounds generated. For more than a word, keep my take and correct the caption with an asterisk
* Only swap a word when what I said breaks the reel's logic or a fact (a number the maths on screen depends on). A number a point off, or a word that only differs from the script, stays as I said it. Keep the unswapped mix too, and tell me, so I can choose
* When I record a pickup myself (audio only, from a voice memo), splice in the whole phrase, not single words, with my lips hidden under an overlay, and paste it raw: loudness matched only, no stretching, pitch shifting or EQ. Check the read sounds as lively as the take around it first
* A line that's voice-over keeps me on screen: a blurred replay of me, or a B-roll card over my face


# Export

* Every reel and every render is 1080x1920, even with small text on screen (a UI demo, a website, code, a tweet). Why: "we don't need to render on 4k. All renders can be 1080p—that's fine" (5 Dec 2026). It reversed the 2160x3840 rule for small text: a 4K render took 15-25 minutes and set a batch's pace. Keep small text readable by zooming or cropping to what I'm talking about, not by resolution (the old rule's soft text was ~10 px UI text at 1080 wide)
* Capture screens at 2x and scale them down once, at the export. Never shrink a capture and let it get scaled back up
* Every position in this file is on the 1080x1920 grid
* H.264, CRF 16, AAC 256k. Less smears fine text and grain
* On a Mac, save every finished reel to my Apple Photos. I post from my phone, so that's where I check it. Replace an old version rather than leaving both. Elsewhere, put the export where I asked and say where it is
* When the reel ends on a comment ask ("Comment “SITES” and I'll send you all ten"), export a second cut without it, for TikTok, YouTube and Facebook: `exports/<name>-v<N>-no-cta.mp4` beside `exports/<name>-v<N>.mp4`. Why: the ask only works where a DM automation answers it, which for me is Instagram. Everywhere else it promises a DM that never comes
   * The ask starts at the last silence before it: when I run another clause into it with no gap to cut on ("This is not sponsored, but comment ..."), that clause goes with it
   * Cut the edit again without the ask's phrase and render it, rather than trimming the export: the reel then ends the way Cuts says (within 0.15 s of my last word, before I relax), any "Comment" caption, keyword or graphic goes with the line, and the music ends well, on a beat or its own stop, or faded over about a second, never chopped. When the edit can't be rendered again, cut the export itself: in the gap between my last word and "Comment" (judge a final "s" or "t" by its hiss, not by loudness below 3 kHz), on the frame before the picture cuts to the ask, with the sound faded over the last two frames. The repository's `tools/reelkit/no_cta.py` does this when it's there
   * Everything before the ask stays frame for frame the same, so both cuts are one reel
   * Write the caption without the ask's line to `edit/caption-no-cta.txt`, beside `edit/caption.txt`. Every other line stays word for word, apart from a credit's @ (below)
   * Only the Instagram cut goes to Photos. A reel with no comment ask has one cut and one caption, unless a credit's @ changes between platforms: then `edit/caption-no-cta.txt` is the same caption with that change
* When I leave the ask out of my take, the reel has none, even when the plan had one: no ask card, no keyword line in the caption, and it ends on the last item's beat with no held stare. Why: "I purposely left out the cta. Just end after checkbox check and cut immediately (no awkward paused stare)"
* In every caption, a credit keeps its @ only where that handle exists on the platform the caption goes to; anywhere else it's the person's name. `edit/caption-no-cta.txt` goes to TikTok, YouTube and Facebook alike, so an @ stays in it only when the handle is on all three. Why: an @ that isn't on the platform reads as an account there


# News Videos

* If I ask for a hook title, put the key words in CAPS, in larger text than usual (ex: "Samsung EXPOSED to be SPYING on users", or "Microsoft offers voluntary / TERMINATION / to 60,000 amid AI adoption")
* Mostly screenshots of the posts I send you, big (840 px wide) and held while I talk about them
* Yellow highlight on the words I'm saying, moving as I talk. It has to sit exactly on whole words
* No loosely related photos/videos
