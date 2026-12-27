// For each line in photo-terms.txt, fetch up to 8 possible photos and lay them side by side, so a person can pick.
'use strict';
const fs = require('fs'); const path = require('path'); const sharp = require('sharp');
const N = Number(process.env.SHARDS || 1), S = Number(process.env.SHARD || 0);
const L = fs.readFileSync(path.join(__dirname, process.env.TERMS || 'photo-terms4.txt'), 'utf8').trim().split('\n').map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; }).filter((_, i) => i % N === S);
const UA = 'BID-COIN-party-game/1.2 (https://vgamenight.com; https://github.com/vishnukd22/writers-room) node-fetch';
const C = 'https://commons.wikimedia.org/w/api.php', W = 'https://www.wikidata.org/w/api.php';
const sleep = (t) => new Promise((r) => setTimeout(r, t)); let last = 0; const codes = {};
async function get(u, bin) { for (let i = 0; i < 9; i++) { const g = 1000 - (Date.now() - last); if (g > 0) await sleep(g); last = Date.now(); try { const r = await fetch(u, { headers: { 'User-Agent': UA } }); if (r.status === 429 || r.status >= 500) { codes[r.status] = (codes[r.status] || 0) + 1; await sleep(1000 * Math.min(90, Number(r.headers.get('retry-after')) || 10 * (i + 1))); continue; } if (!r.ok) { codes[r.status] = (codes[r.status] || 0) + 1; return null; } if (bin) return Buffer.from(await r.arrayBuffer()); const j = await r.json(); if (j.error) { codes[j.error.code] = (codes[j.error.code] || 0) + 1; if (codes[j.error.code] < 3) console.log(JSON.stringify(j.error).slice(0, 300)); await sleep(9000 + 5000 * i + Math.random() * 6000); continue; } return j; } catch (e) { codes[e.message] = (codes[e.message] || 0) + 1; await sleep(3000); } } return null; }
const q = (o) => new URLSearchParams({ format: 'json', formatversion: '2', ...o }).toString();
const BAD = /\b(logo|map of|diagram|icon|flag|coat of arms|chart|schematic|patent|signature|screenshot|svg|drawing|engraving|poster for)\b/i;
const II = { prop: 'imageinfo', iiprop: 'url|size|mime', iiurlwidth: '330' };
(async () => {
  const D = path.join(__dirname, 'options'); fs.mkdirSync(D, { recursive: true }); const out = {}; const stop = Date.now() + 24 * 60000;
  for (const [id, term] of L) {
    if (Date.now() > stop) break; let list = [];
    const s = await get(`${W}?${q({ action: 'wbsearchentities', search: term, language: 'en', type: 'item', limit: '3' })}`);
    if (s?.search?.length) { const e = await get(`${W}?${q({ action: 'wbgetentities', ids: s.search.map((x) => x.id).join('|'), props: 'claims' })}`); const f = s.search.map((x) => e?.entities?.[x.id]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value).filter(Boolean).slice(0, 2).map((x) => `File:${x}`); if (f.length) { const r = await get(`${C}?${q({ action: 'query', titles: f.join('|'), ...II })}`); list.push(...(r?.query?.pages || []).map((p) => ({ t: p.title, ...(p.imageinfo?.[0] || {}) }))); } }
    const r = await get(`${C}?${q({ action: 'query', generator: 'search', gsrsearch: `${term} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '16', ...II })}`);
    list.push(...(r?.query?.pages || []).sort((a, b) => (a.index ?? 99) - (b.index ?? 99)).map((p) => ({ t: p.title, ...(p.imageinfo?.[0] || {}) })).filter((p) => !BAD.test(p.t)));
    list = list.filter((p, i, a) => p.thumburl && /jpeg|png|webp/.test(p.mime || '') && p.width / p.height < 2.6 && p.height / p.width < 2.4 && a.findIndex((z) => z.t === p.t) === i).slice(0, 8);
    const tiles = []; for (const p of list) { const b = await get(p.thumburl, true); if (b) try { tiles.push({ t: p.t, b: await sharp(b).resize(120, 120, { fit: 'cover', position: sharp.strategy.attention }).jpeg().toBuffer() }); } catch (e) { /* skip */ } }
    out[id] = tiles.map((x) => x.t); if (tiles.length) await sharp({ create: { width: 960, height: 120, channels: 3, background: '#fff' } }).composite(tiles.map((x, i) => ({ input: x.b, left: i * 120, top: 0 }))).jpeg({ quality: 72 }).toFile(path.join(D, `${id}.jpg`));
    console.log(id, term, tiles.length);
  }
  fs.writeFileSync(path.join(D, `options.d${S}.json`), JSON.stringify(out)); console.log('codes', JSON.stringify(codes), Object.keys(out).length, 'of', L.length);
})();
