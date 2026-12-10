#!/usr/bin/env node
/* Records a website for a review page: real speed, full resolution, 60 fps, with each tap shown as a dot.

   node web.mjs <url | file.html> <out.mp4 | out.png> [options]
     --size 390x844     viewport in CSS px (default 390x844, a phone; 1440x900 for a laptop)
     --scale 3          device pixel ratio (default 3 under 600 px wide, else 2)
     --steps flow.mjs   `export default async (page) => {...}` runs while recording;
                        `export async function setup(page) {...}` runs first and isn't recorded
     --scheme dark      light (default) or dark
     --tail 1200        ms to keep recording after the steps end, so the result settles on screen
     --load             start recording before the page loads, to show its entrance (setup runs first)
     --full             with out.png: the whole page, not only the viewport

   out.png or out.jpg takes a still once the steps have run; out.mp4 records them.
   Then: node clip.mjs out.mp4 <folder>/media/<n> to trim it and make its poster and sheet.
   Needs Playwright (playwright-core) and Chrome: npm install --prefix <this folder> if it's missing. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const fail = (message) => {
  console.error(`error: ${message}`);
  process.exit(1);
};

const opt = {};
const pos = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) pos.push(argv[i]);
  else if (["load", "full"].includes(argv[i].slice(2))) opt[argv[i].slice(2)] = true;
  else opt[argv[i].slice(2)] = argv[++i];
}
const [target, outArg] = pos;
if (!target || !outArg) fail("usage: node web.mjs <url | file.html> <out.mp4 | out.png> [--size 390x844] [--steps flow.mjs] (options at the top of this file)");
const out = path.resolve(outArg);
const still = /\.(png|jpe?g)$/i.test(out);
if (!still && !/\.mp4$/i.test(out)) fail("the output is .mp4 for a recording, or .png/.jpg for a still");
fs.mkdirSync(path.dirname(out), { recursive: true });

// Playwright from this folder, the project, NODE_PATH or the global packages.
function loadPlaywright() {
  const bases = [HERE, process.cwd()];
  const g = spawnSync("npm", ["root", "-g"], { encoding: "utf8" });
  if (g.status === 0) bases.push(path.dirname(g.stdout.trim()));
  for (const base of bases)
    for (const name of ["playwright-core", "playwright"]) {
      try {
        return createRequire(path.join(base, "noop.js"))(name);
      } catch {}
    }
  fail(`Playwright is missing. Run: npm install --prefix "${HERE}"`);
}

const [width, height] = String(opt.size ?? "390x844").split("x").map(Number);
if (!width || !height) fail("--size is WIDTHxHEIGHT, like 390x844");
const phone = width < 600;
const scale = Number(opt.scale ?? (phone ? 3 : 2));
const url = /^[a-z][a-z0-9+.-]*:/i.test(target) ? target : pathToFileURL(path.resolve(target)).href;
const steps = opt.steps ? await import(pathToFileURL(path.resolve(opt.steps)).href) : {};

// A grey dot wherever a pointer goes down, so a clip shows what was tapped. Trusted events only: the app's own
// synthetic clicks don't get one.
const TAPS = `addEventListener("pointerdown", (e) => {
  if (!e.isTrusted) return;
  const s = e.pointerType === "mouse" ? 24 : 36, d = document.createElement("div");
  d.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;border-radius:50%;left:" + (e.clientX - s / 2) +
    "px;top:" + (e.clientY - s / 2) + "px;width:" + s + "px;height:" + s + "px;background:rgba(120,120,128,.38);" +
    "box-shadow:0 0 0 1.5px rgba(255,255,255,.9),0 1px 6px rgba(0,0,0,.3);transition:opacity .3s ease-out,transform .3s ease-out";
  document.documentElement.appendChild(d);
  setTimeout(() => { d.style.opacity = "0"; d.style.transform = "scale(1.35)"; }, 240);
  setTimeout(() => d.remove(), 640);
}, true);`;

const CHROMES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];
const executablePath = CHROMES.find((p) => p && fs.existsSync(p));
const { chromium } = loadPlaywright();
// The scale flag makes Chrome paint, and so stream, at device pixels; emulation alone streams CSS pixels.
const browser = await chromium
  .launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: [`--force-device-scale-factor=${scale}`, "--hide-scrollbars", "--force-color-profile=srgb"],
  })
  .catch((e) => fail(`couldn't start Chrome (${e.message.split("\n")[0]}). Install Chrome or set CHROME_PATH.`));
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: scale,
  isMobile: phone,
  hasTouch: phone,
  colorScheme: opt.scheme === "dark" ? "dark" : "light",
});
await context.addInitScript(TAPS);
const page = await context.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(e.message));
// A missing favicon is noise, not a problem with the change.
const favicon = (url = "") => /\/favicon\.ico(\?|$)/.test(url);
page.on("console", (m) => m.type() === "error" && !favicon(m.location()?.url) && problems.push(m.text()));
page.on("response", (r) => r.status() >= 400 && !favicon(r.url()) && problems.push(`HTTP ${r.status()} ${r.url()}`));

const settle = () =>
  page.evaluate(async () => {
    await document.fonts?.ready;
    await Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((ok) => (i.onload = i.onerror = ok))));
  });

const done = async (summary) => {
  await browser.close();
  console.log(summary);
  console.log(problems.length ? `console: ${problems.length} problem(s), first: ${problems.slice(0, 2).join(" | ")}` : "console: clean");
};

if (still || !opt.load) {
  await page.goto(url, { waitUntil: "load" });
  await settle();
  if (steps.setup) await steps.setup(page);
}

if (still) {
  if (steps.default) await steps.default(page);
  await page.waitForTimeout(Number(opt.tail ?? 600));
  await page.screenshot({ path: out, fullPage: !!opt.full, ...(/\.jpe?g$/i.test(out) ? { quality: 90 } : {}) });
  await done(`${outArg}  ${width * scale}px wide still`);
  process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "review-web-"));
const frames = [];
await page.screencast.start({
  size: { width: width * scale, height: height * scale },
  quality: 90,
  onFrame: ({ data, timestamp }) => {
    const f = path.join(tmp, `${String(frames.length).padStart(6, "0")}.jpg`);
    fs.writeFileSync(f, data);
    frames.push({ f, t: timestamp });
  },
});
if (opt.load) {
  if (steps.setup) await steps.setup(page);
  await page.goto(url, { waitUntil: "load" });
} else await page.waitForTimeout(400);
if (steps.default) await steps.default(page);
await page.waitForTimeout(Number(opt.tail ?? 1200));
const end = Date.now();
await page.screencast.stop();
if (!frames.length) fail("no frames came through; is the page blank?");

// Chrome sends a frame only when the screen changes, so each frame lasts until the next one.
let list = "ffconcat version 1.0\n";
frames.forEach(({ f, t }, i) => {
  const next = i + 1 < frames.length ? frames[i + 1].t : end;
  list += `file '${f}'\nduration ${Math.max((next - t) / 1000, 0.001).toFixed(4)}\n`;
});
list += `file '${frames.at(-1).f}'\n`;
fs.writeFileSync(path.join(tmp, "list.txt"), list);
const enc = spawnSync(
  "ffmpeg",
  ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt"), "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
    "-fps_mode", "cfr", "-r", "60", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out],
  { encoding: "utf8" },
);
fs.rmSync(tmp, { recursive: true, force: true });
if (enc.status !== 0) fail(`ffmpeg couldn't encode the frames: ${(enc.stderr || enc.error?.message || "").trim()}`);
const size = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", out], { encoding: "utf8" }).stdout.trim();
await done(`${outArg}  ${size.replace(",", "x")}  ${((end - frames[0].t) / 1000).toFixed(1)} s  ${frames.length} frames`);
