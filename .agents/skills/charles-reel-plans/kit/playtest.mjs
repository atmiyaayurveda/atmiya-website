#!/usr/bin/env node
// Cold playback test of a built plan page, as a computer that has never opened it gets it:
//
//   node <skill>/kit/playtest.mjs <video folder> [--mbps 12] [--cpu 4] [--line <n>]
//
// 1. Serves build/site through page.route at about 12 Mbps with the CPU slowed 4x, presses Play on #check, and reports
//    how long each line's still or clip took to show after its line started, how far each clip ran from the reel's
//    clock, whether the music played, and how many files came into memory.
// 2. Serves whole files to range requests, as a host without byte ranges does, and checks that pause, play and a jump
//    to a later script line (--line, counted from 1; two thirds of the way in by default) carry on instead of starting over.
// 3. Presses the 2× toggle once the files are in, and checks that the reel, its music and its clips all run at 2×.
// On a plan with green-screen lines ("me": "front"), 1 and 3 also time the stand-in loop against the reel's clock.
// It exits 1 when a check fails. It needs Google Chrome (or CHROME_PATH) and playwright-core, found from the video
// folder, the folder you run it from, or this kit (`npm install --prefix <skill>/kit playwright-core` when none has it).
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i === -1 ? fallback : Number(args.splice(i, 2)[1]); };
const MBPS = opt("--mbps", 12), CPU = opt("--cpu", 4), LINE = opt("--line", null);
const VD = resolve(args[0] || ".");
const SITE = join(VD, "build/site");
if (!existsSync(join(SITE, "index.html"))) {
  console.error(`${SITE}/index.html isn't there: build it first (python3 -I <skill>/kit/build.py ${args[0] || "."} --site)`);
  process.exit(2);
}

function playwright() {
  for (const from of [join(VD, "x.js"), join(process.cwd(), "x.js"), fileURLToPath(import.meta.url)]) {
    try { return createRequire(from)("playwright-core"); } catch { /* try the next place */ }
  }
  console.error("playwright-core isn't installed where this can find it: npm install --prefix <skill>/kit playwright-core");
  process.exit(2);
}
const { chromium } = playwright();
const BPS = (MBPS * 1e6) / 8;
const TYPES = { ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime",
  ".mp3": "audio/mpeg", ".png": "image/png", ".jpg": "image/jpeg" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];

async function open(wholeFiles) {
  // Chrome plays into its own silent output, which keeps time whatever the computer's sound device is: on 30 Nov 2026
  // the Mac mini's default output was a remote-desktop app's virtual device whose clock stood still, so the music never
  // advanced and the reel (which follows the music's clock) never left 0.00 s. The test is of the page, not the speakers.
  const launch = { headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--disable-audio-output"] };
  const browser = await chromium.launch(process.env.CHROME_PATH ? { ...launch, executablePath: process.env.CHROME_PATH }
    : { ...launch, channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route("https://plan.test/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/" || url.pathname === "/index.html") {
      // the published page has no head of its own: the Artifact host wraps it, as this does
      const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${readFileSync(join(SITE, "index.html"), "utf8")}</body></html>`;
      return route.fulfill({ status: 200, contentType: "text/html", body });
    }
    const file = join(SITE, decodeURIComponent(url.pathname));
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const buf = readFileSync(file);
    const type = TYPES[file.slice(file.lastIndexOf("."))] || "application/octet-stream";
    const range = route.request().headers()["range"];
    let status = 200, body = buf;
    const headers = { "content-type": type, "accept-ranges": wholeFiles ? "none" : "bytes" };
    if (range && !wholeFiles) {
      const [a, b] = range.replace("bytes=", "").split("-");
      const start = +a, end = b ? Math.min(+b, buf.length - 1) : buf.length - 1;
      body = buf.subarray(start, end + 1);
      status = 206;
      headers["content-range"] = `bytes ${start}-${end}/${buf.length}`;
    }
    await sleep((body.length / BPS) * 1000);
    return route.fulfill({ status, headers, body });
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await page.goto("https://plan.test/#check");
  await page.waitForSelector("#play");
  return { browser, page };
}

// The reel's clock comes from #scrub, never the rounded #t-now. For a clip, `drift` is how far its frame is from where
// the reel's clock puts it (page.js syncClip: its line's start, plus `from`, looping or holding its last frame).
const state = (page) => page.evaluate(() => {
  const V = window.VIDEO, t = +document.querySelector("#scrub").value;
  const i = V.beats.findLastIndex((b) => t >= b.start);
  const v = document.querySelector("#visual");
  const el = v && !v.hidden ? v.querySelector("img, video") : null;
  const shown = !el ? null : el.tagName === "IMG" ? (el.complete && el.naturalWidth > 0) : el.readyState >= 2;
  let drift = null;
  const b = V.beats[i], vis = b && b.visual;
  if (el && el.tagName === "VIDEO" && vis && vis.type === "video" && Number.isFinite(el.duration) && el.duration > 0 && !el.paused) {
    let u = t - b.start + (vis.from || 0);
    if (vis.wait && u > vis.wait[0]) u = Math.max(vis.wait[0], u - vis.wait[1]);   // held on its change until its word
    let want = Math.max(0, u);
    const c = vis.cycle || 0, top = el.duration - c;                  // a loop card runs its last cycle round again
    if (c && el.duration > c && want >= el.duration - 0.02) want = top + ((want - top) % c);
    want = el.loop ? want % el.duration : Math.min(want, Math.max(0, el.duration - 0.04));
    const d = Math.abs(el.currentTime - want);
    drift = el.loop ? Math.min(d, el.duration - d) : c ? Math.min(d, c - d) : d;
  }
  // the green-screen stand-in: a loop on the reel's clock (page.js syncMe), measured while it shows and plays
  const mv = document.querySelector("#me:not([hidden]) video");
  let meDrift = null;
  if (mv && !mv.paused && Number.isFinite(mv.duration) && mv.duration > 0) {
    const d = Math.abs(mv.currentTime - (t % mv.duration));
    meDrift = Math.min(d, mv.duration - d);
  }
  return { t, i, shown, drift, meDrift,
    dot: !!document.querySelector(".heard-dot.on"), mem: (document.querySelector(".mem-note") || {}).textContent || "",
    total: V.total, beats: V.beats.map((x) => ({ start: x.start, dur: x.dur, say: x.say, visual: !!x.visual, video: !!(x.visual && x.visual.type === "video") })),
    script: (V.script || []).filter((ln) => ln.text.trim()).map((ln) => ({ i: ln.i, text: ln.text })) };
});

// 1. Cold play with byte ranges
{
  const { browser, page } = await open(false);
  const first = await state(page);
  const beats = first.beats, total = first.total;
  await page.click("#play");
  const firstSeen = new Map(), drifts = new Map(), dotSeen = [], meDrifts = [];
  const t0 = Date.now();
  let last = first;
  const LIMIT = 3 * total + 6;   // slowed down on a busy computer it can hold for clips and run under real time
  while (Date.now() - t0 < LIMIT * 1000) {
    const s = await state(page);
    last = s;
    dotSeen.push(s.dot);
    if (s.i >= 0 && beats[s.i].visual && s.shown && !firstSeen.has(s.i)) firstSeen.set(s.i, s.t - beats[s.i].start);
    // a clip's drift counts from 0.5 s into its line, once the first seek has had time to land
    if (s.drift != null && s.t - beats[s.i].start > 0.5) drifts.set(s.i, [...(drifts.get(s.i) || []), s.drift]);
    if (s.meDrift != null && s.t - beats[s.i].start > 0.5) meDrifts.push(s.meDrift);
    if (s.t >= total - 0.05) break;
    await sleep(50);
  }
  const late = [], drifting = [], medians = [];
  beats.forEach((b, i) => {
    if (!b.visual) return;
    const d = firstSeen.get(i);
    if (d == null || d > 0.15) late.push(`line ${i + 1} (${b.say.slice(0, 28)}): ${d == null ? "never" : d.toFixed(2) + " s"}`);
    const ds = (drifts.get(i) || []).sort((x, y) => x - y);
    if (ds.length) {
      const med = ds[Math.floor(ds.length / 2)];
      medians.push(med);
      // page.js lets a running clip drift up to 0.25 s before it seeks, so a median past that never caught up
      if (med > 0.25) drifting.push(`line ${i + 1} (${b.say.slice(0, 28)}): median ${med.toFixed(2)} s off, worst ${ds.at(-1).toFixed(2)} s`);
    }
  });
  const wall = (Date.now() - t0) / 1000;
  const [inMem, files] = (last.mem.match(/(\d+)\/(\d+)/) || []).slice(1).map(Number);
  const heard = dotSeen.filter(Boolean).length;
  console.log(`cold play: reached ${last.t.toFixed(2)} of ${total} s in ${wall.toFixed(1)} s (${wall <= total + 6 ? "kept real time" : "held for files or ran slow"}); `
    + `music played in ${heard} of ${dotSeen.length} samples; files in memory ${last.mem || "not shown"}`);
  console.log(late.length ? `  late visuals: ${late.join("; ")}` : "  every visual showed within 0.15 s of its line");
  const clips = beats.filter((b) => b.video).length;
  console.log(drifting.length ? `  clips off the reel's clock: ${drifting.join("; ")}`
    : !clips ? "  no clips to time"
    : `  every clip stayed on the reel's clock (${medians.length} of ${clips} clip lines measured, worst median ${Math.max(0, ...medians).toFixed(3)} s)`);
  if (meDrifts.length) {
    meDrifts.sort((x, y) => x - y);
    const med = meDrifts[Math.floor(meDrifts.length / 2)];
    console.log(`  the green-screen stand-in: median ${med.toFixed(3)} s off the reel's clock (${meDrifts.length} samples)`);
    if (med > 0.25) failures.push(`the green-screen stand-in ran ${med.toFixed(2)} s off the reel's clock`);
  }
  if (last.t < total - 0.1) failures.push(`the reel stopped at ${last.t.toFixed(2)} of ${total} s`);
  if (late.length) failures.push(`${late.length} visual(s) showed late`);
  if (drifting.length) failures.push(`${drifting.length} clip(s) ran off the reel's clock`);
  if (!heard) failures.push("the music never played");
  if (files && inMem < files) failures.push(`only ${inMem} of ${files} files came into memory`);
  await browser.close();
}

// 2. Whole files only (no byte ranges): pause, play and a jump to a later script line must carry on
{
  const { browser, page } = await open(true);
  const s0 = await state(page);
  const lines = s0.script.filter((ln) => ln.i != null);
  const want = LINE != null ? LINE - 1 : Math.floor((s0.beats.length * 2) / 3);
  const k = lines.findIndex((ln) => ln.i >= want);
  await page.click("#play");
  await sleep(6000);
  const a = await state(page);
  await page.click("#play");
  await sleep(800);
  const b = await state(page);
  await page.click("#play");
  await sleep(1500);
  const c = await state(page);
  let jump = "no script line is tied to a later line, so no jump was tested";
  if (k >= 0) {
    const target = s0.beats[lines[k].i].start;
    await page.locator("#script-lines p.seekable").nth(k).click();
    await sleep(1500);
    const d = await state(page);
    const ok = d.t >= target && d.t < target + 3;
    jump = `jumped to line ${lines[k].i + 1} at ${target.toFixed(2)} s, now ${d.t.toFixed(2)} (${ok ? "ok" : "WRONG"}); music ${d.dot ? "on" : "off"}`;
    if (!ok) failures.push(`a jump to line ${lines[k].i + 1} landed at ${d.t.toFixed(2)} s instead of ${target.toFixed(2)}`);
  }
  console.log(`whole files: playing ${a.t.toFixed(2)} s, paused at ${b.t.toFixed(2)}, playing again ${c.t.toFixed(2)} `
    + `(${c.t > b.t ? "carried on" : "STARTED OVER"}); ${jump}`);
  if (!(c.t > b.t)) failures.push("pause and play started the reel over");
  await browser.close();
}

// 3. The 2× toggle: once the files are in, the reel, its music and its clips all run at twice the speed
{
  const { browser, page } = await open(false);
  const s0 = await state(page);
  const t0 = Date.now();
  for (let s = s0; Date.now() - t0 < (3 * s0.total + 6) * 1000; s = await state(page)) {
    const [inMem, files] = (s.mem.match(/(\d+)\/(\d+)/) || []).slice(1).map(Number);
    if (files && inMem >= files) break;
    await sleep(250);
  }
  await page.click("#speed");
  await page.click("#play");
  await sleep(1500);                                   // the music's start, which the reel waits up to 1.5 s for
  const a = await state(page), wa = Date.now();
  const drifts = [];
  for (let k = 0; k < 16; k += 1) {
    await sleep(250);
    const s = await state(page);
    if (s.drift != null && s.t - s.beats[s.i].start > 0.5) drifts.push(s.drift);
    if (s.t >= s.total - 0.5) break;
  }
  const b = await state(page), wb = Date.now();
  const speed = (b.t - a.t) / ((wb - wa) / 1000);
  const media = await page.evaluate(() => ({
    music: (document.querySelector("audio") || {}).playbackRate ?? null,
    clips: [...document.querySelectorAll("video")].filter((v) => v.src && !v.closest(".sheets, dialog")).map((v) => v.playbackRate),
    label: document.querySelector("#speed").textContent }));
  drifts.sort((x, y) => x - y);
  const med = drifts.length ? drifts[Math.floor(drifts.length / 2)] : null;
  console.log(`2× toggle: the button reads ${media.label}; the reel ran ${speed.toFixed(2)}× real time from ${a.t.toFixed(2)} to ${b.t.toFixed(2)} s; `
    + `music at ${media.music ?? "none"}×, clips at ${[...new Set(media.clips)].join("/") || "none"}×`
    + (med != null ? `; clip median ${med.toFixed(3)} s off the clock` : ""));
  if (media.label !== "2×") failures.push(`the speed button reads ${media.label} after one press`);
  if (!(speed > 1.6 && speed < 2.4)) failures.push(`at 2× the reel ran ${speed.toFixed(2)}× real time`);
  if (media.music != null && media.music !== 2) failures.push(`at 2× the music played at ${media.music}×`);
  if (media.clips.some((r) => r !== 2)) failures.push("at 2× a clip played at another speed");
  if (med != null && med > 0.25) failures.push(`at 2× the clips ran ${med.toFixed(2)} s off the reel's clock`);
  await browser.close();
}

console.log(failures.length ? `\nFAIL: ${failures.join("; ")}` : "\nPASS");
process.exit(failures.length ? 1 : 0);
