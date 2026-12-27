// The BID-COIN! photo robot. Runs on GitHub (see .github/workflows/bidcoin-photos.yml), not on Render.
// For every item it finds one freely licensed photo on Wikimedia Commons (through Wikidata's main picture
// for that thing when there is one), shrinks it to a small square .webp, and records who took it.
//
//   node scripts/fetch-bc-images.js            only items that have no photo yet
//   REDO="rolex,lego" node scripts/...          fetch these again (for example after changing their search term)
//   ALL=1 node scripts/...                      fetch everything again
//
// To pick a photo yourself, add a line to server/bc-photo-overrides.json, for example:
//   { "rolex": "File:Rolex Submariner Date.jpg", "lego": "lego bricks pile" }
// A value starting with "File:" is an exact Commons file. Anything else is a Commons search.
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { ITEMS, CONTAINERS } = require('../server/bc-items');
const NTD = require('../server/ntd-items').ITEMS; // Nothing to Declare shares the same photo folder

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'assets', 'bc', 'items');
const SHARDS = Number(process.env.SHARDS || 1); const SHARD = Number(process.env.SHARD || 0); const TAG = SHARDS > 1 ? `.${SHARD}` : ''; // the work can be split over several machines
const STOP_AT = Date.now() + Number(process.env.MINUTES || 40) * 60000; // stop in time to save what we have
const CREDITS = path.join(ROOT, 'public', 'assets', 'bc', `credits${TAG}.json`);
const OVERRIDES = path.join(ROOT, 'server', 'bc-photo-overrides.json');
const WIKIDATA = process.env.WIKIDATA_API || 'https://www.wikidata.org/w/api.php';
const COMMONS = process.env.COMMONS_API || 'https://commons.wikimedia.org/w/api.php';
const UA = 'BID-COIN-party-game/1.2 (https://vgamenight.com; https://github.com/vishnukd22/writers-room) node-fetch';
const SIZE = 520;
const CANDIDATES = path.join(ROOT, 'scripts', `candidates${TAG}.json`); let cands = {}; try { cands = JSON.parse(fs.readFileSync(CANDIDATES, 'utf8')); } catch (e) { cands = {}; } // other photos that would fit, for picking a better one by hand

const BAD_TITLE = /\b(logo|map|diagram|icon|flag|coat of arms|chart|schematic|blueprint|patent|signature|screenshot|banknote|svg|clipart|clip art|drawing|sketch|illustration|engraving|cartoon|poster for)\b/i;
const BAD_DESC = /\b(company|band|film|album|song|single by|television|tv series|organi[sz]ation|village|city|town|family name|given name|surname|disambiguation|human|footballer|actor|singer|rapper|club|magazine|video game|episode|novel|musical group|record label|software|website|fictional|game show|river|mountain|journal|newspaper|scholarly article|scientific article|airline|restaurant chain|football team|sports team|asteroid|genus|species of)\b/i;

const sleep = (t) => new Promise((r) => setTimeout(r, t));
const strip = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

// Wikimedia blocks anyone who asks too fast, so: one request at a time, spaced out, and when it says "wait", we wait
let last = 0; const seen = { asked: 0, waited: 0, codes: {} };
async function get(url, as = 'json') {
  for (let i = 0; i < 6; i++) {
    const gap = Number(process.env.GAP || 1100) - (Date.now() - last); if (gap > 0) await sleep(gap); last = Date.now(); seen.asked++;
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA, 'Accept-Encoding': 'gzip' } });
      if (r.status === 429 || r.status >= 500) { const w = Math.min(90, Number(r.headers.get('retry-after')) || 12 * (i + 1)); seen.waited += w; seen.codes[r.status] = (seen.codes[r.status] || 0) + 1; if (seen.codes[r.status] < 4) console.log(`  asked to wait ${w}s (${r.status}) by ${new URL(url).host}: ${(await r.text()).replace(/\s+/g, ' ').slice(0, 160)}`); await sleep(w * 1000); continue; }
      if (!r.ok) { seen.codes[r.status] = (seen.codes[r.status] || 0) + 1; return null; }
      if (as !== 'json') return Buffer.from(await r.arrayBuffer());
      const j = await r.json();
      if (j.error || (j.warnings && !j.query && !j.search && !j.claims)) { const c = j.error?.code || 'warning'; seen.codes[c] = (seen.codes[c] || 0) + 1; if (seen.codes[c] < 4) console.log(`  answer had an error: ${JSON.stringify(j.error || j.warnings).slice(0, 300)}`); if (j.error) { await sleep(8000 * (i + 1)); continue; } }
      if (!j.query && !j.search && !j.claims) { seen.codes.empty = (seen.codes.empty || 0) + 1; if (seen.codes.empty < 4) console.log(`  empty answer: ${JSON.stringify(j).slice(0, 300)}  ${url.slice(0, 260)}`); }
      return j;
    } catch (e) { await sleep(2500 * (i + 1)); }
  }
  throw new Error('blocked');
}
const qs = (o) => new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...o }).toString();

// Wikidata: the thing's own "main picture" (property P18), when the search finds the thing itself
async function viaWikidata(term) {
  const s = await get(`${WIKIDATA}?${qs({ action: 'wbsearchentities', search: term, language: 'en', type: 'item', limit: '6' })}`);
  const hit = (s?.search || []).find((x) => !BAD_DESC.test(x.description || ''));
  if (!hit) return null;
  const e = await get(`${WIKIDATA}?${qs({ action: 'wbgetclaims', entity: hit.id, property: 'P18' })}`);
  const file = e?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  return file ? `File:${file}` : null;
}
async function fileInfo(title) {
  const r = await get(`${COMMONS}?${qs({ action: 'query', titles: title, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName|License', iiurlwidth: '500' })}`);
  const page = r?.query?.pages?.[0]; const ii = page?.imageinfo?.[0];
  return ii ? { title: page.title, ...ii } : null;
}
function good(ii) {
  if (!ii || !/image\/(jpeg|png|webp)/.test(ii.mime || '')) return false;
  if ((ii.width || 0) < 360 || (ii.height || 0) < 280) return false;
  const ratio = ii.width / ii.height; if (ratio < 0.5 || ratio > 2.1) return false;
  return !BAD_TITLE.test(ii.title || '');
}
// Commons search, best match first, skipping maps, logos, drawings and tiny files
const STOP = new Set(['the', 'and', 'with', 'of', 'a', 'an', 'for', 'old', 'set', 'pile']);
async function viaCommons(term, id) {
  const r = await get(`${COMMONS}?${qs({ action: 'query', generator: 'search', gsrsearch: `${term} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '20', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName|License', iiurlwidth: '500' })}`);
  const pages = (r?.query?.pages || []).map((p) => ({ title: p.title, index: p.index ?? 99, ...(p.imageinfo?.[0] || {}) })).filter(good);
  const words = term.toLowerCase().replace(/[()'"]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
  const hits = (p) => words.filter((w) => p.title.toLowerCase().includes(w)).length;
  pages.sort((a, b) => (hits(b) * 10 - b.index) - (hits(a) * 10 - a.index));
  if (id) cands[id] = [...(cands[id] || []), ...pages.slice(0, 10).map((p) => p.title)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 14);
  return pages[0] && (!words.length || hits(pages[0])) ? pages[0] : null;
}

async function find(item, override) {
  const term = override || item.q || item.name;
  if (/^File:/i.test(term)) { const ii = await fileInfo(term); return ii && ii.thumburl ? ii : null; }
  const plain = term.replace(/^(c|wd):/, '');
  if (/^wd:/.test(term)) { const file = await viaWikidata(plain); if (file) { const ii = await fileInfo(file); if (good(ii)) return ii; } }
  // the full search first, then shorter versions of it (words dropped from the end) until something fits
  const parts = plain.split(/\s+/);
  for (let n = parts.length; n >= Math.min(2, parts.length); n--) { const ii = await viaCommons(parts.slice(0, n).join(' '), item.id); if (ii) return ii; }
  return viaCommons(item.name, item.id);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let credits = {}; try { credits = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'assets', 'bc', 'credits.json'), 'utf8')); } catch (e) { credits = {}; } const before = JSON.stringify(credits); const old = JSON.parse(before);
  let overrides = {}; try { overrides = JSON.parse(fs.readFileSync(OVERRIDES, 'utf8')); } catch (e) { overrides = {}; }
  const redo = new Set(String(process.env.REDO || '').split(/[\s,]+/).filter(Boolean)); const picked = Object.entries(overrides).filter(([id, f]) => (credits[id] || {}).file !== f).map(([id]) => id); picked.forEach((id) => redo.add(id)); // anything whose chosen photo changed
  const all = /^(1|true|yes)$/i.test(process.env.ALL || '');
  const list = [...ITEMS, ...CONTAINERS, ...NTD];
  const todo = list.filter((it, i) => i % SHARDS === SHARD).filter((it) => !process.env.PICKED || redo.has(it.id)).filter((it) => all || redo.has(it.id) || !fs.existsSync(path.join(OUT, `${it.id}.webp`)));
  console.log(`BID-COIN! photos: ${list.length} items, fetching ${todo.length}`);
  const missed = [];
  const one = async (it) => {
    try {
      const ii = await find(it, overrides[it.id]);
      if (!ii || !ii.thumburl) { missed.push(it.id); console.log(`  no photo  ${it.id}  (${it.q})`); return; }
      const buf = await get(ii.thumburl, 'buf');
      if (!buf) { missed.push(it.id); console.log(`  download failed  ${it.id}`); return; }
      await sharp(buf).rotate().flatten({ background: '#fff' }).resize(SIZE, SIZE, { fit: 'cover', position: sharp.strategy.attention }).webp({ quality: 72 }).toFile(path.join(OUT, `${it.id}.webp`));
      const m = ii.extmetadata || {};
      credits[it.id] = { author: strip(m.Artist?.value).slice(0, 140) || 'Unknown', license: strip(m.LicenseShortName?.value) || strip(m.License?.value) || 'see source', page: ii.descriptionurl || '', file: ii.title };
      console.log(`  ok  ${it.id}  <-  ${ii.title}`);
    } catch (e) { missed.push(it.id); console.log(`  error  ${it.id}  ${e.message}`); }
  };
  const line = [...todo]; await Promise.all([1].map(async () => { while (line.length && Date.now() < STOP_AT) await one(line.shift()); }));
  if (Object.keys(cands).length) fs.writeFileSync(CANDIDATES, `${JSON.stringify(cands)}\n`);
  const ordered = Object.fromEntries(Object.keys(credits).filter((k) => JSON.stringify(credits[k]) !== JSON.stringify(old[k])).sort().map((k) => [k, credits[k]]));
  fs.writeFileSync(CREDITS, `${JSON.stringify(ordered, null, 1)}\n`);
  const have = list.filter((it) => fs.existsSync(path.join(OUT, `${it.id}.webp`))).length;
  console.log(`asked ${seen.asked} times, waited ${seen.waited}s, ${JSON.stringify(seen.codes)}`);
  console.log(`\nDone. ${have} of ${list.length} items have a photo.${missed.length ? ` Still missing: ${missed.join(', ')}` : ''}`);
})();
