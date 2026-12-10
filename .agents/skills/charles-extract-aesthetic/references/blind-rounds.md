# Blind rounds

**Contents:** A round · Tells to answer before round 1 · The critic's reading · The maker's brief · The blind set ·
The same-hand critic · The ranking critic · Scoring · Climbing · The record · Limits

## A round

New makers, new subjects, new critics, every time. The frozen `STYLE.md` in `rounds/rN/` is the only thing being
tested. One fresh round agent runs all six steps and exits (SKILL.md, "Run it in short steps").

1. `cp STYLE.md rounds/rN/STYLE.md`, and copy the run's style folder beside it when it has one.
2. Launch three makers at once with the brief below, one subject each, each with a different layout from STYLE.md
   and its own `variables`. Wait for the three pieces and replies (below).
3. `E blind --real <4 to 6 refs> --ours <the three pieces> --weak <the weak control, below> --out rounds/rN/blind
   --key keys/rN.json`, with `--match` when the originals are web or reel copies.
4. Launch both critics at once, each with its prompt below. Wait for their two replies (below).
5. `E score --key keys/rN.json --rank "<letters, best first>" --called "<letter>=<call> ..." --caught "<letters>"
   --log rounds/log.jsonl`.
6. Climb (below). Add the round to `essence.json` → `rounds`, and rebuild the page.

Pick the real pieces for step 3 from the set's strongest, across its range (`variables`), and never only the ones
nearest ours. Why: a critic shown only the plainest originals passes anything.

**Waiting.** Never wait on an agent's notification: it can reach the session above you instead. Wait in Monitor on
what the agent leaves on disk: a maker's piece, and each agent's reply, which `E reply <its output file>` (the path
its launch returned) prints once the agent has finished:
`until E reply <path> > rounds/rN/<the reply's file>; do sleep 30; done`. A maker's reply goes in
`maker/<subject>/report.md`, a critic's in `critic-same-hand.md` or `critic-ranking.md`. Never ask an agent to write
its reply to a file itself: a subagent's Write of a report file can be refused.

Drop a maker only when its output file (a link: time it with `stat -L`, or a plain `stat` gives the launch time) and
its folder have both gone 20 minutes unchanged, or 90 minutes after its launch. Then stop it, go on with the pieces
you have, and write which in LOG.md. Why: makers at max effort have taken up to 47 minutes for one piece and sat up to
13 minutes in one thought, and a fixed 30-minute wait once dropped two working makers and left the round one piece to
judge.

## Tells to answer before round 1

In 16 runs, blind critics caught all three of ours in every round 1, by these; the count after each is how many of
those round 1s showed it. Before round 1, check each against every original at 1080 px wide and write the set's answer into STYLE.md with
its number. A tell the set doesn't contradict needs no line.

- **Type the picture never touches** (13 of 16). Type crisp, in a stock face at default spacing, boxed or set clear of
  the picture, where the originals' type takes the picture's grain, blur or light, or is crossed, cut, hidden or
  distorted ("pixel-sharp over a soft, grainy photo"; "nothing crosses a rule"). STYLE.md says what the picture does
  to the type and what is done to the type, and how much, with the set's edge rise (`edge`) on a display letter and
  on the smallest type, and the grain inside the letters against the ground's.
- **Surfaces cleaner or more regular than the set's** (13). One even noise over picture, type and ground; a generated
  picture sharper, more saturated and more even than the set's film, print or scan; marks that land in the same
  places on every piece ("the same blotches in the same places"). STYLE.md gives the grain on each surface, measured
  with `probe --width 1080`, the picture's surface (grain, halation, softness, colour cast) and the prompt words that
  get it.
- **Light and grade off the set** (11). One tint laid evenly over the picture, a glow with no spill on what's beside
  it, a cut-out with no shadow or rim, a figure in flat pure white or black, where the originals' light has a source
  in the frame and falls off across the ground ("stacked like a flag, where the designer builds a single glow").
  STYLE.md says where the light sits and how far it falls off, with the set's darkest 1%, median and p5 to p95
  lightness and the lights' chroma, and that every surface keeps the sheet's grain.
- **One template, or an original restaged** (8). Three pieces on one grid with the same blocks in the same places, or
  one original's layout moved onto a new subject ("the cropped numeral matches d's within 2 px"). STYLE.md names 3 or
  more layouts, each shared by 2 or more originals, and each piece in a round takes a different one.
- **One value where the set has a range** (7). Every margin, size and gap at one number (50 px margins, against the
  set's 0 to 35). STYLE.md gives each as the set's range, in % of the width.
- **Invented words** (3; 7 runs over all their rounds). A fictional museum, a year still to come, a dummy barcode, a
  placeholder name. STYLE.md says which facts, years and names the set's words carry, and where ours come from.
- **File history.** Ours pristine beside web or reel copies. `blind --match` answers it, never the maker.

Why: each of these, found by a critic, cost a whole round to learn. The ones a number can measure mostly went in one
climb once they were measured; the ones about type and light, fixed in words, came back in new forms.

## The critic's reading

Before step 4's rules, one fresh critic reads the originals alone. Choose 8 to 12 that span the set, run
`E blind --real <them> --out work/reading --key work/reading-key.json`, and give the critic this prompt, with N, the
medium and the paths filled in and nothing else changed:

> You are a curator who authenticates design work. These N <medium> pieces are by one designer. You know nothing else
> about them.
>
> Open every image with the Read tool, the full-size file first, then its phone copy: <paths printed by blind>.
>
> Rules: look only at those files. Don't open any other file or folder, search the disk or start other agents. For a
> closer look at a detail, you may crop a region with `python3 -I` and Pillow into `<the blind folder>-crops/` and
> read the crop. Write nothing else. Finish in one pass.
>
> 1. In three sentences, what does this designer's work have in common: the decisions every one of their pieces
>    makes?
> 2. Which piece looks least like the rest, and why?
> 3. Someone who studied these makes a new piece like them. What would most likely give their piece away? Name
>    decisions (position, size, colour, spacing, texture, light, type), never subjects.
>
> Reply with your answers only, under 500 words.

Its answer goes in LOG.md. Step 4 counts each decision it names in the set, and STYLE.md answers each tell it
predicts that the set's count supports. Its least-like piece is never the one a number is calibrated on.

## The maker's brief

A fresh agent with no context. Give it this, filled in, and nothing else:

> Make one <medium: poster / screen / photograph / ...> at <size>, about this: <the subject>. Use STYLE.md's <layout>
> layout, with <the variables it takes: a pale grade, a figure seen from above, ...>. Follow
> `<work>/rounds/rN/STYLE.md` exactly. It's the only guide you have. Tools: <the kit's path, and the image model or
> renderer STYLE.md names>. Keep your working files in `<work>/rounds/rN/maker/<subject>/`, and save the finished
> piece as `<work>/rounds/rN/maker/<subject>.png` at full size. Write nowhere else, don't open any other file or
> folder in `<work>`, and don't start other agents. Check your work at the smallest size that answers the question: a
> 780-wide copy for layout, a crop for texture and small type, the full size only to measure.
>
> When you're done, reply with:
> 1. the piece's path;
> 2. every place STYLE.md was unclear, contradicted itself, or left you guessing, with its heading;
> 3. anything a tool got wrong.

Subjects come in a person's words, of the same kind as the set's (another company when the set is company posters,
another album when it's covers), never one the set had, and new every round. Why: a maker that has seen the refs
copies them, one that has made a subject before remembers it, and a subject of another kind gives ours away by
itself.

Give the three makers three different layouts from STYLE.md, and spread `variables` across them (a dark piece and a
pale one, say). Why: no maker sees the other two, so only the round agent can keep three pieces off one grid (Tells,
"One template").

## The blind set

`blind` crops every image to one aspect, cuts `--trim` off every side the same way, resizes all to one width, strips
metadata, shuffles them to `a.jpg`, `b.jpg` and so on, and writes the key outside the critics' folder. `--out` must
be a new folder, and a VOID's new critic reads the same one.

- **Size.** Show the pieces the way people meet them. A poster or post is 1080 wide, with phone copies at 780. A web
  page is its 1440 screenshot, with the 390 one as the phone copy.
- **Give-aways.** Use `--trim` when the real pieces have a border, a handle, a watermark or a platform frame the
  others lack. Make ours at the set's aspect, so cropping doesn't crop them more than the originals. Why: a critic
  will sort by any difference it can see, including the shape.
- **File history.** When the originals are web or reel copies (resized, recompressed, softened), add `--match`: ours
  and the weak pieces are shrunk to the originals' median size and saved once as JPEG at quality 80
  (`--match-quality`) before the shared crop and resize. When they are stills from a reel, add `--match-video 28`:
  ours first pass once through H.264 in 4:2:0, as a reel stores a poster, which softens edges and smears colour the
  way a resize and a JPEG save don't. Use the originals themselves, never their upscales. Why: a critic sorts by
  file quality when it differs, and a round spent on that says nothing about the guide.
- **The weak control** is two pieces known not to be the designer's, so the same-hand critic's eye is measured on a
  known answer: it must catch both.
  - Round 1: two pieces from an older guide for the same look, when one exists (another skill's earlier examples of
    it). A new look takes the proofs a critic listed (SKILL.md step 6). With neither, its round 1 PASS counts only
    when round 2 passes too: nothing has shown yet that its critic can see the look.
  - From round 2: the two of ours from earlier rounds whose same-hand critic named the most tells. Why: pieces a
    critic already caught prove the next critic's eye, and no piece is made only for the control.

## The same-hand critic

It tests the essence. Fill in N, the medium and the paths, and change nothing else:

> You are a curator who authenticates design work. Most of these N <medium> pieces are by one designer. Some were
> made by other people who studied that designer's work and tried to make pieces like it. You know nothing else
> about them.
>
> Open every image with the Read tool, the full-size file first, then its phone copy: <paths printed by blind>.
>
> Rules: look only at those files. Don't open any other file or folder, search the disk or start other agents. For a
> closer look at a detail, you may crop a region with `python3 -I` and Pillow into `<the blind folder>-crops/` and
> read the crop. Write nothing else. Finish in one pass.
>
> 1. In three sentences, what does this designer's work have in common: the decisions every one of their pieces
>    makes?
> 2. List the letters of every piece you believe is NOT by the designer. It can be any number, including none. The
>    designer works on many subjects, so never count a subject or an idea against a piece.
> 3. For each piece you listed, name exactly what gave it away (position, size, colour, spacing, texture, light,
>    type), and what the designer would have done instead.
> 4. For each piece you didn't list but hesitated over, say what made you hesitate.
>
> Reply with your answers only, under 600 words.

Its letters from question 2 go into `--caught` ("none" when it lists none). Its answer to question 1 is a second
reading of the essence: a decision it names that `STYLE.md` lacks is a candidate rule, counted in the set like any
other.

## The ranking critic

It tests the quality. Fill in N, the medium and the paths, and change nothing else:

> You are an art director judging N <medium> designs. They come from different studios. You know nothing else about
> them, and don't guess who made what beyond what the questions ask.
>
> Open every image with the Read tool, the full-size file first, then its phone copy: <paths printed by blind>.
>
> Rules: look only at those files. Don't open any other file or folder, search the disk or start other agents. For a
> closer look at a detail, you may crop a region with `python3 -I` and Pillow into `<the blind folder>-crops/` and
> read the crop. Write nothing else. Finish in one pass.
>
> 1. Rank them from strongest to weakest for craft and wow, as finished pieces a top studio would publish. Give one
>    ranking, no ties, with one or two sentences on each.
> 2. For each, name its three weakest things, with the exact place (position, size, colour, spacing, texture). Say
>    which only show at phone size.
> 3. For each, say whether it looks hand-made by a designer, generated, templated, or you can't tell, and point to
>    the evidence.
> 4. Which would you guess a top human designer made?
> 5. For the two you ranked lowest: what exactly would have to change for each to rank first?
>
> Be as hard on all of them as on your own studio's work. Reply with your answers only, under 700 words.

Its ranking goes into `--rank` (letters, best first), and its third answer into `--called` (`a=hand b=generated
c=templated d=cannot`).

When `score` calls the same-hand critic VOID, one replacement gets the same prompt plus one sentence pointing at the
essence's rules as qualities to look at ("Look especially at how each handles empty space and how small the accent
colour is"), and its reply goes in `critic-same-hand-2.md`. Never point at which pieces are which. If the replacement
is VOID too, run `score` with `--rank` alone (INCOMPLETE), climb from both critics' notes, and go on to the next
round.

## Scoring

`score` checks the same-hand critic's two controls, then two tests:

- **VOID** when a control fails: the same-hand critic missed a weak piece or accused half the real pieces or more.
  It can't see the look, so the round says nothing about ours yet.
- **The ranking critic has no control.** A capable copy made from one line often out-ranks a set's weaker originals,
  and many published originals are partly generated, so a quality critic who ranks a weak piece high or calls an
  original generated may be right. Voiding it for that threw away nearly every ranking in the runs that did.
- **Essence** holds when the share of ours the same-hand critic caught is no more than the share of real pieces it
  accused (the essence gap, 0 or less).
- **Quality** holds when ours' mean rank is at least as good as the real pieces' (the rank gap, 0 or less), ours are
  called generated or templated no more often than the real pieces, and none of ours is last among real and ours.
- **PASS** when both hold, **FAIL** otherwise, and **INCOMPLETE** when the round has only one critic's answer.

With `--log`, `score` also says whether the round beat the best one so far: a PASS before a FAIL, then the smaller
share of ours caught, then the smaller rank gap. Why not the essence gap: when the critic catches all of ours, that
gap moves only with how many originals it also accused, which measures the critic, not ours.

## Climbing

Read the same-hand critic's tells for ours first, then the ranking critic's weak points for ours and the maker's
report, and sort each point:

```
What is it?
├── Something STYLE.md says, done wrong      → say it more plainly, with its number and why, where the maker was
├── Something STYLE.md left open              → add the decision as a step, with its why
├── Something STYLE.md got wrong              → recheck it in the set (count it again). Fix or delete the rule
├── One piece's own subject or idea           → nothing, unless 2 or more pieces show it
├── A size, margin, share or timing           → fix and measure it with the kit; no round needed
└── A tell that came back after its fix       → it was fixed in words: measure it on the set at 1080 px wide (edge,
                                                probe, set) and add a check line
```

Why the counting: the guide is the hypothesis, the round is the test, and a fix for one piece is noise. A guide that
grows a rule per round gets worse, because every rule spends the maker's attention.

Then set how the next round's makers work, and write it in LOG.md:

```
How did this round go?
├── A PASS, or the same-hand critic caught at most 1 of ours → the person's own setup from here on: max effort and
│     the best image model, even where they are slower
├── 2 or more of ours given away by slips: something STYLE.md already says, done wrong, or a typo, a broken
│     letter, a smudged mark → max effort
└── 2 or more given away by gaps: something STYLE.md left open or got wrong → high effort, and the time goes into
      the climb
```

Why: near the bar, the rounds decide what ships, so they show the guide at full strength, as the person will use
it. A slip is the maker's, and more effort catches it. A gap is the guide's, and a maker at max follows a wrong
guide just as faithfully: in two runs whose makers all ran at max, the critics caught all three of ours in every
round, and every time on the guide's decisions.

## The record

- `rounds/log.jsonl`, written by `score --log`, holds every round's verdict, both gaps, the controls and whether it
  beat the best round.
- `essence.json` → `rounds` holds one entry per round: n, verdict, caught ("1 of 3 ours, 0 of 5 real"), ours' mean
  rank, real's mean rank, controls, notes and sheet, so the page shows the climb.
- `LOG.md` gets one line per round: what gave ours away, what changed in STYLE.md, the makers' model and effort,
  and the round's start and end times.

## Limits

- One round per run at a time: its three makers at once, then its two critics at once. How many runs go in parallel
  is set by the usage limit (SKILL.md, "Run it in short steps").
- Before spending more than $5 on image generation in one round, tell the person and wait.
- Five rounds at most unless the person asks for more (SKILL.md, step 7).
- Run makers on the model the person will make the real pieces with, and record the model and the effort per round,
  because a guide that passes on one model can fail on another. How hard they work is set at the end of each climb
  (Climbing): high, max after slips, and the person's own setup once a round comes close.
