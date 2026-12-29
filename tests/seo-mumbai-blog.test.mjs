import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import worker from '../cf-server/worker.ts';
import { INITIAL_ARTICLES } from '../server/seedData.ts';
const site = 'https://atmiyaayurveda.com';
const index = await readFile(new URL('../index.html', import.meta.url),'utf8');
const env = { ASSETS: { fetch(request) {
  assert.equal(new URL(request.url).pathname, '/index.html');
  return new Response(index, {headers:{'Content-Type':'text/html'}});
}}};
globalThis.fetch = async () => { throw new Error('External fetch disabled in SEO tests'); };
const get = path => worker.fetch(new Request(site + path), env);
const schemas = html => [...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>JSON.parse(x[1]));

test('every public blog has consistent canonical, structured data, sitemap and permanent redirect', async () => {
  const xml = await (await get('/sitemap.xml')).text();
  const articles = INITIAL_ARTICLES;
  assert.ok(articles.length >= 8);
  for (const a of articles) {
    const path = '/blogs/' + a.slug;
    const url = site + path;
    const response = await get(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.deepEqual([...html.matchAll(/<link\s+rel="canonical"\s+href="([^"]+)"/gi)].map(m=>m[1]), [url]);
    assert.match(html, new RegExp('property="og:url" content="' + url + '"'));
    const articleSchema = schemas(html).find(s=>s['@type']==='Article');
    assert.equal(articleSchema.url,url);
    assert.equal(articleSchema.mainEntityOfPage['@id'],url);
    const breadcrumb = schemas(html).find(s=>s['@type']==='BreadcrumbList');
    assert.equal(breadcrumb.itemListElement.at(-1).item,url);
    assert.ok(xml.includes('<loc>'+url+'</loc>'));
    assert.ok(!xml.includes('<loc>'+site+'/journal/'+a.slug+'</loc>'));
    const old = await get('/journal/'+a.slug);
    assert.equal(old.status,301);
    assert.equal(old.headers.get('location'),url);
  }
});

test('My Journal stays separate, and unknown article URLs are real 404s', async()=>{
  const journal=await get('/journal');
  assert.equal(journal.status,200);
  assert.match(await journal.text(), /My Journal/);
  assert.equal((await get('/blogs/does-not-exist-atmiya')).status,404);
});

test('Mumbai consultation priority pages preserve indexable HTML and contextual links', async()=>{
  for(const path of ['/', '/consultations', '/doctors', '/contact', '/ayurvedic-clinic-andheri-west', '/nadi-pariksha-mumbai', '/online-consultation', '/panchakarma-consultation']){
    const r=await get(path);assert.equal(r.status,200,path);
    const html=await r.text();
    assert.ok(html.includes('rel="canonical" href="'+site+path+'"'),path);
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/i,path);
    if (path==='/' || path==='/consultations') {
      for(const dest of ['/ayurvedic-clinic-andheri-west','/nadi-pariksha-mumbai']) assert.ok(html.includes('href="'+dest+'"'));
    }
    if(path==='/') {
      assert.match(html, /<h1[^>]*>Ayurvedic Clinic in Mumbai<\/h1>/i);
      assert.match(html,/href="\/blogs\/understanding-agni"/);
      assert.doesNotMatch(html,/href="\/journal\//);
    }
  }
});

test('both clinic pages have distinct canonical, breadcrumbs, matching FAQs and meaningful content', async () => {
  const paths = ['/ayurvedic-clinic-andheri-west', '/ayurvedic-clinic-malad-west'];
  const xml = await (await get('/sitemap.xml')).text();
  const titles = [];
  for (const path of paths) {
    const r = await get(path);
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes('rel="canonical" href="' + site + path + '"'));
    assert.ok(xml.includes('<loc>' + site + path + '</loc>'));
    assert.ok(!/<meta name="robots" content="[^"]*noindex/i.test(html));
    titles.push(html.match(/<title>(.*?)<\/title>/s)?.[1]);
    const data = schemas(html);
    const clinic = data.find(x => Array.isArray(x['@type']) && x['@type'].includes('MedicalClinic'));
    assert.equal(clinic.url, site + path);
    assert.equal(data.find(x => x['@type'] === 'BreadcrumbList').itemListElement.at(-1).item, site + path);
    const faq = data.find(x => x['@type'] === 'FAQPage');
    assert.equal(faq.mainEntity.length, 5);
    for (const q of faq.mainEntity) assert.ok(html.includes(q.name));
    for (const link of ['/consultations','/contact','/nadi-pariksha-mumbai','/doctors/dr-sahaj-shah','/doctors/dr-pranita-shah', paths.find(x => x !== path)]) {
      assert.ok(html.includes('href="' + link + '"'), link);
    }
    assert.match(html, /₹1,500/);
    assert.match(html, /₹500/);
    if (path.includes('malad')) {
      assert.equal(clinic.address.addressLocality,'Malad West, Mumbai');
      assert.equal(clinic.address.streetAddress, undefined);
      assert.equal(clinic.openingHours, undefined);
      assert.match(html,/full street address shared upon booking/i);
    }
  }
  assert.ok(titles.every(Boolean));
  assert.equal(new Set(titles).size, 2);
});

test('both clinic routes are discoverable from home, consultations and contact; Nadi has matching FAQs', async () => {
  for (const path of ['/', '/consultations', '/contact']) {
    const html = await (await get(path)).text();
    for (const clinic of ['/ayurvedic-clinic-andheri-west','/ayurvedic-clinic-malad-west']) assert.ok(html.includes('href="' + clinic + '"'), path + clinic);
  }
  const html = await (await get('/nadi-pariksha-mumbai')).text();
  const faq = schemas(html).find(x => x['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, 3);
  for (const q of faq.mainEntity) assert.ok(html.includes(q.name));
  assert.match(html, /How It Fits Into Your Visit/);
  assert.ok(html.includes('href="/ayurvedic-clinic-malad-west"'));
});
