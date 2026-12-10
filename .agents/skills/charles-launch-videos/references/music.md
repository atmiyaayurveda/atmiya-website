Contents: Choosing the window · The grid · Cutting to it · Length and the ending · Previews and rights

# Music

## Choosing the window

A launch film starts where the song is already at full energy: the chorus or the drop, on its first downbeat. Run
the beat tool on the whole song first:

```bash
uv run --no-project --with librosa --with matplotlib python K/tools/beats.py song.mp3 --plot sections.png
```

It prints the tempo, the fitted grid's error, the sections with their energy, and the jumps up (drops) and down
(breakdowns). The chorus is usually the loudest repeated section after the first verse; a drop is an energy jump of
1.6 times or more. If the user names a part ("from the chorus"), find it there. Look at `sections.png` to confirm.

Then list the window the film will use:

```bash
uv run --no-project --with librosa --with matplotlib python K/tools/beats.py song.mp3 --start 63.9 --length 31 --fps 60 \
  --out beats.json --cut public/song-cut.wav
```

`--start` snaps to the nearest downbeat and becomes film time zero; trust it (and the drops list) over the section
boundaries, which can fall a bar late after a riser. The listing gives every beat as bar.beat, film seconds and
frame, with how hard the kick, snare and cymbal hit and the loudness, and the strong hits between beats. A vocal
often enters a beat or two after the section's downbeat: a claim landing with it doubles its weight.

`--cut` writes the song from that downbeat to the sample, as stereo (a mono song copied to both channels at full
level), with a few seconds to spare for the ring-out, its peaks limited to -1 dB (`--ceiling`: released songs are
mastered to 0 dB, and AAC adds about 1 dB to the peaks, so an unlimited master clips on the upload's re-encode). The
film plays it from its start: `<Music src='song-cut.wav' />`.
Trimming the whole song inside Remotion instead rounds the start to a whole frame (up to 8 ms late at 60 fps), and a
mono file upmixed by the browser plays 3 dB quiet.

## The grid

The tool fits one fixed tempo to the whole song (or to `--fit-from`/`--fit-to` if it drifts) instead of trusting
beat-by-beat picks, which wobble by more than a frame. A median error under 10 ms is a clean grid; over 20 ms, fit
only the stretch you use. In the film, `const G = makeGrid(bpm, 60)` and every frame comes from `G.bar(bar, beat)`
or `G.b(beats)`. Film frame 0 is the first sample of the cut song. The tool lists frames from the tempo it
measured (123.99 BPM, say) while `G` uses the round tempo in the storyboard, so a frame can differ by one where a
beat falls on a half frame: trust `G`, which is what renders.

## Cutting to it

- Every cut on a beat; most on downbeats and on beat 3. A cut on an "and" fights the music.
- Claims *land* on a downbeat (the first word legible on the cut frame); the second line lands on the next beat.
- Inside shots, hits land on beats or eighths: a click, a tile, a tick, the end of a count, the camera's landing.
- Moves start before the beat and land on it: the beat is where they arrive, not where they begin.
- Something happens on every hard hit. `check.mjs --beats beats.json` lists the phrase downbeats and the hardest
  hits and flags those with nothing on them. Inside a claim screen, mark a hit quietly: the second line landing, or
  the accent word lighting up (`accentAt`). When every backbeat hits equally hard (a click track, a steady groove),
  it says so instead of picking some.
- A big hit after a build (the drop, the chorus downbeat) deserves the film's biggest change: the first claim, the
  name, a cut from dark to light.

## Length and the ending

Whole phrases: 8, 12 or 16 bars. At 126 BPM that is 15.24, 22.86 or 30.48 s; at 120 BPM, 16, 24 or 32 s. A film
that stops mid-phrase feels cut off however good the end card is.

End on the downbeat after the last bar so its hit sounds under the end card, then let the sound ring 1 to 1.5 s with
the `Music` fade (a second by default) while the end card holds, or end exactly on a stop if the song has one. Put
the ring in storyboard.json (`"ring": 1.5`) so `check.mjs` counts it in the length.

When the user's limit falls between two phrase lengths (they want under 20 s and the phrases give 15.2 or 22.9 s),
the limit wins: take the shorter phrase and spend the spare on the ring-out (`"limit": 20` makes check.mjs hold you
to it). If they are around, offer the longer cut as the alternative and say what it adds.

## Previews and rights

A commercial song is fine in a private cut, but never put it inside a published page, artifact or shared preview.
For previews and animatics, make a stand-in at the same tempo, `python3 K/tools/clicktrack.py --bpm 126 --bars 17`,
and say the real song will replace it. Tell the user when publishing the film needs a licence for the song.
