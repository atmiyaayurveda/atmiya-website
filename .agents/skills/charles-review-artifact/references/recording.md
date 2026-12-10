# Recording

Contents: Web · iOS · Android · Anything else

## Web

```
node scripts/web.mjs <url | file.html> <out.mp4 | out.png> [--size 390x844] [--steps flow.mjs] [--scheme dark]
                     [--load] [--full] [--tail 1200]
```

It records at 60 fps and full device resolution, draws a grey dot on each tap, and prints console errors and failed
requests. Fix those, or name them in `limits`: a clip that looks fine over a broken console misleads.

- Playwright missing: run `npm install --prefix <this skill>/scripts` once. It drives the installed Chrome; set
  `CHROME_PATH` if Chrome is somewhere else.
- Use the dev server that's already running, and never stop one you didn't start: someone may be using it. Otherwise
  start it with the project's own script, in the background, and stop it when you're done.
- Behind a login: sign in with the project's test account in `setup`. Never copy cookies from their browser.

The steps file: `setup` runs first and isn't recorded; the default export is the take.

```js
export async function setup(page) {
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}
export default async (page) => {
  await page.getByRole("textbox", { name: "New errand" }).pressSequentially("Return library books", { delay: 60 });
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Add" }).click();
};
```

- Logins, seeding and getting to the screen go in `setup`. Why: the take starts on the change, not on the way there.
- Type with `pressSequentially`, never `fill`. Why: a filled field jumps from empty to full and looks like a cut.
- Wait 500 ms between actions. Why: they can slow a clip to ¼×, but they can't pull apart steps that overlap.
- `--load` records the page loading (setup still runs first, unrecorded): only for a change to how a page loads.
- `--scheme dark` only when the change is about colour or the app is dark by default.

## iOS

1. Run the app the project's way: its README, AGENTS.md or scripts. Look for its own simulator tools first
   (`grep -rl simctl` in its scripts and docs). Why: they already know its deep links, test data and debug hooks.
2. Use the booted simulator only if it's free. If another app or session is using it, boot a second one and pass its
   UDID to `rec.sh`. Shut down only what you booted; never erase or reset a simulator.
3. Before recording, get to the screen with a deep link (`xcrun simctl openurl <udid> '<scheme>://<path>'`) or the
   launch arguments the app reads (`xcrun simctl launch <udid> <bundle-id> -<flag> <value>`). The first open of a
   custom scheme can stop at an "Open in …?" prompt; a UI test's `XCUIApplication().open(url)` skips it.
4. Drive the taps:

```
Does the project have UI tests (an XCUITest target, Maestro flows, Detox)?
├── Yes → run the test that covers the change while recording: `xcodebuild build-for-testing` once, then
│         `xcodebuild test-without-building -only-testing:<Target>/<Class>/<test>` per take.
└── No → Is Maestro or idb installed?
    ├── Yes → a flow of at most 6 steps (`maestro test flow.yaml`, or `idb ui tap <x> <y>`).
    └── No → screenshots of each state a deep link or launch argument reaches, and "interaction not recorded" in
             `limits`. Never install a driver without asking: it's a system install.
```

5. `scripts/rec.sh start ios raw/<n>.mp4 [udid]` returns once it's recording. Drive the app, wait 1 s after the result
   settles, then `scripts/rec.sh stop raw/<n>.mp4`. `scripts/rec.sh shot ios raw/<n>.png [udid]` takes a still. A UI
   test relaunches the app: cut the launch off with `clip.mjs --from`.

## Android

- `scripts/rec.sh start android raw/<n>.mp4 [serial]` and `stop`, the same as iOS. It records at most 180 s.
- Show taps for the take: `adb shell settings put system show_touches 1`, and set it back to `0` after. Why: a tap is
  otherwise invisible in the recording.
- Get to the screen: `adb shell am start -W -a android.intent.action.VIEW -d '<scheme>://<path>'`.
- Project UI tests (Espresso, Maestro) come first, as on iOS. Without them: `adb shell input tap <x> <y>`,
  `adb shell input text 'Return%slibrary%sbooks'` (`%s` is a space), `adb shell input swipe <x1> <y1> <x2> <y2> 300`.
- Take coordinates from `adb shell uiautomator dump /sdcard/ui.xml`, then `adb pull /sdcard/ui.xml` (each element's
  `bounds`), never by guessing from a screenshot. Why: a missed tap wastes the take.

## Anything else

| What | Show it with |
| --- | --- |
| Mac app | `screencapture -x raw/<n>.png` for a still, `screencapture -v -V 8 raw/<n>.mov` for 8 seconds of video, then `clip.mjs --crop` to the window. Both need Screen Recording permission for the terminal. If they haven't said it's granted, don't trigger the prompt: prove the change with tests and put "not recorded" in `limits` |
| CLI or script | `code`: the command and at most 12 lines of its real output |
| API, data, background job | `proof`: the request or test that checks it, and what came back |
| Email or notification | A screenshot from the project's test inbox or the simulator, if one is set up; otherwise `proof` |
