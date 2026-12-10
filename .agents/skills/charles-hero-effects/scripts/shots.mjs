#!/usr/bin/env node
// Renders a hero page the way it has to be checked, into ./shots/:
//   sheet.jpg       every state at full desktop size, shrunk to 390 px wide, and in a 390 px phone viewport
//   autoplay.jpg    the page opened with no query and no input, once it has played (desktop and phone); the console
//                   says PASS when it reached its final state by itself
//   extremes.jpg    the final state with the pointer pinned at the hero's four corners (the parallax at its largest)
//   cutout.jpg      with --photo '#photo': state 0 with that layer hidden, so the cut-out shows alone
//   move-<n>.jpg    with --moves: each step at 15, 35, 60 and 100% of its move, played at quarter speed
//
//   node shots.mjs index.html --moves --photo '#photo'
//   node shots.mjs index.html --states 0,3 --px 0.5 --py -0.2      # pin the pointer for every state render
//   node shots.mjs index.html --browser webkit        # Safari's engine (npx playwright-core install webkit)
//   node shots.mjs index.html --element '#sheet' --save img/sheet.png --query 'flat=1'   # one element as a picture (2x)
//   node shots.mjs index.html --query 'flat=1'        # extra URL parameters for every shot
//   node shots.mjs examples/wendel --root .           # serve from a folder higher up (the examples import ../../kit)
//
// Needs playwright-core where you run it (npm init -y && npm i -D playwright-core: without a package.json, npm installs
// into a parent folder) and Google Chrome. The page builds its ladder with createHero (kit/hero.js), calls ready(),
// then hero.play(). A URL works too (http://...).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './serve.mjs';

const require = createRequire(path.join(process.cwd(), 'noop.js'));
let pw;
try { pw = require('playwright-core'); } catch {
  console.error('shots.mjs needs playwright-core: run `npm init -y && npm i -D playwright-core` in this folder (or set NODE_PATH)'); process.exit(1);
}
const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const target = argv[0];
if (!target) { console.error('usage: node shots.mjs <page.html | folder | url> [--moves] [--photo "#photo"] [--out shots]'); process.exit(2); }
const out = path.resolve(opt('--out', 'shots'));
fs.mkdirSync(out, { recursive: true });

let base, server;
if (/^https?:/.test(target)) base = target;
else {
  const abs = path.resolve(target), file = fs.statSync(abs).isDirectory() ? 'index.html' : path.basename(abs);
  const root = fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
  // served from the page's parent folder, so a page can reach a sibling kit/ (../kit/hero.js); --root serves from higher up
  const up = path.resolve(opt('--root', path.dirname(root)));
  ({ server, port: base } = await serve(up));
  base = `http://127.0.0.1:${base}/${path.relative(up, root).split(path.sep).join('/')}/${file}`;
}
const engine = opt('--browser', 'chrome');
const browser = engine === 'chrome'
  ? await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] })
  : await pw[engine].launch({ headless: true });
// --query 'flat=1&hide=#photo': extra parameters for every shot (values are encoded here, so # and spaces are safe)
const extra = Object.fromEntries(opt('--query', '').split('&').filter(Boolean).map((kv) => {
  const i = kv.indexOf('='); return i < 0 ? [kv, ''] : [kv.slice(0, i), kv.slice(i + 1)];
}));
const url = (q, withExtra = true) => {
  const all = new URLSearchParams({ ...(withExtra ? extra : {}), ...q }).toString();
  return base + (all ? (base.includes('?') ? '&' : '?') + all : '');
};
const pin = argv.includes('--px') ? { px: opt('--px'), py: opt('--py', '0') } : {};
const DESK = { width: +opt('--width', 1440), height: +opt('--height', 900) }, PHONE = { width: 390, height: 844 };

async function open(viewport, scale, q, withExtra = true) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, hasTouch: viewport.width < 600, isMobile: false });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error(`console ${m.type()}:`, m.text().slice(0, 300)); });
  await page.goto(url(q, withExtra));
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  return { ctx, page };
}
const settle = (page) => page.waitForTimeout(+opt('--settle', 900));

if (argv.includes('--element')) {
  const { ctx, page } = await open(DESK, 2, { state: opt('--state', '0') });
  await settle(page);
  const save = path.resolve(opt('--save', path.join(out, 'element.png')));
  await page.locator(opt('--element')).screenshot({ path: save, omitBackground: true });
  console.log('wrote', save);
  await ctx.close(); await browser.close(); server && server.close(); process.exit(0);
}

// how many steps, and how long play() takes to run them all
const probe = await open(DESK, 1, { state: 0 });
const info = await probe.page.evaluate(() => ({ n: window.hero ? window.hero.effects.length : 0,
  dur: window.hero ? window.hero.effects.reduce((a, f) => a + f.dur, 0) : 0 }));
await probe.ctx.close();
const states = (opt('--states') || Array.from({ length: info.n + 1 }, (_, i) => i).join(',')).split(',').map(Number);

const shots = [];
for (const s of states) {
  const a = await open(DESK, 1, { state: s, ...pin });
  await settle(a.page);
  const desk = path.join(out, `state-${s}-desktop.png`);
  await a.page.screenshot({ path: desk });
  const name = await a.page.evaluate((s) => (s === 0 ? 'clean page' : window.hero.effects[s - 1].name), s);
  await a.ctx.close();
  const b = await open(PHONE, 2, { state: s, ...pin });
  await settle(b.page);
  const phone = path.join(out, `state-${s}-phone.png`);
  await b.page.screenshot({ path: phone });
  await b.ctx.close();
  shots.push({ s, name, desk, phone });
  console.log('state', s, name);
}
const cells = [];
for (const x of shots) {
  cells.push({ src: fs.readFileSync(x.desk), label: `${x.s}: ${x.name} (desktop)`, w: 720 });
  cells.push({ src: fs.readFileSync(x.desk), label: 'desktop shrunk to 390', w: 390 });
  cells.push({ src: fs.readFileSync(x.phone), label: 'phone, 390 wide', w: 390 });
}
await sheet(path.join(out, 'sheet.jpg'), cells, 3, path.basename(base.split('?')[0]));
console.log('wrote', path.join(out, 'sheet.jpg'));

// what a visitor gets: no query, no input. play() waits 0.8 s, then runs every step 0.9 s apart
const budget = 0.8 + info.dur + 0.9 * Math.max(0, info.n - 1) + 4;
const auto = [];
let pass = true;
for (const [vp, scale, label] of [[DESK, 1, 'desktop'], [PHONE, 2, 'phone, 390 wide']]) {
  const { ctx, page } = await open(vp, scale, {}, false);
  const t0 = Date.now();
  const reached = await page.waitForFunction((n) => document.documentElement.dataset.state === String(n) &&
    !document.documentElement.dataset.moving, info.n, { timeout: budget * 1000 }).then(() => true, () => false);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const at = await page.evaluate(() => document.documentElement.dataset.state);
  await settle(page);
  auto.push({ src: await page.screenshot({ type: 'jpeg', quality: 85 }), label: `${label}: ${reached ? `state ${at} after ${secs} s` : `STUCK at state ${at} after ${secs} s`}`, w: vp === DESK ? 960 : 390 });
  pass = pass && reached;
  await ctx.close();
}
await sheet(path.join(out, 'autoplay.jpg'), auto, 2, 'opened with no query and no input');
console.log(pass ? `autoplay PASS: reached state ${info.n} by itself` : `autoplay FAIL: never reached state ${info.n}: call hero.play() after ready()`);

// the parallax at its largest: the final state with the pointer at each corner
const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]], ext = [];
for (const [px, py] of corners) {
  const { ctx, page } = await open(DESK, 1, { state: info.n, px, py });
  await settle(page);
  ext.push({ src: await page.screenshot({ type: 'jpeg', quality: 88 }), label: `pointer at ${px}, ${py}`, w: 960 });
  await ctx.close();
}
await sheet(path.join(out, 'extremes.jpg'), ext, 2, 'final state, pointer pinned at the four corners');
console.log('wrote', path.join(out, 'extremes.jpg'));

if (argv.includes('--photo')) {
  const hide = opt('--photo'), cut = [];
  for (const [vp, scale, label] of [[DESK, 1, 'desktop'], [PHONE, 2, 'phone, 390 wide']]) {
    const { ctx, page } = await open(vp, scale, { state: 0, hide });
    await settle(page);
    cut.push({ src: await page.screenshot({ type: 'jpeg', quality: 88 }), label: `${label}: state 0 without ${hide}`, w: vp === DESK ? 960 : 390 });
    await ctx.close();
  }
  await sheet(path.join(out, 'cutout.jpg'), cut, 2, 'the cut-out alone: is it whole, with nothing extra?');
  console.log('wrote', path.join(out, 'cutout.jpg'));
}

if (argv.includes('--moves')) {
  for (const s of states.filter((s) => s > 0)) {
    const { ctx, page } = await open(DESK, 1, { state: s - 1, ...pin });
    await settle(page);
    const dur = await page.evaluate((s) => window.hero.effects[s - 1].dur, s);
    const frames = [];
    await page.evaluate((s) => { window.hero.to(s, { speed: 0.25 }); }, s);
    const t0 = Date.now();
    for (const f of [0.15, 0.35, 0.6, 1.15]) {
      const wait = f * dur * 4000 - (Date.now() - t0);
      if (wait > 0) await page.waitForTimeout(wait);
      frames.push(await page.screenshot({ type: 'jpeg', quality: 85 }));
    }
    await ctx.close();
    await sheet(path.join(out, `move-${s}.jpg`), frames.map((b, i) => ({ src: b, label: ['15%', '35%', '60%', 'done'][i], w: 960 })), 2,
      `step ${s} mid-move (quarter speed)`);
    console.log('wrote', path.join(out, `move-${s}.jpg`));
  }
}
await browser.close();
server && server.close();
process.exit(pass ? 0 : 1);

// a contact sheet laid out by the browser itself, so this needs nothing but playwright
async function sheet(file, items, cols, title) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 100 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const tiles = items.map((it) => `<figure><img style="width:${it.w}px" src="data:image/${it.src[0] === 0x89 ? 'png' : 'jpeg'};base64,${it.src.toString('base64')}"><figcaption>${it.label}</figcaption></figure>`).join('');
  await page.setContent(`<style>body{margin:0;background:#111;color:#ddd;font:14px/1.3 -apple-system,system-ui,sans-serif;width:max-content}
    h1{font-size:15px;margin:14px 16px 0}main{display:grid;grid-template-columns:repeat(${cols},max-content);gap:14px;padding:14px 16px;align-items:start}
    figure{margin:0}img{display:block}figcaption{padding-top:5px;color:#aaa}</style><h1>${title}</h1><main>${tiles}</main>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 82 });
  await ctx.close();
}
