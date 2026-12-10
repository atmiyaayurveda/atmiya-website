#!/usr/bin/env node
/* Turns a recording or a screenshot into what the review page shows, plus a sheet to check it by.

   node clip.mjs <in.mp4 | in.mov | in.png | in.jpg> <folder>/media/<name> [options]
     --from 1.2 --to 7.5   keep this part of a recording, in seconds
     --crop x,y,w,h        keep this region, in the input's pixels
     --width 720           widest output in px (default 720 for a tall phone screen, else 1600; never upscales)
     --poster 6.8          the poster's time in the finished clip (default 0.4 s before the end: the after state)
     --audio               keep the sound, only when the sound is part of the change

   A recording becomes <name>.mp4 (H.264 at 60 fps, which every browser plays), <name>.jpg (its poster) and
   <name>.sheet.jpg (12 frames, their times printed below). A screenshot becomes <name>.jpg. Read the sheet before
   using the clip: it's how you see what the clip shows. */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const fail = (message) => {
  console.error(`error: ${message}`);
  process.exit(1);
};
const opt = {};
const pos = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) pos.push(argv[i]);
  else if (argv[i] === "--audio") opt.audio = true;
  else opt[argv[i].slice(2)] = argv[++i];
}
const [input, base] = pos;
if (!input || !base) fail("usage: node clip.mjs <in.mp4 | in.png> <folder>/media/<name> [--from s] [--to s] [--crop x,y,w,h] [--poster s]");
if (!fs.existsSync(input)) fail(`${input} doesn't exist`);
const outBase = path.resolve(base.replace(/\.(mp4|jpe?g|png)$/i, ""));
fs.mkdirSync(path.dirname(outBase), { recursive: true });

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.error) fail(`${cmd} isn't installed (${r.error.message})`);
  if (r.status !== 0) fail(`${cmd} failed: ${r.stderr.trim().split("\n").slice(-3).join(" ")}`);
  return r.stdout;
};
const probe = (f) => {
  const j = JSON.parse(run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", f]));
  const v = j.streams.find((s) => s.codec_type === "video");
  if (!v) fail(`${f} has no picture`);
  return { w: v.width, h: v.height, d: Number(j.format.duration) || 0, audio: j.streams.some((s) => s.codec_type === "audio") };
};
const mb = (f) => { const b = fs.statSync(f).size; return b < 1e6 ? `${Math.round(b / 1e3)} KB` : `${(b / 1e6).toFixed(1)} MB`; };
const short = (f) => path.relative(process.cwd(), f) || f;

const src = probe(input);
let [cw, ch] = [src.w, src.h];
const filters = [];
if (opt.crop) {
  const [x, y, w, h] = opt.crop.split(",").map(Number);
  if ([x, y, w, h].some((n) => !Number.isFinite(n)) || x + w > src.w || y + h > src.h) fail(`--crop ${opt.crop} doesn't fit inside ${src.w}x${src.h}`);
  filters.push(`crop=${w}:${h}:${x}:${y}`);
  [cw, ch] = [w, h];
}
const tall = ch / cw > 1.3;
const maxW = Number(opt.width ?? (tall ? 720 : 1600));
filters.push(`scale='min(${maxW},iw)':-2:flags=lanczos`);

if (/\.(png|jpe?g|webp|heic|tiff?)$/i.test(input)) {
  const jpg = `${outBase}.jpg`;
  run("ffmpeg", ["-v", "error", "-y", "-i", input, "-vf", filters.join(","), "-q:v", "2", jpg]);
  const d = probe(jpg);
  console.log(`${short(jpg)}  ${d.w}x${d.h}  ${mb(jpg)}`);
  process.exit(0);
}

const from = Number(opt.from ?? 0);
const to = Math.min(Number(opt.to ?? src.d), src.d);
const len = to - from;
if (!(len > 0)) fail(`--from ${from} --to ${to} keeps nothing of a ${src.d.toFixed(1)} s recording`);
const mp4 = `${outBase}.mp4`;
run("ffmpeg", [
  "-v", "error", "-y", "-fflags", "+igndts", "-ss", String(from), "-t", String(len), "-i", input,
  "-vf", filters.join(","), "-fps_mode", "cfr", "-r", "60",
  "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-profile:v", "high", "-pix_fmt", "yuv420p",
  ...(opt.audio && src.audio ? ["-c:a", "aac", "-b:a", "128k"] : ["-an"]),
  "-movflags", "+faststart", mp4,
]);
const out = probe(mp4);

// The poster is what shows before a clip plays, or if it never does, so it shows the result.
const posterAt = Math.min(Math.max(Number(opt.poster ?? out.d - 0.4), 0), Math.max(out.d - 0.05, 0));
const jpg = `${outBase}.jpg`;
run("ffmpeg", ["-v", "error", "-y", "-ss", String(posterAt), "-i", mp4, "-frames:v", "1", "-q:v", "3", jpg]);

const times = Array.from({ length: 12 }, (_, i) => (out.d * (i + 0.5)) / 12);
const pick = times.map((t) => `eq(n\\,${Math.floor(t * 60)})`).join("+");
const [cols, rows, tile] = tall ? [6, 2, 180] : [4, 3, 300];
const sheet = `${outBase}.sheet.jpg`;
run("ffmpeg", [
  "-v", "error", "-y", "-i", mp4,
  "-vf", `select='${pick}',scale=${tile}:-2,tile=${cols}x${rows}:padding=6:margin=6:color=0x2a2b2d`,
  "-fps_mode", "vfr", "-frames:v", "1", "-q:v", "4", sheet,
]);

console.log(`${short(mp4)}  ${out.w}x${out.h}  ${out.d.toFixed(1)} s  ${mb(mp4)}`);
console.log(`${short(jpg)}  poster at ${posterAt.toFixed(1)} s`);
console.log(`${short(sheet)}  frames at ${times.map((t) => t.toFixed(1)).join(" ")} s, left to right, top to bottom`);
if (out.d > 20) console.log("note: over 20 s. Split it into one clip per step unless it's one unbroken flow.");
if (fs.statSync(mp4).size > 4e6) console.log("note: over 4 MB. Trim it, or lower --width.");
