'use strict';
// PLANKED!'s 11 newer challenges. Same shape as the ones in pk-challenges.js: make, input, result, pub (TV), priv (hot seat), bot.
// Times that a pause must move along with the clock are always called at, at2 or t0.
const D = require('./pk-more-data');
const PICS = require('./pk-pics.json');

const SP = Math.min(1, Number(process.env.WR_SPEED || 1));
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const at = (lv, a) => a[Math.max(0, Math.min(a.length - 1, lv - 1))];
const near = (n, win, nearN) => (n >= win ? 'win' : n >= nearN ? 'near' : 'fail');
const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
// a time limit that survives a pause: the pause moves s.at along, so look again before calling time
function due(s, k, t, api, still, fn) { const left = s[k] + t * SP - Date.now(); api.after(Math.max(0, left / SP), () => { if (!still()) return; if (s[k] + t * SP - Date.now() > 60 * SP) due(s, k, t, api, still, fn); else fn(); }); }
// the result stays hidden until the ball lands, the needle stops or the scales settle
const seen = (s, wait) => !s.last || Date.now() - s.at >= wait * SP - 40;
const count = (a) => a.filter(Boolean).length;

// nothing repeats until its list runs out
const used = {};
function fresh(kind, list, key) { const u = (used[kind] = used[kind] || new Set()); let left = list.filter((x) => !u.has(key(x))); if (!left.length) { list.forEach((x) => u.delete(key(x))); left = list; } const x = pick(left); u.add(key(x)); return x; }
const some = (kind, list, key, mix) => { const out = []; for (const d of mix) { let x; let n = 0; const l = list.filter((q) => (q.d ?? q[0]) === d); do { x = fresh(`${kind}${d}`, l, key); } while (out.includes(x) && n++ < 40); out.push(x); } return out; };

// ------------------------------------------------------------ typed answers: small spelling mistakes are forgiven
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/^\s*(the|a|an)\s+/, '').replace(/[^a-z0-9]/g, '');
function dist(a, b, max) { if (Math.abs(a.length - b.length) > max) return 99; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
const close = (a, b) => a === b || (b.length >= 5 && a[0] === b[0] && dist(a, b, b.length >= 9 ? 2 : 1) <= (b.length >= 9 ? 2 : 1));
const forms = (list) => { const o = new Set(); for (const x of list) { const n = norm(x); o.add(n); if (!/s$/.test(n)) { o.add(`${n}s`); if (/(ch|sh|x|o)$/.test(n)) o.add(`${n}es`); if (/y$/.test(n)) o.add(`${n.slice(0, -1)}ies`); } } return [...o]; };
const text = (v, n) => String(v || '').replace(/[^\p{L}\p{N} '&.:-]/gu, '').slice(0, n);

// ------------------------------------------------------------ fair share: how much of the picture is on each side of the cut?
const SHAPES = Object.fromEntries(Object.entries(PICS.shapes).map(([k, v]) => { const b = Buffer.from(v.m, 'base64'); const px = []; for (let i = 0; i < 10000; i++) if (b[i >> 3] & (128 >> (i & 7))) px.push([(i % 100 + 0.5) / 100 - 0.5, (Math.floor(i / 100) + 0.5) / 100 - 0.5]); return [k, px]; }));
const SNAME = { goat: 'the goat', hook: 'the hook', saw: "Chunk's saw", eship: 'an enemy ship', sailboat: 'a sailing boat', rollerskate: 'a roller skate', sewing: 'a sewing machine', elephant: 'an elephant', octopus: 'an octopus', owl: 'an owl', umbrella: 'an umbrella', scissors: 'the scissors', pizza: 'the pizza', cheese: 'the cheese', grapes: 'the grapes' };
const DRAW = 0.8; // the picture fills this much of the square
function split(name, rot, flip, a, b) { // a and b are in the square, 0 to 1
  const c = Math.cos(rot), s = Math.sin(rot); const dx = b[0] - a[0], dy = b[1] - a[1]; let l = 0; const P = SHAPES[name];
  for (const [px, py] of P) { const x0 = px * (flip ? -1 : 1) * DRAW, y0 = py * DRAW; const x = x0 * c - y0 * s + 0.5, y = x0 * s + y0 * c + 0.5; if (dx * (y - a[1]) - dy * (x - a[0]) > 0) l++; }
  return Math.round(l / P.length * 1000) / 10;
}

// ------------------------------------------------------------ the cannon. The sea is 160 wide
const GUN = [11, 13]; const FLY = 1700;
const shipX = (s, t) => s.x + (s.move ? Math.sin((t - s.t0) / 1000 * 0.9) * s.move : 0);
// how far his drawing of the rock reaches left and right of its peak, from the bottom to the top, as a share of its width
const ROCK = [[0.57, 0.42], [0.57, 0.4], [0.54, 0.33], [0.52, 0.3], [0.4, 0.27], [0.37, 0.21], [0.34, 0.19], [0.25, 0.12], [0.17, 0.1], [0.13, 0.08], [0, 0]];
const inRock = ([px, w, h], x, y) => { if (y >= h || y < 0) return false; const u = y / h * 10, i = Math.min(9, Math.floor(u)), k = x < px ? 0 : 1; return Math.abs(x - px) < w * (ROCK[i][k] + (ROCK[i + 1][k] - ROCK[i][k]) * (u - i)); };
function shoot(s, ang, pow, now) {
  const v = pow * 0.42, r = ang * Math.PI / 180; let vx = Math.cos(r) * v; let vy = Math.sin(r) * v; let x = GUN[0] + Math.cos(r) * 11, y = GUN[1] + Math.sin(r) * 11; const path = [[x, y]]; let end = null; const sx = shipX(s, now + FLY);
  for (let i = 0; i < 4000 && !end; i++) {
    const dt = 0.02; vx += s.wind * dt; vy -= 10 * dt; x += vx * dt; y += vy * dt; if (i % 6 === 5) path.push([x, y]);
    if (s.rock && inRock(s.rock, x, y)) end = 'rock'; else if (Math.abs(x - sx) < s.hw && y < 4) end = 'hit'; else if (Math.abs(x - sx) < s.hw * 0.3 && y < 11) end = 'hit'; else if (y <= 1) end = 'sea';
  }
  path.push([x, y]); const k = Math.max(1, Math.ceil(path.length / 60)); return { path: path.filter((_, i) => i % k === 0 || i === path.length - 1).map((p) => p.map((q) => Math.round(q * 10) / 10)), end: end || 'sea', x: Math.round(x * 10) / 10, off: Math.max(0, Math.abs(x - sx) - s.hw) };
}

// ------------------------------------------------------------ five-second chaos: twelve tiny jobs
const JOBS = { swat: 'SWAT IT!', hair: 'PLUCK IT!', pour: 'FILL IT TO THE LINE!', cut: 'CUT THE ROPE!', dont: 'DO NOT TOUCH!', coin: 'CATCH IT!', big: 'TAP THE BIGGEST!', many: 'HOW MANY?', spin: 'SPIN IT TWICE!', red: "WHICH ONE ISN'T RED?", stop: 'STOP IN THE GREEN!', up: 'WHO IS UPSIDE DOWN?' };

const MORE = {
  emoji: {
    title: 'Emoji movies', secs: 65, short: 'Name four films from their emojis.', long: 1,
    make: (lv) => { const f = some('film', D.FILMS, (x) => x[1], at(lv, [[1, 1, 1, 1, 1, 1], [1, 1, 1, 2, 1, 2], [1, 2, 1, 2, 2, 2], [2, 2, 2, 2, 3, 2], [2, 2, 3, 2, 3, 3]])); return { f: f.map((x) => ({ t: x[1], e: x[2], ok: [x[1], ...(x[3] || '').split('|').filter(Boolean)].map(norm) })), i: 0, res: f.map(() => null), typed: '', last: null }; },
    input(s, a, api) {
      if (s.last) return; const f = s.f[s.i]; const next = () => { for (let k = 1; k <= s.f.length; k++) { const j = (s.i + k) % s.f.length; if (!s.res[j]) { s.i = j; break; } } s.typed = ''; s.last = null; };
      const yes = () => { s.res[s.i] = true; s.last = { ok: true, t: f.t }; api.sfx('right'); api.after(1000, () => { if (count(s.res) >= 4) return api.done(); next(); api.sync(); }); };
      if (a.k === 'type') { s.typed = text(a.v, 44); if (f.ok.includes(norm(s.typed))) yes(); } else if (a.k === 'go' && s.typed) { if (f.ok.some((x) => close(norm(s.typed), x))) yes(); else { s.last = { ok: false }; api.sfx('wrong'); api.after(550, () => { s.last = null; s.typed = ''; api.sync(); }); } } else if (a.k === 'skip') { api.sfx('tap'); next(); } else return; api.sync();
    },
    result: (s) => near(count(s.res), 4, 3), pub: (s, over) => ({ e: s.f[s.i].e, i: s.i, n: 6, need: 4, res: s.res, typed: s.typed, last: s.last, gap: s.f[s.i].t.replace(/[^A-Za-z0-9 ]/g, '').split(' ').map((w) => w.length), t: over || s.last?.ok ? s.f[s.i].t : null }),
    bot: (s, p) => (s.last ? null : s.typed ? { k: 'go' } : Math.random() < 0.15 + p * 0.38 ? { k: 'type', v: s.f[s.i].t } : { k: 'skip' }), pace: 5200, shout: true,
  },
  taboo: {
    title: "Don't say it!", secs: 60, short: "Describe the word. You can't say the red words!",
    make: (lv) => { const w = some('taboo', D.TABOO, (x) => x[1], at(lv, [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 2, 1, 1, 2, 1, 1, 2, 1], [1, 2, 1, 2, 2, 1, 2, 2, 1, 2], [2, 2, 2, 1, 2, 3, 2, 2, 3, 2], [2, 2, 3, 2, 2, 3, 2, 3, 2, 3]])); return { w: w.map((x) => ({ w: x[1], no: x.slice(2) })), i: 0, got: 0, need: at(lv, [4, 4, 5, 5, 5]), last: null }; },
    input(s, a, api) { if ((a.k !== 'got' && a.k !== 'skip') || s.busy || s.i >= s.w.length) return; const ok = a.k === 'got'; if (ok) s.got++; s.last = { ...s.w[s.i], ok }; api.sfx(ok ? 'right' : 'tap'); if (s.got >= s.need) { api.after(500, () => api.done()); s.busy = true; } else { s.busy = true; api.after(ok ? 350 : 1200, () => { s.busy = false; s.i++; if (s.i >= s.w.length) return api.done(); api.sync(); }); } api.sync(); },
    result: (s) => near(s.got, s.need, s.need - 1), pub: (s) => ({ got: s.got, need: s.need, last: s.last }), priv: (s) => ({ w: s.w[Math.min(s.i, s.w.length - 1)], got: s.got, need: s.need, busy: !!s.busy, i: s.i }),
    bot: (s, p) => (s.busy ? null : { k: Math.random() < p ? 'got' : 'skip' }), pace: 9500, shout: true,
  },
  guess: {
    title: 'How close?', secs: 60, short: 'Slide to your guess. Get 3 out of 4 close enough.',
    make: (lv) => { const q = []; while (q.length < 4) { const x = fresh('guess', D.GUESS, (g) => g[0]); if (!q.includes(x)) q.push(x); } const f = at(lv, [0.1, 0.085, 0.075, 0.065, 0.055]); return { q: q.map(([t, v, lo, hi, u, st]) => ({ t, v, lo, hi, u, st, tol: Math.max(st, Math.round((hi - lo) * f / st) * st) })), i: 0, res: [], v: null, last: null }; },
    input(s, a, api) {
      if (s.last || s.i >= 4) return; const q = s.q[s.i]; const v = clamp(Number(a.v), q.lo, q.hi); if (a.k === 'set') { s.v = v; api.relay({ k: 'set', v }); return; } if (a.k !== 'lock') return;
      const ok = Math.abs(v - q.v) <= q.tol; s.v = v; s.res.push(ok); s.last = { v, right: q.v, ok }; s.at = Date.now(); api.after(1100, () => api.sfx(ok ? 'right' : 'wrong')); api.sync(); const r = count(s.res);
      api.after(2700, () => { if (r >= 3 || s.res.length - r >= 3 || s.res.length >= 4) return api.done(); s.i++; s.v = null; s.last = null; api.sync(); });
    },
    result: (s) => near(count(s.res), 3, 2), pub: (s) => { const q = s.q[s.i]; return { q: q.t, lo: q.lo, hi: q.hi, u: q.u, st: q.st, tol: q.tol, i: s.i, n: 4, res: seen(s, 1100) ? s.res : s.res.slice(0, -1), v: s.v, last: s.last && { ...s.last, done: seen(s, 1100) }, at: s.at }; },
    bot: (s, p) => (s.last ? null : { k: 'lock', v: s.q[s.i].v + (Math.random() < p ? 0 : s.q[s.i].tol * pick([-1.6, 1.7])) }), pace: 7000, shout: true,
  },
  cannon: {
    title: 'Cannon shot', secs: 60, short: 'Sink the ship. You have three cannonballs.',
    make: (lv) => { const gust = at(lv, [0, 1.2, 1.8, 2, 2.4]); const wind = Math.round((Math.random() * 2 - 1) * gust * 10) / 10; return { x: 84 + rnd(64), hw: at(lv, [6.5, 6.2, 6, 6, 6]), wind, gust, rock: lv >= 3 ? ((h) => [50 + rnd(9), Math.round(h * 7.2) / 10, h])(26 + rnd(at(lv, [1, 1, 8, 14, 20]))) : null, move: at(lv, [0, 0, 2.5, 3.5, 5]), t0: Date.now(), ang: 45, pow: 50, shots: [], shot: null, old: [], best: 99 }; },
    input(s, a, api) {
      if (s.shot || s.shots.length >= 3) return; const A = Math.round(clamp(Number(a.a), 10, 80)), P = Math.round(clamp(Number(a.p), 20, 100)); if (a.k === 'aim') { s.ang = A; s.pow = P; api.relay({ k: 'aim', a: A, p: P }); return; } if (a.k !== 'fire') return;
      s.ang = A; s.pow = P; const now = Date.now(); const r = shoot(s, A, P, now); s.shots.push({ a: A, p: P, end: r.end }); s.best = Math.min(s.best, r.end === 'hit' ? 0 : r.end === 'rock' ? 99 : r.off); s.at = now; s.shot = { path: r.path, end: r.end, ms: FLY, n: s.shots.length }; api.sfx('cannon'); api.sync();
      api.after(FLY, () => { api.sfx(r.end === 'hit' ? 'right' : r.end === 'rock' ? 'crack' : 'splash'); });
      api.after(FLY + (r.end === 'hit' ? 1700 : 1100), () => { if (r.end === 'hit' || s.shots.length >= 3) return api.done(); s.old.push(r.path.filter((_, i) => i % 2 === 0)); s.shot = null; if (s.gust) { let w; do { w = Math.round((Math.random() * 2 - 1) * s.gust * 10) / 10; } while (Math.abs(w - s.wind) < s.gust * 0.35); s.wind = w; } api.sync(); });
    },
    result: (s) => (s.shots.some((x) => x.end === 'hit') ? 'win' : s.best <= 5 ? 'near' : 'fail'), pub: (s) => ({ x: s.x, hw: s.hw, wind: s.wind, rock: s.rock, move: s.move, t0: s.t0, ang: s.ang, pow: s.pow, shots: s.shots, shot: s.shot, old: s.old, at: s.at }),
    bot: (s, p) => { if (s.shot) return null; if (Math.random() < p * 0.38 + s.shots.length * 0.12) for (let i = 0; i < 300; i++) { const a = 30 + rnd(40), q = 40 + rnd(60); if (shoot(s, a, q, Date.now()).end === 'hit') return { k: 'fire', a, p: q }; } return { k: 'fire', a: 20 + rnd(55), p: 40 + rnd(60) }; }, pace: 6000, shout: true,
  },
  chaos: {
    title: 'Five-second chaos', secs: 75, noBarrel: true, short: 'Eight tiny jobs. Five seconds each. Get six right!',
    make: (lv) => ({ jobs: shuffle(Object.keys(JOBS)).slice(0, 8).map((j) => ({ j, seed: 1 + rnd(99999) })), ms: at(lv, [5, 5, 4.6, 4.2, 3.8]) * 1000, lv, i: 0, res: [], step: 'get' }),
    begin(s, api) { const go = () => { s.step = 'get'; s.at = Date.now(); s.ok = null; api.sfx('tap'); api.sync(); api.after(1250, () => { s.step = 'go'; s.at = Date.now(); api.sync(); const i = s.i; due(s, 'at', s.ms + 250, api, () => s.i === i && s.step === 'go', () => MORE.chaos.settle(s, s.jobs[i].j === 'dont', api)); }); }; s.go = go; go(); },
    settle(s, ok, api) { s.step = 'res'; s.ok = ok; s.res.push(ok); api.sfx(ok ? 'right' : 'wrong'); api.sync(); const bad = s.res.length - count(s.res); api.after(750, () => { if (s.res.length >= 8 || bad >= 4 || count(s.res) >= 6) return api.done(); s.i++; s.go(); }); },
    input(s, a, api) { if (a.k === 'live') { api.relay({ k: 'live', i: s.i, s: a.s }); return; } if (a.k !== 'job' || s.step !== 'go' || Number(a.i) !== s.i) return; MORE.chaos.settle(s, !!a.ok, api); },
    result: (s) => near(count(s.res), 6, 5), pub: (s) => ({ j: s.jobs[s.i].j, seed: s.jobs[s.i].seed, word: JOBS[s.jobs[s.i].j], ms: s.ms, lv: s.lv, i: s.i, n: 8, res: s.res, step: s.step, ok: s.ok, at: s.at }),
    bot: (s, p) => (s.step !== 'go' ? null : { k: 'job', i: s.i, ok: Math.random() < 0.12 + p }), pace: 1500, shout: true,
  },
  penalty: {
    title: 'Penalty shootout', secs: 60, short: 'Score 3 out of 5. The Captain remembers where you shoot!',
    make: (lv) => ({ per: at(lv, [3.4, 3, 2.7, 2.4, 2.2]) * 1000, reach: at(lv, [0.33, 0.35, 0.37, 0.39, 0.41]), read: at(lv, [0.12, 0.17, 0.22, 0.26, 0.3]), wob: at(lv, [0.07, 0.1, 0.13, 0.16, 0.19]), t0: Date.now(), shots: [], last: null }),
    begin(s) { s.t0 = Date.now(); },
    input(s, a, api) {
      if (s.last || s.shots.length >= 5) return; const x = clamp(Number(a.x), -1.5, 1.5), y = clamp(Number(a.y), 0, 1.6); if (a.k === 'cur') { api.relay({ k: 'cur', x, y, on: a.on ? 1 : 0 }); return; } if (a.k !== 'kick') return;
      const k0 = Math.sin((Date.now() - s.t0) / s.per * 6.283) * 0.42; const side = x < -0.33 ? 0 : x > 0.33 ? 2 : 1; const w = [1, 0.6, 1]; s.shots.forEach((q, i) => { w[q.side] += 0.9 + (i === s.shots.length - 1 ? 0.9 : 0); if (i && s.shots[i - 1].side === q.side) w[q.side] += 0.8; }); { const z = s.shots.slice(-3).map((q) => q.side); if (z.length > 1 && z[z.length - 1] !== z[z.length - 2]) w[z[z.length - 2]] += z.length > 2 && z[0] === z[2] ? 3 : 1.2; } /* he also spots left, right, left, right */
      let g = 0; let r = Math.random() * (w[0] + w[1] + w[2]); while (g < 2 && (r -= w[g]) > 0) g++; if (Math.random() < s.read) g = side; const k1 = clamp(k0 * 0.35 + (g - 1) * 0.6, -0.74, 0.74); const d = Math.abs(x - k1);
      const res = Math.abs(x) > 1.0 || y > 1.0 ? 'miss' : d < s.reach * (y > 0.72 ? 0.55 : 1) ? 'save' : 'goal'; s.shots.push({ side, res }); s.last = { x, y, k0, k1, res }; s.at = Date.now(); api.sfx('kick'); api.after(560, () => api.sfx(res === 'goal' ? 'right' : 'wrong')); api.sync();
      const n = s.shots.filter((q) => q.res === 'goal').length; api.after(2000, () => { if (n >= 3 || s.shots.length >= 5 || n + 5 - s.shots.length < 2) return api.done(); s.last = null; api.sync(); });
    },
    result: (s) => near(s.shots.filter((q) => q.res === 'goal').length, 3, 2), pub: (s) => ({ per: s.per, wob: s.wob, t0: s.t0, shots: seen(s, 560) ? s.shots : s.shots.slice(0, -1), last: s.last, at: s.at, n: 5 }),
    bot: (s) => (s.last ? null : { k: 'kick', x: pick([-0.8, -0.75, 0, 0.75, 0.8]) + (Math.random() - 0.5) * 0.25, y: 0.2 + Math.random() * 0.65 }), pace: 3500, shout: true,
  },
  share: {
    title: 'Fair share', secs: 50, short: 'One swipe. Cut it exactly in half. Get 2 out of 3!',
    make: (lv) => { const q = []; while (q.length < 3) { const n = fresh('share', Object.keys(SHAPES), (x) => x); if (!q.some((x) => x.n === n || x.t === SNAME[n])) q.push({ n, t: SNAME[n] || `a ${n}`, rot: Math.round((Math.random() - 0.5) * 100) / 100, flip: rnd(2) }); } return { q, i: 0, res: [], last: null, tol: at(lv, [5.5, 4.5, 4, 3.5, 3]) }; },
    input(s, a, api) {
      if (s.last || s.i >= 3) return; const P = (v) => (Array.isArray(v) ? [clamp(Number(v[0]), -1, 2), clamp(Number(v[1]), -1, 2)] : null); const p = P(a.a), z = P(a.b); if (!p || !z) return; if (a.k === 'line') { api.relay({ k: 'line', a: p, b: z }); return; } if (a.k !== 'cut' || Math.hypot(z[0] - p[0], z[1] - p[1]) < 0.12) return;
      const o = s.q[s.i]; const l = split(o.n, o.rot, o.flip, p, z); if (l < 2 || l > 98) { api.sfx('whoosh'); s.air = (s.air || 0) + 1; api.sync(); return; } const ok = Math.abs(l - 50) <= s.tol; s.res.push(ok); s.last = { a: p, b: z, l, r: Math.round((100 - l) * 10) / 10, ok }; s.at = Date.now(); api.sfx('slice'); api.after(2500, () => api.sfx(ok ? 'right' : 'wrong')); api.sync();
      const r = count(s.res); api.after(3900, () => { if (r >= 2 || s.res.length >= 3) return api.done(); s.i++; s.last = null; api.sync(); });
    },
    result: (s) => near(count(s.res), 2, 1), pub: (s) => ({ n: s.q[s.i].n, t: s.q[s.i].t, rot: s.q[s.i].rot, flip: s.q[s.i].flip, i: s.i, of: 3, res: seen(s, 2500) ? s.res : s.res.slice(0, -1), last: s.last && { ...s.last, done: seen(s, 2500) }, tol: s.tol, at: s.at, air: s.air || 0 }),
    bot: (s, p) => { if (s.last) return null; const o = s.q[s.i]; const t = Math.random() * 3.14; let best = null; for (let k = -10; k <= 10; k++) { const c = [0.5 + Math.cos(t + 1.57) * k * 0.03, 0.5 + Math.sin(t + 1.57) * k * 0.03]; const a = [c[0] - Math.cos(t), c[1] - Math.sin(t)], b = [c[0] + Math.cos(t), c[1] + Math.sin(t)]; const e = Math.abs(split(o.n, o.rot, o.flip, a, b) - 50); if (!best || e < best.e) best = { e, a, b }; } const j = Math.random() < p * 0.85 ? 0 : 0.09; return { k: 'cut', a: [best.a[0] + j, best.a[1] + j], b: [best.b[0] + j, best.b[1] + j] }; }, pace: 4500, shout: true,
  },
  boom: {
    title: 'Boom!', secs: 50, short: 'Open five right barrels. Two explosions and you lose!',
    make: (lv) => { const [t] = some('boom', D.BOOM, (x) => x.t, [at(lv, [1, 1, 2, 2, 3])]); const b = shuffle([...shuffle(t.y).slice(0, 6).map((n) => ({ n, ok: true })), ...shuffle(t.n).slice(0, 3).map((n) => ({ n, ok: false }))]); return { t: t.t, b, open: {}, fizz: null }; },
    input(s, a, api) { const i = Number(a.i); if (a.k !== 'open' || s.fizz != null || !s.b[i] || s.open[i] != null) return; s.fizz = i; s.at = Date.now(); api.sfx('roll'); api.sync(); api.after(1300, () => { s.open[i] = s.b[i].ok; s.fizz = null; const v = Object.values(s.open); const safe = count(v), bad = v.length - safe; api.sfx(s.b[i].ok ? 'right' : 'boom'); api.sync(); if (safe >= 5 || bad >= 2) { s.fizz = -1; api.after(900, () => api.done()); } }); },
    result: (s) => near(count(Object.values(s.open)), 5, 4), pub: (s, over) => ({ t: s.t, b: s.b.map((x) => x.n), open: over ? Object.fromEntries(s.b.map((x, i) => [i, x.ok])) : s.open, mine: Object.keys(s.open).map(Number), fizz: s.fizz, at: s.at, safe: count(Object.values(s.open)), bad: Object.values(s.open).filter((x) => !x).length }),
    bot: (s, p) => { if (s.fizz != null) return null; const l = s.b.map((_, i) => i).filter((i) => s.open[i] == null); const good = l.filter((i) => s.b[i].ok); return { k: 'open', i: Math.random() < 0.15 + p * 0.8 && good.length ? pick(good) : pick(l) }; }, pace: 4300, shout: true,
  },
  fuse: {
    title: 'Burning fuse', secs: 16, short: 'Eight answers. The fuse gets shorter every time!',
    make: (lv) => { const [t] = some('fuse', D.FUSE, (x) => x.t, [at(lv, [1, 1, 2, 2, 3])]); return { t: t.t, l: t.l.map((x) => ({ n: x[0], f: forms(x) })), got: [], typed: '', last: null, need: 8, len: at(lv, [18, 17, 16, 15, 15]), low: at(lv, [10, 9, 8, 7.5, 7]), n: 0 }; },
    begin(s, api) { api.fuse(s.len * 1000); },
    input(s, a, api) {
      if (s.last?.ok === false || s.got.length >= s.need) return; const yes = (x) => { s.got.push(x.n); s.typed = ''; s.last = { ok: true, t: x.n }; s.len = Math.max(s.low, s.len - 1.5); api.sfx('right'); if (s.got.length >= s.need) api.after(500, () => api.done()); else api.fuse(s.len * 1000); }; const said = (x) => s.got.includes(x.n);
      const no = (why) => { s.last = { ok: false, why, t: s.typed.trim() }; api.sfx('wrong'); api.after(600, () => { s.last = null; s.typed = ''; api.sync(); }); };
      if (a.k === 'type') { s.typed = text(a.v, 30); if (s.last?.ok) s.last = null; const v = norm(s.typed); const x = v.length > 1 && s.l.find((q) => q.f.includes(v)); if (x && !said(x) && !s.l.some((q) => q !== x && !said(q) && q.f.some((f) => f !== v && f.startsWith(v)))) yes(x); } else if (a.k === 'go' && s.typed.trim()) { const v = norm(s.typed); const x = s.l.find((q) => q.f.includes(v)) || s.l.find((q) => !said(q) && q.f.some((f) => close(v, f))); if (!x) no('no'); else if (said(x)) no('said'); else yes(x); } else return; api.sync();
    },
    result: (s) => near(s.got.length, 8, 6), pub: (s) => ({ t: s.t, got: s.got, typed: s.typed, need: s.need, len: s.len, last: s.last }),
    bot: (s, p) => (s.last?.ok === false || Math.random() > 0.35 + p * 0.55 ? null : { k: 'type', v: pick(s.l.filter((x) => !s.got.includes(x.n))).n }), pace: 5200, shout: true,
  },
  zoom: {
    title: 'Too close!', secs: 55, short: 'What is it? One guess each. Get 3 out of 4!',
    make: (lv) => { const c = at(lv, ['food', 'animal', 'thing', 'ship', 'thing']); const cats = shuffle(['animal', 'food', 'thing', 'ship']); if (!cats.includes(c)) cats[0] = c; const q = cats.map((k) => { const l = PICS.zoom.filter((x) => x[1] === k); const x = fresh(`zoom${k}`, l, (y) => y[0]); const o = shuffle([x, ...shuffle(l.filter((y) => y !== x)).slice(0, 5)]); return { id: x[0], f: pick(x[3]), o: o.map((y) => y[2]), a: o.indexOf(x) }; }); return { q, i: 0, res: [], last: null, open: false, long: at(lv, [11, 12, 13, 14, 15]) * 1000, z: at(lv, [9, 10, 11, 12, 13]) }; },
    begin(s) { s.at = Date.now(); },
    input(s, a, api) {
      if (s.last || s.i >= 4) return; const q = s.q[s.i];
      const end = (p) => { const ok = p === q.a; s.res.push(ok); s.last = { pick: p, right: q.a, ok }; api.sfx(ok ? 'right' : 'wrong'); api.sync(); const r = count(s.res); api.after(1700, () => { if (r >= 3 || s.res.length - r >= 3 || s.res.length >= 4) return api.done(); s.i++; s.last = null; s.open = false; s.at2 = null; s.at = Date.now(); api.sync(); }); };
      if (a.k === 'stop' && !s.open) { s.open = true; s.at2 = Date.now(); api.sfx('slice'); api.sync(); const i = s.i; due(s, 'at2', 8000, api, () => s.i === i && s.open && !s.last, () => end(-1)); } else if (a.k === 'ans' && s.open) end(Number(a.i));
    },
    result: (s) => near(count(s.res), 3, 2), pub: (s, over) => { const q = s.q[s.i]; return { id: q.id, f: q.f, z: s.z, long: s.long, at: s.at, at2: s.at2 || null, o: s.open ? q.o : null, i: s.i, n: 4, res: s.res, last: s.last, t: over || s.last ? q.o[q.a] : null }; },
    bot: (s, p) => (s.last ? null : !s.open ? (Math.random() < 0.3 ? { k: 'stop' } : null) : { k: 'ans', i: Math.random() < p ? s.q[s.i].a : rnd(6) }), pace: 2200, shout: true,
  },
  dive: {
    title: 'One more coin', secs: 60, short: 'Dive for gold. Run out of air and you drop it all!',
    make: (lv) => { const coins = []; const V = [5, 5, 10, 10, 15, 20, 25, 35, 45, 60]; V.forEach((v, r) => { const xs = shuffle([0.14, 0.32, 0.5, 0.68, 0.86]).slice(0, r > 7 ? 2 : 3); xs.forEach((x) => coins.push([Math.round(x * 300), 100 + r * 84 + rnd(24), v])); }); const jelly = shuffle([2, 3, 4, 5, 6, 7, 8]).slice(0, at(lv, [2, 3, 4, 5, 6])).map((r) => [58 + r * 84 + 84, 0.5 + Math.random() * 0.7, rnd(628) / 100]); return { coins, jelly, need: at(lv, [140, 165, 190, 210, 230]), air: at(lv, [11.5, 11, 10.5, 10, 9.6]), bank: 0, gone: [], t0: Date.now(), drops: 0, last: null }; },
    begin(s) { s.t0 = Date.now(); },
    input(s, a, api) { if (a.k === 'pos') { api.relay({ k: 'pos', x: clamp(Number(a.x), 0, 300), y: clamp(Number(a.y), 0, 1000), air: clamp(Number(a.air), 0, 99), got: (Array.isArray(a.got) ? a.got : []).slice(0, 40).map(Number), h: a.h ? 1 : 0, z: a.z ? 1 : 0 }); return; } if (s.bank >= s.need) return; if (a.k === 'coin') { api.sfx('tink'); return; } if (a.k === 'sting') { api.sfx('zap'); return; } if (a.k === 'out') { s.drops++; s.last = { ok: false }; s.n = (s.n || 0) + 1; api.sfx('wrong'); api.sync(); return; } if (a.k !== 'bank') return; const g = [...new Set((Array.isArray(a.got) ? a.got : []).map(Number))].filter((i) => s.coins[i] && !s.gone.includes(i)); if (!g.length) return; const v = g.reduce((n, i) => n + s.coins[i][2], 0); s.gone.push(...g); s.bank += v; s.last = { ok: true, v }; s.n = (s.n || 0) + 1; api.sfx('right'); api.sync(); if (s.bank >= s.need) api.after(700, () => api.done()); },
    result: (s) => near(s.bank, s.need, s.need * 0.7), pub: (s) => ({ coins: s.coins, jelly: s.jelly, need: s.need, air: s.air, bank: s.bank, gone: s.gone, t0: s.t0, last: s.last, n: s.n || 0 }),
    bot: (s, p) => { s.bt = (s.bt || 0) + 1; if (s.bt % 5) return { k: 'pos', x: 60 + rnd(180), y: s.bt % 5 * 160, air: 10 - (s.bt % 5) * 2, got: [], h: 1 }; if (Math.random() > 0.2 + p * 0.75) return { k: 'out' }; const l = s.coins.map((_, i) => i).filter((i) => !s.gone.includes(i)); return { k: 'bank', got: shuffle(l).slice(0, 4) }; }, pace: 2100, shout: true,
  },
};
for (const c of Object.values(MORE)) c.priv = c.priv || c.pub;
module.exports = { MORE, JOBS, shoot, split, shipX, SHAPES, norm, close, PICS };
