Contents: Lines in a cinematic film · What a claim says · A headline and its subhead · How many words the tempo allows · Words · Emphasis · Taglines · The end card · Stand-ins · Checks

# Writing the words

A cinematic film, the default, uses few words, and its rules come first. Most of the rest of this file writes the
cards style's claims; "Words", "Emphasis", "The end card" and "Stand-ins" hold for both.

## Lines in a cinematic film

A cinematic film (cinematic.md) puts four kinds of words on screen, and nothing else:

1. **The name and the promise,** in the first two seconds: the name alone, then five words at most saying what the
   product is in the viewer's terms, with one accent word ("Your clipboard, on _every_ device."). This is the only
   line that sits under another.
2. **A line for each feature that needs one,** two to five words saying what happens for the viewer, over the
   product as it does that: "Chats and memory follow.", "Prompt from your phone.". No eyebrow, no subhead, no reason
   clause: the picture is the reason. A feature the picture says plainly needs no line, and one with no picture goes
   in the post's caption.
3. **The full-bleed line:** the reassurance in one to three words ("Open source.", "Free for everyone.").
4. **The end card:** the name, and one line or the address.

Each line holds for 0.3 s plus 0.2 s a word, plus one frame, and never under 0.8 s. At 120 to 130 BPM:

| Line held for | Seconds | Words |
|---|---|---|
| 2 beats | about 0.95 | 3 |
| 3 beats | about 1.45 | 5 |
| 1 bar | about 1.9 | 8 |

## What a claim says

Before any feature, the words must say what the product is, in the viewer's terms: "an app that moves your
clipboard between your devices", said as "Ferry. Copy on your iPhone, paste on your Mac." in the first or second
claim. A viewer who reaches the end card before learning what the product is has watched an ad for nothing.

Then one feature a screen, and each feature screen says three things:

1. **Its name**, the one the product uses (Offline mode, Shared inboxes, Quick capture), so the viewer can find it
   and repeat it. Every feature the brief names gets words on screen that name it: its own claim screen, or a captioned proof. List the brief's clauses that
   say what the product does ("backs up every photo the moment it's taken", "a summary of your week every Monday") and
   tick each against a claim's words: a feature shown but never said is a feature the viewer misses. Say where the
   product lives (a menu bar app, an iPhone app, a command-line tool) in words by the second claim too.

   When the words run out (at 120 BPM and up, eight bars rarely hold every clause), spend them in this order: the
   feature's name and what sets it apart; where the product lives ("in your menu bar", "in your terminal"), in the
   hook or the first claim, since showing it isn't saying it; then the reason. If a clause still has no words, put
   the feature in a captioned proof, whose words get the whole shot ("Your day sorts itself / by project, / and by
   app." as the popover does each), or take the next phrase length when the user's limit allows it.
2. **What it does**, in words the viewer already uses.
3. **Why it matters**: what changes in the viewer's day, or the number that proves it.

The headline carries the first two; the body under it carries the third. A subhead that only says the headline
again tells the viewer nothing. Cover the headline: if the subhead could be written from it alone, it is an echo, and
the reason or the number goes there instead.

Then the reason test: the last words under a headline say what changes for the viewer, a consequence in their day,
in their world's own words ("so nobody answers the same email twice", "small enough to send over any signal"). A
before-state ("It used to be five.") or the fact said again is not a reason, however true; a viewer reads it and
still doesn't know why to care.

Then the specific test: a subhead that could close any product's film ("Everything, at a glance.", "Light enough
for every upload.", "Work smarter.") is generic, however true. When the brief gives a fact, the words carry it: the
number, the before and after, the thing's own name. "70% smaller. / 4.0 MB down to 1.2 MB." beats "Light enough for
every upload."; "One inbox. / Five accounts became one list." beats "Everything, at a glance." The proof then shows
the same fact happening (the size counting down to that number, the five accounts folding into one list). Only
facts the brief gives go on a claim screen: when it gives only a ratio ("2× faster"), the subhead gives the reason,
and the proof shows stand-in numbers that keep the ratio exactly. Specific
words are what the best launch films share: their numbers are on the screen, not only in the interface. A feature
card's body passes both tests at once: the fact on its first line, the reason on its second ("4.0 MB down to 1.2 MB.
/ Small enough to send over any signal.").

| Echo or generic (rewrite it) | The reason, or the number |
|---|---|
| 2× faster sync. / Half the wait. | 2× faster sync. / Your photos are there before you sit down. |
| One shared calendar. / Not five. | One shared calendar. / Everyone plans from the same week. |
| Shared inboxes. / For the whole team. | One inbox for the whole team. / Nobody answers the same email twice. |
| 70% smaller. / Light enough for every upload. | 70% smaller. / 4.0 MB down to 1.2 MB. |
| One inbox. / Everything, at a glance. | One inbox. / Five accounts became one list. |

Write each feature as *name* → *what it does* → *why the viewer cares*, then compress:

| Feature (what the team calls it) | Headline | Subhead |
|---|---|---|
| Cross-device sync | Start on your phone. | Finish on your Mac, right where you left off. |
| Offline mode | Offline mode. | Keep working on the plane. It syncs when you land. |
| Open source, MIT licence | Open source. | Read every line. Fork it and make it yours. |
| End-to-end encryption | End-to-end encrypted. | Only you can read it. Not even us. |
| Smart scheduling | Smart scheduling. | Your week, planned before Monday. |

## The feature card

A feature screen is a card of three parts, set on the left margin (Statement's `align="left"`), each landing on its
own beat, so the card keeps arriving and never reads as a slide:

1. **The eyebrow**, on the cut frame: the chapter and the feature's kind, small, in mono ("01 / 03 · Speed",
   `eyebrow`, 3.5% of the height). It tells the viewer where they are and that a feature is coming.
2. **The headline**, on the cut: two to five words at the film's claim size (`fitSize`), the feature's name or what
   it does, with the brief's number when it gives one ("2× faster.", "One inbox."). On a light card the whole
   headline may take the accent.
3. **The body**, one or two lines in ink (not a grey whisper) at about 40% of the headline, kept between 4.5 and 6% of
   the height: the fact on the next beat, the reason on the beat after (`sub` as a list, `subAt` a list), twelve
   words at most. One phrase of it may carry the emphasis, an underline that draws itself on the following beat
   (`=every= =save=`, `underAt`), in ink when the headline is in the accent.

Hold a card four to six beats. Don't set the body as a second line at the headline's size: two equal lines give the
claim and its reason the same weight. A centred line on its own, with or without a one-line subhead (Statement's
default), is for the hook, a one-idea claim, a question and the tagline; a film whose every feature is a centred
headline over a small grey line reads as a template.

Two lines at one size are for the tagline, and for a question and its answer. The second line can:

- run in parallel: "Draft on your phone. / Send from your desk."
- turn it: "No cables. / No sign-in. No waiting."
- answer the first: "Meeting ran long? / Your notes are already written."

The second line lands a beat after the first (Statement's `secondAt`), so the turn lands on the music.

## How many words the tempo allows

A claim has to be held 0.3 s plus 0.2 s a word, and at least 1.2 s, so a fast film carries fewer words. At 120 to
130 BPM:

| Claim held for | Seconds | Words in all: headline and body, the eyebrow counted as one |
|---|---|---|
| 3 beats | about 1.45 | 5 |
| 1 bar | about 1.9 | 8 |
| 1.5 bars | about 2.9 | 13 |
| 2 bars | about 3.8 | 17 |

Write to the hold the bar map gives the claim: at one bar, an eyebrow, a headline of two or three words and a body
of one line (five words); at a bar and a half, a body of two lines, the fact then the reason (nine). `check.mjs`
prints each claim's words against what its hold carries, and each body line's against the time from its `subAt` to
the cut.

When the tempo and the subhead collide (above about 120 BPM a 3-beat claim carries five words), the subhead never
goes: cut words, or take the bar. At three beats, a headline of two words over a subhead of three ("Smart folders. /
Files sort themselves."); at a bar, two or three over five ("Offline mode. / Every song, on the plane."). A subhead that lands
on the backbeat has only the rest of the hold: give it `subAt` in the storyboard so the check counts from there.

## Words

- Concrete nouns and plain verbs: window, phone, account, chat, send, switch, keep.
- The viewer's words, not the team's: "remote sessions", "sync engine", "orchestration" mean nothing to someone
  scrolling. For a developer audience, their own terms are fine ("Runs on your own machine.").
- Present tense, second person or the imperative. Sentence case. End full sentences with a full stop, and do it the
  same way in every claim.
- Never: seamless, powerful, revolutionary, unlock, supercharge, effortless, next-level, game-changing, leverage,
  "AI-powered" without saying what it does. They are what every film says, so they say nothing.
- Numbers as digits when they are the point: "3 accounts", "0.3 s".
- No claim the product can't back on screen in the next shot.

## Emphasis

One emphasis per screen at most, on the word that carries the gain (not the product's name): the accent colour,
or bold, or the word set smaller as an aside. Mark it in the storyboard as `_word_` (accent) or `*word*` (bold);
punctuation after the closing mark keeps the line's colour (`_sorted_.`). Two emphasised words cancel each other out.
The accent can arrive in ink and light up on a later beat (`accentAt`): a quiet way for a claim screen to mark its
backbeat without anything moving.

## Taglines

The whole promise in one sentence across two lines, the second trailing. Balanced lengths. Often a turn ("Your
team's work, / in one place.") or a parallel ("Your clipboard, / on every device."). Never repeat a claim word for
word; the tagline is the claims' sum.

## The end card

The name, and one line: availability ("Free and open source.", "Out now for Mac."; before launch, with no date or
address yet, the platform, "For Mac.", which stays true on the day). Under it, the address only when
the viewer's next step needs one: a URL, or for a developer tool its install command (`brew install <name>`). A
developer tool's next step is always its install line, so its end card has one: if the brief doesn't give it, ask;
with the user away, use the ecosystem's usual form, keep it in `STAND_IN` and name it first in the hand-over as the
line to confirm before posting. No feature list, no badges unless the product lives in a store, no "follow us".

## Stand-ins

What the interface shows that the brief doesn't give (an account's name, a folder, a file, a count, a time) is a
stand-in: plain, plausible and nobody's real data. Keep every stand-in in one constant block at the top of the film
(`STAND_IN`) and list them in STORYBOARD.md, so they can be checked and swapped in one place. Numbers in the
interface are stand-ins too, and they agree with the brief: a sync the brief calls twice as fast ends at 0.8 s
against 1.6 s. Never invent what a viewer would act on or quote: an address, a price, a figure on a claim screen, a
customer (a developer tool's install line is the one exception, above, and only as a flagged stand-in). If the end card needs an address the brief doesn't give, ask; with the user away,
leave it off and say so when you hand the film over.

A launch that hasn't happened yet often comes with no screenshots, no icon and no numbers. Then rebuild the
interface the brief describes in the platform's own style (a macOS popover, an iOS sheet, a terminal), invent no
feature it doesn't name, make the numbers agree with each other and the claims, draw a plain stand-in mark from the
name (a letterform, a glyph of what it does), keep all of it in `STAND_IN`, and list it in STORYBOARD.md and the
hand-over as the things to swap before posting.

## Checks

1. Read all the claims aloud in order, with nothing else. They must tell what the product is, what it does and why
   it matters. If one doesn't move the story on, cut it.
2. Every feature the brief names has a screen that names it, and no subhead fails the echo test.
3. Count the words: `node tools/check.mjs` fails any line over eight words and any claim not held long enough.
4. Each claim names something the next shot shows. If you can't say what the proof will show, rewrite the claim.
5. By the end of the second bar the viewer knows the product's name and what kind of thing it is.

In a cinematic film, check 2 reads: every feature the brief names is in a line, or in a shot that shows it plainly,
and what has neither is in the post's caption. Check 4 holds for each feature line and the shot it sits over.
