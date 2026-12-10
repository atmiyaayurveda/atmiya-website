Contents: The chain · Shot types · Story spines · Bar maps · Openings · Endings · Transitions · Pacing

# The grammar of a launch film

Most of this file is the cards style's grammar: its chain, shot types, spines and bar maps. Openings, endings,
transitions and pacing hold for both styles. The cinematic film, the default, has its own shots, map, camera and
lens in cinematic.md; where the two differ, cinematic.md wins for a cinematic film.

## The chain

A launch film is a chain of claims, each followed by its proof.

- The **claim** is a full-text screen: a headline that names one feature and says what it does, in words the viewer
  already uses, over a subhead that says why it matters to them (copy.md).
- The **proof** is the product doing exactly that, close up, within one or two bars of the claim. A claim with a
  number is proven with the number on screen: the timer counting as it runs, the total landing on the beat, and
  the result called out big where it happened (the ratio pinned beside a finished race on the beat the slower run
  ends), held a beat or more. A short label over a proof naming the change ("3 files → 1 file", at 3.5 to 4.5%)
  keeps it clear with the sound off. A proof ends on the outcome the viewer cares about, not on the gesture: a photo lands in the shared album, a "Copied"
  toast appears, a send arrives, a payment shows as paid.

The viewer reads a promise, then sees it kept, again and again, and that rhythm is what makes a short film feel
both fast and clear. Break the chain and the film falls apart: two claims in a row read as slides, and a proof with no
claim reads as a screen recording. Only the opening hook may show before it tells, and only the tagline may follow a
claim with more words.

## Shot types

| Shot | What's on screen | Length |
|---|---|---|
| **Claim** | A feature card on the ground, nothing else: an eyebrow, a headline naming the feature (with its number), a body of the fact then the reason, on the left margin, each part landing on its own beat (copy.md). A one-idea claim or the hook: one centred line | 1 to 1.5 bars (4 to 6 beats; 0.75 in the fastest maps) |
| **Proof** | The real interface doing what the claim said, cropped close, driven by a cursor, caret or finger | 1 to 3 bars, one action |
| **Captioned proof** | The claim's words large above (or beside) the product while it does exactly that, each phrase landing as the interface does it: "Text," as a line lands, "photos," as a photo does, "and files." as a PDF does. Claim and proof in one frame and one world: the words build line by line (Statement's `linesAt`) on the left, in a column of about 42% of the width (`maxWidth`), or in the top third, while the product, large (half the frame or more), acts beside or under them | 1.5 to 3 bars |
| **Macro** | An extreme close-up: a button pressed, a caret typing, a row arriving, a toggle flipping | 1 to 4 beats, the punctuation inside a proof |
| **Mechanism** | How it works, drawn in the product's own language: a monospace diagram for a developer tool, its own shapes otherwise | 1 to 2 bars |
| **Number** | One figure that matters, counting up to its value, with a label of two to four words | 1 bar |
| **Range** | Several things it handles (file types, integrations, devices) landing one per beat or eighth | 1 bar |
| **Human beat** | A situation the viewer recognises: a message from a friend, a crowded calendar, a photo, a small joke | 1 bar |
| **Tagline** | The whole promise in two lines, the second trailing the first by a beat | 1 to 2 bars |
| **End card** | A big lockup: the mark lands, the name slides out from behind it in one move, one line (availability); the address only when the next step needs one (a URL, an install command) | 1 bar (1.5 in a 16-bar film), then the ring-out |

A film needs both kinds of words: full-text screens for the big turns (the hook, every feature the brief names, the
tagline), and captioned proofs to explain more without turning into slides. In 12 and 16 bars a captioned proof
carries a minor feature, a range or a number, or a feature the map has no room to pair. In 8 bars it can carry every
feature: its words get the whole shot to be read (a claim screen there gets three beats), every clause of the brief
fits, and the film stays in one world. A film of captioned proofs keeps its hook and a one-idea claim or two as
full-text screens, and one focal point a frame: the words land, then the eye goes to the product as it acts, so keep
the product large and the space between them small (an empty centre reads as two focal points). A run of plain
text on the ground longer than about two seconds reads as a slide deck; break it with the product.

## Story spines

Pick one before writing a word.

1. **Promise, then proofs.** Open on the one-line promise as a claim on the first downbeat, then three to five
   claim-proof pairs ordered from the most surprising to the most reassuring, then the tagline and the end card. The
   default for a product whose main idea fits in one line.
2. **Problem, then product.** Open on the pain as a picture for one or two bars (scattered windows, a pile of
   messages, the old way failing), cut to the name or the promise on the downbeat where the music lifts, then the
   pairs. Best when the problem is visual and familiar.
3. **One task, start to finish.** Follow a single real task through the product, with each claim as a chapter title.
   Best for a workflow product where the features only make sense together.

Order the pairs so each one raises a question the next answers. Put the feature that makes people say "wait, it does
that?" first, the reassurance (open source, private, free) late, and the price or availability on the end card.

## Bar maps

Starting points; adjust shot lengths to each claim's word count (check.mjs prints how many words each hold can carry).
Every map ends on the downbeat after its last bar, which rings 1 to 1.5 s under the end card (storyboard `ring`).

- **8 bars, two features** (15 s at 126 BPM): hook 1 · claim 1 · proof 1.5 · claim 1 · proof 1.5 · tagline 1 · end 1.
- **8 bars, three features** (the fast map): three pairs of claim 0.75 + proof 1.25, the first claim doubling as the
  hook · tagline 1 · end 1. Each claim lands on a downbeat and cuts to its proof on the beat-4 snare, so the cursor
  has one beat to arrive and clicks on the next downbeat. Claims of five words or fewer at this pace.
- **8 bars in captioned proofs** (the most words at this length): hook 1.5 (the name, the promise at headline size
  and where it lives) · captioned proof 1.5 · captioned proof 1.5 · one-idea claim 1 (a refusal or a number: "No
  account needed.", on the full-bleed accent) · captioned proof 1.5 · end card 1,
  its line carrying the tagline. Each proof's phrases land on the beats the product does them. Its text share runs
  near the 60% ceiling: give each caption only the words its proof needs.
- **8 bars, four features**: the two features that need a beat of attention as claim 0.75 + proof 1.25 pairs (the
  first claim doubling as the hook), the other two as captioned proofs of one bar each, landing on 5.1 and 6.1, the
  words arriving as the product does them · tagline 1 · end 1. A proof can carry two features when one action
  shows both (a switch that also carries the history across): its claim names both.
- **12 bars, three features, each with its own claim screen** (23 s; the usual brief): hook 1 · proof 1 ·
  claim 1 · proof 2 · claim 1 · proof 2 · claim 1 · proof 1 · tagline 1 · end 1. The hook (the name and what it
  is) gets one bar of proof, since it only has to show what the product is; the first feature's proof then puts its
  input on the phrase downbeat 5.1, and the third claim lands on 9.1. A feature card
  with a two-part body (eyebrow, headline, the fact, then the reason: 10 to 13 words) needs about 6 beats to be read:
  give it 1.5 bars and take the half bar from the 2-bar proof after it.
- **12 bars, the hook as the first claim**: hook-claim 1 · proof 2 · claim 1 · proof 2 · claim 1 · proof 2 ·
  captioned proof or number 1 · tagline 1 · end 1. The first claim is the hook (the name and what it does, on 1.1), the second proof
  starts on the phrase downbeat 5.1, and the third proof puts its biggest landing on 9.1. Where a phrase downbeat
  can't take a cut, a landing inside a proof carries it: that rule gives, never the claim-then-proof order.
- **16 bars** (30 s): hook 1.5 · four pairs of claim 1 + proof 1.5 · number or mechanism 1.5 · tagline 1.5 ·
  end 1.5.

When the user's limit falls between two phrase lengths (under 20 s at 126 BPM, where whole phrases give 15.2 or
22.9 s), the limit wins: take the shorter phrase, use the fast map, and spend the spare second on the ring-out. Say
so in the storyboard, with the longer cut as the alternative.

In the cards style, text screens fill 30 to 60% of the running time (a captioned proof counts half; check.mjs
prints the share). Below that the film shows without explaining; above it, it turns into slides. A cinematic film
keeps its words to 10 to 35% and lets the camera carry the rest (cinematic.md).

## Openings

The first frame is already designed: no fade from black, no logo sting, unless the music itself starts from silence.
The drop or the chorus downbeat is the film's loudest moment, so the first frame is its boldest: words at the largest
size the frame takes, cut in on the beat (not faded), with something already moving with them. The hook visibly
arrives across the first beat: the name lands in one move (a command-line tool's may type at its caret), the line lands
one word per eighth, the mark draws itself. A title complete on frame 0 that then only drifts wastes the drop: a judge sees a
static frame where the music is loudest. Within two seconds the
viewer must know what the product is (name it by the end of the second bar: "Meet Ferry." or the mark landing) and
have a reason to keep watching. The promise is the headline: a logo lockup with what it does in a small line under
it is the end card's layout, and opening on it spends the drop on a sign-off. Openings that work:

- the problem as a question the viewer has asked themselves ("Still emailing yourself links?"), huge, with the
  problem moving under it (self-sent mail piling up), then the name;
- the promise as a claim that says what the product is ("Copy here. Paste there."), landing on the downbeat;
- the product's most striking moment in a macro crop, explained a beat later;
- the name, huge, then the camera pulls back into the interface;
- the name on the drop, then what it does at the claim size, a line a beat apart, in ink (Ferry's `Claim1`: a name
  over a two-line promise, with `linesAt` and `secondScale`).

A teaser line that doesn't say what the product is ("No cables.") wastes the drop.

## Endings

In an 8-bar film, a tagline bar, an end card bar and a 1.5 s ring are a third of the film, and a judge feels the
film stop: let the end card's line carry the tagline (on the full-bleed accent) and give the bar to a proof, or keep
the tagline and ring under a second. In 12 and 16 bars:

The tagline (two lines, the second trailing), then the end card: a big lockup (the name at about 15% of the height),
the mark landing and the name sliding out from behind it in one move on the next beat, one line under it
(availability: "Out now for Mac", "Free and open source"), and the address under that only when the viewer's next
step needs one (a URL, `brew install …`). The end card plays across the last bar: its parts arrive one per beat or
two (the mark, the name, the line), the last landing on the downbeat after the last bar, with that hit, and then the
ring (1 to 1.5 s) carries the lockup's last move (a settle, the mark's own gesture) under a push you can see. One bar
is enough; more than 1.5 bars leaves it sitting finished. With no address, the line is the last element (give it the
hold its words need), or the mark makes one move on that downbeat (its parts snap into place, its colour fills), so
the hit still lands on something. Typing the name letter by letter is for a command-line tool only, where typing is
the product's own gesture. An end card that sits finished for two seconds is dead air. Nothing comes after: no feature
list, no "follow us", no second logo.

## Transitions

The default is a hard cut on a beat: most cuts in a great launch film are plain cuts, placed exactly. Use another
transition only when the move means something:

| Transition | When |
|---|---|
| **Camera travel** (one continuous move with motion blur) | The proof moves between two places in one world: phone to Mac, one panel to the next |
| **Whip** | A change of place inside the same idea |
| **Land** (an object arrives huge and settles small) | An icon or mark carries the eye into the next shot, or into the end card |
| **Insert** (a gap opens in a list and the new thing arrives in it) | Revealing a new feature inside the product's own UI |
| **Scroll away** (the whole frame leaves upward, fast) | Ending a long proof, as if the page were dismissed |
| **Match cut** (same shape, same place, across the cut) | Linking two shots that share an object |

The cinematic film adds three of its own: the fly-through (the camera flies through the title into the product),
the slam to black on the hardest hit, and the match cut through light (cinematic.md, "Shots").

Never: crossfades between busy frames, shape wipes, spins, zoom-blur flashes, glitches, page curls.

## Pacing

A new shot every one to two bars on average, faster where the music hits hardest. Nothing holds longer than two
bars. Inside a proof, something answers every beat or two: a click, a row, a tick, a number arriving. Alternate quiet
with busy, because the contrast is what makes both read. In the cards style that means text on the ground against
the interface; in a cinematic film it means a still or drifting camera against a whip, and a dark beat against a
bright one.
