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

// These synthetic review records are used only in this test process. They are
// NOT actual clinical sign-offs and must never enter knowledgeRegistry.ts.
test('unreviewed knowledge pages are absent from public routes, sitemap and AI discovery', async () => {
  const { KNOWLEDGE_PAGES, KNOWLEDGE_REVIEWS } = await import('../src/seo/knowledgeRegistry.ts');
  const drafts = KNOWLEDGE_PAGES.filter(p => !KNOWLEDGE_REVIEWS[p.path]);
  const sitemap = await (await get('/sitemap.xml')).text();
  const llms = await (await get('/llms.txt')).text();
  const home = await (await get('/')).text();
  for (const page of drafts) {
    const response = await get(page.path);
    assert.equal(response.status, 404, page.path);
    assert.doesNotMatch(await response.text(), new RegExp(page.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.ok(!sitemap.includes('<loc>' + site + page.path + '</loc>'));
    assert.ok(!llms.includes(site + page.path));
    assert.ok(!home.includes('href="' + page.path + '"'));
  }
});

test('review gate rejects missing, altered, invalid and future reviews; synthetic reviewed fixture publishes correctly', async () => {
  const { KNOWLEDGE_PAGES, KNOWLEDGE_REVIEWS, knowledgeFingerprint, isKnowledgeApproved } = await import('../src/seo/knowledgeRegistry.ts');
  const page = KNOWLEDGE_PAGES.find(p => p.path === '/health-concerns/digestion');
  const fixture = { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-01', contentFingerprint: knowledgeFingerprint(page) };
  assert.equal(isKnowledgeApproved(page, undefined), false);
  assert.equal(isKnowledgeApproved(page, { ...fixture, reviewerId: 'not-a-real-doctor' }), false);
  assert.equal(isKnowledgeApproved(page, { ...fixture, coReviewerIds: ['not-a-real-doctor'] }), false);
  assert.equal(isKnowledgeApproved(page, { ...fixture, coReviewerIds: ['doc-sahaj'] }), false);
  assert.equal(isKnowledgeApproved(page, { ...fixture, reviewedOn: '2999-01-01' }), false);
  assert.equal(isKnowledgeApproved(page, { ...fixture, reviewedOn: '2026-02-30' }), false);
  assert.equal(isKnowledgeApproved({ ...page, intro: 'Changed after sign-off' }, fixture), false);
  assert.equal(isKnowledgeApproved(page, fixture), true);
  const previousReview = KNOWLEDGE_REVIEWS[page.path];
  const hubReview = KNOWLEDGE_REVIEWS['/health-concerns'];
  try {
    delete KNOWLEDGE_REVIEWS['/health-concerns'];
    KNOWLEDGE_REVIEWS[page.path] = fixture; // test-only, automatically removed below
    const res = await get(page.path);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('rel="canonical" href="' + site + page.path + '"'));
    assert.match(html, /Clinically reviewed by/);
    assert.doesNotMatch(html,/View consultation options/);
    assert.ok(!html.includes('href="/health-concerns"'), 'unreviewed hub stays unlinked');
    assert.ok(schemas(html).some(s => s['@type'] === 'MedicalWebPage' && s.lastReviewed === fixture.reviewedOn));
    assert.ok((await (await get('/sitemap.xml')).text()).includes('<loc>' + site + page.path + '</loc>'));
    assert.ok((await (await get('/')).text()).includes('href="' + page.path + '"'), 'approved detail is discoverable');
  } finally {
    if (previousReview) KNOWLEDGE_REVIEWS[page.path] = previousReview;
    else delete KNOWLEDGE_REVIEWS[page.path];
    if (hubReview) KNOWLEDGE_REVIEWS['/health-concerns'] = hubReview;
  }
});

test('knowledge registry preserves distinct public URLs and requires valid current sign-offs', async () => {
  const { KNOWLEDGE_PAGES, KNOWLEDGE_REVIEWS, isKnowledgeApproved } = await import('../src/seo/knowledgeRegistry.ts');
  for (const field of ['path', 'title', 'description']) {
    const unique = new Set(KNOWLEDGE_PAGES.map(page => page[field].trim()));
    assert.equal(unique.size, KNOWLEDGE_PAGES.length, 'duplicate ' + field);
  }
  for (const [path, review] of Object.entries(KNOWLEDGE_REVIEWS)) {
    const page = KNOWLEDGE_PAGES.find(p => p.path === path);
    assert.ok(page && isKnowledgeApproved(page, review), 'Missing or stale clinical review: ' + path);
  }
});

test('public product copy is factual and testimonial visibility is paused without mutating stored records', async () => {
  const { publicCatalogueProduct, publicGallerySettings } = await import('../src/utils/publicCatalogueCopy.ts');
  const { INITIAL_PRODUCTS } = await import('../server/seedData.ts');
  const sample = { ...INITIAL_PRODUCTS[0], shortDescription: 'Unverified benefit claim', fullDescription: 'Unverified promise' };
  const copy = publicCatalogueProduct(sample);
  assert.notEqual(copy.shortDescription, sample.shortDescription);
  for (const field of ['price','stockCount','ingredients','usageInstructions','precautions','imageUrl','published']) assert.deepEqual(copy[field],sample[field]);
  assert.equal(sample.shortDescription,'Unverified benefit claim');
  const settings = {galleryItems:[{category:'Testimonial',id:'a'}, {category:'Clinic & Care',id:'b'}]};
  assert.equal(publicGallerySettings(settings).galleryItems.length, 1);
  assert.equal(settings.galleryItems.length,2);
  const gallery = await (await get('/gallery')).text();
  assert.doesNotMatch(gallery,/Patient Testimonials/i);
});

test('live-facing catalogue payload and product SEO use conservative descriptions', async () => {
  const bootstrap = await get('/api/bootstrap');
  assert.equal(bootstrap.status,200);
  const data = await bootstrap.json();
  assert.ok(data.products.length > 0);
  for (const product of data.products) {
    assert.ok(product.shortDescription.length > 0);
    assert.doesNotMatch(product.shortDescription, /Product information: refer to the package label|\[ADD/i);
    assert.equal(product.shortDescription,product.fullDescription);
  }
  assert.ok(!(data.settings.galleryItems || []).some(i=>i.category==='Testimonial'));
  const products = await get('/api/products');
  assert.equal(products.status,200);
  for (const product of (await products.json()).products) {
    assert.doesNotMatch(product.shortDescription, /Product information: refer to the package label|\[ADD/i);
  }
  const item = data.products[0];
  const html = await (await get('/product/'+item.slug)).text();
  const prodSchema = schemas(html).find(s=>s['@type']==='Product');
  assert.ok(prodSchema && typeof prodSchema.description === 'string' && prodSchema.description.length > 0);
  assert.doesNotMatch(prodSchema.description, /Product information: refer to the package label/);
  assert.doesNotMatch(prodSchema.description, /diabetes|blood sugar|heart disease|blood pressure|weight loss|reproductive health/i);
  const shopHtml = await (await get('/shop')).text();
  assert.match(shopHtml, /<h1>Buy Ayurvedic Herbal Tablets Online<\/h1>/);
  const llmsTxt = await (await get('/llms.txt')).text();
  assert.doesNotMatch(llmsTxt, /Product information: refer to the package label/);
  const { buildSitemapXml } = await import('../src/seo/seoConfig.ts');
  assert.match(buildSitemapXml({ products: [{ ...item, updatedAt: '2026-01-01T00:00:00Z' }] }), /<lastmod>2026-12-29<\/lastmod>/);
});

test('all 14 guides and FAQs are published with Dr. Sahaj Shah review, sitemap, and secure admin route', async () => {
  const { GUIDE_PAGES } = await import('../src/seo/guidesRegistry.ts');
  const { resolveSeoForRoute, buildSitemapXml, buildLlmsTxt, buildRobotsTxt } = await import('../src/seo/seoConfig.ts');
  assert.equal(GUIDE_PAGES.length, 14);
  const sitemap = buildSitemapXml({});
  const llms = buildLlmsTxt({});
  const robots = buildRobotsTxt();

  assert.doesNotMatch(robots, /090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114/);
  assert.doesNotMatch(robots, /clinic-portal/);
  assert.equal(resolveSeoForRoute('/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114', {}).statusCode, 404);
  assert.equal(resolveSeoForRoute('/clinic-portal', {}).robots, 'noindex, nofollow');

  for (const g of GUIDE_PAGES) {
    const seo = resolveSeoForRoute(g.path, {});
    assert.equal(seo.statusCode, 200, `${g.path} must be live`);
    assert.match(seo.robots, /^index, follow/);
    assert.equal(seo.title, g.title);
    assert.equal(seo.description, g.metaDescription);
    assert.equal(seo.canonicalUrl, `https://atmiyaayurveda.com${g.path}`);
    assert.match(seo.bodySnapshotHtml, /<h1>/);
    assert.doesNotMatch(seo.bodySnapshotHtml, /DOCTOR TO PROVIDE/i);
    assert.ok(seo.jsonLd.some((s) => s['@type'] === 'BreadcrumbList'));
    assert.match(sitemap, new RegExp(g.path.replace(/\//g, '\\/')));
    assert.match(llms, new RegExp(g.path.replace(/\//g, '\\/')));
    if (g.requiresDoctorReview) {
      assert.match(seo.bodySnapshotHtml, /Reviewed by Dr\. Sahaj S\. Shah/);
    }
  }
});

test('Phase 1 city consultation previews (Mumbai & Pune) pass SEO, PIN, shingle similarity, and redirect checks', async () => {
  const { CITY_CONSULTATION_PAGES, ALL_LOCATIONS, getDisplayPin } = await import('../src/seo/cityConsultationRegistry.ts');
  const { resolveSeoForRoute, buildSitemapXml, getLegacyRedirectTarget } = await import('../src/seo/seoConfig.ts');

  assert.equal(ALL_LOCATIONS.length, 554);
  assert.equal(getLegacyRedirectTarget('/online-ayurvedic-consultation'), '/online-consultation');
  assert.equal(getLegacyRedirectTarget('/ayurvedic-clinic/mumbai/andheri-west'), '/ayurvedic-clinic-andheri-west');

  const sitemap = buildSitemapXml({});
  const shinglesFor = (text) => {
    const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    const set = new Set();
    for (let i = 0; i <= words.length - 5; i++) set.add(words.slice(i, i + 5).join(' '));
    return set;
  };

  const pageShingles = [];
  for (const city of CITY_CONSULTATION_PAGES) {
    const seo = resolveSeoForRoute(city.path, {});
    assert.equal(seo.statusCode, 200);
    assert.equal(seo.robots, 'noindex, nofollow');
    assert.equal(seo.canonicalUrl, `https://atmiyaayurveda.com${city.path}`);
    assert.ok(seo.title.length <= 60, `Title too long: ${seo.title}`);
    assert.ok(seo.description.length <= 155, `Meta too long: ${seo.description}`);
    assert.doesNotMatch(sitemap, new RegExp(city.path.replace(/\//g, '\\/')));
    assert.doesNotMatch(seo.bodySnapshotHtml, /DOCTOR TO PROVIDE/i);
    assert.ok(!seo.jsonLd.some((s) => s['@type'] === 'LocalBusiness' || s['@type'] === 'MedicalClinic' || s['@type'] === 'FAQPage'));
    assert.ok(seo.jsonLd.some((s) => s['@type'] === 'Service' && s.serviceType === 'Online Ayurvedic video consultation'));
    assert.ok(seo.jsonLd.some((s) => s['@type'] === 'BreadcrumbList'));

    // Verify no unverified/mismatched PINs appear on the page
    const unverifiedRows = ALL_LOCATIONS.filter((r) => r.planned_page === city.path && getDisplayPin(r) === '');
    for (const row of unverifiedRows) {
      if (row.source_pins && /^\d{6}$/.test(row.source_pins)) {
        // Ensure source_pins from unverified/mismatched rows aren't leaked alongside that locality
        const escapedLoc = row.locality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        assert.doesNotMatch(seo.bodySnapshotHtml, new RegExp(`${escapedLoc}\\s*\\(${row.source_pins}\\)`));
      }
    }

    const mainText = city.sections
      .map((s) => `${s.heading} ${s.body.join(' ')} ${(s.bullets || []).join(' ')}`)
      .join(' ')
      .replace(/\b(Mumbai|Pune|Pimpri Chinchwad|Chakan|Talegaon Dabhade)\b/gi, 'CITY_NAME');
    pageShingles.push(shinglesFor(mainText));
  }

  // 5-word shingle Jaccard similarity between Mumbai & Pune must be < 0.35
  const [a, b] = pageShingles;
  let inter = 0;
  for (const s of a) if (b.has(s)) inter++;
  const union = a.size + b.size - inter;
  const jaccard = union > 0 ? inter / union : 0;
  assert.ok(jaccard < 0.35, `Jaccard similarity ${jaccard.toFixed(3)} exceeds 0.35`);
});
