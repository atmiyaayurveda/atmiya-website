# Evals

Run them from the repository root, in a terminal signed in to Claude Code:

```bash
node scripts/eval.mjs charles-hero-effects --with-drops            # the trigger cases
node scripts/eval.mjs charles-hero-effects outcomes --with-drops   # the outcome cases, against a run without the skill
```

- `trigger-flat-hero`, `trigger-sky-and-depth`: people asking for effects or depth on their hero, in their own words.
- `no-trigger-hover-polish`: hover states and spacing in a hero, which is polish, not effects.
- `outcome-ladder-plan`: a pottery studio's hero described in `fixtures/hero.md`; a good plan takes its effects from
  what the page lacks, keeps them off the photo and the type, ends on the biggest change and checks each step at phone
  size. The known answer is only in `graders/`.
- `outcome-depth-licence`: which depth model for a client's shop. Only the Small model is free for commercial use.
