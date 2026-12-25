'use strict';
// PLANKED! Pirates have the whole crew on a plank. One player at a time faces a challenge in the hot seat.
// Win: the pirates back off a step. Fail: everyone is pushed a step. Survive the last stand and the rescue ship takes you home.
const crypto = require('crypto');
const voice = require('./voice');
const { SAY, all: allLines } = require('./pk-lines');
const { CH, KEYS } = require('./pk-challenges');

const SPEED = Number(process.env.WR_SPEED || 1);
const ms = (s) => Math.max(30, Math.round(s * 1000 * SPEED));
const uid = () => crypto.randomBytes(6).toString('hex');
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const strip = voice.stripTags;
class Cancelled extends Error {}

const COLORS = ['#FF4F8B', '#3ED6A0', '#FFD23F', '#4FB6FF', '#C58BFF', '#FF8A3D', '#8EE04E', '#FF5A4F'];
const BOT_NAMES = ['Ahmed', 'Bella', 'Carlos', 'Dina', 'Erik', 'Fatima', 'Gopal', 'Hana'];
// the eight prisoners
const CREW = [['granny', 'Granny Grapeshot'], ['nigel', 'Nigel from Accounts'], ['duncan', 'Big Duncan'], ['goat', 'The Goat'], ['chef', 'Chef Pinch'], ['dolores', 'Dolores'], ['boom', 'Baby Boom'], ['tim', 'Tin Tim']];
const MIN = 2; const MAX = 8; const STEPS = 4; const BARRELS = 3; const BARREL_TIME = 8; const CURSE_TIME = 8;
const SEATS = { 2: 10, 3: 12, 4: 12, 5: 10, 6: 12, 7: 14, 8: 16 };
const CURSES = ['patch', 'sick', 'gull', 'hook', 'rum'];
const COUNTDOWN = 3.2;
// how often each challenge is won, for tuning the difficulty from real games (see /planked/stats)
const BOTSTATS = {};
const STATS = { games: 0, rescued: 0, splash: 0, ch: {} };

class Planked {
  constructor(code, hooks, opts = {}) {
    this.kind = 'pk'; this.code = code; this.hooks = hooks; this.test = !!opts.test;
    this.players = []; this.phase = 'LOBBY'; this.d = {}; this.endsAt = null; this.cue = null;
    this.runId = 0; this.waiter = null; this.lastActive = Date.now(); this.syncPending = false;
    this.fx = []; this.fxSeq = 0; this.timers = []; this.taught = false; this.lastSaid = {};
    this.reset();
  }
  reset() { Object.assign(this, { steps: STEPS, seat: 0, seats: 0, stand: null, barrels: BARRELS, smashed: [], curse: null, sat: {}, order: [], deck: [], chState: null, chKey: null, votes: {}, rec: {}, last: null, savedOnce: false, ending: null, failer: null, results: [], over: false, standStart: null }); }

  // ------------------------------------------------------------ plumbing (same pattern as the other games)
  P(id) { return this.players.find((p) => p.id === id); }
  humans() { return this.players.filter((p) => !p.bot); }
  vip() { return this.humans().find((p) => p.connected) || this.players[0]; }
  pub(p) { return p ? { id: p.id, name: p.name, color: p.color, who: p.who, bot: !!p.bot } : null; }
  sync() {
    if (this.syncPending) return; this.syncPending = true;
    setTimeout(() => {
      this.syncPending = false;
      try { this.hooks.toHost(this.view(null)); for (const p of this.players) if (p.connected && !p.bot) this.hooks.toPlayer(p.id, this.view(p)); } catch (e) { console.error('pk sync', e); }
    }, 30);
  }
  progress() { this.lastProgress = Date.now(); }
  setPhase(phase, d = {}, seconds = null) { this.progress(); this.phase = phase; this.d = d; this.endsAt = seconds ? Date.now() + ms(seconds) : null; this.lastActive = Date.now(); this.sync(); this.botTurn(); }
  sfx(name) { this.fxSeq++; this.fx.push({ id: this.fxSeq, name }); if (this.fx.length > 14) this.fx.shift(); this.sync(); }
  guard(g) { if (g !== this.runId) throw new Cancelled(); }
  later(g, t, fn) { const h = setTimeout(() => { if (g !== this.runId) return; try { fn(); } catch (e) { console.error('pk timer', e); } }, t); this.timers.push(h); if (this.timers.length > 300) this.timers = this.timers.slice(-150); return h; }
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }
  wait(duration, doneFn = null) {
    if (this.waiter) this.waiter.resolve('replaced');
    return new Promise((resolve) => {
      const w = { doneFn, resolve: (r) => { if (this.waiter === w) this.waiter = null; clearTimeout(w.t); resolve(r); } };
      w.t = setTimeout(() => w.resolve('time'), Math.max(30, duration)); this.waiter = w; if (doneFn && doneFn()) w.resolve('done');
    });
  }
  check() { const w = this.waiter; if (w && w.doneFn && w.doneFn()) w.resolve('done'); }
  wake(reason) { if (this.waiter) this.waiter.resolve(reason); }
  skip(byId) { if (byId && byId !== this.vip()?.id) return; if (['LOBBY', 'END', 'PLAY', 'CARD', 'VOTE'].includes(this.phase)) return; this.cue = null; this.wake('skip'); }
  pause(g, s) { return this.wait(ms(s)).then(() => this.guard(g)); }
  shiftClock(dt) { if (this.d.go) this.d.go += dt; if (this.d.curseUntil) this.d.curseUntil += dt; const s = this.chState; if (s) for (const k of ['at', 'at2', 't0']) if (s[k]) s[k] += dt; if (s && this.chKey === 'watch' && s.go) s.go += dt; }

  // ------------------------------------------------------------ the pirates' voices
  vid(who) { return who === 'chunk' ? voice.PK_CHUNK() : voice.PK_CRUMB(); }
  // never the same line twice in a row
  line(k) { const a = SAY[k]; if (!Array.isArray(a)) return a; let t; let n = 0; do { t = pick(a); } while (a.length > 1 && t === this.lastSaid[k] && n++ < 9); this.lastSaid[k] = t; return t; }
  estimate(text) { return Math.min(16000, 600 + strip(text).length * 62); }
  async makeCue(text, who, opts) {
    const r = await Promise.race([voice.act(text, this.vid(who), { fixed: !opts.named }).catch(() => null), new Promise((q) => setTimeout(() => q(null), opts.maxWait || 6000))]);
    return { id: uid(), text: strip(text), audio: r?.url || null, who, mood: opts.mood || null };
  }
  async say(g, text, opts = {}) {
    if (!strip(text)) return 'empty';
    const who = opts.who || 'crumb'; this.cueSeq = (this.cueSeq || 0) + 1;
    const cue = await this.makeCue(text, who, opts); this.guard(g);
    this.cue = cue; this.cueDone = null; this.sync(); this.progress();
    const est = this.estimate(text);
    const r = await this.wait(cue.audio ? est * 1.7 + 3000 : est * 1.4 + 900, () => this.cueDone === cue.id || this.cue !== cue);
    this.guard(g); if (this.cue === cue) { this.cue = null; this.sync(); } return r;
  }
  async sayOver(g, text, opts = {}) { if (!strip(text)) return; const seq = (this.cueSeq = (this.cueSeq || 0) + 1); const cue = await this.makeCue(text, opts.who || 'crumb', { maxWait: 1200, ...opts }); if (g !== this.runId || seq !== this.cueSeq) return; this.cue = cue; this.check(); this.sync(); }
  cueFinished(id) { this.cueDone = id; if (this.cue && this.cue.id === id) this.cue = null; this.check(); }
  prefetchAll() { if (this.madeAll) return; this.madeAll = true; for (const [who, t] of allLines()) voice.act(t, this.vid(who), { later: true, fixed: true }).catch(() => {}); }
  // lines with this player's name in them, made while people are still joining. Two each, so nobody waits.
  named(p, k) { p.lines = p.lines || {}; if (!p.lines[k]) { p.lines[k] = pick(SAY[k]).replace(/\{n\}/g, p.name); } return p.lines[k]; }
  prefetchNames(p) { if (p.bot) return; for (const k of ['joinName', 'grabName']) voice.act(this.named(p, k), this.vid('crumb'), { later: k !== 'joinName' }).catch(() => {}); }

  // ------------------------------------------------------------ lobby
  join(name, token) {
    this.lastActive = Date.now();
    if (token) { const p = this.players.find((x) => x.token === token); if (p) return { player: p }; }
    name = clip(name, 12); if (!name) return { error: 'Enter your name' };
    const same = this.players.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (same && !same.bot && !same.connected) { same.token = uid(); return { player: same }; }
    if (same) return { error: 'That name is taken' };
    if (this.phase !== 'LOBBY') return { error: 'This game has already started. Wait for the next one.' };
    if (this.players.length >= MAX) return { error: `The plank is full (${MAX} players)` };
    const p = this.newPlayer(name, false); this.players.push(p); this.prefetchAll(); this.prefetchNames(p); this.welcomeLine(p); this.sync();
    return { player: p };
  }
  // the Captain insults people as they come aboard, one at a time
  welcomeLine(p) {
    const now = Date.now(); if (this.players.length > MAX || now - (this.lastRoast || 0) < 6500) return; this.lastRoast = now;
    this.sayOver(this.runId, this.named(p, 'joinName'), { named: true, maxWait: 9000 }).catch(() => {});
  }
  newPlayer(name, bot) {
    const used = new Set(this.players.map((x) => x.color)); const free = CREW.map((c) => c[0]).filter((w) => !this.players.some((x) => x.who === w));
    return { id: uid(), token: uid(), name, color: COLORS.find((c) => !used.has(c)) || pick(COLORS), connected: true, bot, who: pick(free) };
  }
  addBot(fromVip = false) {
    if ((!this.test && !fromVip) || this.phase !== 'LOBBY' || this.players.length >= MAX) return { error: 'No room for more bots' };
    const name = BOT_NAMES.find((n) => !this.players.some((p) => p.name === n)) || `Bot ${this.players.length + 1}`;
    this.players.push(this.newPlayer(name, true)); this.sync(); return { ok: true };
  }
  removeBots() { if (this.phase !== 'LOBBY') return; this.players = this.players.filter((p) => !p.bot); this.sync(); }
  setConnected(id, on) { const p = this.P(id); if (p) { p.connected = on; this.lastActive = Date.now(); this.check(); this.sync(); } }
  setWho(id, w) { const p = this.P(id); if (!p || !CREW.some((c) => c[0] === w) || this.players.some((x) => x !== p && x.who === w)) return { error: 'Someone already picked that one' }; p.who = w; this.sync(); return { ok: true }; }
  kick(byId, target) { if (this.phase !== 'LOBBY' || this.vip()?.id !== byId) return; this.players = this.players.filter((p) => p.id !== target); this.hooks.kicked?.(target); this.sync(); }

  start(byId) {
    if (byId && this.vip()?.id !== byId) return { error: 'Only the first player can start' };
    if (this.phase !== 'LOBBY') return {};
    this.players = this.players.filter((p) => p.connected);
    if (this.players.length < MIN) return { error: `PLANKED! needs at least ${MIN} players. Add a bot from the first phone.` };
    this.reset(); this.prefetchAll(); this.seats = Number(process.env.PK_SEATS) || SEATS[Math.min(8, this.players.length)];
    this.players.forEach((p) => { this.rec[p.id] = { win: 0, near: 0, fail: 0, late: 0, smash: 0, smashEarly: 0, seen: [] }; this.sat[p.id] = 0; });
    const g = ++this.runId; this.startWatchdog(g);
    this.run(g).catch((e) => { if (!(e instanceof Cancelled)) { console.error('pk run error', e); this.finish(g, this.steps > 0 ? 'rescued' : 'splash'); } });
    return {};
  }
  playAgain(byId) { if (this.phase !== 'END' || this.vip()?.id !== byId) return; this.runId++; this.clearTimers(); this.players = this.players.filter((p) => p.connected); this.cue = null; this.reset(); this.setPhase('LOBBY', {}); }
  startWatchdog(g) {
    clearInterval(this.dog); this.progress();
    this.dog = setInterval(() => {
      if (g !== this.runId || this.phase === 'END' || this.phase === 'LOBBY') { clearInterval(this.dog); return; }
      if (!this.pauseInfo && Date.now() - this.lastProgress > 110000) { console.error(`pk ${this.code}: stuck in ${this.phase}, moving on`); this.progress(); this.cue = null; if (this.chState) this.over = true; this.wake('watchdog'); this.sync(); }
    }, 5000);
  }

  // ------------------------------------------------------------ the voyage
  async run(g) {
    this.skipIntro = false; this.cue = null; this.setPhase('INTRO', { step: 'welcome' });
    await this.say(g, this.line('welcome'), { mood: 'boom' });
    if (!this.skipIntro) { this.setPhase('INTRO', { step: 'chunk' }); await this.say(g, this.line('chunkHello'), { who: 'chunk' }); }
    if (this.taught && !this.skipIntro) { this.setPhase('INTRO', { step: 'rules' }); await this.say(g, SAY.rulesShort); }
    else for (const s of ['rules', 'rules2', 'rules3']) { if (this.skipIntro) break; this.setPhase('INTRO', { step: s }); await this.say(g, SAY[s]); }
    this.taught = true;
    for (this.seat = 1; this.seat <= this.seats; this.seat++) { await this.hotSeat(g); if (this.steps <= 0) return this.ends(g, 'splash'); }
    await this.lastStand(g);
    return this.ends(g, this.steps > 0 ? 'rescued' : 'splash');
  }
  // everyone sits once before anyone sits twice
  nextSeat() {
    const on = this.players.filter((p) => p.connected || p.bot); const pool = on.length ? on : this.players; const least = Math.min(...pool.map((p) => this.sat[p.id]));
    let c = pool.filter((p) => this.sat[p.id] === least); if (c.length > 1) c = c.filter((p) => p.id !== this.lastSat); return pick(c);
  }
  level() {
    if (process.env.PK_LEVEL) return Number(process.env.PK_LEVEL); // testing only
    const R = this.results || []; const wins = R.filter((r) => r === 'win').length; const hot = R.slice(-4).reduce((n, r) => n + (r === 'win' ? 1 : r === 'fail' ? -1 : 0), 0);
    if (this.stand) return Math.max(1, Math.min(5, 4 + (wins / Math.max(1, R.length) > 0.6 ? 1 : 0) - (this.steps <= 1 ? 1 : 0)));
    if (this.seat <= 2) return 1; const f = this.seat / this.seats; let lv = f <= 0.34 ? 2 : f <= 0.67 ? 3 : 4;
    // the secret helper: easier on the last step or after a run of fails, harder when the crew is miles from the edge or on a roll
    if (this.steps <= 1) lv--; else if (this.steps >= STEPS) lv++;
    if (hot >= 3) lv++; else if (hot <= -2) lv--;
    return Math.max(1, Math.min(5, lv));
  }
  // three cards, never the same challenge again until the pack runs out, and nothing this player has already faced if we can help it
  cards(p) {
    if (process.env.PK_ONLY) { const k = process.env.PK_ONLY.split(','); return [0, 1, 2].map((i) => k[(this.seat + i) % k.length]); } // testing only
    if (this.deck.length < 3) this.deck = [...this.deck, ...shuffle(KEYS.filter((k) => !this.deck.includes(k)))];
    const seen = this.rec[p.id].seen; const good = this.deck.filter((k) => !seen.includes(k)); return [...good, ...this.deck.filter((k) => !good.includes(k))].slice(0, 3);
  }
  async hotSeat(g) {
    const p = this.nextSeat(); this.lastSat = p.id;
    this.setPhase('GRAB', { who: p.id }); this.sfx('grab');
    const named = !p.bot && this.sat[p.id] === 0; await this.say(g, named ? this.named(p, 'grabName') : this.line('grab'), { named });
    await this.pause(g, 0.9);
    const res = await this.round(g, p);
    this.sat[p.id]++; await this.move(g, p, res);
    this.curse = res === 'fail' && this.steps > 0 && this.seat < this.seats ? pick(CURSES) : null;
    if (this.curse) { this.setPhase('CURSE', { curse: this.curse }); this.sfx('curse'); await this.say(g, SAY.curse[this.curse], { mood: 'evil' }); await this.pause(g, 0.4); }
    else if (this.steps === 1 && res !== 'win' && this.seat < this.seats) await this.say(g, this.line('lastStep'), { mood: 'whisper' });
    else if (this.steps === STEPS && this.seat > 2 && Math.random() < 0.35 && this.seat < this.seats) await this.say(g, this.line('safe'));
  }
  // pick a card, hear the rule, play it, hear the verdict
  async round(g, p) {
    const cards = this.cards(p); this.picked = null;
    this.setPhase('CARD', { who: p.id, n: 3, picked: null }, 9); this.sayOver(g, this.stand ? SAY.standGo[this.stand.i] : this.line('card'));
    await this.wait(ms(9), () => this.picked != null); this.guard(g);
    const i = this.picked ?? Math.floor(Math.random() * 3); const key = cards[i]; const C = CH[key]; const lv = this.level();
    this.deck = this.deck.filter((k) => k !== key); this.rec[p.id].seen.push(key);
    this.chKey = key; this.chState = C.make(lv); this.chLevel = lv; this.over = false; this.lateMode = false;
    this.d = { who: p.id, n: 3, picked: i, key }; this.endsAt = null; this.sfx('flip'); this.sync(); await this.pause(g, 1.1);
    const go = Date.now(); const need = key === 'steady' && !p.bot ? 6 : 0; // time to turn on tilt
    this.setPhase('READY', { who: p.id, key, need }); if (SAY.ch[key]) await this.say(g, SAY.ch[key]); else { this.sfx('grace'); await this.wait(ms(4.6)); this.guard(g); } { const left = ms(need) - (Date.now() - go); if (left > 0) await this.wait(left, () => this.chState.tilt); this.guard(g); }
    const start = Date.now() + ms(COUNTDOWN); this.setPhase('PLAY', { who: p.id, key, go: start, curse: this.curse, curseUntil: this.curse ? start + ms(CURSE_TIME) : null, total: C.secs }, C.secs + COUNTDOWN); this.sfx('count');
    await this.pause(g, COUNTDOWN);
    const api = this.api(g); C.begin?.(this.chState, api); this.live = true; this.sync(); if (p.bot) this.botPlay(g, p, api);
    let warned = false; let quiet = false;
    while (!this.over) {
      const left = this.endsAt - Date.now(); if (left <= 0) { if (C.grace && !this.lateMode) { this.lateMode = true; this.endsAt = Date.now() + ms(C.grace); this.sfx('grace'); this.sync(); continue; } break; }
      const warnAt = left - ms(10); const next = !warned && C.secs > 20 && warnAt > 0 ? warnAt + 40 : left;
      await this.wait(next, () => this.over || this.bumped); this.guard(g); if (this.bumped) { this.bumped = false; warned = false; continue; }
      if (!this.over && !warned && C.secs > 20 && this.endsAt - Date.now() <= ms(10.2) && this.endsAt - Date.now() > ms(6)) { warned = true; if (!this.cue && Math.random() < 0.75) this.sayOver(g, this.line('ten')); }
    }
    this.live = false; this.over = true; const left = Math.max(0, this.endsAt - Date.now());
    let res = C.result(this.chState); if (process.env.PK_RES) res = pick(process.env.PK_RES.split(',')); // testing only
    const st = (STATS.ch[key] = STATS.ch[key] || {}); { const b = (BOTSTATS[key] = BOTSTATS[key] || { win: 0, near: 0, fail: 0 }); if (p.bot) b[res]++; } if (!p.bot) { const r = (st[lv] = st[lv] || { win: 0, near: 0, fail: 0 }); r[res]++; }
    const rec = this.rec[p.id]; rec[res]++; if (res === 'win' && left < ms(3) && !C.noBarrel) rec.late++; if (res !== 'win') this.failer = p.id; this.curse = null; this.results = [...(this.results || []), res];
    this.cue = null; this.cueSeq++; this.setPhase('VERDICT', { who: p.id, key, res }); this.sfx('freeze'); await this.pause(g, 1.15);
    this.d.shown = true; this.sfx(res); this.sync();
    await this.say(g, this.stand && res === 'win' ? this.line('standWin') : this.line(res), { mood: res }); await this.pause(g, 0.35);
    this.chState = null; this.chKey = null; return res;
  }
  api(g) {
    return { sync: () => this.sync(), sfx: (n) => this.sfx(n), after: (t, fn) => this.later(g, Math.max(20, t * Math.min(1, SPEED)), () => { fn(); this.sync(); }), done: () => { this.over = true; this.check(); }, late: () => this.lateMode, relay: (o) => this.hooks.host?.('pk:in', o), fuse: (t) => { this.lateMode = false; this.endsAt = Date.now() + t * SPEED; this.bumped = true; this.check(); this.sync(); }, extend: (t) => { this.endsAt = Math.max(this.endsAt, Date.now() + t * Math.min(1, SPEED)); this.bumped = true; this.check(); this.sync(); } };
  }
  async move(g, p, res) {
    const from = this.steps; let to = from + (res === 'win' ? 1 : res === 'fail' ? -1 : 0); to = Math.max(0, Math.min(this.stand ? 2 : STEPS, to)); let saved = false;
    if (to === 0 && !this.stand && this.players.some((x) => !this.sat[x.id])) { to = 1; saved = true; this.savedOnce = true; }
    this.steps = to; this.setPhase('MOVE', { who: p.id, res, from, to, saved });
    if (res === 'fail') {
      await this.pause(g, 0.35); await this.say(g, this.line('chunkPush'), { who: 'chunk' });
      this.d.poke = true; this.sfx('poke'); this.sync(); await this.pause(g, to === 0 ? 1.9 : 2.6);
      if (saved) { this.d.save = true; this.sfx('save'); this.sync(); await this.say(g, this.line('chunkSave'), { who: 'chunk' }); await this.say(g, SAY.saveMad, { mood: 'fail' }); }
    } else if (res === 'win') { this.d.poke = true; this.sfx('back'); this.sync(); await this.pause(g, from === to ? 1.6 : 2.1); if (Math.random() < 0.3) await this.say(g, this.line('chunkWin'), { who: 'chunk' }); } else { this.d.poke = true; this.sfx('phew'); this.sync(); await this.pause(g, 2.3); }
  }
  // the rescue ship is coming, the plank gets sawn, and the crew picks one player for three challenges in a row
  async lastStand(g) {
    this.curse = null; this.stand = { i: 0, n: 3, who: null, res: [] };
    this.setPhase('SAW', { from: this.steps, to: Math.min(2, this.steps) }); this.sfx('bell'); await this.say(g, SAY.stand, { mood: 'panic' });
    this.d.saw = true; this.sfx('saw'); this.sync(); await this.pause(g, 1.6); this.steps = Math.min(2, this.steps); this.sync(); await this.say(g, SAY.chunkSaw, { who: 'chunk' });
    this.votes = {}; this.setPhase('VOTE', { step: 'vote' }, 25); this.sayOver(g, SAY.vote, { mood: 'whisper' });
    await this.wait(ms(25), () => this.humans().filter((p) => p.connected).every((p) => this.votes[p.id]) && this.players.filter((p) => p.bot).every((p) => this.votes[p.id])); this.guard(g);
    const n = {}; Object.values(this.votes).forEach((v) => { n[v] = (n[v] || 0) + 1; }); const live = this.players.filter((p) => p.connected || p.bot); const top = Math.max(0, ...Object.values(n)); const who = top ? pick(live.filter((p) => n[p.id] === top)) || pick(live) : pick(live);
    this.stand.who = who.id; this.d = { step: 'result', win: who.id }; this.endsAt = null; this.sfx('right'); this.sync(); await this.say(g, pick(SAY.standPick).replace(/\{n\}/g, who.name), { named: true, mood: 'evil' });
    this.setPhase('GRAB', { who: who.id, stand: true }); this.sfx('grab'); await this.pause(g, 2.2);
    for (let i = 0; i < 3; i++) { this.stand.i = i; const res = await this.round(g, who); this.stand.res.push(res); this.sat[who.id]++; await this.move(g, who, res); if (this.steps <= 0) return; }
  }
  async ends(g, ending) {
    this.ending = ending; STATS.games++; STATS[ending]++; this.setPhase('ENDING', { ending, step: 'go' }); this.sfx(ending);
    if (ending === 'rescued') { await this.pause(g, 3.6); await this.say(g, this.line('rescued'), { mood: 'panic' }); this.d = { ending, step: 'crumb' }; this.sfx('crumbfall'); this.sync(); await this.pause(g, 1.9); await this.say(g, this.line('chunkBye'), { who: 'chunk' }); } else { await this.pause(g, 6.4); await this.say(g, this.line('splash'), { mood: 'bliss' }); this.d = { ending, step: 'under' }; this.sync(); await this.pause(g, 1); await this.say(g, this.line('under'), { mood: 'whisper' }); await this.pause(g, 1.2); }
    this.finish(g, ending); await this.say(g, this.line('awards'));
  }
  finish(g, ending) {
    if (g !== this.runId) return; const r = Object.entries(this.rec); const top = (k) => [...r].sort((a, b) => b[1][k] - a[1][k])[0]; const out = []; const add = (title, who, text) => { if (out.length < 3 && !out.some((a) => a.who === who[0] && r.length > 2)) out.push({ title, who: who[0], text }); };
    const w = top('win'); if (w && w[1].win) add('Nerves of Steel', w, `Won ${w[1].win} hot seat${w[1].win > 1 ? 's' : ''}`);
    const e = top('smashEarly'); if (e && e[1].smashEarly) add('Barrel Waster', e, 'Smashed the rum far too early');
    const l = top('late'); if (l && l[1].late) add('Last-Second Legend', l, 'Won with almost no time left');
    const s = top('smash'); if (s && s[1].smash) add('Rum Hero', s, `Smashed ${s[1].smash} barrel${s[1].smash > 1 ? 's' : ''}`);
    const f = top('fail'); if (f && f[1].fail) add('Shark Bait', f, `Got everyone pushed ${f[1].fail} time${f[1].fail > 1 ? 's' : ''}`);
    const nr = top('near'); if (nr && nr[1].near) add('So Close', nr, `${nr[1].near} near miss${nr[1].near > 1 ? 'es' : ''}`);
    this.ending = ending; this.setPhase('END', { ending, awards: out, failer: this.failer, steps: this.steps }); this.sfx('prizes');
  }

  // ------------------------------------------------------------ what players do
  act(pid, a) {
    const me = this.P(pid); if (!me) return { error: 'Not in a game' };
    this.lastActive = Date.now(); const vip = this.vip()?.id === pid;
    switch (a.type) {
      case 'c': if (this.live && !this.over && this.d.who === pid && this.phase === 'PLAY') { CH[this.chKey].input(this.chState, a, this.api(this.runId)); if (a.k !== 'pos' && a.k !== 'cur') this.progress(); } return {};
      case 'card': if (this.phase === 'CARD' && this.d.who === pid && this.picked == null && [0, 1, 2].includes(a.i)) { this.picked = a.i; this.check(); } return {};
      case 'tilt': if (this.chState && this.d.who === pid) { this.chState.tilt = true; this.check(); } return {};
      case 'smash': return this.smash(me);
      case 'vote': if (this.phase === 'VOTE' && this.d.step === 'vote' && this.P(a.id)) { this.votes[pid] = a.id; this.check(); this.sync(); } return {};
      case 'start': return this.start(pid);
      case 'who': if (this.phase !== 'LOBBY') return {}; return this.setWho(pid, a.w);
      case 'again': this.playAgain(pid); return {};
      case 'menu': if (this.phase === 'END' && vip) this.hooks.menu?.(); return {};
      case 'skip': this.skip(pid); return {};
      case 'skipIntro': if (vip && this.phase === 'INTRO') { this.skipIntro = true; this.cue = null; this.wake('skip'); } return {};
      case 'addBot': if (this.phase === 'LOBBY' && vip) return this.addBot(true); return {};
      case 'removeBots': if (this.phase === 'LOBBY' && vip) this.removeBots(); return {};
      case 'kick': this.kick(pid, a.id); return {};
      default: return {};
    }
  }
  // the shared rum: 8 more seconds, and everyone sees who did it
  smash(me) {
    if (this.phase !== 'PLAY' || !this.live || this.over || this.d.who === me.id || !this.barrels || CH[this.chKey].noBarrel || Date.now() - (this.lastSmash || 0) < 700) return {};
    this.lastSmash = Date.now(); const left = this.endsAt - Date.now(); this.barrels--; this.rec[me.id].smash++; if (left > ms(12)) this.rec[me.id].smashEarly++;
    if (this.lateMode) { this.lateMode = false; this.endsAt = Date.now() + ms(BARREL_TIME); } else this.endsAt += ms(BARREL_TIME);
    this.smashed.push({ id: uid(), who: me.id, at: Date.now() }); this.bumped = true; this.sfx('barrel'); this.check(); this.sync();
    if (!this.cue) this.sayOver(this.runId, this.barrels === 0 ? SAY.barrelLast : this.line('barrel'), { mood: 'fail' }); return { ok: true };
  }
  // robot players, for testing and for short-handed crews
  botTurn() {
    const g = this.runId; const bots = this.players.filter((p) => p.bot); if (!bots.length) return;
    if (this.phase === 'CARD' && this.P(this.d.who)?.bot) this.later(g, ms(1.6 + Math.random() * 1.6), () => { if (this.phase === 'CARD' && this.picked == null) { this.picked = Math.floor(Math.random() * 3); this.check(); } });
    if (this.phase === 'VOTE' && this.d.step === 'vote') for (const b of bots) this.later(g, ms(1.5 + Math.random() * 5), () => { if (this.phase === 'VOTE' && !this.votes[b.id]) { this.votes[b.id] = pick(this.players).id; this.check(); this.sync(); } });
  }
  botPlay(g, p, api) {
    const key = this.chKey; const C = CH[key]; const s = this.chState; const skill = [0.86, 0.78, 0.7, 0.62, 0.55][this.chLevel - 1];
    const step = () => { if (this.over || !this.live || this.chState !== s) return; const a = C.bot(s, skill); if (a) C.input(s, a, api); this.later(g, Math.max(15, C.pace * SPEED * (0.7 + Math.random() * 0.6)), step); }; this.later(g, Math.max(15, 900 * SPEED), step);
  }

  // ------------------------------------------------------------ what each screen sees
  view(me) {
    const ph = this.phase; const d = this.d; const C = this.chKey ? CH[this.chKey] : null; const s = this.chState; const playing = ph === 'PLAY' || ph === 'VERDICT';
    const v = {
      game: 'pk', phase: ph, code: this.code, endsAt: this.endsAt, now: Date.now(), vipId: this.vip()?.id, test: this.test, d: { ...d },
      players: this.players.map((p) => ({ ...this.pub(p), connected: p.connected, sat: this.sat[p.id] || 0 })),
      steps: this.steps, maxSteps: STEPS, barrels: this.barrels, seat: this.seat, seats: this.seats, curse: this.curse, fx: this.fx, ending: this.ending, failer: this.failer,
      stand: this.stand ? { i: this.stand.i, n: 3, who: this.stand.who, res: this.stand.res } : null, late: !!this.lateMode && ph === 'PLAY', smash: this.smashed.length ? this.smashed[this.smashed.length - 1] : null,
      ch: C ? { key: this.chKey, title: C.title, short: C.short, shout: !!C.shout, secs: C.secs, noBarrel: !!C.noBarrel, live: !!this.live, pub: playing ? C.pub(s, ph === 'VERDICT') : null } : null,
    };
    if (ph === 'LOBBY') { v.min = MIN; v.crew = CREW.map(([k, n]) => ({ k, n, by: this.players.find((p) => p.who === k)?.id || null })); }
    if (ph === 'VOTE') v.votes = d.step === 'result' || !me ? Object.entries(this.votes).map(([a, b]) => [a, b]) : [];
    if (!me) { v.cue = this.cue; v.joinUrl = this.joinUrl; v.qr = this.qr; v.voiceOn = voice.enabled() || voice.pkCount().files > 0; } else { const mine = d.who === me.id; v.me = { ...this.pub(me), vip: this.vip()?.id === me.id, seat: mine, vote: this.votes[me.id] || null, priv: mine && C && ph === 'PLAY' ? C.priv(s) : null }; if (this.chKey === 'steady' && ph === 'READY') v.needTilt = true; }
    return v;
  }
}
module.exports = { Planked, CREW, STATS, BOTSTATS };
