#!/usr/bin/env node
// A depth map without Python: Depth Anything V2 Small (Apache-2.0) run in headless Chrome with transformers.js, on the
// GPU through WebGPU (or WebAssembly), saved as an 8-bit PNG where white is near. About 50 MB downloaded once (the model
// and the runtime, kept in ~/.cache/charles-hero-effects/chrome), then a few seconds a photo.
//
//   node depth-web.mjs photo.jpg photo-depth-raw.png
//
// Needs playwright-core where you run it (npm init -y && npm i -D playwright-core) and Google Chrome. It saves the
// download of PyTorch, not the prep: run scripts/depth_prep.py (uv) on the result before a page uses it. The raw map
// tore a cab's wing mirror at the parallax's full move.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const require = createRequire(path.join(process.cwd(), 'noop.js'));
let pw;
try { pw = require('playwright-core'); } catch {
  console.error('depth-web.mjs needs playwright-core: run `npm init -y && npm i -D playwright-core` in this folder (or set NODE_PATH)'); process.exit(1);
}
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('usage: node depth-web.mjs photo.jpg photo-depth-raw.png'); process.exit(2); }
const photo = fs.readFileSync(src);
const type = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }[path.extname(src).toLowerCase()] || 'image/jpeg';
const PAGE = `<!doctype html><meta charset="utf-8"><script type="module">
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
try {
  const device = navigator.gpu && (await navigator.gpu.requestAdapter()) ? 'webgpu' : 'wasm';
  const est = await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', { device, dtype: device === 'webgpu' ? 'fp16' : 'q8' });
  const r = await est(location.origin + '/photo');
  const d = r.depth, c = document.createElement('canvas'); c.width = d.width; c.height = d.height;
  const x = c.getContext('2d'), im = x.createImageData(d.width, d.height);
  for (let i = 0; i < d.width * d.height; i++) { const v = d.data[i * d.channels]; im.data.set([v, v, v, 255], i * 4); }
  x.putImageData(im, 0, 0);
  window.__done = { device, png: c.toDataURL('image/png') };
} catch (e) { window.__done = { error: String(e && e.stack || e) }; }
</script>`;
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/photo')) { res.writeHead(200, { 'Content-Type': type }); return res.end(photo); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(PAGE);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const profile = path.join(os.homedir(), '.cache', 'charles-hero-effects', 'chrome');
fs.mkdirSync(profile, { recursive: true });
const ctx = await pw.chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const page = ctx.pages()[0] || await ctx.newPage();
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.__done, null, { timeout: 600000 });
const r = await page.evaluate(() => window.__done);
await ctx.close(); server.close();
if (r.error) { console.error(r.error); process.exit(1); }
fs.writeFileSync(out, Buffer.from(r.png.split(',')[1], 'base64'));
console.log(out, `(${r.device}, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
