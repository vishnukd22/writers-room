'use strict';
// NOTHING TO DECLARE: airport customs, push-your-luck.
// Each round one player is the customs officer. Every traveller gets a suitcase and a dodgy offer of contraband,
// and decides how much to sneak in. More contraband pays more, but the bag gets heavier on the scale.
// The officer can only search a few bags. Smuggled goods pay out; caught, you pay a fine to the officer;
// a clean bag searched, the officer pays you. Bribes go to the officer for every bag waved through.
// Supervisor Brenda runs the hall over the tannoy. Biscuit the beagle can sniff one bag per round.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const voice = require('./voice');
const photos = require('./bc-photos');
const { SAY } = require('./ntd-lines');
const { CATS, ITEMS, BY_ID } = require('./ntd-items');

photos.register(ITEMS);

const SPEED = Number(process.env.WR_SPEED || 1);
const ms = (s) => Math.max(30, Math.round(s * 1000 * SPEED));
const uid = () => crypto.randomBytes(6).toString('hex');
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const strip = voice.stripTags;
const fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const aed = (n) => `AED ${Math.round(n).toLocaleString('en-US')}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
class Cancelled extends Error {}

const COLORS = ['#E8553D', '#1E9C93', '#F2B33D', '#3A6EA5', '#C25B8C', '#6E9C3A', '#8C5BC2', '#D9822B'];
const BOT_NAMES = ['Ahmed', 'Bella', 'Carlos', 'Dina', 'Erik', 'Fatima', 'Gopal', 'Hana'];
const MIN = 2; const MAX = 8;
const START_CASH = 10000;
const OFFER = 3; // contraband items on offer to each traveller each round
const COVER = 2; // legal items already in every suitcase
const FINE = 0.5; // caught: pay the officer half the street value
const COMP = 4000; // a clean bag searched: the officer pays this
const BRIBE_MAX = 10000; const BRIBE_STEP = 1000;
const LUCKY = 1.5; // the poorest traveller's offer is worth this much more
const SPEAK = 1.12; // Brenda talks a little faster than ElevenLabs' normal pace
const PACK_T = 40; const TALK_T = 20;
// what each piece of contraband sells for in this game: big enough to be worth the risk, from silly to serious
const STREET = {
  'ntd-cash': 14000, 'ntd-gold-bar': 14000, 'ntd-rolex': 12000, 'ntd-u238': 11000, 'ntd-ivory': 10000, 'ntd-macaw': 9000,
  'ntd-beluga': 8000, 'ntd-behike': 7000, 'ntd-hoverboard': 6000, 'ntd-fake-lv': 5000, 'ntd-fireworks': 5000, 'ntd-jamon': 4500,
  'ntd-vapes': 4000, 'ntd-haggis': 3500, 'ntd-durian': 3500, 'ntd-mimolette': 3000, 'ntd-kinder': 3000, 'ntd-gum': 2500,
  'ntd-poppy-bagels': 2500, 'ntd-beach-sand': 2500,
};
const CONTRA = ITEMS.filter((i) => i.cat === 'contra' && STREET[i.id]);
const LEGAL_ITEMS = ITEMS.filter((i) => i.cat !== 'contra');
// how many searches the officer gets, by how many travellers there are
const searchesFor = (t) => clamp(Math.round(t / 2.5), 1, 3);

function bustPool() {
  let nums = [];
  try { nums = fs.readdirSync(path.join(__dirname, '..', 'public', 'assets', 'img')).map((f) => /^bust-(\d+)\.(png|jpe?g|webp)$/i.exec(f)).filter(Boolean).map((m) => Number(m[1])); } catch (e) { nums = []; }
  return nums.length >= 4 ? [...new Set(nums)].sort((a, b) => a - b) : [...Array(16).keys()].map((i) => i + 1);
}

class NothingToDeclare {
  constructor(code, hooks, opts = {}) {
    this.kind = 'ntd'; this.code = code; this.hooks = hooks; this.test = !!opts.test;
    this.players = []; this.phase = 'LOBBY'; this.d = {}; this.endsAt = null; this.cue = null;
    this.runId = 0; this.waiter = null; this.lastActive = Date.now(); this.syncPending = false;
    this.fx = []; this.fxSeq = 0; this.timers = []; this.busts = bustPool(); this.taught = false;
    this.reset();
  }
  reset() { Object.assign(this, { round: -1, rounds: 0, officer: null, bags: [], sniffed: false, searches: 0, searchesLeft: 0, lucky: null, deskBag: null, lastBribeLine: 0 }); }

  // ------------------------------------------------------------ plumbing (same pattern as the other games)
  P(id) { return this.players.find((p) => p.id === id); }
  humans() { return this.players.filter((p) => !p.bot); }
  vip() { return this.humans().find((p) => p.connected) || this.players[0]; }
  pub(p) { return p ? { id: p.id, name: p.name, color: p.color, bust: p.bust, bot: !!p.bot } : null; }
  sync() {
    if (this.syncPending) return; this.syncPending = true;
    setTimeout(() => {
      this.syncPending = false;
      try { this.hooks.toHost(this.view(null)); for (const p of this.players) if (p.connected && !p.bot) this.hooks.toPlayer(p.id, this.view(p)); } catch (e) { console.error('ntd sync', e); }
    }, 40);
  }
  progress() { this.lastProgress = Date.now(); }
  setPhase(phase, d = {}, seconds = null) { this.progress(); this.phase = phase; this.d = d; this.endsAt = seconds ? Date.now() + ms(seconds) : null; this.lastActive = Date.now(); this.sync(); this.botTurn(); }
  setStep(patch, seconds) { Object.assign(this.d, patch); if (seconds !== undefined) this.endsAt = seconds ? Date.now() + ms(seconds) : null; this.progress(); this.sync(); this.botTurn(); }
  sfx(name) { this.fxSeq++; this.fx.push({ id: this.fxSeq, name }); if (this.fx.length > 14) this.fx.shift(); this.sync(); }
  guard(g) { if (g !== this.runId) throw new Cancelled(); }
  later(g, t, fn) { const h = setTimeout(() => { if (g !== this.runId) return; try { fn(); } catch (e) { console.error('ntd timer', e); } }, t); this.timers.push(h); if (this.timers.length > 300) this.timers = this.timers.slice(-150); return h; }
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }
  wait(duration, doneFn = null) {
    if (this.waiter) this.waiter.resolve('replaced');
    return new Promise((resolve) => {
      const w = { doneFn, resolve: (r) => { if (this.waiter === w) this.waiter = null; clearTimeout(w.t); resolve(r); } };
      w.t = setTimeout(() => w.resolve('time'), Math.max(30, duration));
      this.waiter = w;
      if (doneFn && doneFn()) w.resolve('done');
    });
  }
  check() { const w = this.waiter; if (w && w.doneFn && w.doneFn()) w.resolve('done'); }
  wake(reason) { if (this.waiter) this.waiter.resolve(reason); }
  skip(byId) { if (byId && byId !== this.vip()?.id) return; if (['LOBBY', 'END', 'PACK'].includes(this.phase) || (this.phase === 'DESK' && ['talk', 'sniff'].includes(this.d.step))) return; this.cue = null; this.wake('skip'); }
  pause(g, s) { return this.wait(ms(s)).then(() => this.guard(g)); }
  shiftClock() { /* nothing in this game counts down on its own */ }

  // ------------------------------------------------------------ Brenda, on the tannoy
  prefetch(text, urgent = false) { return voice.get(text, voice.NTD(), urgent, false, SPEAK).catch(() => null); }
  estimate(text) { return Math.min(20000, 600 + (strip(text).length * 62) / SPEAK); }
  async makeCue(text, opts = {}) {
    let audioId = null;
    if (voice.enabled()) audioId = await Promise.race([this.prefetch(text, opts.urgent !== false), new Promise((r) => setTimeout(() => r(null), opts.maxWait || 7000))]);
    return { id: uid(), text: strip(text), audio: audioId ? `/audio/${audioId}` : null, kind: 'host', mood: opts.mood || 'calm', hall: false }; // no echo effect: routing the voice through it made it stutter on some TVs
  }
  async say(g, text, opts = {}) {
    if (!strip(text)) return 'empty';
    this.cueSeq = (this.cueSeq || 0) + 1;
    const cue = await this.makeCue(text, opts); this.guard(g);
    this.cue = cue; this.cueDone = null; this.sync(); this.progress();
    const est = this.estimate(text);
    const r = await this.wait(cue.audio ? est * 1.7 + 3000 : est * 1.5 + 1500, () => this.cueDone === cue.id || this.cue !== cue); // a newer line took over: stop waiting for this one
    this.guard(g);
    if (this.cue === cue) { this.cue = null; this.sync(); }
    return r;
  }
  async sayOver(g, text, opts = {}) { if (!strip(text)) return; const seq = (this.cueSeq = (this.cueSeq || 0) + 1); const cue = await this.makeCue(text, { maxWait: 1500, ...opts }); if (g !== this.runId || seq !== this.cueSeq) return; this.cue = cue; this.check(); this.sync(); }
  cueFinished(id) { this.cueDone = id; if (this.cue && this.cue.id === id) this.cue = null; this.check(); }
  prefetchAll() {
    if (this.madeAll) return; this.madeAll = true;
    for (const v of Object.values(SAY)) { if (typeof v === 'string' && !v.includes('{')) this.prefetch(v); else if (Array.isArray(v)) v.filter((t) => !t.includes('{')).forEach((t) => this.prefetch(t)); }
  }

  // ------------------------------------------------------------ lobby
  join(name, token) {
    this.lastActive = Date.now();
    if (token) { const p = this.players.find((x) => x.token === token); if (p) return { player: p }; }
    name = clip(name, 12);
    if (!name) return { error: 'Enter your name' };
    const same = this.players.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (same && !same.bot && !same.connected) { same.token = uid(); return { player: same }; }
    if (same) return { error: 'That name is taken' };
    if (this.phase !== 'LOBBY') return { error: 'This game has already started. Wait for the next one.' };
    if (this.players.length >= MAX) return { error: `The hall is full (${MAX} players)` };
    const p = this.newPlayer(name, false); this.players.push(p); this.sync();
    return { player: p };
  }
  newPlayer(name, bot) {
    const used = new Set(this.players.map((x) => x.color));
    const free = this.busts.filter((b) => !this.players.some((x) => x.bust === b));
    return { id: uid(), token: uid(), name, color: COLORS.find((c) => !used.has(c)) || pick(COLORS), connected: true, bot, bust: free.length ? pick(free) : pick(this.busts) };
  }
  addBot(fromVip = false) {
    if ((!this.test && !fromVip) || this.phase !== 'LOBBY' || this.players.length >= MAX) return { error: 'No room for more bots' };
    const name = BOT_NAMES.find((n) => !this.players.some((p) => p.name === n)) || `Bot ${this.players.length + 1}`;
    this.players.push(this.newPlayer(name, true)); this.sync(); return { ok: true };
  }
  removeBots() { if (this.phase !== 'LOBBY') return; this.players = this.players.filter((p) => !p.bot); this.sync(); }
  setConnected(id, on) { const p = this.P(id); if (p) { p.connected = on; this.lastActive = Date.now(); this.check(); this.sync(); } }
  setBust(id, n) {
    const p = this.P(id); n = Number(n);
    if (!p || !this.busts.includes(n) || this.players.some((x) => x !== p && x.bust === n)) return { error: 'Someone already picked that one' };
    p.bust = n; this.sync(); return { ok: true };
  }
  kick(byId, target) { if (this.phase !== 'LOBBY' || this.vip()?.id !== byId) return; this.players = this.players.filter((p) => p.id !== target); this.hooks.kicked?.(target); this.sync(); }

  start(byId) {
    if (byId && this.vip()?.id !== byId) return { error: 'Only the first player can start' };
    if (this.phase !== 'LOBBY') return {};
    this.players = this.players.filter((p) => p.connected);
    if (this.players.length < MIN) return { error: `Nothing to Declare needs at least ${MIN} players. Add a bot from the first phone.` };
    this.reset(); this.prefetchAll();
    const n = this.players.length;
    this.rounds = n <= 3 ? Math.min(6, n * 2) : n; // everyone works the desk once (twice each with 2 or 3 players)
    this.order = shuffle(this.players.map((p) => p.id));
    this.roundLines = {}; // the first round's opening line is recorded during the welcome (prefetched in run)
    for (const p of this.players) Object.assign(p, { cash: START_CASH, delta: 0, cover: null, offer: null, take: [], bribe: 0, packed: false, bag: null, lucky: false, stats: { smuggled: 0, through: 0, fines: 0, comp: 0, bribesPaid: 0, bribesTaken: 0, caught: 0, catches: 0, collected: 0, wrong: 0, barked: 0, biggestBribe: 0 } });
    const g = ++this.runId; this.startWatchdog(g);
    this.run(g).catch((e) => { if (!(e instanceof Cancelled)) { console.error('ntd run error', e); this.finishGame(); } });
    return {};
  }
  playAgain(byId) {
    if (this.phase !== 'END' || this.vip()?.id !== byId) return;
    this.runId++; this.clearTimers(); this.players = this.players.filter((p) => p.connected);
    this.cue = null; this.reset(); this.setPhase('LOBBY', {});
  }
  startWatchdog(g) {
    clearInterval(this.dog); this.progress();
    this.dog = setInterval(() => {
      if (g !== this.runId || this.phase === 'END' || this.phase === 'LOBBY') { clearInterval(this.dog); return; }
      if (!this.pauseInfo && Date.now() - this.lastProgress > 150000) { console.error(`ntd ${this.code}: stuck in ${this.phase}, moving on`); this.progress(); this.cue = null; this.wake('watchdog'); this.sync(); }
    }, 5000);
  }

  travellers() { return this.players.filter((p) => p.id !== this.officer); }
  item(id, value, extra = {}) { const b = BY_ID[id]; return { id, name: b.name, cat: b.cat, value: value ?? b.value, img: photos.urlFor(id), line: b.line, ...extra }; }

  // ------------------------------------------------------------ the night
  async run(g) {
    this.skipIntro = false; this.setPhase('INTRO', { step: 'welcome' }); this.sfx('ntd-chime');
    this.prefetch(this.roundLine(0), true);
    await this.say(g, SAY.welcome, { mood: 'calm' });
    // the first player can skip the explanation
    if (!this.skipIntro) { this.setPhase('INTRO', { step: 'rules' }); await this.say(g, this.taught ? SAY.rulesShort : SAY.rules, { mood: 'calm' }); }
    if (!this.taught && !this.skipIntro) await this.pause(g, 4);
    this.taught = true;
    for (let r = 0; r < this.rounds; r++) await this.playRound(g, r);
    await this.ending(g);
  }
  // each traveller's suitcase: two legal things for cover, and the contraband offer
  deal(p, lucky) {
    const cover = shuffle(LEGAL_ITEMS).slice(0, COVER).map((it) => this.item(it.id, it.value, { uid: uid(), kg: 1 + Math.round(Math.random() * 20) / 10 }));
    // one cheap, one middling, one big, so there is always a real choice
    const by = [...CONTRA].sort((a, b) => STREET[a.id] - STREET[b.id]); const third = Math.ceil(by.length / 3);
    const offer = [by.slice(0, third), by.slice(third, third * 2), by.slice(third * 2)].map((tier) => pick(tier))
      .map((it) => this.item(it.id, Math.round((STREET[it.id] * (lucky ? LUCKY : 1)) / 100) * 100, { uid: uid(), base: STREET[it.id] }));
    Object.assign(p, { cover, offer, take: [], bribe: 0, packed: false, lucky: !!lucky, bag: null });
  }
  async playRound(g, r) {
    this.round = r; this.officer = this.order[r % this.order.length]; this.sniffed = false; this.bags = [];
    const trav = this.travellers(); this.searches = searchesFor(trav.length); this.searchesLeft = this.searches;
    // the poorest traveller gets a lucky break: a better offer, so nobody is ever out of it
    const poor = [...trav].sort((a, b) => a.cash - b.cash); const lucky = poor.length > 1 && poor[0].cash < poor[1].cash ? poor[0].id : null;
    this.lucky = lucky;
    for (const p of trav) this.deal(p, p.id === lucky);
    for (const p of this.players) p.delta = 0;
    this.setPhase('ROUND', { last: r === this.rounds - 1 }); this.sfx('ntd-chime');
    await this.say(g, this.roundLine(r), { mood: 'calm' });
    if (r + 1 < this.rounds) this.prefetch(this.roundLine(r + 1), true); // next round's opening, recorded while this one plays
    // packing
    this.setPhase('PACK', {}, PACK_T);
    this.sayOver(g, lucky ? `${pick(SAY.pack)} ${fill(SAY.underdog, { name: this.P(lucky).name })}` : pick(SAY.pack));
    this.later(g, ms(PACK_T - 10), () => { if (this.phase === 'PACK') this.sayOver(g, pick(SAY.packHurry)); });
    await this.wait(ms(PACK_T), () => this.travellers().every((p) => p.packed)); this.guard(g);
    for (const p of this.travellers()) if (!p.packed) this.zip(p);
    // the bags, in a random order, and Brenda's lines for each, made while the belt runs
    this.bags = shuffle(this.travellers().map((p) => p.bag));
    this.setPhase('BELT', {}); this.sfx('ntd-belt'); this.later(this.runId, ms(1.6), () => this.sfx('ntd-xray'));
    await this.pause(g, 3);
    for (const b of this.bags) await this.desk(g, b);
    await this.reveal(g);
    this.setPhase('SCORES', { last: r === this.rounds - 1 }); this.sfx('ntd-chime');
    await this.say(g, pick(SAY.scores), { mood: 'calm' });
    await this.pause(g, 4);
  }
  // the line that opens a round: who's on the desk and how many searches they get. Picked once, so it can be recorded early
  roundLine(r) {
    this.roundLines = this.roundLines || {};
    if (!this.roundLines[r]) {
      const off = this.P(this.order[r % this.order.length]); const n = searchesFor(this.players.length - 1);
      this.roundLines[r] = `${r === this.rounds - 1 ? `${SAY.lastRound} ` : ''}${fill(pick(SAY.officer), { name: off?.name || '', n: SAY.searches[n] })}`;
    }
    return this.roundLines[r];
  }
  // zipping a suitcase fixes what's in it and how heavy it is
  zip(p) {
    if (p.bag) return;
    const take = p.offer.filter((it) => p.take.includes(it.uid));
    const value = take.reduce((s, it) => s + it.value, 0);
    // a clean case weighs 11 to 18 kg; each piece of contraband adds about 4, give or take, so the scale is a hint, not proof
    const kg = Math.round((10 + p.cover.reduce((s, it) => s + it.kg, 0) + Math.random() * 4 + take.reduce((s) => s + 2.5 + Math.random() * 3, 0)) * 10) / 10;
    const bribe = clamp(Math.round((p.bribe || 0) / BRIBE_STEP) * BRIBE_STEP, 0, Math.min(BRIBE_MAX, Math.max(0, p.cash)));
    p.bag = { id: uid(), pid: p.id, cover: p.cover, take, value, kg, bribe, sniff: null, call: null, result: null };
    p.bag.deskLine = fill(pick(SAY.desk), { name: p.name, kg }) + (bribe ? ` ${fill(pick(SAY.bribe), { amt: aed(bribe) })}` : ''); this.prefetch(p.bag.deskLine, true); // recorded now, ready at the desk
    p.packed = true; this.sync(); this.check();
  }
  async desk(g, b) {
    const owner = this.P(b.pid); this.deskBag = b;
    if (this.searchesLeft <= 0) { b.call = 'wave'; b.auto = true; this.setPhase('DESK', { step: 'auto' }); await this.pause(g, 1.2); return; }
    this.setPhase('DESK', { step: 'intro' }); this.sfx('ntd-thud');
    await this.say(g, b.deskLine, { mood: 'suspicious', maxWait: 4000 });
    // the questioning: the officer decides, and the traveller can push the bribe up
    this.setPhase('DESK', { step: 'talk' }, TALK_T); this.deskUntil = Date.now() + ms(TALK_T);
    while (!b.call) {
      this.sniffChanged = false;
      await this.wait(Math.max(30, this.deskUntil - Date.now()), () => !!b.call || this.sniffChanged); this.guard(g);
      if (b.call) break;
      if (this.sniffChanged || this.d.step === 'sniff') { if (this.d.step === 'sniff') this.deskUntil = Math.max(this.deskUntil, Date.now() + ms(3)); continue; }
      if (Date.now() >= this.deskUntil - 50) break;
    }
    if (!b.call) {
      // no decision: if the remaining searches would cover everyone left, search; otherwise wave
      b.call = 'wave'; b.auto = true; this.sayOver(g, pick(SAY.timeout));
    }
    this.prefetch(this.lineFor(b, b.bribe), true);
    if (b.call === 'search') { this.searchesLeft--; this.sfx('ntd-stamp'); this.setPhase('DESK', { step: 'flagged' }); await this.say(g, pick(SAY.search), { mood: 'suspicious', maxWait: 2500 }); }
    else { this.sfx('ntd-stamp'); this.setPhase('DESK', { step: 'cleared' }); await this.say(g, pick(SAY.wave), { mood: 'calm', maxWait: 2500 }); }
    await this.pause(g, 0.8);
    if (this.searchesLeft <= 0 && this.bags.some((y) => !y.call && y !== b)) await this.say(g, SAY.noSearches, { mood: 'sigh' });
    void owner;
  }
  // Biscuit has a sniff. Runs on timers, so the desk's clock keeps going underneath
  sniffBag(g, b) {
    this.sniffed = true; this.setStep({ step: 'sniff' }); this.sfx('ntd-sniff'); this.sniffChanged = true; this.check();
    this.sayOver(g, pick(SAY.sniff));
    this.later(g, ms(2.4), () => {
      if (this.deskBag !== b) return;
      // Biscuit is good, not perfect
      const n = b.take.length; const bark = Math.random() < (n ? 0.55 + 0.15 * n : 0.15);
      b.sniff = bark ? 'bark' : 'quiet'; this.sfx(bark ? 'ntd-bark' : 'ntd-thud');
      if (bark) this.P(b.pid).stats.barked++;
      this.deskUntil = Math.max(this.deskUntil, Date.now() + ms(8)); this.d.step = 'talk'; this.endsAt = this.deskUntil;
      this.sayOver(g, pick(bark ? SAY.bark : SAY.quiet), { mood: bark ? 'gotcha' : 'sigh' });
      this.sniffChanged = true; this.check(); this.sync(); this.botTurn();
    });
  }
  // every bag opened, one at a time: what got through, and who got caught
  async reveal(g) {
    this.setPhase('REVEAL', { step: 'intro' }); this.sfx('ntd-drumroll');
    await this.say(g, SAY.revealIntro, { mood: 'calm' });
    const off = this.P(this.officer);
    for (const b of this.bags) {
      const p = this.P(b.pid); const n = b.take.length; let kind;
      if (b.call === 'search') {
        if (n) { kind = 'caught'; const fine = this.fineOf(b); p.cash -= fine; off.cash += fine; p.delta -= fine; off.delta += fine; b.result = { kind, fine }; p.stats.caught++; p.stats.fines += fine; off.stats.catches++; off.stats.collected += fine; }
        else { kind = 'wrongly'; p.cash += COMP; off.cash -= COMP; p.delta += COMP; off.delta -= COMP; b.result = { kind, comp: COMP }; p.stats.comp += COMP; off.stats.wrong++; }
      } else {
        const paid = Math.min(b.bribe, Math.max(0, p.cash + (n ? b.value : 0)));
        if (n) { kind = 'smuggled'; p.cash += b.value; p.delta += b.value; p.stats.smuggled += b.value; p.stats.through += n; } else kind = 'clean';
        if (paid) { p.cash -= paid; off.cash += paid; p.delta -= paid; off.delta += paid; p.stats.bribesPaid += paid; off.stats.bribesTaken += paid; }
        b.result = { kind, paid };
      }
      // the same words Brenda recorded while the bag was at the desk, so there's no wait for her voice
      const line = this.lineFor(b, b.result.paid || 0);
      if (b.bribe > p.stats.biggestBribe) p.stats.biggestBribe = b.bribe;
      this.setPhase('REVEAL', { step: 'bag', bag: b.id }); this.sfx(kind === 'caught' ? 'ntd-alarm' : kind === 'smuggled' ? 'ntd-cash' : kind === 'wrongly' ? 'ntd-laugh' : 'ntd-zip');
      await this.say(g, line, { mood: kind === 'caught' ? 'gotcha' : kind === 'smuggled' || kind === 'wrongly' ? 'sigh' : 'calm', maxWait: 4000 });
      await this.pause(g, 1);
    }
  }
  // what Brenda says when a bag is opened. Worked out (and recorded) as soon as the officer decides
  fineOf(b) { return Math.round((b.take.reduce((t, it) => t + it.base, 0) * FINE) / 100) * 100; } // the lucky break pays more, but the fine doesn't grow with it
  lineFor(b, paid) {
    const p = this.P(b.pid); const n = b.take.length; const what = n ? this.listOf(b.take) : 'nothing';
    if (b.v == null) b.v = Math.floor(Math.random() * 6);
    const pk = (arr) => arr[b.v % arr.length];
    if (b.call === 'search') return n ? fill(pk(SAY.caught), { name: p.name, what, amt: aed(this.fineOf(b)) }) : fill(pk(SAY.wrongly), { name: p.name, amt: aed(COMP) });
    let line = n ? fill(pk(SAY.smuggled), { name: p.name, what, amt: aed(b.value) }) : paid ? fill(SAY.cleanBribe, { name: p.name, amt: aed(paid) }) : fill(pk(SAY.cleanWave), { name: p.name });
    if (n && paid) line += ` ${fill(SAY.smuggledBribe, { amt: aed(paid) })}`;
    return line;
  }
  listOf(items) {
    const names = items.map((it) => it.name.replace(/^(A|An) /, (m) => m.toLowerCase()));
    return names.length <= 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  }
  async ending(g) {
    this.finishGame();
    const ranked = this.d.ranked.map((id) => this.P(id));
    const tied = ranked.filter((p) => p.cash === ranked[0].cash);
    await this.say(g, tied.length > 1 ? SAY.tie : fill(SAY.winner, { name: ranked[0].name }), { mood: 'gotcha' });
  }
  finishGame() {
    const ranked = [...this.players].sort((a, b) => b.cash - a.cash).map((p) => p.id);
    const st = this.players.map((p) => ({ id: p.id, ...p.stats }));
    const best = (k, min = 1) => { const s = [...st].sort((a, b) => b[k] - a[k])[0]; return s && s[k] >= min ? s : null; };
    const fun = [];
    const sm = best('smuggled'); if (sm) fun.push({ title: 'Smuggler of the year', who: sm.id, text: `${aed(sm.smuggled)} smuggled in` });
    const ey = best('catches'); if (ey) fun.push({ title: 'Eagle eye', who: ey.id, text: `${ey.catches} ${ey.catches === 1 ? 'catch' : 'catches'}` });
    const tk = best('bribesTaken'); if (tk) fun.push({ title: 'Most corrupt officer', who: tk.id, text: `${aed(tk.bribesTaken)} in bribes` });
    const ca = best('caught'); if (ca) fun.push({ title: 'Worst poker face', who: ca.id, text: `caught ${ca.caught} ${ca.caught === 1 ? 'time' : 'times'}` });
    const co = best('comp'); if (co) fun.push({ title: 'Wrongly accused', who: co.id, text: `${aed(co.comp)} in compensation` });
    const bb = best('biggestBribe'); if (bb) fun.push({ title: 'Biggest bribe', who: bb.id, text: aed(bb.biggestBribe) });
    this.setPhase('END', { ranked, fun: fun.slice(0, 4) }); this.sfx('ntd-chime');
  }

  // ------------------------------------------------------------ what players do
  pack(p, a) {
    if (this.phase !== 'PACK' || p.id === this.officer || p.packed) return {};
    const take = [...new Set((a.take || []).map(String))].filter((u) => p.offer.some((it) => it.uid === u)).slice(0, OFFER);
    p.take = take; p.bribe = clamp(Math.round((Number(a.bribe) || 0) / BRIBE_STEP) * BRIBE_STEP, 0, Math.min(BRIBE_MAX, Math.max(0, p.cash)));
    if (a.done) this.zip(p); else this.sync();
    return {};
  }
  raise(p, amt) {
    const b = this.deskBag; if (this.phase !== 'DESK' || this.d.step !== 'talk' || !b || b.pid !== p.id) return {};
    amt = clamp(Math.round((Number(amt) || 0) / BRIBE_STEP) * BRIBE_STEP, 0, Math.min(BRIBE_MAX, Math.max(0, p.cash)));
    if (amt <= b.bribe) return { error: amt >= BRIBE_MAX ? `Bribes top out at ${aed(BRIBE_MAX)}` : "You can't afford more" };
    b.bribe = amt; this.sfx('ntd-coins');
    if (Date.now() - (this.lastBribeLine || 0) > 3500) { this.lastBribeLine = Date.now(); this.sayOver(this.runId, fill(pick(SAY.bribeUp), { amt: aed(amt) })); }
    this.sync(); return {};
  }
  decide(p, what) {
    const b = this.deskBag; if (this.phase !== 'DESK' || p.id !== this.officer || !b || b.call) return {};
    if (what === 'sniff') { if (this.sniffed || this.d.step !== 'talk' || b.sniff) return {}; this.sniffBag(this.runId, b); return {}; }
    if (this.d.step !== 'talk') return {};
    if (what === 'search') { if (this.searchesLeft <= 0) return { error: 'No searches left' }; b.call = 'search'; }
    else if (what === 'wave') b.call = 'wave';
    else return {};
    this.check(); return {};
  }

  // ------------------------------------------------------------ bots
  botPack(p) {
    // braver when behind, and with a lucky offer
    const behind = p.cash < START_CASH; const r = Math.random() + (behind ? 0.15 : 0) + (p.lucky ? 0.15 : 0);
    const n = r < 0.25 ? 0 : r < 0.55 ? 1 : r < 0.82 ? 2 : 3;
    const take = [...p.offer].sort((a, b) => b.value - a.value).slice(0, n).map((it) => it.uid);
    let bribe = 0;
    if (n >= 2 && Math.random() < 0.45) bribe = (2 + Math.floor(Math.random() * 4)) * 1000;
    if (n === 0 && Math.random() < 0.2) bribe = 3000; // a clean bag with a bribe, to bait a search
    this.pack(p, { take, bribe, done: true });
  }
  botOfficer(off, b) {
    // suspicion from the scale, Biscuit and the envelope; and use the searches before the queue runs out
    const left = this.bags.filter((y) => !y.call).length;
    if (left > 1 && this.searchesLeft >= left) return 'search';
    let s = 0.12 + (b.kg - 17) * 0.07 + (b.sniff === 'bark' ? 0.45 : b.sniff === 'quiet' ? -0.25 : 0);
    if (b.bribe >= 3000) s -= Math.min(0.3, b.bribe / 25000);
    s += (this.searchesLeft / left - 0.4) * (left > 1 ? 0.5 : 0.2);
    return Math.random() < clamp(s, 0.03, 0.95) ? 'search' : 'wave';
  }
  botTurn() {
    const bots = this.players.filter((p) => p.bot);
    if (!bots.length) return;
    const g = this.runId;
    if (this.phase === 'PACK') for (const p of bots) if (p.id !== this.officer && !p.packed) this.later(g, ms(3 + Math.random() * 8), () => { if (this.phase === 'PACK' && !p.packed) this.botPack(p); });
    if (this.phase === 'DESK' && this.d.step === 'talk') {
      const b = this.deskBag; const off = this.P(this.officer); const owner = this.P(b.pid);
      if (owner?.bot && b.take.length && !b.botRaised && Math.random() < 0.3) { b.botRaised = true; this.later(g, ms(2 + Math.random() * 5), () => this.raise(owner, b.bribe + 2000)); }
      if (off?.bot && !b.botThinking) {
        b.botThinking = true;
        this.later(g, ms(3 + Math.random() * 4), () => {
          if (this.deskBag !== b || b.call) return;
          if (!this.sniffed && !b.sniff && b.kg > 18 && Math.random() < 0.5) { this.decide(off, 'sniff'); this.later(g, ms(6), () => { if (this.deskBag === b && !b.call && this.d.step === 'talk') this.decide(off, this.botOfficer(off, b)); }); return; }
          this.decide(off, this.botOfficer(off, b));
        });
      }
    }
  }

  act(pid, a) {
    const me = this.P(pid); if (!me) return { error: 'Not in a game' };
    this.lastActive = Date.now();
    switch (a.type) {
      case 'start': return this.start(pid);
      case 'bust': if (this.phase !== 'LOBBY') return {}; return this.setBust(pid, a.n);
      case 'again': this.playAgain(pid); return {};
      case 'menu': if (this.phase === 'END' && this.vip()?.id === pid) this.hooks.menu?.(); return {};
      case 'skip': this.skip(pid); return {};
      case 'skipIntro': if (this.vip()?.id === pid && this.phase === 'INTRO') { this.skipIntro = true; this.cue = null; this.wake('skip'); } return {};
      case 'addBot': if (this.phase === 'LOBBY' && this.vip()?.id === pid) return this.addBot(true); return {};
      case 'removeBots': if (this.phase === 'LOBBY' && this.vip()?.id === pid) this.removeBots(); return {};
      case 'kick': this.kick(pid, a.id); return {};
      case 'pack': return this.pack(me, a);
      case 'bribe': return this.raise(me, a.amt);
      case 'decide': return this.decide(me, String(a.what || ''));
      default: return {};
    }
  }

  // ------------------------------------------------------------ what each screen sees
  bagPub(b, open = false) {
    if (!b) return null;
    const o = { id: b.id, pid: b.pid, kg: b.kg, bribe: b.bribe, sniff: b.sniff, call: b.call, auto: !!b.auto, n: open ? b.take.length : undefined };
    if (open) { o.take = b.take; o.cover = b.cover; o.value = b.value; o.result = b.result; }
    return o;
  }
  view(me) {
    const ph = this.phase; const d = this.d;
    const v = {
      game: 'ntd', phase: ph, step: d.step || null, code: this.code, endsAt: this.endsAt, now: Date.now(), vipId: this.vip()?.id, test: this.test,
      players: this.players.map((p) => ({ ...this.pub(p), connected: p.connected, cash: p.cash ?? START_CASH, delta: p.delta || 0, packed: !!p.packed })),
      round: this.round, rounds: this.rounds, officer: this.officer, lucky: this.lucky || null, searches: this.searches || 0, searchesLeft: this.searchesLeft ?? 0, sniffed: !!this.sniffed, fx: this.fx, x: {}, cats: CATS,
      rules: { fine: FINE, comp: COMP, bribeMax: BRIBE_MAX, bribeStep: BRIBE_STEP, start: START_CASH, lucky: LUCKY },
    };
    const x = v.x;
    if (ph === 'LOBBY') { x.min = MIN; x.busts = this.busts.map((n) => ({ n, by: this.players.find((p) => p.bust === n)?.id || null })); }
    if (ph === 'ROUND') x.last = !!d.last;
    if (['BELT', 'DESK', 'REVEAL'].includes(ph)) x.queue = this.bags.map((b) => ({ id: b.id, pid: b.pid, call: b.call, auto: !!b.auto, done: !!b.result, kind: b.result?.kind || null }));
    if (ph === 'DESK') x.bag = this.bagPub(this.deskBag);
    if (ph === 'REVEAL' && d.bag) x.bag = this.bagPub(this.bags.find((b) => b.id === d.bag), true);
    if (ph === 'SCORES') x.last = !!d.last;
    if (ph === 'END') { x.ranked = d.ranked; x.fun = d.fun; }
    if (!me) { v.cue = this.cue; v.joinUrl = this.joinUrl; v.qr = this.qr; v.voiceOn = voice.enabled(); v.preload = this.preloadList(); }
    else {
      const officer = me.id === this.officer;
      v.me = { ...this.pub(me), vip: this.vip()?.id === me.id, cash: me.cash ?? START_CASH, officer, packed: !!me.packed, lucky: !!me.lucky && !officer };
      if (!officer && ['PACK', 'BELT', 'DESK', 'REVEAL'].includes(ph) && me.cover) Object.assign(v.me, { cover: me.cover, offer: me.offer, take: me.take, bribe: me.bribe });
      if (me.bag && ph !== 'PACK') v.me.bag = this.bagPub(me.bag, true);
      if (ph === 'DESK' && this.deskBag?.pid === me.id) v.me.atDesk = true;
      if (ph === 'DESK' && officer) v.me.canSniff = !this.sniffed && d.step === 'talk' && !this.deskBag?.sniff;
    }
    return v;
  }
  preloadList() {
    // from the belt on, warm every photo this round could reveal, so nothing loads mid-reveal
    if (!['BELT', 'DESK', 'REVEAL'].includes(this.phase)) return [];
    return (this.bags || []).flatMap((b) => [...b.take, ...b.cover].map((it) => it.img)).filter(Boolean);
  }
}

module.exports = { NothingToDeclare };
