'use strict';
// BID-COIN! A storage locker bidding war. Peek, bid, bet, reveal. Richest at the end wins.
// Same engine pattern as the other games: one async script per room, players act through act().
// Bids take a fast lane: they are checked and broadcast at once as a tiny message, with no full screen update.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const C = require('./bc-items');
const PL = require('./bc-places'); // what kind of place each locker came from, and what turns up there
const L = require('./bc-lines');
const voice = require('./voice');
const ai = require('./ai');
const photos = require('./bc-photos');
const PH = (id) => photos.urlFor(id);

const SPEED = Number(process.env.WR_SPEED || 1);
const BOT_PACE = Number(process.env.BC_BOT_PACE || 1);
const ms = (s) => Math.max(30, Math.round(s * 1000 * SPEED));
const uid = () => crypto.randomBytes(6).toString('hex');
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const timeout = (p, t) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), t))]);
const strip = voice.stripTags;
const money = (n) => Math.round(n).toLocaleString('en-US');
const roundTo = (v) => { const a = Math.abs(v); const s = a >= 10000 ? 500 : a >= 1000 ? 50 : a >= 100 ? 10 : 5; return Math.round(v / s) * s; };
const roll = (table) => { const tot = Object.values(table).reduce((a, b) => a + b, 0); let r = Math.random() * tot; for (const [k, w] of Object.entries(table)) { r -= w; if (r <= 0) return k; } return Object.keys(table)[0]; };
class Cancelled extends Error {}

const VOICE = () => voice.BC();
const COLORS = ['#F2C230', '#2FB36B', '#E5484D', '#3E8EDE', '#A970FF', '#FF8A3D', '#26C6C6', '#F06FB0'];
const BOT_NAMES = ['Ahmed', 'Bella', 'Carlos', 'Dina', 'Erik', 'Fatima', 'Gopal', 'Hana'];
const MIN = 2; const MAX = 8;
// real-world prices: AED 40,000 each, bids in 500s, 1,000s and 5,000s
const START_CASH = 40000; const STAKE = 2000; const HAND = 3; const OPEN = 1000; const INC = [500, 1000, 5000]; const PHANTOM = 3000;
// Sid Wants More: the higher the price, the more of your own things go on the table. Lose the locker and Sid keeps them.
// at: the price where Sid stops the auction. buy: what he charges to give it back. inc: the raises allowed once that line is crossed.
// what the Appraiser thinks of a fake
const FAKES = ['A very good copy. Still a copy.', 'The label is spelled wrong.', 'Made last Tuesday.', 'It says "made in a garage" underneath.', 'The paint is still wet.', 'Real ones do not squeak.', 'Plastic. All of it.', 'Lovely. Worthless, but lovely.', 'There are nine more of these online.'];
const LINES = [
  { k: 'torch', name: 'flashlight', buy: 2000 },
  { k: 'wallet', name: 'wallet', buy: 4000 },
  { k: 'van', name: 'van', buy: 6000 },
];
// Sid turns up once per locker, at about the price this group usually pays, and again only if the price doubles.
const SID_FIRST = 30000; const SID_MIN = 15000; const SID_MAX = 150000;
// the smallest raises: before Sid, after Sid, and after his second visit
const INC_BIG = [[1000, 2000, 5000], [2000, 5000, 10000], [5000, 10000, 20000]];
const LINE = Object.fromEntries(LINES.map((l) => [l.k, l]));
const HAND_POOR = 1; // no wallet: you can only hold one power card
const DELIVERY = 0.1; // no van: 10% extra on every locker you win
const LOCKERS = () => Math.max(2, Math.min(10, Number(process.env.BC_LOCKERS || 8)));
// seconds. Idle times count from the last bid: going once, going twice, sold.
const T = { peek: 20, bet: 12, after: 8, result: 4, brInvite: 2, brBid: 18, brItem: 0.9, idle: [2, 3.6, 5.2], opening: [7, 8.6, 10.2], freeze: 10, slam: 2.3, stake: 8, show: 0.55, showEnd: 1.3, alone: 2.4, take: 5.2, deal: 3.4, toon: 3.1, late: 40, lateIdle: [1.6, 2.8, 4] };

// Side bets: everyone but the buyer bets on Boom or Bust. The bottom half can bet anything, up to all in.
// The top half is capped (25% of cash, never more than 10,000), so the leader can't farm it.
const BET_AMTS = [1000, 2500, 5000, 10000]; const BET_TOP_PCT = 0.25; const BET_TOP_MAX = 10000;
// The Back Room: twice a game, Shifty Sid sells one beat-up locker to the bottom half, by sealed bid.
const BR_BIDS = [500, 1000, 2000, 3000, 5000, 8000, 12000];
// Syndicates: bottom-half players team up before an auction and bid with their cash pooled.
const SYN_MAX = (n) => (n >= 7 ? 3 : 2);
// Sid's Crew: anyone under AED 5,000 can place fake "mystery" bids (+3,000, two per locker).
// Outbid by a real bidder: Sid pays a 1,000 commission. Hammer falls on it: caught, fined 2,000, nobody gets the locker.
const CREW_LINE = 5000; const SHILLS = 2; const COMMISSION = 1000; const CAUGHT_FINE = 2000;
// Sid's loan: once a game, for anyone under AED 5,000. Half the table's average cash, paid back with 60% on top at the end.
const LOAN_RATE = 1.6; const LOAN_MIN = 10000; const LOAN_MAX = 60000; // the old once-a-game loan, now switched off
// Sid's credit: bid past your cash and Sid lends the rest, automatically, up to SID_CAP in all.
// At the end you pay back what you borrowed plus 50%, and your final cash can go below zero.
const SID_CAP = 150000; const SID_RATE = 1.5;

// Every card belongs to one moment, and every moment has one colour: blue while you peek, yellow while you bid (and right
// after SOLD), red once the locker is open. A Lock does its job by itself.
const CARDS = {
  xray: { name: 'X-Ray Specs', col: 'blue', text: 'See three more things in this locker.' },
  tip: { name: 'Insider Tip', col: 'blue', text: 'Find out roughly what this locker is worth.' },
  plant: { name: 'The Plant', col: 'blue', text: 'Next locker, your rivals see something that is not really there.' },
  freeze: { name: 'Freeze', col: 'yellow', text: "Freeze one rival. They can't bid for 10 seconds.", target: true },
  phantom: { name: 'Phantom Bidder', col: 'yellow', text: 'A ghost bids 3,000 more. If nobody beats it, nobody gets the locker.' },
  steal: { name: 'Steal', col: 'yellow', text: 'Right after SOLD, take the locker for the price plus 50%.' },
  tax: { name: 'Tax Man', col: 'red', text: "Take 15% of this locker's profit." },
  swap: { name: 'Swap Meet', col: 'red', text: "Swap your cheapest find for this locker's second-best one." },
  appraise: { name: 'Appraiser', col: 'red', text: 'Your locker only: its best find is worth 50% more.' },
  curse: { name: 'Pass the Curse', col: 'red', text: 'Give your worst cursed thing to a rival.', target: true },
  lock: { name: 'Lock', col: 'lock', text: 'Works by itself. It blocks the next card a rival plays on you.' },
};
const CARD_WEIGHT = { xray: 10, tip: 10, plant: 9, freeze: 10, phantom: 8, steal: 8, tax: 9, swap: 8, appraise: 7, curse: 6, lock: 8 };
const STEAL_MARKUP = 1.5; const TAX_CUT = 0.15; const APPRAISE = 1.5;
// disasters: about one locker in four hides one behind something innocent. Garages and the mega locker are riskier.
const DISASTER_CHANCE = { normal: 0.22, mystery: 0.25, garage: 0.35, mega: 0.45 };
const GARAGES = [
  { name: "A lock-up garage nobody has opened since 2009", bias: ['cars'] },
  { name: "A car collector's back garage", bias: ['cars', 'jewels'] },
  { name: 'A repair shop that never reopened', bias: ['cars', 'tech', 'office'] },
  { name: "A racing team's old workshop", bias: ['cars', 'sports'] },
];

// How good a locker is, secretly. mix: what most things are. back: the thing at the back.
const GRADES = {
// A middle ground: big finds turn up in about one locker in four (roughly two a game), and there's still at most one
// legend per locker, so a single lucky locker can't decide the whole game.
  dud: { w: 28, mix: { j: 55, d: 31, r: 8, l: 0, x: 6 }, back: { j: 18, d: 30, r: 20, l: 2, x: 30 } },
  fair: { w: 52, mix: { j: 36, d: 38, r: 19, l: 2, x: 5 }, back: { d: 32, r: 46, l: 12, x: 10 } },
  jackpot: { w: 20, mix: { j: 26, d: 33, r: 31, l: 4, x: 6 }, back: { r: 48, l: 44, x: 8 } },
};
const AVG_ITEM = 3000; // what a bot assumes an unseen thing is worth

function bustPool() {
  let nums = [];
  try { nums = fs.readdirSync(path.join(__dirname, '..', 'public', 'assets', 'img')).map((f) => /^bust-(\d+)\.(png|jpe?g|webp)$/i.exec(f)).filter(Boolean).map((m) => Number(m[1])); } catch (e) { nums = []; }
  return nums.length >= 4 ? [...new Set(nums)].sort((a, b) => a - b) : [...Array(16).keys()].map((i) => i + 1);
}

class BidCoin {
  constructor(code, hooks, opts = {}) {
    this.kind = 'bc'; this.code = code; this.hooks = hooks; this.test = !!opts.test;
    this.players = []; this.phase = 'LOBBY'; this.d = {}; this.endsAt = null; this.cue = null;
    this.runId = 0; this.waiter = null; this.lastActive = Date.now(); this.syncPending = false;
    this.fx = []; this.fxSeq = 0; this.timers = []; this.busts = bustPool(); this.taught = false;
    this.splash = null; this.splashSeq = 0;
    this.reset();
    // record the voice lines in the order they're needed: the welcome and the rules first, then the auction calls
    [L.SAY.welcome, ...L.TUTORIAL.map((t) => t.line), L.SAY.once, L.SAY.twice, L.SAY.sold].forEach((t) => this.prefetch(t, true));
    // Shifty Sid's lines are recorded in Sid's voice, everything else in the auctioneer's
    const SID = new Set(['brIntro', 'brInvite', 'brNoBids', 'brWon', 'crewJoin', 'caught', 'loan', 'repoIntro', 'repoPaid', 'repoTaken', 'caution', 'credit']);
    for (const [k, t] of Object.entries(L.SAY)) for (const x of [].concat(t)) if (!x.includes('{')) this.prefetch(x, false, SID.has(k) ? 'sid' : null);
  }
  reset() { this.br = null; this.lowSet = null; this.crewTold = false; Object.assign(this, { lockers: [], li: -1, lk: null, auc: null, log: [], legends: [], toonUntil: 0 }); }

  // ------------------------------------------------------------ plumbing (same as the other games)
  P(id) { return this.players.find((p) => p.id === id); }
  humans() { return this.players.filter((p) => !p.bot); }
  vip() { return this.humans().find((p) => p.connected) || this.players[0]; }
  pub(p) { return p ? { id: p.id, name: p.name, color: p.color, bust: p.bust } : null; }
  nameOf(id) { return this.P(id)?.name || 'Someone'; }
  sync() {
    if (this.syncPending) return; this.syncPending = true;
    setTimeout(() => {
      this.syncPending = false;
      try { this.hooks.toHost(this.view(null)); for (const p of this.players) if (p.connected && !p.bot) this.hooks.toPlayer(p.id, this.view(p)); } catch (e) { console.error('bc sync', e); }
    }, 40);
  }
  progress() { this.lastProgress = Date.now(); }
  setPhase(phase, d = {}, seconds = null) { this.progress(); this.phase = phase; this.d = d; this.endsAt = seconds ? Date.now() + ms(seconds) : null; this.lastActive = Date.now(); this.sync(); this.botTurn(); }
  sfx(name) { this.fxSeq++; this.fx.push({ id: this.fxSeq, name }); if (this.fx.length > 14) this.fx.shift(); this.sync(); }
  blast(ev, data) { try { this.hooks.blast?.(ev, data); } catch (e) { /* fine */ } }
  guard(g) { if (g !== this.runId) throw new Cancelled(); }
  later(g, t, fn) { const h = setTimeout(() => { if (g !== this.runId) return; try { fn(); } catch (e) { console.error('bc timer', e); } }, t); this.timers.push(h); if (this.timers.length > 400) this.timers = this.timers.slice(-200); return h; }
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; if (this.aucTick) clearInterval(this.aucTick); this.aucTick = null; }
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
  skip(byId) { if (byId && byId !== this.vip()?.id) return; if (this.phase === 'LOBBY' || this.phase === 'END') return; this.cue = null; this.wake('skip'); }
  pause(g, s) { return this.wait(ms(s)).then(() => this.guard(g)); }
  // a card was played: the TV acts it out. full: a whole cartoon, so the game waits for it before moving on
  splashOut(k, by, extra = {}, full = false) {
    this.splashSeq++; this.splash = { id: this.splashSeq, k, name: CARDS[k]?.name || k, by, ...extra };
    this.toons = [...(this.toons || []), this.splash].slice(-8);
    if (full) this.toonUntil = Math.max(Date.now(), this.toonUntil || 0) + ms(T.toon);
    this.sync();
  }
  async toonsDone(g) { while ((this.toonUntil || 0) > Date.now()) { await this.wait(Math.min(400, this.toonUntil - Date.now())); this.guard(g); } }

  // ------------------------------------------------------------ the Auctioneer
  // the auctioneer uses ElevenLabs' quick model, so lines are ready in about a second
  prefetch(text, urgent, who) { return voice.get(text, who === 'sid' ? voice.BC_SID() : VOICE(), urgent, true).catch(() => null); }
  estimate(text) { return Math.min(20000, 700 + strip(text).length * 58); }
  async makeCue(text, opts = {}) {
    let audioId = null;
    if (voice.enabled()) audioId = await timeout(this.prefetch(text, opts.urgent !== false, opts.who), opts.maxWait || 7000);
    return { id: uid(), text: strip(text), speak: strip(text), audio: audioId ? `/audio/${audioId}` : null, kind: opts.who === 'sid' ? 'char' : 'host', who: opts.who || null };
  }
  async say(g, text, opts = {}) {
    if (!strip(text)) return 'empty';
    this.cueSeq = (this.cueSeq || 0) + 1;
    const cue = await this.makeCue(text, opts); this.guard(g);
    this.cue = cue; this.cueDone = null; this.sync();
    const est = this.estimate(text);
    // the TV says when the line has finished; these limits only matter if the TV goes quiet
    this.progress();
    const r = await this.wait(cue.audio ? est * 1.7 + 3000 : est * 1.6 + 2500, () => this.cueDone === cue.id || this.cue !== cue); // a newer line took over: stop waiting for this one
    this.guard(g);
    if (this.cue === cue) { this.cue = null; this.sync(); }
    return r;
  }
  async sayOver(g, text, opts = {}) { if (!strip(text)) return; const seq = (this.cueSeq = (this.cueSeq || 0) + 1); const cue = await this.makeCue(text, { maxWait: 1500, ...opts }); if (g !== this.runId || seq !== this.cueSeq) return; this.cue = cue; this.check(); this.sync(); }
  cueFinished(id) { this.cueDone = id; if (this.cue && this.cue.id === id) this.cue = null; this.check(); }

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
    if (this.players.length >= MAX) return { error: `The yard is full (${MAX} players)` };
    const p = this.newPlayer(name, false); this.players.push(p); this.sync();
    return { player: p };
  }
  newPlayer(name, bot) {
    const used = new Set(this.players.map((x) => x.color));
    const free = this.busts.filter((b) => !this.players.some((x) => x.bust === b));
    return { id: uid(), token: uid(), name, color: COLORS.find((c) => !used.has(c)) || pick(COLORS), connected: true, bot, bust: free.length ? pick(free) : pick(this.busts), notes: [], noteSeq: 0, ...this.fresh() };
  }
  fresh() { return { cash: START_CASH, loan: null, debt: 0, sidSaid: false, understood: false, settled: false, crewed: false, commission: 0, caughtN: 0, own: { torch: true, wallet: true, van: true }, lostN: 0, newCard: null, hand: [], shelf: [], cursed: [], sealed: [], peek: [], tip: null, bids: 0, played: 0, wins: 0, ready: false, est: 0, nextBot: 0 }; }
  // bots: from the TV in test mode, or from the first player's phone in any game (to make up the numbers)
  addBot(fromVip = false) {
    if ((!this.test && !fromVip) || this.phase !== 'LOBBY' || this.players.length >= MAX) return { error: 'No room for more bots' };
    const name = BOT_NAMES.find((n) => !this.players.some((p) => p.name === n)) || `Bot ${this.players.length + 1}`;
    this.players.push(this.newPlayer(name, true)); this.sync(); return { ok: true };
  }
  removeBots() { if (this.phase !== 'LOBBY') return; this.players = this.players.filter((p) => !p.bot); this.sync(); }
  setConnected(id, on) { const p = this.P(id); if (p) { p.connected = on; this.lastActive = Date.now(); this.check(); this.sync(); } }
  setBust(id, n) {
    const p = this.P(id); n = Number(n);
    if (!p || p.house || !this.busts.includes(n) || this.players.some((x) => x !== p && x.bust === n)) return { error: 'Someone already picked that one' };
    p.bust = n; this.sync(); return { ok: true };
  }
  kick(byId, target) { if (this.phase !== 'LOBBY' || this.vip()?.id !== byId) return; this.players = this.players.filter((p) => p.id !== target); this.hooks.kicked?.(target); this.sync(); }
  note(p, text, kind = 'info') { if (!p || p.bot) return; p.noteSeq++; p.notes.push({ id: p.noteSeq, text, kind }); if (p.notes.length > 4) p.notes.shift(); }

  start(byId) {
    if (byId && this.vip()?.id !== byId) return { error: 'Only the first player can start' };
    if (this.phase !== 'LOBBY') return {};
    this.players = this.players.filter((p) => p.connected);
    const n = this.players.length;
    if (n < MIN) return { error: `BID-COIN! needs at least ${MIN} players${this.test ? '. Add some bots on the TV.' : ''}` };
    this.reset(); photos.scanLocal();
    this.players.forEach((p) => { Object.assign(p, this.fresh()); p.hand = [this.drawCard()]; });
    this.soldFor = []; this.plantDealt = false; this.buildLockers();
    const g = ++this.runId;
    this.startWatchdog(g);
    this.run(g).catch((e) => { if (!(e instanceof Cancelled)) { console.error('bc run error', e); this.setPhase('END', { step: 'ranks', ...this.ranking() }); } });
    return {};
  }
  playAgain(byId) {
    if (this.phase !== 'END' || this.vip()?.id !== byId) return;
    this.runId++; this.clearTimers(); this.players = this.players.filter((p) => p.connected);
    this.players.forEach((p) => Object.assign(p, this.fresh()));
    this.cue = null; this.splash = null; this.reset(); this.setPhase('LOBBY', {});
  }

  // ------------------------------------------------------------ cards
  drawCard() { return { id: uid(), k: roll(CARD_WEIGHT) }; }
  handLimit(p) { return p.own.wallet ? HAND : HAND_POOR; }
  // before every locker, Sid throws everyone one card. That's the only way to get them.
  dealCards() {
    // every game gets at least one Plant: if nobody has one by the third locker, someone is about to
    const lucky = !this.plantDealt && this.li >= 1 && this.plantTarget() ? pick(this.players.filter((p) => p.hand.length < this.handLimit(p))) : null;
    for (const p of this.players) {
      p.newCard = null; if (p.hand.length >= this.handLimit(p)) { p.newCard = 'full'; continue; }
      // early on, not two of the same
      let c = this.drawCard(); for (let i = 0; i < 4 && p.hand.some((h) => h.k === c.k); i++) c = this.drawCard();
      if (p === lucky) c = { ...c, k: 'plant' };
      if (!this.plantTarget() && c.k === 'plant') c = { ...c, k: 'tip' }; // nothing left to plant in
      p.hand.push(c); p.newCard = c.k; if (c.k === 'plant') this.plantDealt = true;
    }
  }
  takeCard(p, k) { const i = p.hand.findIndex((c) => c.k === k); if (i < 0) return false; p.hand.splice(i, 1); p.played++; return true; }

  // ------------------------------------------------------------ building the lockers
  inst(item, extra = {}) {
    const value = roundTo(item.value * (0.85 + Math.random() * 0.3));
    return { uid: uid(), id: item.id, img: item.img || item.id, name: item.name, cat: item.cat, rar: item.rar, value, line: item.line, ...extra };
  }
  pickCar(used, grail) {
    let pool = C.ITEMS.filter((i) => i.rar === 'c' && !used.has(i.id)); if (!pool.length) pool = C.ITEMS.filter((i) => i.rar === 'c');
    // cheap wrecks turn up most; grails are rare (except in the vault)
    const w = (v) => (grail ? (v > 150000 ? 0 : v >= 60000 ? 1.2 : 1) : v <= 20000 ? 10 : v <= 60000 ? 5 : v <= 100000 ? 0.6 : 0);
    let r = Math.random() * pool.reduce((t, i) => t + w(i.value), 0);
    for (const it of pool) { r -= w(it.value); if (r <= 0) { used.add(it.id); return it; } }
    return pool[0];
  }
  makeDisaster(garage, used, places = []) {
    // the trouble fits the story: shark fins in a restaurant, a stolen motorbike in a garage
    const themed = C.DISASTERS.filter((d) => PL.disasterFits(d.id, places) && (!garage || d.garage !== false));
    let pool = themed.filter((d) => !used.has(d.id)); if (!pool.length) pool = themed.length ? themed : C.DISASTERS;
    const d = pick(pool); used.add(d.id);
    const look = C.BY_ID[pick(d.looks)] || C.BY_ID[d.looks[0]];
    const value = d.pct ? -10000 : -roundTo(d.cost * (0.9 + Math.random() * 0.2));
    return { uid: uid(), id: d.id, img: d.id, name: d.name, cat: d.cat, rar: 'z', value, pct: d.pct || 0, line: d.line,
      look: { id: look.id, img: look.img || look.id, name: look.name, cat: look.cat, line: look.line, value: look.value } };
  }
  pickItem(rar, bias, used, places = []) {
    // everything in a locker belongs to its story. If the theme runs out of one kind, the next closest kind steps in.
    if (places.length) {
      const near = { j: 'jdr', d: 'djr', r: 'rdlj', l: 'lrd', x: 'xj' }[rar] || rar;
      for (const again of [false, true]) for (const r of near) {
        const pool = C.ITEMS.filter((i) => i.rar === r && PL.fits(i, places) && (again || !used.has(i.id)));
        if (pool.length) { const it = pick(pool); used.add(it.id); return it; }
      }
    }
    let pool = C.ITEMS.filter((i) => i.rar === rar && !used.has(i.id));
    if (!pool.length) pool = C.ITEMS.filter((i) => i.rar === rar);
    const biased = pool.filter((i) => bias.includes(i.cat));
    const it = biased.length && Math.random() < 0.65 ? pick(biased) : pick(pool);
    used.add(it.id); return it;
  }
  buildLockers() {
    const total = LOCKERS(); const used = new Set();
    const origins = shuffle(C.ORIGINS);
    const mysteryAt = total >= 4 ? 3 + Math.floor(Math.random() * (total - 4)) : -1; // never the first or the last
    // most games get one garage with a car at the back (never the first, the last or the mystery one)
    const spots = []; for (let n = 2; n < total; n++) if (n !== mysteryAt) spots.push(n);
    const garageAt = spots.length && Math.random() < 0.75 ? pick(spots) : -1;
    this.lockers = [];
    for (let n = 1; n <= total; n++) {
      const special = n === total ? 'mega' : n === mysteryAt ? 'mystery' : n === garageAt ? 'garage' : null;
      const mega = special === 'mega'; const garage = special === 'garage';
      if (mega) { this.lockers.push(this.makeVault(n, total, used)); continue; }
      const origin = mega ? { name: "A billionaire's private vault", bias: ['jewels', 'art', 'cars', 'antiques'] } : special === 'mystery' ? { name: 'Nobody knows', bias: [] } : garage ? pick(GARAGES) : origins[(n - 1) % origins.length];
      const gname = mega ? roll({ fair: 55, jackpot: 45 }) : roll(Object.fromEntries(Object.entries(GRADES).map(([k, v]) => [k, v.w])));
      const gr = GRADES[gname];
      const mix = { ...gr.mix }; const backT = { ...gr.back };
      if (origin.curse) { mix.x *= 2.2; backT.x = (backT.x || 0) * 2; }
      const count = mega ? 8 : garage ? 5 : 6 + Math.floor(Math.random() * 3);
      const items = [];
      const places = PL.ORIGIN_PLACES[origin.name] || [];
      for (let i = 0; i < count; i++) items.push(this.inst(this.pickItem(roll(mix), origin.bias, used, places), { mega }));
      // a sealed box swaps in for one of them, now and then
      if (Math.random() < (mega ? 0.6 : 0.28)) {
        const box = pick(C.CONTAINERS); const inner = this.pickItem(roll({ d: 35, r: 33, l: 15, x: 17 }), [], used, places);
        items[Math.floor(Math.random() * items.length)] = { ...this.inst({ ...box, rar: 's', value: 0 }), img: box.id, sealed: true, inner: this.inst(inner, { mega }) };
      }
      // the thing at the back: a car in a garage (and sometimes in the mega locker)
      const backItem = garage || (mega && Math.random() < 0.2) ? this.pickCar(used, mega) : this.pickItem(roll(backT), origin.bias, used, places);
      items.push(this.inst(backItem, { mega: mega && backItem.rar !== 'c', back: true }));
      // a disaster, dressed up as something harmless
      if (Math.random() < DISASTER_CHANCE[special || 'normal']) {
        const spots2 = items.map((it, i) => i).filter((i) => !items[i].sealed && (!items[i].back || Math.random() < 0.25));
        if (spots2.length) { const i = pick(spots2); const dz = this.makeDisaster(garage, used, places); if (items[i].back) dz.back = true; items[i] = dz; }
      }
      // one legend per locker at most (two in the vault): stacked legends made single lockers decide whole games
      const isLegend = (it) => (it.sealed ? it.inner?.rar === 'l' : it.rar === 'l');
      let legends = 0; const maxL = 1;
      items.forEach((it, i) => {
        if (!isLegend(it)) return; legends++; if (legends <= maxL) return;
        const r = this.inst(this.pickItem('r', origin.bias, used, places), { mega, back: !!it.back });
        if (it.sealed) it.inner = r; else items[i] = r;
      });
      this.lockers.push({ n, total, origin: origin.name, special, grade: gname, items, price: 0, owner: null, phantom: false, plants: [], bets: {}, shown: 0, stolen: null, effects: [], result: null });
    }
    // one or two one-of-a-kind legends, written by the AI when it can (with a fallback)
    this.makeLegends().catch((e) => console.error('bc legends', e));
    // the first locker's lines are recorded now; each later one while the previous locker plays
    this.prefetchLocker(this.lockers[0]);
    // and every photo in every locker gets looked up first
    photos.warm(this.lockers.flatMap((lk) => lk.items.flatMap((it) => [it.img, it.inner?.img])), true);
  }
  // the last locker: seven treasures out in the open, some of them fakes. Everyone knows one secret.
  makeVault(n, total, used) {
    const ps = ['vault']; const real = 0.35 + Math.random() * 0.4; const items = [];
    for (let i = 0; i < 7; i++) {
      const top = i === 6; const it = this.inst(this.pickItem(top ? 'l' : 'r', [], used, ps), { mega: true, back: top, top });
      it.worth = top ? it.value : roundTo(it.value * 1.45); it.fake = Math.random() > real; if (i === 5 && items.every((x) => x.fake === items[0].fake)) it.fake = !items[0].fake; it.value = it.fake ? pick([100, 150, 200, 250]) : it.worth;
      it.kind = it.rar; if (it.fake) { it.rar = 'j'; it.line = pick(FAKES); }
      items.push(it);
    }
    return { n, total, origin: "A billionaire's private vault", special: 'mega', vault: true, grade: 'vault', items, price: 0, owner: null, phantom: false, plants: [], bets: {}, shown: 0, stolen: null, effects: [], result: null };
  }
  async makeLegends() {
    const want = 1 + (Math.random() < 0.5 ? 1 : 0);
    const slots = shuffle(this.lockers.filter((l) => l.special !== 'mystery' && !l.vault).map((l) => l.n));
    let found = null;
    try { found = await timeout(ai.bcLegends?.(want, C.ITEMS.filter((i) => 'jdrl'.includes(i.rar)).map((i) => i.id)), 9000); } catch (e) { found = null; }
    // each one goes to a locker whose story it belongs to
    const pool = [...(found || []), ...shuffle(C.LEGENDS)]; let placed = 0;
    slots.forEach((n) => {
      if (placed >= want) return;
      const lk = this.lockers[n - 1]; if (!lk || this.li >= n - 1) return; // too late for that one
      const places = PL.ORIGIN_PLACES[lk.origin] || []; const at = pool.findIndex((x) => x && C.BY_ID[x.base] && PL.fits(C.BY_ID[x.base], places)); if (at < 0) return;
      const f = pool.splice(at, 1)[0]; placed++;
      const base = C.BY_ID[f.base];
      const item = this.inst({ ...base, name: clip(f.name, 60), line: clip(f.line, 90), value: Math.max(15000, Math.min(55000, Number(f.value) || 35000)), rar: 'l', img: base.id }, { mega: lk.special === 'mega', back: true, legend: true });
      item.say = this.sayLineFor(item);
      const bi = lk.items.findIndex((x) => x.back); lk.items[bi] = item;
      if (lk.prefetched) this.prefetch(item.say);
    });
  }
  sayLineFor(it) {
    if (it.worth) return null; // the vault: the stamp does the talking
    if (it.legend) return fill(L.SAY.aiLegend, { item: it.name });
    if (it.sealed) return fill(L.SAY.sealed, { item: it.name });
    if (it.rar === 'l') return fill(pick(L.SAY.legend), { item: it.name });
    if (it.rar === 'x') return fill(pick(L.SAY.cursed), { item: it.name });
    if (it.rar === 'z') return it.pct ? fill(pick(L.SAY.disasterPct), { item: it.name, pct: Math.round(it.pct * 100) }) : fill(pick(L.SAY.disaster), { item: it.name, look: it.look.name, cost: money(-it.value) });
    if (it.rar === 'c') return fill(pick(L.SAY.car), { item: it.name });
    return null;
  }
  prefetchLocker(lk) {
    if (!lk || lk.prefetched) return; lk.prefetched = true;
    lk.introLine = lk.special === 'mega' ? L.SAY.mega : lk.special === 'mystery' ? fill(L.SAY.mystery, { n: lk.n }) : fill(pick(L.SAY.locker), { n: lk.n, origin: lk.origin });
    this.prefetch(lk.introLine);
    for (const it of lk.items) { it.say = this.sayLineFor(it); if (it.say) this.prefetch(it.say); }
  }

  // ------------------------------------------------------------ CAUTION: Sid's credit, explained before anyone bids
  async caution(g) {
    for (const p of this.players) p.understood = !!p.bot || !p.connected;
    this.setPhase('CAUTION', {}); this.sfx('bc-loan');
    await this.say(g, L.SAY.caution, { who: 'sid' });
    // everyone taps "I understand" on their phone (or 25 seconds pass)
    this.setPhase('CAUTION', { step: 'confirm' }, 25);
    await this.wait(ms(25), () => this.players.every((p) => p.understood || !p.connected)); this.guard(g);
  }
  understand(me) { if (this.phase !== 'CAUTION') return {}; me.understood = true; this.sync(); this.check(); return {}; }

  // ------------------------------------------------------------ the game
  async run(g) {
    this.skipTut = false; this.setPhase('INTRO', { step: 'welcome' }); this.sfx('bc-door');
    await this.say(g, L.SAY.welcome);
    if (!this.taught) {
      // the first player can skip the explanation, from the welcome on
      for (let i = 0; i < L.TUTORIAL.length && !this.skipTut; i++) { this.setPhase('TUTORIAL', { step: i }); this.sfx('whoosh'); await this.say(g, L.TUTORIAL[i].line); }
      this.taught = true;
    } else { this.setPhase('INTRO', { step: 'how' }); await this.say(g, L.SAY.how); }
    await this.caution(g);
    const n = this.lockers.length; const brAfter = new Set(n >= 5 ? [Math.round(n * 0.375), Math.round(n * 0.75)] : n >= 3 ? [Math.round(n / 2)] : []);
    for (let i = 0; i < n; i++) {
      this.li = i; this.prefetchLocker(this.lockers[i + 1]); await this.locker(g, this.lockers[i]);
      if (brAfter.has(i + 1) && i + 1 < n) await this.backRoom(g);
    }
    await this.finale(g);
  }
  // after a pause, every deadline moves forward by the time spent paused
  shiftClock(dt) {
    const a = this.auc;
    if (a) { a.start += dt; a.last += dt; for (const id of Object.keys(a.frozen)) a.frozen[id] += dt; if (a.stake?.until) a.stake.until += dt; }
    for (const p of this.players) if (p.nextBot) p.nextBot += dt;
    if (this.toonUntil) this.toonUntil += dt;
  }
  // a safety net: if nothing has moved for two minutes, nudge the game on
  startWatchdog(g) {
    clearInterval(this.dog); this.progress();
    this.dog = setInterval(() => {
      if (g !== this.runId || this.phase === 'END' || this.phase === 'LOBBY') { clearInterval(this.dog); return; }
      if (Date.now() - this.lastProgress > 120000) {
        console.error(`bc ${this.code}: stuck in ${this.phase}, moving on`);
        this.progress(); this.cue = null;
        if (this.auc && !this.auc.done) this.auc.done = true;
        this.wake('watchdog'); this.sync();
      }
    }, 5000);
  }

  standings() { return [...this.players].sort((a, b) => this.net(b) - this.net(a)); } // what you'd have after paying Sid back
  // the bottom half by cash: they get the Back Room, syndicates and unlimited side bets
  lowerHalf() {
    if (this.players.length < 2) return new Set();
    const k = Math.max(1, Math.floor(this.players.length / 2));
    return new Set([...this.players].sort((a, b) => this.net(a) - this.net(b)).slice(0, k).map((p) => p.id));
  }
  betLimit(p, low = this.lowerHalf()) { return low.has(p.id) ? Math.max(0, p.cash) : Math.min(BET_TOP_MAX, Math.floor(Math.max(0, p.cash) * BET_TOP_PCT / 500) * 500); }
  betOptions(p) {
    const lim = this.betLimit(p); const low = this.lowerHalf().has(p.id);
    const amts = BET_AMTS.filter((a) => a <= lim);
    return { amts, all: low && lim >= 1000 && !amts.includes(lim) ? lim : 0, max: lim, low };
  }
  synOf(pid, lk = this.lk) { return lk?.synds?.find((s) => s.members.includes(pid)) || null; }
  purse(p) { const s = this.synOf(p.id); return s && s.purse != null ? s.purse : Math.max(0, p.cash) + this.creditLeft(p); }
  // Sid's credit
  creditLeft(p) { return Math.max(0, SID_CAP - (p.debt || 0)); }
  owe(p) { return p.settled ? 0 : Math.round(((p.debt || 0) * SID_RATE) / 500) * 500; }
  net(p) { return p.cash - this.owe(p); }
  // pay for something: from cash first, then Sid quietly lends the rest
  spend(p, amt) {
    if (amt <= Math.max(0, p.cash)) { p.cash -= amt; return 0; }
    const lent = amt - Math.max(0, p.cash); p.cash = Math.min(p.cash, 0); p.debt = (p.debt || 0) + lent;
    this.note(p, `Sid lent you AED ${money(lent)}. You owe him AED ${money(this.owe(p))} at the end.`, 'bad');
    return lent;
  }

  async locker(g, lk) {
    this.lk = lk; this.auc = null; this.splash = null;
    this.players.forEach((p) => { p.peek = []; p.tip = null; p.ready = false; p.bet = null; p.passed = false; p.newCard = null; });
    // 1. the door rolls up
    this.setPhase('LOCKER', {}); this.sfx('bc-door');
    await this.say(g, lk.introLine);
    await this.recruit(g);
    // everyone gets one power card
    this.dealCards(); this.setPhase('LOCKER', { step: 'deal' }); this.sfx('bc-cards');
    await this.pause(g, T.deal);

    // 2. the peek: everyone sees something different
    this.dealPeeks(lk);
    lk.synds = []; lk.inv = []; this.lowSet = this.lowerHalf();
    this.setPhase('PEEK', {}, T.peek);
    this.sayOver(g, lk.vault ? L.SAY.peekVault : lk.special === 'mystery' ? L.SAY.peekMystery : pick(L.SAY.peek));
    await this.wait(ms(T.peek), () => this.players.every((p) => p.ready || !p.connected)); this.guard(g);
    for (const pl of lk.plants) this.prefetch(fill(L.SAY.plant, { item: pl.item.name, name: this.nameOf(pl.by) }));

    // 3. the auction
    await this.auction(g, lk);
    this.settleTable(lk);

    // 4. sold: who got it?
    const a = this.auc;
    if (a.leader && a.leader !== 'phantom') {
      lk.owner = a.leader; lk.price = a.price; const sy = this.synOf(a.leader);
      // no van? the delivery man wants 10% on top
      const who = this.P(lk.owner); if (!sy && !who.own.van) { lk.delivery = roundTo(a.price * DELIVERY); lk.price += lk.delivery; this.note(who, `No van! Delivery costs you AED ${money(lk.delivery)}.`, 'bad'); }
      if (sy) {
        // each partner pays their share of the price; the last one covers the rounding
        lk.syn = sy; let left = lk.price;
        sy.members.forEach((id, i) => { const p = this.P(id); const part = i === sy.members.length - 1 ? left : Math.min(p.cash, roundTo(lk.price * sy.shares[id])); p.cash -= part; left -= part; p.wins++; sy.paid = { ...(sy.paid || {}), [id]: part }; });
      } else { const o = this.P(lk.owner); this.spend(o, lk.price); o.wins++; }
    }
    else if (a.leader === 'phantom') {
      lk.phantom = true; lk.price = a.price;
      // the hammer fell on one of Sid's fake bids: caught red-handed
      const sh = a.mystery?.shill ? this.P(a.mystery.by) : null;
      if (sh) { const fine = Math.min(CAUGHT_FINE, Math.max(0, sh.cash)); sh.cash -= fine; sh.caughtN++; lk.caught = { id: sh.id, fine }; }
    }
    lk.commission = a.commission || 0;
    // Sid walks off with everything the losers put on the table
    if (lk.taken.length) { this.setPhase('TAKE', { taken: lk.taken }); await this.pause(g, T.take); }
    if (!a.leader) {
      this.setPhase('BET', { step: 'none' });
      await this.say(g, L.SAY.noTakers);
    } else {
      // boom or bust, and a last chance to steal it
      this.setPhase('BET', { step: 'bet' }, T.bet);
      if (lk.caught) {
        this.sfx('bc-caught'); // the BET screen itself shows the CAUGHT! picture
        this.note(this.P(lk.caught.id), `Caught! The hammer fell on your fake bid. Fined AED ${money(lk.caught.fine)}.`, 'bad');
        await this.say(g, fill(pick(L.SAY.caught), { name: this.nameOf(lk.caught.id), fine: money(lk.caught.fine) }), { who: 'sid' });
      } else if (lk.phantom) await this.say(g, L.SAY.phantomWins);
      else this.sayOver(g, fill(pick(L.SAY.soldTo), { name: lk.syn ? `team ${lk.syn.members.map((id) => this.nameOf(id)).join(' and ')}` : this.nameOf(lk.owner), price: money(lk.price) }));
      this.prefetchVerdict(lk);
      await this.wait(ms(T.bet), () => this.players.every((p) => p.bet || this.isOwner(p.id, lk) || !p.connected || p.cash < BET_AMTS[0])); this.guard(g);
      await this.toonsDone(g);
    }

    // 5. the reveal
    await this.reveal(g, lk);

    // 6. power cards that work on a finished locker
    if (this.afterCards(lk).length) {
      this.players.forEach((p) => { p.passed = false; });
      this.setPhase('AFTER', {}, T.after);
      this.sayOver(g, L.SAY.after);
      await this.wait(ms(T.after), () => this.afterCards(lk).length === 0); this.guard(g);
      await this.toonsDone(g);
    }

    // 7. pay out and show the money
    this.payout(lk);
    // the scoreboard, and Sid's pawn shop for anyone who lost something
    const shop = this.li < this.lockers.length - 1 && this.players.some((p) => !p.bot && p.connected && LINES.some((l) => !p.own[l.k]));
    this.setPhase('RESULT', { shop });
    if (lk.commission) this.sfx('bc-commission');
    await this.pause(g, T.result + (shop ? 4 : 0.5));
  }

  isOwner(pid, lk = this.lk) { return !!lk && (lk.owner === pid || !!lk.syn?.members.includes(pid)); }
  dealPeeks(lk) {
    const pool = lk.items.filter((it) => !it.back);
    const fakes = lk.plants || [];
    const last = this.standings()[this.standings().length - 1];
    const order = shuffle(pool); let k = 0;
    if (lk.special === 'mystery') return;
    if (lk.vault) { const all = shuffle(lk.items); shuffle(this.players).forEach((p, n) => { for (let i = 0; i < (p === last ? 2 : 1); i++) { const it = all[(n + i * this.players.length) % all.length]; if (!p.peek.some((x) => x.uid === it.uid)) p.peek.push({ uid: it.uid }); } if (p === last) this.note(p, "You're in last place, so you know two secrets.", 'good'); }); return; }
    for (const p of shuffle(this.players)) {
      const n = p === last && this.li > 0 ? 2 : 1;
      for (let i = 0; i < n; i++) { const it = order[k % order.length]; k++; if (!p.peek.some((x) => x.uid === it.uid)) p.peek.push({ uid: it.uid }); }
      if (n === 2) this.note(p, "You're in last place, so you get two peeks.", 'good');
      // a planted fake takes the place of one real thing they'd have seen, so nothing looks different
      const mine = fakes.filter((pl) => pl.by !== p.id);
      if (mine.length) { const pl = pick(mine); const at = Math.floor(Math.random() * p.peek.length); p.peek[at] = { uid: pl.item.uid, fake: true, item: pl.item }; }
    }
  }
  // the next locker that can take a plant (the mystery locker has no peek)
  plantTarget() { for (let i = this.li + 1; i < this.lockers.length; i++) if (this.lockers[i].special !== 'mystery' && !this.lockers[i].vault) return this.lockers[i]; return null; }
  peekPub(p) {
    const lk = this.lk; if (!lk) return [];
    const dark = !p.own.torch;
    return p.peek.map((pk) => {
      // no flashlight: a shape in the dark, and a guess at what sort of thing it is
      if (dark && !pk.xray) { const t = pk.fake ? pk.item : lk.items.find((x) => x.uid === pk.uid); if (!t) return null; const l = t.look || t; return { uid: pk.uid, dark: true, name: 'Something in the dark', img: PH(l.img), cat: l.cat, line: '' }; }
      if (pk.fake) return { uid: pk.uid, name: pk.item.name, img: PH(pk.item.img), cat: pk.item.cat, line: pk.item.line };
      const it = lk.items.find((x) => x.uid === pk.uid); if (!it) return null;
      if (it.worth) return { uid: it.uid, name: it.name, img: PH(it.img), cat: it.cat, line: '', worth: it.worth, secret: it.fake ? 'fake' : 'real', xray: !!pk.xray };
      if (it.look) return { uid: it.uid, name: it.look.name, img: PH(it.look.img), cat: it.look.cat, line: it.look.line, xray: !!pk.xray };
      return { uid: it.uid, name: it.name, img: PH(it.img), cat: it.cat, line: it.line, sealed: !!it.sealed, xray: !!pk.xray };
    }).filter(Boolean);
  }

  // ------------------------------------------------------------ the auction: fast, server decides the order
  aucPub() {
    const a = this.auc; if (!a) return null;
    const now = Date.now(); const th = this.thresholds();
    const fz = {}; for (const [id, t] of Object.entries(a.frozen)) if (t > now) fz[id] = t - now;
    const team = a.leader && a.leader !== 'phantom' ? this.synOf(a.leader)?.members || null : null;
    return { ...this.tablePub(), team, price: a.price, leader: a.leader, n: a.n, calls: a.calls, dl: Math.max(0, a.last + ms(th[2]) - now), win: ms(th[2]), hist: a.hist.slice(-5), frozen: fz, done: a.done, seq: a.seq };
  }
  thresholds() { const a = this.auc; if (!a.n) return T.opening; return Date.now() - a.start > ms(T.late) ? T.lateIdle : T.idle; }
  blastAuc() { this.auc.seq++; this.blast('bc:b', this.aucPub()); }
  async auction(g, lk) {
    // deal time is over: syndicates lock in, each with its cash pooled and every member's share fixed
    lk.inv = [];
    for (const sy of lk.synds || []) {
      sy.purse = sy.members.reduce((t, id) => t + Math.max(0, this.P(id)?.cash || 0), 0);
      sy.shares = Object.fromEntries(sy.members.map((id) => [id, sy.purse ? Math.max(0, this.P(id).cash) / sy.purse : 1 / sy.members.length]));
    }
    if ((lk.synds || []).length) this.later(g, 400, () => this.sayOver(g, fill(pick(L.SAY.synOpen), { names: lk.synds.map((sy) => sy.members.map((id) => this.nameOf(id)).join(' and ')).join(', and ') })));
    const a = this.auc = { price: OPEN, leader: null, n: 0, calls: 0, start: Date.now(), last: Date.now(), hist: [], frozen: {}, phantomBy: null, done: false, seq: 0, level: 0, lines: this.sidLines(lk), inn: new Set(this.players.map((p) => p.id)), table: {}, cross: false, hold: false, stake: null, alone: false,
      crew: new Set(this.players.filter((p) => p.cash < CREW_LINE).map((p) => p.id)), shills: {}, mystery: null, commission: 0 };
    this.setPhase('AUCTION', {});
    this.sayOver(g, pick(L.SAY.open));
    for (const b of this.players.filter((p) => p.bot)) { b.est = this.botEstimate(b, lk); b.nextBot = Date.now() + ms(0.8 + Math.random() * 2); }
    this.aucTick = setInterval(() => { try {
      if (g !== this.runId || a.done || a.hold || this.pauseInfo) return;
      const idle = Date.now() - a.last; const th = this.thresholds();
      if (idle >= ms(th[2])) { a.done = true; this.check(); return; }
      if (idle >= ms(th[1]) && a.calls < 2 && a.leader) { a.calls = 2; this.callOut('twice'); }
      else if (idle >= ms(th[0]) && a.calls < 1 && a.leader) { a.calls = 1; this.callOut('once'); }
      this.botsBid(lk);
    } catch (e) { console.error('bc auction tick', e); } }, 50);
    // bidding runs until the hammer falls, and stops every time the price crosses one of Sid's lines
    for (;;) {
      await this.wait(10 * 60 * 1000, () => a.done || a.cross); this.guard(g);
      if (a.cross && !a.done) { await this.sidWantsMore(g, lk); if (!a.done) continue; }
      break;
    }
    clearInterval(this.aucTick); this.aucTick = null; a.done = true;
    if (a.n) this.soldFor.push(a.price); // Sid remembers what this group pays
    this.guard(g);
    this.blastAuc();
    if (a.leader) { this.setPhase('AUCTION', { step: 'sold' }); this.sfx('bc-gavel'); await this.say(g, L.SAY.sold, { maxWait: 300 }); }
  }
  async callOut(which) {
    const g = this.runId; const a = this.auc; const seq = a.seq;
    this.blastAuc(); this.sfx(which === 'once' ? 'bc-tick' : 'bc-tick2');
    const c = await this.makeCue(L.SAY[which], { maxWait: 250 });
    if (g === this.runId && this.auc === a && a.seq === seq + 1 && !a.done) { this.cue = c; this.sync(); }
  }
  // ------------------------------------------------------------ SID WANTS MORE
  // The price crossed a line. Whoever crossed it is stuck in. Everyone else secretly chooses: put your thing on the table and
  // keep bidding, or get out. If nobody else is in, it is SOLD on the spot. The losers never see their things again.
  incs() { const a = this.auc; if (!a || !a.level) return INC; return INC_BIG[Math.min(2, a.level - (a.lines[0].at < 40000 ? 1 : 0))]; }
  nextLine() { const a = this.auc; return a && a.level < a.lines.length ? a.lines[a.level] : null; }
  // where Sid stops this locker: the average of the last three prices (he starts at 30,000). The vault is worth more, so he waits longer.
  // What he wants changes every locker: flashlights, wallets, van keys.
  sidLines(lk) {
    const last = [SID_FIRST, SID_FIRST, ...this.soldFor].slice(-3); const avg = last.reduce((t, x) => t + x, 0) / last.length;
    const at = Math.max(SID_MIN, Math.min(SID_MAX, Math.round((avg * (lk.special === 'mega' ? 1.4 : 1)) / 5000) * 5000)); const n = Math.max(0, this.li);
    return [{ at, k: LINES[n % LINES.length].k }, { at: at * 2, k: LINES[(n + 1) % LINES.length].k }];
  }
  // what this player would put on the table: the thing Sid asked for, or another one if he already has it
  giveFor(p, k) { const free = LINES.map((l) => l.k).filter((x) => p.own[x] && !(this.auc?.table[p.id] || []).includes(x)); return free.includes(k) ? k : free[0] || null; }
  tablePub() {
    const a = this.auc; const nx = this.nextLine(); const st = a.stake;
    return { level: a.level, inc: this.incs(), inn: [...a.inn], table: a.table, next: nx ? { k: nx.k, at: nx.at } : null, want: a.lines.map((l) => l.k), hold: a.hold, alone: a.alone,
      stake: st ? { step: st.step, k: st.k, give: st.give, leader: st.leader, ask: st.ask, stuck: st.stuck, done: Object.keys(st.pick), pick: st.step === 'show' || st.step === 'alone' ? st.pick : null, auto: st.auto, until: st.until } : null };
  }
  unit(pid) { return this.synOf(pid)?.members || [pid]; }
  // can this player go past a line: they need the thing itself, and enough money for one more bid
  canStake(p, line, price) { return p.connected !== false && !!this.giveFor(p, line.k) && this.purse(p) >= price + INC_BIG[0][0]; }
  async sidWantsMore(g, lk) {
    const a = this.auc; const line = a.lines[a.level]; const t0 = Date.now();
    a.cross = false; a.hold = true; a.calls = 0; this.cue = null;
    const stuck = a.leader && a.leader !== 'phantom' ? this.unit(a.leader) : [];
    const cand = this.players.filter((p) => a.inn.has(p.id) && !stuck.includes(p.id));
    const ask = cand.filter((p) => this.canStake(p, line, a.price)).map((p) => p.id);
    // nothing left to give, or no money: out without being asked
    const auto = Object.fromEntries(cand.filter((p) => !ask.includes(p.id)).map((p) => [p.id, this.giveFor(p, line.k) ? 'money' : 'gone']));
    const give = Object.fromEntries([...stuck.filter((id) => id === a.leader), ...ask].map((id) => [id, this.giveFor(this.P(id), line.k)]));
    const st = a.stake = { step: 'slam', k: line.k, give, leader: a.leader, stuck, ask, auto, pick: {}, until: null };
    this.setPhase('AUCTION', { step: 'slam' }); this.blastAuc(); this.sfx('bc-slam');
    await this.pause(g, T.slam);
    if (ask.length) {
      st.step = 'ask'; this.setPhase('AUCTION', { step: 'ask' }, T.stake); st.until = this.endsAt; this.blastAuc(); this.sfx('bc-clock');
      for (const b of this.players.filter((p) => p.bot && ask.includes(p.id))) this.later(g, ms(0.8 + Math.random() * 3.5), () => this.stakePick(b, this.botStake(b, line, lk)));
      await this.wait(ms(T.stake), () => ask.every((id) => st.pick[id])); this.guard(g);
    }
    ask.forEach((id) => { if (!st.pick[id]) st.pick[id] = 'out'; });
    // who's still in: the one who crossed the line, everyone who said IN, and their team-mates
    const said = ask.filter((id) => st.pick[id] === 'in');
    const inn = new Set([...stuck, ...said.flatMap((id) => this.unit(id))]);
    const leadP = a.leader && a.leader !== 'phantom' ? this.P(a.leader) : null;
    st.step = 'show'; this.setPhase('AUCTION', { step: 'show' }); this.blastAuc();
    await this.pause(g, 0.4 + ask.length * T.show + T.showEnd);
    for (const p of [leadP, ...said.map((id) => this.P(id))]) if (p && give[p.id] && p.own[give[p.id]]) (a.table[p.id] ||= []).push(give[p.id]);
    a.inn = inn; a.level++;
    const others = [...inn].filter((id) => !stuck.includes(id));
    if (!others.length) {
      // everyone else walked away
      a.alone = true; st.step = 'alone'; this.setPhase('AUCTION', { step: 'alone' }); this.blastAuc(); this.sfx(leadP ? 'bc-alone' : 'bc-phantom');
      await this.pause(g, T.alone); a.done = true;
    }
    const held = Date.now() - t0; a.start += held; for (const id of Object.keys(a.frozen)) a.frozen[id] += held;
    a.last = Date.now() + ms(1.2); a.stake = null; a.hold = false;
    for (const b of this.players) if (b.bot) b.nextBot = Date.now() + ms(0.6 + Math.random() * 1.6);
    if (!a.done && this.nextLine() && a.price >= this.nextLine().at) a.cross = true;
    this.setPhase('AUCTION', {}); this.blastAuc();
  }
  stakePick(me, v) {
    const st = this.auc?.stake;
    if (this.phase !== 'AUCTION' || !st || st.step !== 'ask') return { error: 'Too late' };
    if (!st.ask.includes(me.id)) return { error: "You're not being asked" };
    if (st.pick[me.id]) return {};
    st.pick[me.id] = v === 'in' ? 'in' : 'out'; this.progress(); this.sfx('bc-tick');
    this.blastAuc(); this.sync(); this.check(); return { ok: true };
  }
  botStake(b, line, lk) { const worth = b.est || 0; const a = this.auc; return worth > a.price * (0.95 + Math.random() * 0.35) && Math.random() < 0.85 ? 'in' : Math.random() < 0.12 ? 'in' : 'out'; }
  // the hammer has fallen: the winner takes their things back, Sid keeps everyone else's
  settleTable(lk) {
    const a = this.auc; const win = a.leader && a.leader !== 'phantom' ? this.unit(a.leader) : []; lk.taken = []; lk.alone = a.alone && win.length > 0;
    for (const [id, ks] of Object.entries(a.table)) {
      if (win.includes(id)) continue; const p = this.P(id); if (!p) continue;
      for (const k of ks) { if (!p.own[k]) continue; p.own[k] = false; p.lostN++; lk.taken.push({ id, k }); }
      if (!p.own.wallet && p.hand.length > HAND_POOR) { const n = p.hand.length - HAND_POOR; p.hand = p.hand.slice(0, HAND_POOR); this.note(p, `Sid took your wallet, and ${n === 1 ? 'a power card' : `${n} power cards`} with it.`, 'bad'); }
    }
  }
  // Sid's pawn shop: buy your things back between lockers
  buyBack(me, k) {
    const l = LINE[k]; if (!l) return {};
    if (!['RESULT', 'LOCKER', 'PEEK'].includes(this.phase)) return { error: 'Sid only sells between lockers' };
    if (me.own[k]) return { error: 'You already have it' };
    if (l.buy > Math.max(0, me.cash) + this.creditLeft(me)) return { error: 'Not enough money' };
    this.spend(me, l.buy); me.own[k] = true; me.gotBack = { k, at: Date.now() }; this.sfx('bc-cash');
    this.splashOut('buyback', me.id, { item: k });
    return { ok: true };
  }
  bid(me, inc, at) {
    const a = this.auc;
    if (this.phase !== 'AUCTION' || !a || a.done) return { error: 'Bidding is closed' };
    if (a.hold || a.cross) return { error: 'Hang on. Sid wants more first.' };
    if (!a.inn.has(me.id)) return { error: "You're out of this one" };
    inc = Number(inc); if (!this.incs().includes(inc)) return { stale: true, error: 'The smallest bid just went up', auc: this.aucPub() };
    if (a.leader === me.id) return { error: "You're already winning!" };
    const sy = this.synOf(me.id);
    if (sy && sy.members.includes(a.leader)) return { error: 'Your team is already winning!' };
    if ((a.frozen[me.id] || 0) > Date.now()) return { error: "You're frozen!" };
    // the bid is "my number plus this much". If someone beat you to a higher number, it doesn't count.
    const seen = Number.isFinite(Number(at)) ? Math.min(Number(at), a.price) : a.price;
    const price = seen + inc;
    if (price <= a.price) return { stale: true, error: `${a.leader === 'phantom' ? 'A mystery bidder' : this.nameOf(a.leader)} got there first`, auc: this.aucPub() };
    if (price > this.purse(me)) return { error: sy ? `Your team only has AED ${money(this.purse(me))}` : `Sid won't lend you more than AED ${money(SID_CAP)} in all` };
    const nl = this.nextLine();
    if (nl && price >= nl.at && !this.giveFor(me, nl.k)) return { error: `You have nothing left for Sid. You can't bid ${money(nl.at)} or more.` };
    if (!sy && price > Math.max(0, me.cash) && !me.sidSaid) { me.sidSaid = true; this.sayOver(this.runId, fill(pick(L.SAY.credit), { name: me.name }), { who: 'sid' }); }
    // a real bid over one of Sid's fake bids: the shill gets paid
    if (a.leader === 'phantom' && a.mystery?.shill && a.mystery.by !== me.id) {
      const sh = this.P(a.mystery.by);
      if (sh) { sh.cash += COMMISSION; sh.commission += COMMISSION; a.commission += COMMISSION; this.note(sh, `${me.name} took the bait. Sid pays you AED ${money(COMMISSION)}.`, 'good'); }
    }
    a.mystery = null;
    a.price = price; a.leader = me.id; a.n++; a.calls = 0; a.last = Date.now(); a.hist.push({ who: me.id, inc, price }); if (a.hist.length > 8) a.hist.shift();
    me.bids++; this.lastActive = Date.now(); this.progress();
    if (this.cue && /Going/.test(this.cue.text)) this.cue = null;
    if (nl && price >= nl.at) a.cross = true;
    this.blastAuc(); if (a.cross) this.check();
    return { ok: true, auc: this.aucPub() };
  }

  // ------------------------------------------------------------ Sid's Crew and Sid's loan
  canShill(me) {
    const a = this.auc;
    return this.phase === 'AUCTION' && !!a && !a.done && !a.hold && !a.cross && a.crew.has(me.id) && (a.shills[me.id] || 0) < SHILLS && a.leader !== 'phantom' && a.leader !== me.id && !this.synOf(me.id)?.members.includes(a.leader);
  }
  crossCheck() { const a = this.auc; const nl = this.nextLine(); if (nl && a.price >= nl.at) { a.cross = true; setTimeout(() => this.check(), 0); } }
  shill(me) {
    const a = this.auc;
    if (!this.canShill(me)) {
      if (!a || a.done || this.phase !== 'AUCTION') return { error: 'Bidding is closed' };
      if (!a.crew.has(me.id)) return { error: "Sid's crew is only for players under AED 5,000" };
      if ((a.shills[me.id] || 0) >= SHILLS) return { error: 'Two fake bids per locker. Sid has limits.' };
      return { error: a.leader === 'phantom' ? 'A mystery bid is already on top' : "You can't fake-bid right now" };
    }
    a.shills[me.id] = (a.shills[me.id] || 0) + 1;
    a.price += PHANTOM; a.leader = 'phantom'; a.mystery = { by: me.id, shill: true }; a.n++; a.calls = 0; a.last = Date.now();
    a.hist.push({ who: 'phantom', inc: PHANTOM, price: a.price }); if (a.hist.length > 8) a.hist.shift();
    if (this.cue && /Going/.test(this.cue.text)) this.cue = null;
    this.lastActive = Date.now(); this.progress();
    this.splashOut('phantom', null); this.sfx('bc-phantom'); this.crossCheck(); this.blastAuc();
    return { ok: true, auc: this.aucPub() };
  }
  loanAmount() {
    const avg = this.players.reduce((t, p) => t + Math.max(0, p.cash), 0) / Math.max(1, this.players.length);
    return Math.max(LOAN_MIN, Math.min(LOAN_MAX, Math.round(avg / 2 / 500) * 500));
  }
  canLoan() { return false; } // replaced by Sid's credit
  takeLoan(me) {
    if (me.loan) return { error: 'Sid only lends once' };
    if (!this.canLoan(me)) return { error: me.cash >= CREW_LINE ? 'Sid only lends to players under AED 5,000' : 'Not right now' };
    const got = this.loanAmount(); const owe = Math.round(got * LOAN_RATE / 500) * 500;
    me.loan = { got, owe }; me.cash += got;
    this.splashOut('loan', me.id, { amount: got, owe });
    this.note(me, `Sid lent you AED ${money(got)}. You pay back AED ${money(owe)} at the end.`, 'good');
    this.later(this.runId, 300, () => this.sayOver(this.runId, fill(pick(L.SAY.loan), { name: me.name, amount: money(got), owe: money(owe) }), { who: 'sid' }));
    this.check(); this.sync(); this.botTurn();
    return { ok: true };
  }
  // newly broke players are quietly recruited into Sid's crew (Sid says so out loud the first time)
  async recruit(g) {
    const fresh = this.players.filter((p) => p.cash < CREW_LINE && !p.crewed);
    if (!fresh.length) return;
    for (const p of fresh) { p.crewed = true; this.note(p, "Shifty Sid has recruited you. In auctions you can now place fake bids, and you can borrow from Sid once.", 'good'); }
    if (!this.crewTold) { this.crewTold = true; this.sfx('bc-sid'); await this.say(g, pick(L.SAY.crewJoin), { who: 'sid' }); }
  }

  // ------------------------------------------------------------ reveal
  found(lk) { return lk.items.reduce((s, it) => s + (it.sealed ? 0 : it.value), 0); }
  prefetchVerdict(lk) {
    if (!lk.owner) { this.prefetch(fill(L.SAY.unsoldTotal, { total: money(this.found(lk)) })); return; }
    this.prefetch(this.verdictLine(lk));
  }
  verdictLine(lk) {
    const profit = this.found(lk) - lk.price; const name = lk.syn ? lk.syn.members.map((id) => this.nameOf(id)).join(' and ') : this.nameOf(lk.owner);
    if (Math.abs(profit) < Math.max(600, lk.price * 0.05)) return fill(L.SAY.even, { name });
    return profit > 0 ? fill(pick(L.SAY.boom), { name, profit: money(profit) }) : fill(pick(L.SAY.bust), { name, loss: money(-profit) });
  }
  async reveal(g, lk) {
    const own = this.P(lk.owner);
    const avg = this.players.reduce((t, p) => t + Math.max(0, p.cash), 0) / Math.max(1, this.players.length);
    for (const it of lk.items) if (it.rar === 'z' && it.pct) it.value = -roundTo(Math.max(0, own ? own.cash : avg) * it.pct);
    const order = [...shuffle(lk.items.filter((x) => !x.back)), ...lk.items.filter((x) => x.back)];
    lk.items = order; lk.shown = 0;
    this.setPhase('REVEAL', { step: 'open' });
    await this.say(g, lk.vault ? L.SAY.revealVault : pick(L.SAY.reveal));
    const quick = !lk.owner && !lk.phantom;
    for (let i = 0; i < order.length; i++) {
      const it = order[i];
      if (it.back) { this.d = { step: 'back' }; this.sync(); this.sfx('drumroll'); await this.say(g, L.SAY.back); }
      lk.shown = i + 1;
      if (it.worth) { // the Appraiser takes a long, slow look...
        this.d = { step: 'check' }; this.sync(); if (!it.back) this.sfx('bc-look'); await this.pause(g, quick ? 0.7 : it.back ? 3 : 1.7);
        it.checked = true; this.d = { step: 'stamp' }; this.sync(); this.sfx(it.fake ? 'bc-fake' : it.back ? 'bc-legend' : 'bc-cash');
        await this.pause(g, quick ? 0.7 : it.back ? 2.6 : 1.3); continue;
      }
      this.d = { step: it.back ? 'back' : 'item' }; this.sync();
      this.sfx(it.sealed ? 'bc-lock' : it.rar === 'z' ? 'bc-bust' : it.rar === 'x' ? 'bc-curse' : it.rar === 'l' || it.rar === 'c' ? 'bc-legend' : it.rar === 'r' ? 'bc-cash' : 'bc-thud');
      if (it.say && (!quick || it.rar === 'l' || it.rar === 'z' || it.rar === 'c' || it.legend)) await this.say(g, it.say);
      else await this.pause(g, quick ? 0.7 : it.rar === 'r' ? 1.5 : 1.15);
    }
    // the plants: things people "saw" that were never there
    for (const pl of lk.plants) {
      lk.plantShown = (lk.plantShown || 0) + 1; this.d = { step: 'plant' }; this.splashOut('plant', pl.by, { item: pl.item.name, img: PH(pl.item.img) }, true);
      await this.say(g, fill(L.SAY.plant, { item: pl.item.name, name: this.nameOf(pl.by) })); await this.toonsDone(g);
    }
    // cursed things go home with the owner straight away, so they can be passed on
    const owner = this.P(lk.owner);
    if (owner) for (const it of lk.items) if (it.rar === 'x' && !it.taken) { it.taken = true; owner.cursed.push({ ...it, from: lk.n }); }
    // the verdict
    this.d = { step: 'verdict' };
    lk.verdict = this.verdict(lk); this.sync();
    if (lk.owner || lk.phantom) {
      this.sfx(lk.verdict.profit > 0 ? 'bc-boom' : 'bc-bust');
      if (lk.owner) await this.say(g, this.verdictLine(lk));
      this.settleBets(lk);
      this.sync();
      if (Object.keys(lk.bets).length) await this.pause(g, 2.6);
    } else await this.say(g, fill(L.SAY.unsoldTotal, { total: money(this.found(lk)) }));
  }
  verdict(lk) { const found = this.found(lk); return { found, price: lk.price, profit: found - lk.price }; }
  settleBets(lk) {
    const boom = lk.verdict.profit > 0;
    for (const [pid, b] of Object.entries(lk.bets)) {
      const p = this.P(pid); if (!p || b.won != null) continue;
      const won = (b.pick === 'boom') === boom;
      const amt = won ? b.amt : Math.min(b.amt, Math.max(0, p.cash));
      p.cash += won ? amt : -amt; b.won = won; b.paid = amt;
    }
    lk.betsSettled = true;
  }
  placeBet(me, lk, a) {
    if (!['boom', 'bust', 'none'].includes(a.pick)) return {};
    if (a.pick === 'none') { me.bet = 'none'; this.check(); this.sync(); return { ok: true }; }
    const opt = this.betOptions(me);
    const amt = a.amt === 'all' ? opt.all || opt.max : Number(a.amt);
    if (!Number.isFinite(amt) || amt < BET_AMTS[0]) return { error: `The smallest bet is AED ${money(BET_AMTS[0])}` };
    if (amt > opt.max) return { error: opt.low ? `You only have AED ${money(me.cash)}` : `Top-half players can bet up to AED ${money(opt.max)}` };
    me.bet = a.pick; lk.bets[me.id] = { pick: a.pick, amt, all: amt >= me.cash };
    this.check(); this.sync(); return { ok: true };
  }

  // ------------------------------------------------------------ after the reveal: tax, swap, appraise, curse
  afterCards(lk) {
    // who still holds a card they could use right now (and hasn't passed)
    return this.players.filter((p) => !p.passed && p.connected && p.hand.some((c) => this.cardUsable(p, c.k, lk, 'AFTER')));
  }
  cardUsable(p, k, lk = this.lk, ph = this.phase) {
    if (!lk) return false;
    const owner = lk.owner;
    const best = this.bestFind(lk);
    switch (k) {
      case 'xray': case 'tip': return ph === 'PEEK' && !(k === 'tip' && p.tip) && !(k === 'xray' && p.peek.some((x) => x.xray));
      case 'plant': { const nx = this.plantTarget(); return ph === 'PEEK' && !!nx && !nx.plants.some((x) => x.by === p.id); }
      case 'freeze': return ph === 'AUCTION' && this.auc && !this.auc.done && !this.auc.hold;
      case 'phantom': return ph === 'AUCTION' && this.auc && !this.auc.done && !this.auc.hold && !this.auc.cross && this.auc.leader !== 'phantom' && !this.auc.phantomBy;
      case 'steal': return ph === 'BET' && this.d.step === 'bet' && owner && !this.isOwner(p.id, lk) && !lk.syn && !lk.stolen && p.cash >= this.stealPrice(lk);
      case 'tax': return ph === 'AFTER' && owner && !this.isOwner(p.id, lk) && this.projected(lk).profit > 0 && !lk.effects.some((e) => e.k === 'tax' && e.by === p.id);
      case 'swap': return ph === 'AFTER' && owner && !this.isOwner(p.id, lk) && !lk.syn && !!this.swapFind(lk);
      case 'appraise': return ph === 'AFTER' && owner === p.id && best && !best.appraised;
      case 'curse': return ph === 'AFTER' && p.cursed.length > 0;
      default: return false;
    }
  }
  stealPrice(lk) { return roundTo(lk.price * STEAL_MARKUP); }
  finds(lk) { return lk.items.filter((it) => !it.sealed && it.rar !== 'x' && it.rar !== 'z' && !it.swapped).sort((a, b) => b.value - a.value); }
  bestFind(lk) { return this.finds(lk)[0] || null; }
  // Swap can never take the single best thing: it takes the second best
  swapFind(lk) { return this.finds(lk)[1] || null; }
  projected(lk) { const found = lk.items.reduce((s, it) => s + (it.sealed || it.swapped ? 0 : it.value), 0) + lk.effects.filter((e) => e.k === 'swap').reduce((s, e) => s + e.give, 0); return { found, profit: found - lk.price }; }

  playCard(me, k, target) {
    const lk = this.lk;
    if (!me.hand.some((c) => c.k === k)) return { error: "You don't have that card" };
    if (!this.cardUsable(me, k, lk)) return { error: `${CARDS[k]?.name || 'That card'} can't be used right now` };
    const T_ = target ? this.P(target) : null;
    if (CARDS[k].target && (!T_ || T_ === me)) return { error: 'Pick a rival first' };
    if (k === 'curse' && T_ && T_.id === me.id) return { error: 'Pick a rival' };
    this.takeCard(me, k);
    switch (k) {
      case 'xray': {
        const unseen = shuffle(lk.items.filter((it) => !me.peek.some((x) => x.uid === it.uid))).slice(0, 3);
        unseen.forEach((it) => me.peek.push({ uid: it.uid, xray: true })); this.splashOut('xray', me.id);
        break;
      }
      case 'tip': {
        const tot = this.found(lk); const lo = Math.max(0, roundTo(tot * (0.68 + Math.random() * 0.25))); me.tip = { lo, hi: roundTo(Math.max(lo + 2000, lo * 1.45)) }; this.splashOut('tip', me.id);
        break;
      }
      case 'plant': {
        // baked into the next locker's peek from the start, in place of something real, and not always flashy
        const nx = this.plantTarget(); const real = new Set(nx.items.map((i) => i.id));
        const rar = roll({ d: 30, r: 42, l: 28 });
        const fake = this.inst(this.pickItem(rar, [], real, PL.ORIGIN_PLACES[nx.origin] || []));
        nx.plants.push({ by: me.id, item: fake });
        this.note(me, `Planted. In locker ${nx.n}, everyone else will "see" a ${fake.name} that isn't there.`, 'good');
        break;
      }
      case 'freeze': {
        const a = this.auc;
        this.attack('freeze', me, T_, () => {
          a.frozen[T_.id] = Date.now() + ms(T.freeze); this.splashOut('freeze', me.id, { target: T_.id }); this.sfx('bc-freeze'); this.blastAuc();
          this.note(T_, `${me.name} froze you! No bidding for 10 seconds.`, 'bad');
        });
        break;
      }
      case 'phantom': {
        const a = this.auc; a.price += PHANTOM; a.leader = 'phantom'; a.phantomBy = me.id; a.mystery = { by: me.id, shill: false }; a.n++; a.calls = 0; a.last = Date.now(); a.hist.push({ who: 'phantom', inc: PHANTOM, price: a.price });
        this.splashOut('phantom', null); this.sfx('bc-phantom'); this.crossCheck(); this.blastAuc();
        break;
      }
      case 'steal': {
        this.attack('steal', me, this.P(lk.owner), () => this.doSteal(me, lk));
        break;
      }
      case 'tax': this.attack('tax', me, this.P(lk.owner), () => { lk.effects.push({ k, by: me.id }); this.splashOut('tax', me.id, { target: lk.owner, amount: roundTo(this.projected(lk).profit * TAX_CUT) }, true); }); break;
      case 'appraise': { const b = this.bestFind(lk); const was = b.value; b.appraised = true; b.value = roundTo(b.value * APPRAISE); lk.effects.push({ k, by: me.id, item: b.name, value: b.value }); this.splashOut('appraise', me.id, { item: b.name, img: PH(b.img), was, now: b.value }, true); break; }
      case 'swap': this.attack('swap', me, this.P(lk.owner), () => this.doSwap(me, lk)); break;
      case 'curse': this.attack('curse', me, T_, () => this.doCurse(me, T_, lk)); break;
      default: break;
    }
    this.lastActive = Date.now(); this.check(); this.sync(); this.botTurn();
    return { ok: true };
  }
  doSteal(me, lk) {
    const old = this.P(lk.owner); const price = this.stealPrice(lk);
    if (!old || old === me || lk.stolen || this.purse(me) < price) { this.note(me, 'The steal fizzled.', 'bad'); return; }
    old.cash += lk.price; this.spend(me, price); old.wins--; me.wins++;
    lk.stolen = { from: old.id, by: me.id, was: lk.price }; lk.owner = me.id; lk.price = price; delete lk.bets[me.id];
    this.splashOut('steal', me.id, { target: old.id, price, n: lk.n }, true);
    this.note(old, `${me.name} stole your locker! You got your AED ${money(lk.stolen.was)} back.`, 'bad');
    this.prefetchVerdict(lk);
    this.sayOver(this.runId, fill(L.SAY.stolen, { name: me.name }));
  }
  doSwap(me, lk) {
    const b = this.swapFind(lk); if (!b) { this.note(me, 'Nothing left to swap.', 'bad'); return; }
    const mine = me.shelf.filter((x) => !x.gone).sort((x, y) => x.value - y.value)[0] || null;
    b.swapped = true; const give = mine ? mine.value : Math.round(b.value / 2);
    if (mine) { mine.gone = true; this.P(lk.owner).shelf.push({ ...mine, gone: false, from: 'swap' }); }
    lk.effects.push({ k: 'swap', by: me.id, take: b.value, give, item: b.name, mine: mine?.name || null });
    me.shelf.push({ ...b, from: 'swap' }); me.cash += b.value - give;
    this.splashOut('swap', me.id, { target: lk.owner, item: b.name, img: PH(b.img), mine: mine?.name || null, mineImg: mine ? PH(mine.img) : null }, true);
  }
  doCurse(me, T_, lk) {
    if (!me.cursed.length) return;
    const worst = [...me.cursed].sort((a, b) => a.value - b.value)[0];
    me.cursed = me.cursed.filter((c) => c !== worst); T_.cursed.push(worst);
    lk.effects.push({ k: 'curse', by: me.id, target: T_.id, item: worst.name });
    this.splashOut('curse', me.id, { target: T_.id, item: worst.name, img: PH(worst.img) }, true);
    this.note(T_, `${me.name} passed you their ${worst.name}. It costs AED ${money(-worst.value)} at the end.`, 'bad');
  }

  // ------------------------------------------------------------ syndicates: bottom-half players team up during the peek
  synInvite(me, to) {
    const lk = this.lk; const T_ = this.P(to);
    if (this.phase !== 'PEEK' || !lk || !lk.synds) return { error: 'Teams are made before the auction starts' };
    const low = this.lowSet || new Set();
    if (!low.has(me.id)) return { error: 'Only the bottom half of the table can team up' };
    if (!T_ || T_ === me || !low.has(T_.id)) return { error: 'You can only team up with someone in the bottom half' };
    const mine = this.synOf(me.id); const theirs = this.synOf(T_.id);
    if (theirs) return { error: `${T_.name} is already in a team` };
    if (mine && mine.members.length >= SYN_MAX(this.players.length)) return { error: 'Your team is full' };
    if (lk.inv.some((i) => i.from === me.id && i.to === T_.id)) return { error: 'Already invited' };
    const inv = { id: uid(), from: me.id, to: T_.id }; lk.inv.push(inv);
    this.note(T_, `${me.name} wants to team up for this locker. Pool your cash, split the profit.`, 'good');
    if (T_.bot) this.later(this.runId, ms(1 + Math.random() * 2), () => this.synAnswer(T_, inv.id, Math.random() < 0.7));
    this.sync(); return { ok: true };
  }
  synAnswer(me, id, yes) {
    const lk = this.lk; if (this.phase !== 'PEEK' || !lk || !lk.inv) return { error: 'Too late' };
    const inv = lk.inv.find((i) => i.id === id && i.to === me.id); if (!inv) return { error: 'That invite has gone' };
    lk.inv = lk.inv.filter((i) => i !== inv);
    const from = this.P(inv.from); if (!from) return {};
    if (!yes) { this.note(from, `${me.name} said no thanks.`, 'bad'); this.sync(); return { ok: true }; }
    if (this.synOf(me.id)) return { error: "You're already in a team" };
    const sy = this.synOf(from.id);
    if (sy) { if (sy.members.length >= SYN_MAX(this.players.length)) return { error: 'That team is full' }; sy.members.push(me.id); } else lk.synds.push({ id: uid(), members: [from.id, me.id] });
    lk.inv = lk.inv.filter((i) => i.to !== me.id);
    this.note(from, `${me.name} is in. You bid together this locker.`, 'good');
    this.sfx('bc-deal'); this.sync(); return { ok: true };
  }

  // ------------------------------------------------------------ the Back Room: Shifty Sid's sealed-bid sale for the bottom half
  makeBackRoomLocker() {
    const used = new Set(this.lockers.flatMap((l) => l.items.map((i) => i.id)));
    const items = [];
    for (let i = 0; i < 5; i++) items.push(this.inst(this.pickItem(roll({ j: 55, d: 40, x: 5 }), [], used)));
    // mostly filth, but now and then a real gem hides under it
    const gem = roll({ r: 36, l: 8, d: 56 });
    items[Math.floor(Math.random() * items.length)] = this.inst(this.pickItem(gem, [], used));
    return { n: 'B', total: this.lockers.length, origin: "Shifty Sid's back room", special: 'backroom', items, price: 0, owner: null, phantom: false, plants: [], bets: {}, shown: 0, stolen: null, effects: [], result: null, synds: [], inv: [] };
  }
  async backRoom(g) {
    const invited = this.lowerHalf(); if (!invited.size) return;
    const lk = this.makeBackRoomLocker();
    this.br = { lk, invited, bids: {}, order: 0 };
    this.players.forEach((p) => { p.bet = null; p.peek = []; });
    // each invitee gets one look at the junk
    const pool = shuffle(lk.items);
    [...invited].forEach((id, i) => { const p = this.P(id); if (p) p.peek = [{ uid: pool[i % pool.length].uid }]; });
    for (const id of invited) this.note(this.P(id), 'Psst. Shifty Sid has a locker for you. Nobody else is invited.', 'good');
    photos.warm(lk.items.map((it) => it.img), true);
    this.setPhase('BACKROOM', { step: 'invite' }); this.sfx('bc-sid');
    await this.say(g, pick(L.SAY.brIntro), { who: 'sid' });
    await this.say(g, fill(pick(L.SAY.brInvite), { names: [...invited].map((id) => this.nameOf(id)).join(', ') }), { who: 'sid' });
    this.setPhase('BACKROOM', { step: 'bid' }, T.brBid);
    this.sayOver(g, pick(L.SAY.brRules));
    for (const b of this.players.filter((p) => p.bot)) {
      if (invited.has(b.id)) this.later(g, ms(2 + Math.random() * 6), () => this.brBid(b, pick(BR_BIDS.filter((x) => x <= Math.max(500, b.cash * 0.4))) || 'pass'));
      else this.later(g, ms(2 + Math.random() * 6), () => { if (b.bet) return; const amts = this.betOptions(b).amts; this.placeBet(b, lk, !amts.length || Math.random() < 0.5 ? { pick: 'none' } : { pick: Math.random() < 0.45 ? 'boom' : 'bust', amt: pick(amts) }); });
    }
    await this.wait(ms(T.brBid), () => [...invited].every((id) => this.br.bids[id] || !this.P(id)?.connected) && this.players.filter((p) => !invited.has(p.id)).every((p) => p.bet || !p.connected || p.cash < BET_AMTS[0])); this.guard(g);
    // the highest sealed bid wins, and pays what they bid
    const bids = Object.entries(this.br.bids).filter(([, b]) => b.amt > 0).sort((x, y) => y[1].amt - x[1].amt || x[1].at - y[1].at);
    if (!bids.length) {
      this.setPhase('BACKROOM', { step: 'none' });
      await this.say(g, pick(L.SAY.brNoBids), { who: 'sid' });
      this.br = null; this.players.forEach((p) => { p.bet = null; p.peek = []; }); return;
    }
    const [wid, wb] = bids[0]; const w = this.P(wid);
    lk.owner = wid; lk.price = wb.amt; this.spend(w, wb.amt); w.wins++;
    this.setPhase('BACKROOM', { step: 'won' });
    await this.say(g, fill(pick(L.SAY.brWon), { name: w.name, price: money(wb.amt) }), { who: 'sid' });
    // the reveal: fast, one thing at a time
    lk.shown = 0; this.setPhase('BACKROOM', { step: 'reveal' });
    for (let i = 0; i < lk.items.length; i++) { lk.shown = i + 1; const it = lk.items[i]; this.sfx(it.rar === 'l' ? 'bc-legend' : it.rar === 'r' ? 'bc-cash' : it.rar === 'x' ? 'bc-curse' : 'bc-thud'); this.sync(); await this.pause(g, it.rar === 'l' || it.rar === 'r' ? 2.2 : T.brItem); }
    lk.verdict = this.verdict(lk); this.settleBets(lk);
    this.setPhase('BACKROOM', { step: 'verdict' }); this.sfx(lk.verdict.profit > 0 ? 'bc-boom' : 'bc-bust');
    await this.say(g, this.verdictLine(lk));
    this.payout(lk);
    await this.pause(g, 2);
    this.br = null; this.players.forEach((p) => { p.bet = null; p.peek = []; });
  }
  brBid(me, amt) {
    const br = this.br; if (this.phase !== 'BACKROOM' || this.d.step !== 'bid' || !br) return { error: 'Bidding is closed' };
    if (!br.invited.has(me.id)) return { error: "Sid didn't invite you" };
    if (br.bids[me.id]) return { error: 'Your bid is in' };
    if (amt === 'pass') { br.bids[me.id] = { amt: 0, at: Date.now() }; this.check(); this.sync(); return { ok: true }; }
    const n = Number(amt); if (!BR_BIDS.includes(n)) return { error: 'Pick a bid' };
    if (n > this.purse(me)) return { error: `Sid won't lend you more than AED ${money(SID_CAP)} in all` };
    br.bids[me.id] = { amt: n, at: Date.now() }; this.sfx('bc-tick');
    this.check(); this.sync(); return { ok: true };
  }

  // ------------------------------------------------------------ the Lock: works by itself, on the next card aimed at you
  attack(k, me, target, apply) {
    if (target && target !== me && target.hand.some((c) => c.k === 'lock')) {
      this.takeCard(target, 'lock');
      this.splashOut('lock', target.id, { target: me.id, blocked: k }, k !== 'freeze'); this.sfx('bc-lock');
      this.note(target, `Your Lock blocked ${me.name}'s ${CARDS[k].name}!`, 'good'); this.note(me, `${target.name} had a Lock. Your ${CARDS[k].name} bounced off!`, 'bad');
      return false;
    }
    apply?.(); return true;
  }

  // a syndicate's locker is cashed out on the spot, sealed boxes and curses included, and split by share
  payoutSyndicate(lk) {
    const sy = lk.syn; let net = 0;
    for (const it of lk.items) { if (it.swapped) continue; net += it.sealed ? (it.inner?.value || 0) : it.value; }
    let profitAll = net - lk.price;
    for (const e of lk.effects.filter((x) => x.k === 'tax')) { const cut = profitAll > 0 ? roundTo(profitAll * TAX_CUT) : 0; e.cut = cut; net -= cut; profitAll -= cut; const t = this.P(e.by); if (t) t.cash += cut; }
    const split = {};
    sy.members.forEach((id) => { const p = this.P(id); if (!p) return; let part = roundTo(net * sy.shares[id]); if (part < 0) part = -Math.min(-part, Math.max(0, p.cash)); p.cash += part; split[id] = { got: part, paid: sy.paid?.[id] || 0 }; });
    lk.result = { owner: lk.owner, syn: sy.members, split, price: lk.price, paid: net, profit: net - lk.price, cursed: 0, disaster: 0, commission: lk.commission || 0 };
  }
  payout(lk) {
    if (lk.syn) { this.payoutSyndicate(lk); return; }
    const o = this.P(lk.owner);
    if (o) {
      let found = 0; let disaster = 0;
      for (const it of lk.items) {
        if (it.swapped || it.rar === 'x') continue;
        if (it.rar === 'z') { disaster += it.value; continue; }
        if (it.sealed) { o.sealed.push({ ...it, from: lk.n }); continue; }
        found += it.value; o.shelf.push({ uid: it.uid, id: it.id, img: it.img, name: it.name, value: it.value, rar: it.rar, from: lk.n });
      }
      found += lk.effects.filter((e) => e.k === 'swap').reduce((s, e) => s + e.give, 0);
      let profit = found - lk.price;
      for (const e of lk.effects.filter((x) => x.k === 'tax')) {
        const cut = profit > 0 ? roundTo(profit * TAX_CUT) : 0; e.cut = cut; found -= cut; profit -= cut;
        const t = this.P(e.by); if (t) t.cash += cut;
      }
      o.cash += found;
      // a disaster is paid on the spot, but it can't take anyone below zero
      if (disaster) { const hit = Math.min(-disaster, Math.max(0, o.cash)); o.cash -= hit; disaster = -hit; profit = found - lk.price + disaster; }
      // cursed things count against what you found, but are paid for at the end
      const cursed = lk.items.filter((it) => it.rar === 'x').reduce((s, it) => s + it.value, 0);
      lk.result = { owner: o.id, price: lk.price, paid: found, profit, cursed, disaster };
    } else lk.result = { owner: null, price: lk.price, paid: 0, profit: 0, phantom: lk.phantom, caught: lk.caught || null };
    lk.result.commission = lk.commission || 0;
    this.log.push({ n: lk.n, owner: lk.owner, price: lk.price, profit: lk.result.profit, best: [...lk.items].sort((a, b) => b.value - a.value)[0]?.name });
  }

  // ------------------------------------------------------------ the end
  async finale(g) {
    this.lk = null; this.auc = null;
    const boxes = this.players.flatMap((p) => p.sealed.map((s) => ({ p, s })));
    this.setPhase('FINALE', { step: 'intro' });
    await this.say(g, boxes.length ? L.SAY.finale : L.SAY.noSealed);
    for (const { p, s } of boxes) {
      this.setPhase('FINALE', { step: 'box', who: p.id, box: { name: s.name, img: PH(s.img) }, inner: null });
      this.sfx('drumroll');
      await this.say(g, fill(L.SAY.sealedOpen, { name: p.name, item: s.name }));
      const inner = s.inner; p.cash += inner.value; p.sealed = p.sealed.filter((x) => x !== s);
      this.d.inner = { name: inner.name, img: PH(inner.img), value: inner.value, rar: inner.rar, line: inner.line }; this.sync();
      this.sfx(inner.rar === 'x' ? 'bc-curse' : inner.rar === 'l' ? 'bc-legend' : 'bc-cash');
      await this.say(g, inner.rar === 'x' ? fill(L.SAY.sealedBad, { item: inner.name, value: money(-inner.value) }) : fill(pick(L.SAY.sealedIn), { item: inner.name, value: money(inner.value) }));
    }
    const cursed = this.players.filter((p) => p.cursed.length);
    if (cursed.length) {
      this.setPhase('FINALE', { step: 'curse', bills: cursed.map((p) => ({ id: p.id, items: p.cursed.map((c) => ({ name: c.name, value: c.value, img: PH(c.img) })), total: p.cursed.reduce((s, c) => s + c.value, 0) })) });
      this.sfx('bc-curse');
      await this.say(g, L.SAY.cursedPay);
      for (const p of cursed) { p.cash += p.cursed.reduce((s, c) => s + c.value, 0); p.cursed = []; }
      this.sync(); await this.pause(g, 3);
    }
    // Sid collects: what you borrowed plus 50%. Your cash can go below zero.
    const debtors = this.players.filter((p) => (p.debt || 0) > 0 && !p.settled);
    if (debtors.length) {
      const bills = debtors.map((p) => ({ id: p.id, got: p.debt, owe: this.owe(p), before: p.cash, after: p.cash - this.owe(p), short: p.cash - this.owe(p) < 0 }));
      const short = bills.filter((x) => x.short);
      this.setPhase('FINALE', { step: 'repo', bills, repo: short.length > 0 }); this.sfx(short.length ? 'bc-repo' : 'bc-loan');
      await this.say(g, pick(L.SAY.repoIntro), { who: 'sid' });
      for (const x of bills) { const p = this.P(x.id); p.cash -= x.owe; p.settled = true; }
      this.d.settled = true; this.sync();
      await this.say(g, short.length ? fill(pick(L.SAY.repoTaken), { names: short.map((x) => this.nameOf(x.id)).join(' and ') }) : pick(L.SAY.repoPaid), { who: 'sid' });
      await this.pause(g, 2);
    }
    const r = this.ranking();
    this.setPhase('END', { step: 'ranks', ...r }); this.sfx('fanfare');
    await this.say(g, fill(L.SAY.winner, { name: r.ranks[0]?.name || 'Nobody', cash: money(r.ranks[0]?.cash || 0) }));
    await this.pause(g, 3);
    await this.say(g, L.SAY.goodnight);
  }
  ranking() {
    const ranks = this.standings().map((p) => ({ ...this.pub(p), cash: p.cash }));
    const awards = [];
    const sold = this.log.filter((l) => l.owner);
    const best = [...sold].sort((a, b) => b.profit - a.profit)[0]; const worst = [...sold].sort((a, b) => a.profit - b.profit)[0];
    if (best && best.profit > 0) awards.push({ title: 'Best buy', who: best.owner, text: `Locker ${best.n}: +AED ${money(best.profit)}` });
    if (worst && worst.profit < 0) awards.push({ title: 'Worst buy', who: worst.owner, text: `Locker ${worst.n}: -AED ${money(-worst.profit)}` });
    const shill = [...this.players].sort((a, b) => b.commission - a.commission)[0]; if (shill?.commission) awards.push({ title: "Sid's best shill", who: shill.id, text: `AED ${money(shill.commission)} in commission` });
    const bidder = [...this.players].sort((a, b) => b.bids - a.bids)[0]; if (bidder?.bids) awards.push({ title: 'Loudest paddle', who: bidder.id, text: `${bidder.bids} bids` });
    const shark = [...this.players].sort((a, b) => b.played - a.played)[0]; if (shark?.played) awards.push({ title: 'Card shark', who: shark.id, text: `${shark.played} power cards played` });
    return { ranks, awards: awards.slice(0, 4) };
  }

  // ------------------------------------------------------------ what players do
  act(pid, a) {
    const me = this.P(pid); if (!me) return { error: 'Not in a game' };
    this.lastActive = Date.now();
    const lk = this.lk;
    switch (a.type) {
      case 'bid': return this.bid(me, a.inc, a.at);
      case 'shill': return this.shill(me);
      case 'loan': return this.takeLoan(me);
      case 'understand': return this.understand(me);
      case 'start': return this.start(pid);
      case 'bust': if (this.phase !== 'LOBBY') return {}; return this.setBust(pid, a.n);
      case 'again': this.playAgain(pid); return {};
      case 'menu': if (this.phase === 'END' && this.vip()?.id === pid) this.hooks.menu?.(); return {};
      case 'skip': this.skip(pid); return {};
      case 'skipIntro': if (this.vip()?.id === pid && ['INTRO', 'TUTORIAL'].includes(this.phase)) { this.skipTut = true; this.cue = null; this.wake('skip'); } return {};
      case 'addBot': if (this.phase === 'LOBBY' && this.vip()?.id === pid) return this.addBot(true); return {};
      case 'removeBots': if (this.phase === 'LOBBY' && this.vip()?.id === pid) this.removeBots(); return {};
      case 'kick': this.kick(pid, a.id); return {};
      case 'skipTutorial': if (this.phase === 'TUTORIAL' && this.vip()?.id === pid) { this.skipTut = true; this.cue = null; this.wake('skip'); } return {};
      case 'ready': if (this.phase === 'PEEK') { me.ready = true; this.check(); this.sync(); } return {};
      case 'card': return this.playCard(me, a.k, a.target);
      case 'stake': return this.stakePick(me, a.v);
      case 'buyback': return this.buyBack(me, a.k);
      case 'bet': {
        if (this.phase === 'BACKROOM' && this.br && this.d.step === 'bid' && !this.br.invited.has(pid) && !me.bet) return this.placeBet(me, this.br.lk, a);
        if (this.phase !== 'BET' || this.d.step !== 'bet' || !lk || this.isOwner(pid, lk) || me.bet) return {};
        return this.placeBet(me, lk, a);
      }
      case 'synInvite': return this.synInvite(me, a.to);
      case 'synAnswer': return this.synAnswer(me, a.id, !!a.yes);
      case 'brBid': return this.brBid(me, a.amt);
      case 'pass': if (this.phase === 'AFTER') { me.passed = true; this.check(); this.sync(); } return {};
      default: return {};
    }
  }

  // ------------------------------------------------------------ bots (test mode)
  botEstimate(b, lk) {
    // the vault: about half of it is real, plus whatever this bot knows
    if (lk.vault) { const know = Object.fromEntries(b.peek.map((pk) => [pk.uid, lk.items.find((x) => x.uid === pk.uid)?.fake])); const e = lk.items.reduce((t, it) => t + (know[it.uid] === true ? 0 : it.worth * (know[it.uid] === false ? 1 : 0.52)), 0); return Math.round((b.tip ? (b.tip.lo + b.tip.hi) / 2 : e) * (0.65 + Math.random() * 0.45)); }
    const mult = lk.special === 'garage' ? 1.5 : 1;
    const seen = this.peekPub(b);
    const known = b.peek.map((pk) => { if (pk.fake) return pk.item.value; const it = lk.items.find((x) => x.uid === pk.uid); return it ? (it.look ? it.look.value : it.value) : 0; }).reduce((s, v) => s + Math.max(0, v), 0) + seen.filter((x) => x.sealed).length * 4000;
    let est = known + Math.max(0, lk.items.length - seen.length) * AVG_ITEM * mult;
    if (b.tip) est = (b.tip.lo + b.tip.hi) / 2;
    return Math.round(est * (0.65 + Math.random() * 0.45));
  }
  botsBid(lk) {
    const a = this.auc; const now = Date.now();
    for (const b of this.players.filter((p) => p.bot)) {
      if (a.hold || a.cross) return;
      if (now < b.nextBot || !a.inn.has(b.id) || a.leader === b.id || (a.frozen[b.id] || 0) > now) continue;
      b.nextBot = now + ms((0.5 + Math.random() * 2.2) * BOT_PACE);
      const sy0 = this.synOf(b.id); const cap = Math.min(b.est * (sy0 ? 1.25 : 1), sy0 ? this.purse(b) : Math.max(0, b.cash) + Math.max(0, 25000 - (b.debt || 0))); // bots borrow a little from Sid, never a lot
      const sy = this.synOf(b.id); if (sy && sy.members.includes(a.leader)) continue;
      // a few powers, now and then
      if (a.leader && a.leader !== 'phantom' && a.leader !== b.id && b.hand.some((c) => c.k === 'freeze') && Math.random() < 0.25) { this.playCard(b, 'freeze', a.leader); continue; }
      if (a.n > 0 && a.price < b.est * 0.5 && b.hand.some((c) => c.k === 'phantom') && Math.random() < 0.15) { this.playCard(b, 'phantom'); continue; }
      // Sid's crew: push the price up while a real bidder still looks keen
      if (this.canShill(b) && a.leader && a.price + PHANTOM < b.est * 0.8 && Math.random() < 0.3) { this.shill(b); continue; }
      const nl = this.nextLine(); const lim = nl && !this.giveFor(b, nl.k) ? Math.min(cap, nl.at - 1) : cap;
      const fit = this.incs().filter((x) => a.price + x <= lim); if (!fit.length) continue;
      if (Math.random() < 0.35) continue; // hesitate
      const gap = lim - a.price; const inc = gap > fit[fit.length - 1] * 3 && Math.random() < 0.35 ? fit[fit.length - 1] : gap > 2500 && fit[1] ? fit[1] : fit[0];
      this.bid(b, inc, a.price);
    }
  }
  botTurn() {
    const bots = this.players.filter((p) => p.bot); if (!bots.length) return;
    const g = this.runId; const key = `${this.phase}|${this.d.step || ''}|${this.li}`; const lk = this.lk;
    const go = (fn, base = 1) => this.later(g, Math.round((base + Math.random() * 2) * 1000 * BOT_PACE * Math.min(1, SPEED * 4)), () => { if (`${this.phase}|${this.d.step || ''}|${this.li}` === key) fn(); });
    // bots buy their things back when they can afford it
    if (this.phase === 'RESULT') for (const b of bots) for (const l of LINES) if (!b.own[l.k] && b.cash > l.buy * 4 && Math.random() < 0.6) go(() => this.buyBack(b, l.k), 0.6);
    for (const b of bots) {
      const has = (k) => b.hand.some((c) => c.k === k);
      if (this.phase === 'PEEK') {
        go(() => {
          // bottom-half bots sometimes team up
          const low = this.lowSet || new Set();
          if (low.has(b.id) && !this.synOf(b.id) && Math.random() < 0.35) { const mates = this.players.filter((p) => p !== b && low.has(p.id) && !this.synOf(p.id)); if (mates.length) this.synInvite(b, pick(mates).id); }
        }, 0.6);
        if (this.canLoan(b) && Math.random() < Number(process.env.BC_BOT_LOAN ?? 0.6)) go(() => { if (this.canLoan(b)) this.takeLoan(b); }, 0.3);
        go(() => { if (has('xray') && Math.random() < 0.5) this.playCard(b, 'xray'); if (has('tip') && Math.random() < 0.5) this.playCard(b, 'tip'); if (has('plant') && Math.random() < 0.8) this.playCard(b, 'plant'); this.act(b.id, { type: 'ready' }); }, 1.5);
      }
      if (this.phase === 'BET' && this.d.step === 'bet' && lk) {
        go(() => {
          if (has('steal') && lk.owner && lk.owner !== b.id && !lk.stolen && b.est > lk.price * 1.5 && b.cash >= this.stealPrice(lk) && Math.random() < 0.6) this.playCard(b, 'steal');
          if (!this.isOwner(b.id, lk)) {
            const opt = this.betOptions(b); const amts = opt.amts;
            if (!amts.length || Math.random() < 0.2) this.act(b.id, { type: 'bet', pick: 'none' });
            else this.act(b.id, { type: 'bet', pick: b.est > lk.price ? 'boom' : 'bust', amt: opt.low && opt.all && Math.random() < 0.15 ? 'all' : pick(amts) });
          }
        }, 1);
      }
      if (this.phase === 'AFTER' && lk) {
        go(() => {
          if (has('appraise') && this.cardUsable(b, 'appraise')) this.playCard(b, 'appraise');
          if (has('tax') && this.cardUsable(b, 'tax') && Math.random() < 0.8) this.playCard(b, 'tax');
          if (has('swap') && this.cardUsable(b, 'swap') && (this.bestFind(lk)?.value || 0) > 3000 && Math.random() < 0.6) this.playCard(b, 'swap');
          if (has('curse') && this.cardUsable(b, 'curse') && Math.random() < 0.9) { const t = this.standings().find((p) => p !== b); if (t) this.playCard(b, 'curse', t.id); }
          b.passed = true; this.check();
        }, 1);
      }
    }
  }

  // ------------------------------------------------------------ what each screen sees
  itemPub(it) { if (it && it.worth && !it.checked) return { uid: it.uid, name: it.name, img: PH(it.img), cat: it.cat, rar: 'q', value: null, worth: it.worth, pending: true, back: !!it.back, line: '' }; return it ? { worth: it.worth || 0, fake: !!it.fake, uid: it.uid, name: it.name, img: PH(it.img), credit: photos.creditFor(it.img), cat: it.cat, rar: it.sealed ? 's' : it.rar, value: it.sealed ? null : it.value, line: it.line, sealed: !!it.sealed, back: !!it.back, legend: !!it.legend, appraised: !!it.appraised, swapped: !!it.swapped, was: it.look ? it.look.name : null, pct: it.pct || 0 } : null; }
  lockerPub() {
    const lk = this.lk; if (!lk) return null;
    const out = { n: lk.n, total: lk.total, origin: lk.origin, special: lk.special, count: lk.items.length, owner: lk.owner, price: lk.price, phantom: lk.phantom, stolen: lk.stolen, result: lk.result, taken: lk.taken || [], alone: !!lk.alone, delivery: lk.delivery || 0, caught: lk.caught || null, betBy: this.phase === 'BET' ? Object.keys(lk.bets) : null };
    if (['REVEAL', 'AFTER', 'RESULT'].includes(this.phase)) {
      out.shown = lk.items.slice(0, lk.shown).map((it) => this.itemPub(it));
      out.plants = lk.plants.slice(0, lk.plantShown || 0).map((p) => ({ by: p.by, item: { name: p.item.name, img: PH(p.item.img), cat: p.item.cat } }));
      out.verdict = lk.verdict || null; out.effects = lk.effects; out.projected = lk.owner ? this.projected(lk) : null;
    }
    if (lk.vault) { out.vault = lk.items.map((it) => ({ uid: it.uid, name: it.name, img: PH(it.img), cat: it.cat, worth: it.worth, top: !!it.top })); }
    if (this.phase === 'BET') { out.betCount = Object.keys(lk.bets).length; out.betPot = Object.values(lk.bets).reduce((t, b) => t + (b.amt || 0), 0); }
    if (['REVEAL', 'AFTER', 'RESULT'].includes(this.phase)) out.bets = lk.betsSettled ? lk.bets : null;
    out.synds = (lk.synds || []).map((sy) => ({ members: sy.members, purse: sy.purse ?? null }));
    out.syn = lk.syn ? { members: lk.syn.members } : null;
    return out;
  }
  view(me) {
    const ph = this.phase; const d = this.d; const lk = this.lk;
    const v = {
      game: 'bc', phase: ph, step: d.step || null, code: this.code, endsAt: this.endsAt, now: Date.now(), vipId: this.vip()?.id, test: this.test,
      players: this.players.map((p) => ({ ...this.pub(p), connected: p.connected, bot: p.bot, cash: p.cash, debt: p.settled ? 0 : this.owe(p), red: p.cash < 0, understood: !!p.understood, own: p.own, dealt: ph === 'LOCKER' && d.step === 'deal' ? (p.newCard && p.newCard !== 'full') : undefined, cards: p.hand.length, cursed: p.cursed.length, sealed: p.sealed.length, ready: !!p.ready, bet: !!p.bet, passed: !!p.passed })),
      locker: this.lockerPub(), auc: ph === 'AUCTION' || ph === 'BET' ? this.aucPub() : null, splash: this.splash, toons: this.toons || [], fx: this.fx, x: {},
      lines: LINES.map((l) => ({ k: l.k, name: l.name, buy: l.buy })), rules: { start: START_CASH, stake: STAKE, inc: INC, hand: HAND, lockers: this.lockers.length || LOCKERS(), crewLine: CREW_LINE, sidCap: SID_CAP, sidRate: SID_RATE },
    };
    const x = v.x;
    if (!me) {
      v.cue = this.cue; v.joinUrl = this.joinUrl; v.qr = this.qr; v.voiceOn = voice.enabled();
      // the TV warms up every picture in the locker while people peek
      if (lk && ['LOCKER', 'PEEK', 'AUCTION', 'BET'].includes(ph)) v.preload = [...lk.items.map((i) => PH(i.img)), ...lk.items.filter((i) => i.inner).map((i) => PH(i.inner.img)), ...lk.plants.map((p) => PH(p.item.img))].filter(Boolean);
    } else {
      v.me = { ...this.pub(me), vip: this.vip()?.id === me.id, cash: me.cash, notes: me.notes, ready: !!me.ready, bet: me.bet || null, passed: !!me.passed,
        hand: me.hand.map((c) => ({ id: c.id, k: c.k, usable: this.cardUsable(me, c.k) })),
        cursed: me.cursed.map((c) => ({ name: c.name, value: c.value })), sealed: me.sealed.map((s) => ({ name: s.name })), shelf: me.shelf.filter((s) => !s.gone).length,
        peek: ['PEEK', 'AUCTION', 'BET'].includes(ph) ? this.peekPub(me) : [], tip: me.tip,
        own: me.own, newCard: ['LOCKER'].includes(ph) ? me.newCard : null, handMax: this.handLimit(me), locks: me.hand.filter((c) => c.k === 'lock').length };
      if (['RESULT', 'LOCKER', 'PEEK'].includes(ph) && this.li < this.lockers.length) x.shop = LINES.filter((l) => !me.own[l.k]).map((l) => ({ k: l.k, name: l.name, buy: l.buy, can: l.buy <= Math.max(0, me.cash) + this.creditLeft(me), credit: l.buy > me.cash }));
      if (lk && ph === 'BET') { x.canBet = !this.isOwner(me.id, lk) && !me.bet && me.cash >= BET_AMTS[0] && d.step === 'bet'; x.stealPrice = lk.owner ? this.stealPrice(lk) : 0; x.myTeam = lk.syn?.members.includes(me.id) || false; }
      if (x.canBet || (ph === 'BACKROOM' && d.step === 'bid' && this.br && !this.br.invited.has(me.id) && !me.bet && me.cash >= BET_AMTS[0])) { x.betOpt = this.betOptions(me); if (ph === 'BACKROOM') x.canBet = true; }
      v.me.purse = this.purse(me); { const sy = this.synOf(me.id); v.me.team = !!(sy && sy.purse != null); }
      v.me.debt = me.settled ? 0 : this.owe(me); v.me.borrowed = me.debt || 0; v.me.creditLeft = this.creditLeft(me); v.me.understood = !!me.understood;
      if (this.canLoan(me)) { const got = this.loanAmount(); x.loan = { got, owe: Math.round(got * LOAN_RATE / 500) * 500 }; }
      if (ph === 'AUCTION' && this.auc && this.auc.crew.has(me.id)) x.crew = { left: SHILLS - (this.auc.shills[me.id] || 0), can: this.canShill(me), commission: COMMISSION, fine: CAUGHT_FINE, inc: PHANTOM };
      if (lk && ph === 'PEEK') {
        const low = this.lowSet || new Set(); const sy = this.synOf(me.id);
        x.deal = { low: low.has(me.id), team: sy ? sy.members : null, full: !!sy && sy.members.length >= SYN_MAX(this.players.length),
          mates: low.has(me.id) && !(sy && sy.members.length >= SYN_MAX(this.players.length)) ? this.players.filter((p) => p !== me && low.has(p.id) && !this.synOf(p.id)).map((p) => ({ id: p.id, invited: lk.inv.some((i) => i.from === me.id && i.to === p.id) })) : [],
          invites: lk.inv.filter((i) => i.to === me.id).map((i) => ({ id: i.id, from: i.from })) };
      }
      if (ph === 'BACKROOM' && this.br) { const br = this.br; x.brInvited = br.invited.has(me.id); x.brBid = br.bids[me.id] ? br.bids[me.id].amt : null; x.brOptions = BR_BIDS.filter((b) => b <= me.cash); x.brPeek = (me.peek || []).map((pk) => this.itemPub(br.lk.items.find((it) => it.uid === pk.uid))).filter(Boolean).map((it) => ({ ...it, value: null })); }
    }
    if (ph === 'BACKROOM' && this.br) {
      const br = this.br; const blk = br.lk;
      x.br = { invited: [...br.invited], bids: Object.keys(br.bids).length, passed: Object.values(br.bids).filter((b) => !b.amt).length, owner: blk.owner, price: blk.price,
        shown: ['reveal', 'verdict'].includes(d.step) ? blk.items.slice(0, blk.shown).map((it) => this.itemPub(it)) : [], count: blk.items.length,
        verdict: d.step === 'verdict' ? blk.verdict : null, bets: blk.betsSettled ? blk.bets : null, betCount: Object.keys(blk.bets).length,
        allBids: ['won', 'reveal', 'verdict'].includes(d.step) ? Object.entries(br.bids).map(([id, b]) => ({ id, amt: b.amt })).sort((p, q) => q.amt - p.amt) : null };
    }
    if (ph === 'RESULT') x.shopOpen = !!d.shop;
    if (ph === 'TUTORIAL') { x.slide = d.step; x.slides = L.TUTORIAL.length; x.key = L.TUTORIAL[d.step]?.key; x.title = L.TUTORIAL[d.step]?.title; }
    if (ph === 'FINALE') { x.step = d.step; x.who = d.who; x.box = d.box; x.inner = d.inner; x.bills = d.bills; x.repo = !!d.repo; x.settled = !!d.settled; }
    if (ph === 'END') { x.ranks = d.ranks; x.awards = d.awards; }
    if (ph === 'LOBBY') { x.min = MIN; x.busts = this.busts.map((n) => ({ n, by: this.players.find((p) => p.bust === n)?.id || null })); }
    return v;
  }
}

module.exports = { BidCoin, CARDS, LINES };
