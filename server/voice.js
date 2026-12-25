'use strict';
// The narrator's voice: ElevenLabs text to speech, with a queue, a cache and graceful fallback.
const crypto = require('crypto');

const KEY = () => process.env.ELEVENLABS_API_KEY || '';
const enabled = () => !!KEY();
const MODEL = () => process.env.ELEVENLABS_MODEL || 'eleven_v3';
const NARRATOR = () => process.env.ELEVENLABS_VOICE_ID || 'iP95p4xoKVk53GoZ742B'; // "Chris": Johnny Primetime, the host
const EXEC = () => process.env.ELEVENLABS_EXEC_VOICE_ID || 'onwK4e9ZLuTAKqWW03F9'; // "Daniel": the Network
// Premade voices used for characters when the narrator doesn't read them. Override with ELEVENLABS_CHARACTER_VOICES.
const DEFAULT_CHAR_VOICES = [
  'cgSgspJ2msm6clMCkdW9', 'nPczCjzI2devNBz1zQrb', 'IKne3meq5aSn9XLyUdCD', 'FGY2WhTYpPnrIDTdsKH5',
  'N2lVS1w4EtoT3dr4eOWO', 'XrExE9yKIg1WjnnlVkGX', 'TX3LPaxmHKxFdv7VOQHJ', 'Xb7hH8MSUJpSbSDYk0k2',
]; // Jessica, Brian, Charlie, Laura, Callum, Matilda, Liam, Alice
const charVoices = () => (process.env.ELEVENLABS_CHARACTER_VOICES ? process.env.ELEVENLABS_CHARACTER_VOICES.split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_CHAR_VOICES);

const store = new Map(); // id -> { buf, ts }
const byKey = new Map(); // voice+text -> Promise<id|null>
const badVoices = new Set();
let v3Broken = false;
const MAX = 400;

// ---------------------------------------------------------------- numbers the way a person says them
// The screen keeps exact amounts ("AED 38,450"). The voice says "thirty-eight and a half thousand dirhams":
// voices slur long digit strings, and nobody says the exact figure out loud anyway.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function words(n) {
  n = Math.floor(Math.abs(n));
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${words(n % 100)}` : ''}`;
  if (n < 1e6) return `${words(Math.floor(n / 1000))} thousand${n % 1000 ? (n % 1000 < 100 ? ' and ' : ' ') + words(n % 1000) : ''}`;
  return `${words(Math.floor(n / 1e6))} million${n % 1e6 ? ` ${words(n % 1e6)}` : ''}`;
}
function spokenAmount(n) {
  n = Math.round(Math.abs(n));
  if (n >= 1e6) { const m = Math.round(n / 1e5) / 10; return `${Number.isInteger(m) ? words(m) : `${words(Math.floor(m))} point ${ONES[Math.round((m % 1) * 10)]}`} million`; }
  if (n >= 10000) { const r = Math.round(n / 500) * 500; return `${words(Math.floor(r / 1000))}${r % 1000 ? ' and a half' : ''} thousand`; }
  return words(n);
}
const num = (s) => Number(String(s).replace(/,/g, ''));
function speakable(t) {
  return String(t || '')
    .replace(/(?:AED|Dhs?)\s?(\d[\d,]*(?:\.\d+)?)(\s+dirhams)?/gi, (_, n) => `${spokenAmount(num(n))} dirhams`)
    .replace(/\$(\d[\d,]*)(\s+Bucks)?/g, (_, n) => `${spokenAmount(num(n))} Bucks`)
    .replace(/\b\d{1,3}(?:,\d{3})+\b/g, (m) => spokenAmount(num(m)));
}

const stripTags = (t) => String(t || '').replace(/\[[^\]]*\]\s*/g, '').replace(/\s+/g, ' ').trim();

// queue so we never hit the plan's concurrency limit.
// Lines a game needs right now jump the queue; lines made ahead of time (prefetch) use at most all but one slot,
// so one game preparing lots of lines can never starve another game that is speaking.
const CONC = Number(process.env.ELEVENLABS_CONCURRENCY || 3);
const BG = CONC > 1 ? CONC - 1 : 1;
let active = 0; const hi = []; const lo = [];
function pump() { while (active < CONC && (hi.length || (lo.length && active < BG))) { const e = hi.length ? hi.shift() : lo.shift(); active++; e.go(); } }
function slot(urgent, key) { return new Promise((go) => { (urgent ? hi : lo).push({ go, key }); pump(); }); }
function release() { active--; pump(); }
function promote(key) { const i = lo.findIndex((e) => e.key === key); if (i >= 0) { hi.push(lo.splice(i, 1)[0]); pump(); } }
// the last few problems, for /voice-check
const recent = [];
// when the plan runs out of credits, stop asking for a while instead of failing on every line
let pausedUntil = 0;
function note(code, body) { if (code === 401 && /quota_exceeded/.test(String(body || ''))) pausedUntil = Date.now() + 10 * 60 * 1000; recent.push({ at: new Date().toISOString(), code, body: String(body || '').slice(0, 200) }); if (recent.length > 10) recent.shift(); }

async function request(text, voice, model, speed) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(`${process.env.ELEVENLABS_BASE || 'https://api.elevenlabs.io'}/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'xi-api-key': KEY(), 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify((() => { const vs = {}; if (speed && speed !== 1) vs.speed = speed; if (voice === MN() && model === 'eleven_v3' && process.env.ELEVENLABS_MN_STABILITY !== 'off') vs.stability = Number(process.env.ELEVENLABS_MN_STABILITY || 0); if (voice === SG() && model === 'eleven_v3' && process.env.ELEVENLABS_SG_STABILITY !== 'off') vs.stability = Number(process.env.ELEVENLABS_SG_STABILITY || 0); /* 0 is v3's loosest, least polished setting */ return Object.keys(vs).length ? { text, model_id: model, voice_settings: vs } : { text, model_id: model }; })()),
    });
    if (!res.ok) { const body = (await res.text()).slice(0, 300); return { error: res.status, body }; }
    return { buf: Buffer.from(await res.arrayBuffer()) };
  } catch (e) { return { error: e.name === 'AbortError' ? 'timeout' : e.message }; } finally { clearTimeout(t); }
}

// Characters use a fast model so scenes play without gaps; the hosts keep the expressive one.
const FAST = () => process.env.ELEVENLABS_FAST_MODEL || 'eleven_flash_v2_5';
let fastBroken = false;
async function synth(text, voice, urgent, fast, speed, key) {
  await slot(urgent, key);
  try {
    if (fast && !fastBroken) {
      let r = await request(stripTags(text), voice, FAST(), speed);
      if (r.error && speed && (r.error === 400 || r.error === 422)) { console.error('[voice] speed refused, using normal speed:', r.body || ''); r = await request(stripTags(text), voice, FAST()); }
      if (!r.error) return { buf: r.buf };
      console.error('[voice] fast model failed, using the normal one:', r.error, r.body || ''); note(r.error, r.body); if (r.error !== 429 && r.error !== 'timeout') fastBroken = true;
    }
    let model = v3Broken ? 'eleven_multilingual_v2' : MODEL();
    let input = model === 'eleven_v3' ? text : stripTags(text);
    // ElevenLabs' v3 model has no speed setting, so speed only goes to the other models
    const sp = model === 'eleven_v3' ? undefined : speed;
    let r = await request(input, voice, model, sp);
    if (r.error && sp && sp !== 1 && (r.error === 400 || r.error === 422)) { console.error('[voice] speed refused, using normal speed:', r.body || ''); r = await request(input, voice, model); }
    if (r.error && model === 'eleven_v3' && (r.error === 400 || r.error === 422 || /model/i.test(r.body || ''))) {
      console.error('[voice] v3 failed, falling back to v2:', r.error, r.body);
      v3Broken = true; model = 'eleven_multilingual_v2'; input = stripTags(text);
      r = await request(input, voice, model);
    }
    if (r.error) { console.error('[voice] error', r.error, r.body || ''); note(r.error, r.body); return { error: r.error }; }
    return { buf: r.buf };
  } finally { release(); }
}

// Returns a promise of an audio id (or null when there is no voice available).
function get(text, voice, urgent = false, fast = false, speed = 1) {
  text = speakable(text);
  if (!enabled() || !stripTags(text) || Date.now() < pausedUntil) return Promise.resolve(null);
  voice = voice || NARRATOR();
  if (badVoices.has(voice)) voice = voice === lgFound ? LG_FALLBACK : NARRATOR();
  const key = `${voice}|${fast ? 'f' : ''}|${speed}|${text}`;
  if (byKey.has(key)) { if (urgent) promote(key); return byKey.get(key); }
  const p = (async () => {
    let r = await synth(text, voice, urgent, fast, speed, key);
    if (r.error && voice !== NARRATOR() && (r.error === 404 || r.error === 400 || r.error === 422)) {
      badVoices.add(voice);
      r = await synth(text, NARRATOR(), urgent, fast, speed, key);
    }
    if (!r.buf) { byKey.delete(key); return null; }
    const id = crypto.randomBytes(8).toString('hex');
    store.set(id, { buf: r.buf, ts: Date.now() });
    if (store.size > MAX) { const old = [...store.entries()].filter(([, x]) => !x.keep).sort((a, b) => a[1].ts - b[1].ts).slice(0, store.size - MAX); old.forEach(([k]) => store.delete(k)); for (const [k, v] of byKey) { v.then((vid) => { if (vid && !store.has(vid)) byKey.delete(k); }); } }
    return id;
  })();
  byKey.set(key, p);
  return p;
}

function audio(id) { return store.get(id)?.buf || null; }

// ---------------------------------------------------------------- Land Grab's narrator
// An English voice with an Indian accent. Set ELEVENLABS_LG_VOICE_ID to choose one yourself.
// Otherwise, on start-up, the most used female Indian-accent English voice in the ElevenLabs
// voice library is added to the account once (named "Land Grab gossip") and used from then on.
const LG_FALLBACK = 'cgSgspJ2msm6clMCkdW9'; // "Jessica", only if the search fails
let lgFound = null;
const LG = () => process.env.ELEVENLABS_LG_VOICE_ID || lgFound || LG_FALLBACK;
const LG_SPEED = () => Math.max(0.7, Math.min(1.2, Number(process.env.ELEVENLABS_LG_SPEED || 1.12)));
async function findIndianVoice() {
  if (!enabled() || process.env.ELEVENLABS_LG_VOICE_ID) return;
  const H = { 'xi-api-key': KEY() };
  try {
    const mine = await fetch('https://api.elevenlabs.io/v1/voices', { headers: H });
    if (mine.ok) { const j = await mine.json(); const have = (j.voices || []).find((v) => /^Land Grab gossip/.test(v.name)); if (have) { lgFound = have.voice_id; console.log('[voice] Land Grab gossip:', have.name); return; } }
    const q = new URLSearchParams({ page_size: '30', language: 'en', accent: 'indian', gender: 'female', sort: 'usage_character_count_1y' });
    const res = await fetch(`https://api.elevenlabs.io/v1/shared-voices?${q}`, { headers: H });
    if (!res.ok) { console.error('[voice] voice library search failed', res.status); return; }
    const list = (await res.json()).voices || [];
    const good = /convers|character|narrat|social|entertain|informative/i;
    const v = list.find((x) => good.test(`${x.use_case || ''} ${x.descriptive || ''}`)) || list[0];
    if (!v) { console.error('[voice] no Indian-accent voice found'); return; }
    const add = await fetch(`https://api.elevenlabs.io/v1/voices/add/${v.public_owner_id}/${v.voice_id}`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ new_name: `Land Grab gossip (${v.name})`.slice(0, 60) }) });
    if (add.ok) { const a = await add.json(); lgFound = a.voice_id || v.voice_id; } else { console.error('[voice] could not add library voice', add.status, (await add.text()).slice(0, 200)); lgFound = v.voice_id; }
    console.log('[voice] Land Grab gossip:', v.name, lgFound);
  } catch (e) { console.error('[voice] Indian voice search error', e.message); }
}
findIndianVoice();

// ---------------------------------------------------------------- BID-COIN!'s auctioneer: fast and lively. Set ELEVENLABS_BC_VOICE_ID to change it.
const BC = () => process.env.ELEVENLABS_BC_VOICE_ID || 'IKne3meq5aSn9XLyUdCD'; // "Charlie"
// RIGGED!'s host, Vince Velvet: a smooth old-school announcer. Set ELEVENLABS_RG_VOICE_ID to change it.
// Shifty Sid, who runs BID-COIN!'s back-room sales: a husky, shady voice. Set ELEVENLABS_BC_SID_VOICE_ID to change it.
const BC_SID = () => process.env.ELEVENLABS_BC_SID_VOICE_ID || 'N2lVS1w4EtoT3dr4eOWO'; // "Callum"
const RG = () => process.env.ELEVENLABS_RG_VOICE_ID || 'nPczCjzI2devNBz1zQrb'; // "Brian"

// Last Night in the Mansion's butler, Mortimer: an older, posh, polite British voice. Set ELEVENLABS_MN_VOICE_ID to change it.
const MN = () => process.env.ELEVENLABS_MN_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb'; // "George"
// Dolly, Shotgun's wedding planner: a worried, fast, slightly frantic voice. Set ELEVENLABS_SG_VOICE_ID to change it.
const SG = () => process.env.ELEVENLABS_SG_VOICE_ID || 'FGY2WhTYpPnrIDTdsKH5'; // "Laura": young, quirky, easily rattled
// Supervisor Brenda, Nothing to Declare's customs supervisor on the tannoy: a dry, confident British voice. Set ELEVENLABS_NTD_VOICE_ID to change it.
const NTD = () => process.env.ELEVENLABS_NTD_VOICE_ID || 'Xb7hH8MSUJpSbSDYk0k2'; // "Alice"

// what /voice-check shows: is the key there, is anything stuck, what went wrong lately, how much of the plan is used
async function status() {
  const out = { outOfCredits: Date.now() < pausedUntil, keySet: enabled(), model: MODEL(), fastModel: FAST(), fastBroken, v3Broken, busy: active, waiting: hi.length + lo.length, recentErrors: recent };
  if (enabled()) {
    try { const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': KEY() } }); if (r.ok) { const j = await r.json(); out.plan = j.tier; out.charactersUsed = j.character_count; out.characterLimit = j.character_limit; out.resetsAt = j.next_character_count_reset_unix ? new Date(j.next_character_count_reset_unix * 1000).toISOString() : null; } else out.plan = `could not read (${r.status})`; } catch (e) { out.plan = `could not read (${e.message})`; }
  }
  return out;
}
// ---------------------------------------------------------------- PLANKED!'s pirates. Both voices were designed for Eleven v4, so they always use it.
// Set ELEVENLABS_PK_CRUMB_VOICE_ID or ELEVENLABS_PK_CHUNK_VOICE_ID to change a voice.
const PK_CRUMB = () => process.env.ELEVENLABS_PK_CRUMB_VOICE_ID || 'foXIVtPud2bVXegs8ibb';
const PK_CHUNK = () => process.env.ELEVENLABS_PK_CHUNK_VOICE_ID || '00zrVqNnhnbqJQNWJdvO';
const PK_MODEL = () => process.env.ELEVENLABS_PK_MODEL || 'eleven_v4';
// Lines that were recorded before are kept as files in public/assets/pk-voice (see /planked/voice-pack), so they cost nothing and play at once.
const pkDir = require('path').join(__dirname, '..', 'public', 'assets', 'pk-voice');
let pkFiles = new Set(); try { pkFiles = new Set(require('fs').readdirSync(pkDir)); } catch (e) { /* none recorded yet */ }
const pkName = (text, voice) => `${crypto.createHash('sha1').update(`${voice}|${text}`).digest('hex').slice(0, 16)}.mp3`;
const pkMade = new Map(); // file name -> { id, fixed }
// Like get(), but keeps the acting directions, uses v4 (v3 if v4 is refused) and never swaps in another narrator: a wrong voice is worse than none.
// Resolves to { id, url } or { error, body }. opts.later: this line isn't needed yet. opts.fixed: part of the game's script, so it goes in the voice pack.
function act(text, voice, opts = {}) {
  const file = pkName(text, voice); if (pkFiles.has(file)) return Promise.resolve({ id: file, url: `/assets/pk-voice/${file}` });
  if (!enabled()) return Promise.resolve({ error: 'no key' });
  const key = `act|${PK_MODEL()}|${voice}|${text}`;
  if (byKey.has(key)) { if (!opts.later) promote(key); return byKey.get(key).then((id) => (id ? { id, url: `/audio/${id}` } : { error: 'failed' })); }
  if (Date.now() < pausedUntil) return Promise.resolve({ error: 'out of credits' });
  let res; const p = (async () => {
    await slot(!opts.later, key);
    let r; try { r = await request(text, voice, PK_MODEL()); if (r.error === 429 || r.error === 'timeout') { await new Promise((q) => setTimeout(q, 1500)); r = await request(text, voice, PK_MODEL()); } if (r.error === 400 || r.error === 422) r = await request(text, voice, 'eleven_v3'); } finally { release(); }
    if (!r.buf) { note(r.error, r.body); console.error('[voice] PLANKED! line failed:', r.error, r.body || ''); byKey.delete(key); res = { error: r.error, body: r.body }; return null; }
    const id = crypto.randomBytes(8).toString('hex'); store.set(id, { buf: r.buf, ts: Date.now(), keep: !!opts.fixed }); if (opts.fixed) pkMade.set(file, id); res = { id, url: `/audio/${id}` }; return id;
  })();
  byKey.set(key, p); return p.then(() => res);
}
// everything recorded so far, as one zip file (stored, not squashed: mp3s are already small)
function pkZip() {
  const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const parts = [], dir = []; let off = 0, n = 0;
  for (const [name, id] of pkMade) { const b = store.get(id)?.buf; if (!b) continue; const nm = Buffer.from(name), k = crc(b), h = Buffer.alloc(30), d = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(33, 12); h.writeUInt32LE(k, 14); h.writeUInt32LE(b.length, 18); h.writeUInt32LE(b.length, 22); h.writeUInt16LE(nm.length, 26); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(20, 4); d.writeUInt16LE(20, 6); d.writeUInt16LE(33, 14); d.writeUInt32LE(k, 16); d.writeUInt32LE(b.length, 20); d.writeUInt32LE(b.length, 24); d.writeUInt16LE(nm.length, 28); d.writeUInt32LE(off, 42); parts.push(h, nm, b); dir.push(d, nm); off += 30 + nm.length + b.length; n++; }
  const D = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(D.length, 12); e.writeUInt32LE(off, 16); return { n, buf: Buffer.concat([...parts, D, e]) };
}
const pkCount = () => ({ files: pkFiles.size, made: pkMade.size });
module.exports = { act, pkZip, pkCount, pkHas: (t, w) => pkFiles.has(pkName(t, w)), PK_CRUMB, PK_CHUNK, status, enabled, get, audio, stripTags, speakable, NARRATOR, EXEC, LG, LG_SPEED, BC, BC_SID, RG, MN, SG, NTD, charVoices };
