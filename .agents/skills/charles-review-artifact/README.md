# charles-review-artifact

![A review page: the title says what was done, numbered chips colour each change by its status, a panel holds the one decision waiting, and change 1 plays its before and after recordings side by side](examples/review-page.jpg)

Turns what your agent just built into one page you can check from your phone: every change you asked for, numbered,
and playing in a recording of the real app.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-review-artifact
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Lists every change you asked for, in your words, marked done, done differently, partly done or not done, plus
  anything it did that you didn't ask for
- Records each one working in the real website or app (a phone-sized browser, the iOS Simulator or an Android
  emulator), with a before and after when the difference is subtle, and a screenshot when nothing moves
- Puts the decisions waiting on you at the top, so you answer in chat by number ("2 B")
- Updates the same page after you answer, and opens on what changed

Clips play as you scroll to them, at ¼× to 2×, and open full screen with a tap. Each review keeps its recordings in
`~/Pictures/<project>/reviews/`, outside your repo.

## Try it

```text
/charles-review-artifact show me everything you changed this session
/charles-review-artifact record the new onboarding flow so I can review it on my phone
/charles-review-artifact what's changed since the last review?
```

## Needs

ffmpeg and Node 18 or later. For websites, Chrome and Playwright (run `npm install --prefix scripts` in this folder
once). For iOS apps, Xcode; for Android apps, adb. In Claude the page is published as an artifact; anywhere else it
opens in your browser.

## Pairs with

[charles-polish](../../design/charles-polish/) when the review shows a screen that works but feels unfinished.

## Credits

My own ideas, with inspiration from Emil Kowalski's writing skills ([aiforui.dev](https://aiforui.dev)).
