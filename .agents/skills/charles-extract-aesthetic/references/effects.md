# Naming effects

**Contents:** The vocabulary · Showing an effect · Confusable groups · Reading probe

## The vocabulary

`<kit>/vocab.json` holds 55 effects, each with a definition that names a real example and a test you can run at zoom.
Read it once before tagging, and tag with its keys. An effect it lacks goes in `essence.json` → `terms` with the
same three parts. Why: one word for one thing across every piece is what lets the set be counted ("film grain on 12
of 20"), and the page explains each key from the same file.

## Showing an effect

- Crop where the effect is plainest, at the scale that shows it: 6x to 8x for grain, dither and screens, 3x to 4x
  for ink, paper and misregistration, 2x for type spacing, and the whole piece for grades, blurs and composites.
- `seen` describes what the eye sees in the crop ("the dots sit on a 45° grid and only their size changes"). It never
  just repeats the name. Why: the sentence is the proof, and it's what teaches someone to spot the effect again.
- `checked` lists the near misses you ruled out, with the evidence. A page that says "halftone: none, the speckle has
  no grid at 6x" teaches as much as one that names an effect.

## Confusable groups

Decide inside a group by the test in the second column, never by the overall impression.

| Group | Tell them apart by |
| --- | --- |
| **Dots and specks:** halftone, screentone, stipple, film-grain, dither, photocopy, threshold, risograph | A grid (halftone or screentone; screentone's dots are all one size) or none. Without a grid, count the tones: two or three is dither or threshold (threshold has no pattern at all); smooth tone under the speck is film grain; crushed solid blacks with toner speck are photocopy; dots that follow the form are stipple; mottled spot ink, one or two inks, is risograph |
| **One picture, few inks:** monotone, duotone, colour-grade, selective-colour, posterize, overprint | Sample a shadow and a highlight. One hue throughout is monotone; two different hues for darks and lights is duotone; a lean shared by every tone, whites included, is a grade; one object in colour is selective colour; steps where a blend should be is posterize; an ink crossing the picture with the darks showing through is overprint |
| **Soft:** lens-blur, motion-blur, bloom, scrim, grainy-gradient | A direction to the smear is motion blur; none is lens blur; light leaking over the dark next to it is bloom; a lighter or darker block the picture shows through is a scrim |
| **Parts joined:** photomontage, collage, cut-out, double-exposure, breaking-the-frame | Light, grain or scale that disagree between photographs is photomontage; torn or cut paper edges is collage; a clean silhouette with no ground of its own is a cut-out; one picture inside another's shape is double exposure |
| **Drawn tone:** line-engraving, woodblock-line, cel-shading, chromolithograph, painterly | Lines building tone is engraving; a keyline with flat fills is woodblock; hard-edged shadow shapes is cel shading; soft colour over a fine drawn line is chromolithograph; strokes with a direction is painterly |
| **Print surface:** ink-texture, paper-texture, distressed, foxing, misregistration | Mottle inside the ink is ink texture; mottle on bare paper is paper texture; damage that crosses ink and paper both is distressed; warm brown spots is foxing; slivers of paper or overlap along a colour's edge is misregistration |
| **Screen artefacts:** pixelation, scanlines, rgb-split, band-slice, tile-displacement | Squares is pixelation; even horizontal lines is scanlines; red and cyan on opposite sides of an edge is RGB split; strips that slide is band slice; squares that jump or swap is tile displacement |

A generated picture often carries artefacts that look like effects: stair-stepped edges from upscaling, crunchy
texture from sharpening, a typo in its small print. Tag them in `notes`, never as effects. Why: copying an artefact
as a style rule bakes the source's mistake into every new piece.

## Reading probe

`E probe <img> BOX` prints a verdict line and the numbers behind it. Probe a box of plain tone, 32 to 1024 px across,
away from edges and type, and use the verdict only after you've looked at the zoom yourself. `E -h` has the full
calibration.

- **patchy** comes first: under 0.35, the box is even texture and the other numbers describe it. Above 0.4, it holds
  edges, type or picture detail, so move the box to flatter tone.
- **The peak ratio** is the strongest repeating frequency over the median of its own ring. Random texture (grain,
  noise) stays under 5. A screen in a file made at its own size scores in the hundreds or more, and one on a real
  poster that was downscaled and recompressed scored 18 to 45. **+90°** is the same ratio a quarter turn round: a
  dot screen has both peaks, and lines (engraving, scanlines) have one. JPEG's block peaks are already skipped.
- **noise σ** is the fine texture's strength: under 1.5 is flat, film grain on a photograph is 4 to 15, and 1-bit
  dither or threshold art is 60 or more.
- **clumping r** is how much each speck spreads into its neighbours: near 0 is per-pixel digital noise, 0.4 to 0.7
  is clumped film grain or toner, and below −0.3 is the checkerboard of ordered dither.
- **levels** (grey levels covering 95% of the box) of 2 to 6, with **bimodal** (the share near the darkest or
  lightest end) above 0.8, is dither or threshold.

Probe the file at its own resolution. On a downscaled or recompressed copy, the screen and the grain are the first
things lost.
