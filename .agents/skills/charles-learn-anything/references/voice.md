# The narration's voice

The learner hears the narration before they read it, so it has to sound like a person explaining out loud, not like
text being read out. Write each step in the voice below, sweep it for the tells, then read it aloud. The narration in
`examples/anti-aliasing/lesson.json` is the register to match.

## The voice

An expert who loves the subject, explaining it to a smart friend who's new to the field: quick, warm and exact, never
cute and never condescending.

- **Claim, then reason, then example.** "Each pixel can show only one colour, so a slanted edge has to be built out of
  whole squares, and that's the staircase you see along every thin wire in an older game."
- **Say the reasoning out loud.** Join each cause to its effect with "because", "so", "which means" or "and that's
  why". The listener can't see how a paragraph is built, only hear the words that link it.
- **Vary the length.** Most sentences run 12 to 30 words, with a short one only where the idea turns. A run of short
  fragments sounds like captions being read out.
- **Specific over evocative.** The named example, the real number and the actual mechanism: "sixteen times the work
  for the graphics chip", never "a heavy cost".
- **React at most once a step,** where something is genuinely surprising, and say why it's surprising ("which is
  strange, because nothing about the hardware changed").
- **Hedge once where the field is unsure** ("most engineers think", "probably"), never twice in a sentence.
- **Talk up, never down.** Use the field's vocabulary, keep the hard part, and make the path to it clear. Never "in
  simple terms", never apologise for a word, and never explain what every adult knows.

## The tells

Sweep each step in this order, because each layer hides the next: words, sentences, punctuation, then claims.
Rewrite every hit.

**Words**

- The model words: delve, crucial, pivotal, leverage, utilise, facilitate, foster, enhance, showcase, underscore,
  landscape, tapestry, realm, robust, seamless, unlock, harness, journey, game-changer. Use the plain word.
- Costumes for "is" and "has": serves as, stands as, boasts, features, offers.
- Filler: it's important to note, it's worth mentioning, in essence, at its core, in other words, simply, just,
  obviously. "Simply" and "obviously" also tell the listener they should have known already.
- Hype: incredible, fascinating, powerful, stunning, mind-blowing. Show the thing that would earn the word.

**Sentences**

- A paragraph that ends on a slogan or a clever closing clause ("The subject was never part of the look."): end on
  the plain fact, or go straight to the next idea. Why: it's the commonest tell in AI narration, and a slogan at the
  end of every paragraph makes the whole lesson sound scripted.
- Fragments and verbless verdicts for drama ("A new subject. The same six decisions."): write the full sentence.
- "Not X, but Y", "It's not just X, it's Y", "X isn't about Y, it's about Z": say Y.
- Things grouped in threes by reflex: count the real items and write that many.
- Personification ("the grid lies", "the shader wants"): say the plain cause.
- Setups: "Here's the thing", "So what's going on?", "The answer?", "Let's dive in", "Let's break it down",
  "Picture this". Ask a question only when the listener would really wonder it, and answer it in the next sentence.
- A new synonym for the same thing: pick one word and repeat it, above all a term.
- A passive that hides who does what ("the edge is smoothed"): name the actor ("the graphics chip smooths the edge").
- A trailing "-ing" clause that bolts on a conclusion (", making it essential for every game"): give the point its
  own sentence with its evidence, or cut it.
- Compressed grammar ("MSAA, the cheap one"): put the small words back ("MSAA, which is the cheaper one").

**Punctuation**

- No em dashes or semicolons, and a colon only before a list. Use a full stop, or join the two halves with "so" or
  "because".

**Claims**

- Puffery ("plays a key role", "revolutionised", "a testament to"): say what happened, with its number.
- A generic ending ("And that's the power of anti-aliasing", "Now you know how"): end on the fact.

## Before and after

Before: "Pixels are on or off. No in-between. So a slanted line becomes a staircase. That's aliasing: the grid's
revenge."

After: "Each pixel can show only one colour, so when a slanted line crosses the grid, every pixel along it is either
fully in the line or fully out, and the edge comes out as little steps. Graphics people call that **aliasing**, and
it's what you see along every thin wire in an older game."

## The last read

Read each step aloud at speaking speed. Rewrite any sentence you'd never say to a friend across a table, that sounds
like a caption or a slogan, or that makes you go back to parse it. Then ask which sentence would make a listener
suspect a model wrote it, fix that one, and ask again until the answer is none.
