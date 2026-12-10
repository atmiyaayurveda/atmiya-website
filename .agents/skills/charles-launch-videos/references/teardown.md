# Studying a reference film

Learn a reference by looking at its frames, not by downloading it: play it in the browser the session has and draw
its frames onto a canvas in the page.

1. Open the page with the video and let it play for a few seconds, so the browser has the data, then pause.
2. Run `K/tools/teardown.js` in the page with the browser tool's JavaScript runner. It finds the largest playing
   video and returns its size and length.
3. An overview: `await __sheet(__every(0, <length>, 1), 6)`, one frame a second, six across. Take a screenshot and
   read it. The sheet covers the page; click it to close.
4. Close readings: `await __sheet(__every(a, b, 0.1), 6)` through each text reveal, transition and landing you want
   to learn from. Measure what you can: seconds a word, frames a move, how far a word rises.
5. If a sheet comes back black, the video hadn't loaded that far: play past that point once and run it again.

Write down, in the project's `research/notes.md`:

- Length, aspect ratio, ground, accent, the type families and their sizes as a share of the frame's height.
- The shot list with times: what is on screen and what kind of shot it is (claim, proof, macro, mechanism, number,
  range, human beat, tagline, end card).
- Every claim, word for word, only to learn its rhythm and length. Never reuse a reference's words.
- How text arrives (seconds a word, fade or rise, how long the second line trails) and how it leaves.
- The camera, shot by shot: its angle (flat, raked, rolled), its scale, how fast it moves and where it rests, and
  whether the frame on each hit is still. The lens: depth of field, fringes, flares, grain, and on which hits.
- The transitions, and what each one means in the story.
- Where the music hits and what lands there.
- The end: the tagline, the mark, the name, how long it holds.

Finish with two short lists: what to borrow (grammar, rhythm, finish) and what not to (the brand's own colours,
mascots, wallpapers, signature effects). Borrow the grammar, never the identity.
