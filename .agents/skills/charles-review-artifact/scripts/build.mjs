#!/usr/bin/env node
/* Builds the review page from review.json. The fields are in references/page.md.

   node build.mjs <folder>/review.json [--round]

   Checks every item and file, writes <folder>/index.html, and prints the files to publish. Media paths are relative
   to the folder. --round starts a new round, for an update after they've seen the page: from then on, items you add
   or change are marked New or Updated, and the page opens on those.
   It writes back to review.json: each item's number (n), the round it was added and last changed, and the commit the
   review ends at (head), so the next update starts there. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  console.error("usage: node build.mjs <folder>/review.json [--round]");
  process.exit(2);
}
const jsonPath = path.resolve(file);
const dir = path.dirname(jsonPath);
let doc;
try {
  doc = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
} catch (e) {
  console.error(`error: can't read ${file}: ${e.message}`);
  process.exit(1);
}

const errors = [];
const warns = [];
const STATUS = { done: "Done", differs: "Done differently", partial: "Partly done", "not-done": "Not done", extra: "Not asked for" };
const NEEDS_NOTE = new Set(["differs", "partial", "not-done", "extra"]);
const VIDEO = /\.(mp4|webm)$/i;
const IMAGE = /\.(jpe?g|png|webp|gif)$/i;
const words = (s) => String(s ?? "").trim().split(/\s+/).filter(Boolean).length;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
const abs = (rel) => path.join(dir, rel);
// A file's content, not its date, says whether an item changed: copying or re-cutting the same clip isn't a change.
const sig = (rel) => {
  try {
    return crypto.createHash("sha1").update(fs.readFileSync(abs(rel))).digest("hex").slice(0, 12);
  } catch {
    return "missing";
  }
};

// Rounds: an item is marked when it was added or changed in the latest round.
const stamp = new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
if (args.includes("--round") || !doc.round) doc.round = stamp;
if (!Array.isArray(doc.items) || !doc.items.length) errors.push("items: list at least one change");
const items = Array.isArray(doc.items) ? doc.items : [];
let next = Math.max(0, ...items.map((it) => (Number.isInteger(it.n) ? it.n : 0))) + 1;
const before = doc._built ?? {};
const built = {};
const seenN = new Set();
for (let i = 0; i < items.length; i++) {
  const it = items[i];
  if (!Number.isInteger(it.n)) it.n = next++;
  if (seenN.has(it.n)) errors.push(`item ${it.n}: two items have this number`);
  seenN.add(it.n);
  const media = Array.isArray(it.media) ? it.media : [];
  const h = crypto
    .createHash("sha1")
    .update(JSON.stringify([it.title, it.status, it.ask, it.now, it.note, it.proof, it.code, it.decision, it.steps, media.map((m) => [m.src, m.label, m.whole, sig(m.src ?? ""), m.whole ? sig(m.whole) : ""])]))
    .digest("hex")
    .slice(0, 12);
  if (!it.added) it.added = it.round = doc.round;
  else if (before[it.n] !== h) it.round = doc.round;
  built[it.n] = h;
  const { n, ...rest } = it;
  items[i] = { n, ...rest };
}

// Checks.
const probe = (rel) => {
  const r = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", abs(rel)], { encoding: "utf8" });
  if (r.error) {
    errors.push("ffprobe isn't installed (it comes with ffmpeg)");
    return null;
  }
  try {
    const j = JSON.parse(r.stdout);
    const s = j.streams?.[0];
    return s ? { w: s.width, h: s.height, d: Number(j.format?.duration) || 0 } : null;
  } catch {
    return null;
  }
};
if (!doc.title) errors.push("title: say what was done, in their terms");
else {
  if (/^(review|summary|changes)\b/i.test(doc.title)) warns.push(`title: "${doc.title}" names the page, not the work. Say what was done`);
  if (words(doc.title) > 12) warns.push(`title is ${words(doc.title)} words: keep it under 12`);
}
const used = new Map();
let decisions = 0;
for (const it of items) {
  const at = `item ${it.n}`;
  if (!it.title) errors.push(`${at}: title is missing`);
  else if (words(it.title) > 8) warns.push(`${at}: title is ${words(it.title)} words; name the thing in under 8`);
  if (!STATUS[it.status]) errors.push(`${at}: status is one of ${Object.keys(STATUS).join(", ")}`);
  if (!it.ask && it.status !== "extra") errors.push(`${at}: ask is missing (their words); only an extra has none`);
  if (words(it.ask) > 18) warns.push(`${at}: ask is ${words(it.ask)} words; cut their words to the request`);
  if (!it.now) errors.push(`${at}: now is missing (what it does now, in one sentence)`);
  if (words(it.now) > 30) warns.push(`${at}: now is ${words(it.now)} words; one sentence, under 30`);
  if (NEEDS_NOTE.has(it.status) && !it.note) errors.push(`${at}: a ${it.status} item needs a note (${it.status === "extra" ? "why it was done" : "what's different or missing, and why"})`);
  if (words(it.note) > 30) warns.push(`${at}: note is ${words(it.note)} words; one sentence, under 30`);
  const media = Array.isArray(it.media) ? it.media : [];
  if (!media.length && !it.proof && !it.code && it.status !== "not-done") errors.push(`${at}: show it (media), or prove it (proof or code)`);
  it._media = [];
  for (const m of media) {
    if (!m?.src) {
      errors.push(`${at}: a media entry has no src`);
      continue;
    }
    const isVideo = VIDEO.test(m.src);
    if (!isVideo && !IMAGE.test(m.src)) {
      errors.push(`${at}: ${m.src} is not MP4, WebM, JPEG, PNG, WebP or GIF; run it through clip.mjs`);
      continue;
    }
    if (!fs.existsSync(abs(m.src))) {
      errors.push(`${at}: ${m.src} doesn't exist in ${dir}`);
      continue;
    }
    const poster = m.poster ?? (isVideo ? m.src.replace(VIDEO, ".jpg") : null);
    if (isVideo && !fs.existsSync(abs(poster))) warns.push(`${at}: ${m.src} has no poster (${poster}); clip.mjs makes one`);
    if (m.whole && (!VIDEO.test(m.whole) || !fs.existsSync(abs(m.whole)))) errors.push(`${at}: whole (${m.whole}) must be an MP4 or WebM in the folder`);
    const d = probe(m.src);
    if (!d) {
      errors.push(`${at}: can't read ${m.src}`);
      continue;
    }
    if (isVideo && fs.statSync(abs(m.src)).size > 8e6) warns.push(`${at}: ${m.src} is over 8 MB; trim it or lower clip.mjs --width`);
    for (const f of [m.src, isVideo && fs.existsSync(abs(poster)) ? poster : null, m.whole, m.whole ? m.whole.replace(VIDEO, ".jpg") : null])
      if (f && fs.existsSync(abs(f))) used.set(f, fs.statSync(abs(f)).size);
    it._media.push({ ...m, poster: isVideo && fs.existsSync(abs(poster)) ? poster : null, isVideo, ...d });
  }
  if (it.decision) {
    const dq = it.decision;
    decisions++;
    if (!dq.q || !Array.isArray(dq.options) || dq.options.length < 2 || dq.options.length > 4) errors.push(`${at}: decision needs q and 2 to 4 options`);
    if (dq.pick && !/^[A-D]$/.test(dq.pick)) errors.push(`${at}: decision pick is a letter, A to D`);
  }
}
if (decisions > 5) warns.push(`${decisions} decisions: narrow them to the 5 that block the work`);
const total = [...used.values()].reduce((a, b) => a + b, 0);
if (total > 50e6) warns.push(`the media is ${(total / 1e6).toFixed(0)} MB; one publish carries at most 64 MB, so trim or split clips`);

// Commits, and the commit this review ends at.
let commits = Array.isArray(doc.commits) ? doc.commits : [];
if (doc.commits && !Array.isArray(doc.commits)) {
  const { repo = ".", from, to = "HEAD" } = doc.commits;
  const root = path.resolve(String(repo).replace(/^~(?=$|\/)/, os.homedir()));
  const git = (...a) => spawnSync("git", ["-C", root, ...a], { encoding: "utf8" });
  if (!from) errors.push("commits: give from (the commit the review starts after), or a list of lines");
  else {
    const log = git("log", "--format=%h %s", `${from}..${to}`);
    if (log.status !== 0) errors.push(`commits: git log ${from}..${to} failed in ${repo}: ${log.stderr.trim()}`);
    else commits = log.stdout.trim().split("\n").filter(Boolean);
    const head = git("rev-parse", "--short", to);
    if (head.status === 0) doc.head = head.stdout.trim();
  }
}

for (const w of warns) console.log(`warning  ${w}`);
if (errors.length) {
  for (const e of errors) console.log(`error    ${e}`);
  console.log(`\nNot built: ${errors.length} error(s).`);
  process.exit(1);
}

// The page.
const fresh = (it) => items.some((x) => x.round !== doc.round) && it.round === doc.round;
const anyOld = items.some((x) => x.round !== doc.round);
const freshCount = items.filter(fresh).length;
const counts = Object.keys(STATUS)
  .map((s) => [s, items.filter((it) => it.status === s).length])
  .filter(([, c]) => c);
const tally =
  `<b>${items.length} ${items.length === 1 ? "item" : "items"}</b>: ` +
  counts.map(([s, c]) => `${c} ${STATUS[s].toLowerCase()}`).join(", ") +
  (decisions ? ` · <b>${decisions} need${decisions === 1 ? "s" : ""} you</b>` : "") +
  (anyOld && freshCount ? ` · ${freshCount} new or updated since you last looked` : "");
const chips = items
  .map((it) => `<li><a href="#n${it.n}" data-s="${it.status}"${fresh(it) ? ' class="fresh"' : ""} aria-label="${it.n}: ${esc(it.title)}, ${STATUS[it.status].toLowerCase()}">${it.n}</a></li>`)
  .join("");
const letters = "ABCD";
const decisionHTML = (dq) =>
  `<div class="opts">${dq.options.map((o, i) => `<span><b>${letters[i]}</b> ${fmt(o)}${dq.pick === letters[i] ? '<span class="pick">My pick</span>' : ""}</span>`).join("")}</div>`;
const asks = items.filter((it) => it.decision);
const todo = Array.isArray(doc.todo) ? doc.todo : [];
const needs =
  asks.length || todo.length
    ? `<section class="needs" aria-labelledby="needs-h"><h2 id="needs-h">Needs you</h2>` +
      (asks.length ? `<ol>${asks.map((it) => `<li class="dq"><a href="#n${it.n}">${it.n}</a><div><p>${fmt(it.decision.q)}</p>${decisionHTML(it.decision)}</div></li>`).join("")}</ol>` : "") +
      (todo.length ? `${asks.length ? "<h3>Only you can do</h3>" : ""}<ul class="todo">${todo.map((t) => `<li>${fmt(t)}</li>`).join("")}</ul>` : "") +
      `</section>`
    : "";
const header =
  `<p class="meta">${[doc.project, doc.meta].filter(Boolean).map(fmt).join(" · ")}</p>` +
  `<h1>${fmt(doc.title)}</h1><p class="tally">${tally}</p><ul class="index" aria-label="Items">${chips}</ul>${needs}`;

const dur = (d) => (d >= 1 ? `${Math.round(d)} s` : "");
const figure = (it, m) => {
  const ar = (m.w / m.h).toFixed(4);
  const shape = m.h / m.w > 1.3 ? "tall" : "wide";
  const cap = `${it.n} · ${it.title}${m.label ? ` · ${m.label}` : ""}`;
  const inner = m.isVideo
    ? `<video src="${esc(m.src)}"${m.poster ? ` poster="${esc(m.poster)}"` : ""} muted loop playsinline preload="metadata"></video>`
    : `<img src="${esc(m.src)}" alt="${esc(cap)}" loading="lazy" width="${m.w}" height="${m.h}">`;
  return (
    `<figure class="clip ${shape}" style="--ar:${ar}" data-cap="${esc(cap)}"${m.whole ? ` data-whole="${esc(m.whole)}"` : ""}>` +
    `<button class="frame" type="button" aria-label="Open ${esc(cap)} large">${inner}</button>` +
    `<figcaption>${m.label ? `<b>${fmt(m.label)}</b>` : ""}${m.isVideo && dur(m.d) ? `<span>${dur(m.d)}</span>` : ""}` +
    `${m.whole ? '<button class="pill" type="button" data-open-whole>Whole screen</button>' : ""}</figcaption></figure>`
  );
};
const itemHTML = (it) => {
  const tags = `<p class="tags"><span class="tag" data-s="${it.status}">${STATUS[it.status]}</span>${fresh(it) ? `<span class="tag fresh">${it.added === doc.round ? "New" : "Updated"}</span>` : ""}</p>`;
  const txt =
    `<h3>${fmt(it.title)}</h3>${tags}` +
    (it.ask ? `<p class="ask"><span class="k">You asked</span>“${fmt(it.ask)}”</p>` : "") +
    `<p class="now">${fmt(it.now)}</p>` +
    (it.note ? `<p class="note" data-s="${it.status}">${fmt(it.note)}</p>` : "") +
    (it.proof ? `<p class="proof"><span class="k">Checked</span>${fmt(it.proof)}</p>` : "") +
    (it.code ? `<pre>${esc(it.code)}</pre>` : "") +
    (it.decision ? `<div class="decide"><p>${fmt(it.decision.q)}</p>${decisionHTML(it.decision)}</div>` : "");
  const media = it._media.length
    ? `<div class="media" data-n="${Math.min(it._media.length, 4)}">${it._media.map((m) => figure(it, m)).join("")}${it.steps ? `<p class="steps">${fmt(it.steps)}</p>` : ""}</div>`
    : "";
  return (
    `<article class="item${media ? " has-media" : ""}${fresh(it) ? " fresh" : ""}" id="n${it.n}" data-s="${it.status}">` +
    `<div class="slate"><a class="num" href="#n${it.n}">${it.n}</a><div class="txt">${txt}</div></div>${media}</article>`
  );
};
let main = items.some((it) => it.group) ? "" : '<h2 class="sr">Changes</h2>';
// Once any item has a group, an item without one goes under Other, never under the group before it.
const groupOf = (it) => (items.some((x) => x.group) ? it.group || "Other" : "");
let lastGroup = "";
items.forEach((it, i) => {
  const g = groupOf(it);
  if (g && g !== lastGroup) {
    let j = i;
    while (j < items.length && groupOf(items[j]) === g && !fresh(items[j])) j++;
    const hasFresh = j < items.length && groupOf(items[j]) === g;
    main += `<h2 class="group${hasFresh ? " fresh" : ""}">${fmt(g)}</h2>`;
  }
  lastGroup = g;
  main += itemHTML(it);
});
const limits = Array.isArray(doc.limits) ? doc.limits : [];
if (limits.length || commits.length)
  main +=
    `<div class="after">` +
    (limits.length ? `<section><h2>Not shown or not checked</h2><ul>${limits.map((l) => `<li>${fmt(l)}</li>`).join("")}</ul></section>` : "") +
    (commits.length ? `<section><details><summary>${commits.length} commit${commits.length === 1 ? "" : "s"}</summary><ol>${commits.map((c) => `<li>${fmt(c)}</li>`).join("")}</ol></details></section>` : "") +
    `</div>`;
const filter = anyOld && freshCount
  ? `<span class="lbl" id="show-l">Show</span><div class="seg" role="group" aria-labelledby="show-l"><button type="button" data-show="new" aria-pressed="true">New ${freshCount}</button><button type="button" data-show="all" aria-pressed="false">All ${items.length}</button></div>`
  : "";
const search =
  `A review sheet of recent work on ${doc.project || "a project"}: ${items.length} numbered changes, each with a screen recording, a screenshot or a line of proof, ` +
  `and its status against what was asked, plus any decisions waiting. Reads like a QA sign-off sheet or a film editor's dailies log.`;
const html = fs
  .readFileSync(path.join(HERE, "page.html"), "utf8")
  .replace("{{title}}", esc(doc.title))
  .replace("{{search}}", esc(search))
  .replace("{{show}}", anyOld && freshCount ? ' data-show="new"' : "")
  .replace("{{header}}", header)
  .replace("{{filter}}", filter)
  .replace("{{main}}", main);
const index = path.join(dir, "index.html");
fs.writeFileSync(index, html);

for (const it of items) delete it._media;
doc._built = built;
fs.writeFileSync(jsonPath, JSON.stringify(doc, null, 2) + "\n");

// What to publish: the page and every file it uses. Anything else in media/ stays local.
const files = [{ as: "index.html", path: index }, ...[...used.keys()].sort().map((f) => ({ as: f.split(path.sep).join("/"), path: abs(f) }))];
const mediaDir = abs("media");
const unused = fs.existsSync(mediaDir)
  ? fs.readdirSync(mediaDir).filter((f) => !f.endsWith(".sheet.jpg") && !f.startsWith(".") && !used.has(`media/${f}`))
  : [];
console.log(`Built ${index}`);
console.log(`  ${items.length} items · ${decisions} decision(s) · ${anyOld ? `${freshCount} new or updated this round` : `round ${doc.round}`} · ${files.length} files, ${(total / 1e6).toFixed(1)} MB`);
if (unused.length) console.log(`  not used by the page (left out of the publish): ${unused.join(", ")}`);
console.log(`Publish as "${doc.title}"${doc.artifact ? `, as a new version of ${doc.artifact},` : ""} with these files:`);
console.log(JSON.stringify(files));
