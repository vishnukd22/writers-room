'use strict';
// PLANKED!'s hot seat challenges: the first 12 are here, the other 11 are in pk-more.js. Each one: make(level) builds it, input() takes what the hot seat's phone sends,
// result() says win, near or fail. pub() goes to the TV, priv() to the hot seat's phone.
// The TV shows everything the hot seat sees, so the whole crew can shout. It never says which answer is right before it's given.
// The one secret is the word in Draw it: the crew has to guess that.
const fs = require('fs');
const path = require('path');
const DATA = require('./pk-data.json');
const WORLD = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'pk', 'world.json'), 'utf8'));

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const at = (lv, a) => a[Math.max(0, Math.min(4, lv - 1))];
const SP = Number(process.env.WR_SPEED || 1);
const near = (n, win, nearN) => (n >= win ? 'win' : n >= nearN ? 'near' : 'fail');

// what this server has already used, so nothing repeats until the list runs out
const used = {};
function fresh(kind, list, key) {
  const u = (used[kind] = used[kind] || new Set()); let left = list.filter((x) => !u.has(key(x)));
  if (!left.length) { list.forEach((x) => u.delete(key(x))); left = list; }
  const x = pick(left); u.add(key(x)); return x;
}

// ------------------------------------------------------------ facts
function madeUp(d) { // questions built from checked country data, so there is always something new
  const F = DATA.facts; const T = (s) => s.replace(/^the /, 'The '); const k = rnd(3);
  if (k === 0) { const yes = pick(F.filter((c) => c.ll)); return { d, q: 'Which of these countries has no coast?', o: [yes, ...shuffle(F.filter((c) => !c.ll)).slice(0, 3)].map((c) => T(c.n)) }; }
  if (k === 1) { const r = pick(['Africa', 'Asia', 'Europe']); const yes = pick(F.filter((c) => c.r === r && !['Turkey', 'Russia', 'Egypt', 'Georgia', 'Armenia', 'Cyprus', 'Kazakhstan'].includes(c.n))); return { d, q: `Which of these countries is in ${r}?`, o: [yes, ...shuffle(F.filter((c) => c.r !== r && !['Turkey', 'Russia', 'Egypt', 'Georgia', 'Armenia', 'Cyprus', 'Kazakhstan'].includes(c.n))).slice(0, 3)].map((c) => T(c.n)) }; }
  const c = pick(F.filter((x) => x.b.length >= 3 && F.some((y) => x.b.includes(y.c3)))); const yes = pick(F.filter((y) => c.b.includes(y.c3)));
  return { d, q: `Which of these countries borders ${c.n}?`, o: [yes, ...shuffle(F.filter((y) => y !== c && !c.b.includes(y.c3) && y.r === c.r)).slice(0, 3)].map((x) => T(x.n)) };
}
function question(d) {
  const row = fresh(`trivia${d}`, DATA.trivia.filter((t) => t[0] === d), (t) => t[1] + t[2]); return { d, q: row[1], o: row.slice(2) };
}
const MIX = [[1, 1, 1, 2, 2], [1, 1, 2, 2, 2], [1, 2, 2, 2, 2], [1, 2, 2, 2, 3], [2, 2, 2, 3, 3]];
// how far apart two answers must be (and how close they must be when it's hard)
const RATIO = [[3, 1e9], [2, 12], [1.6, 5], [1.3, 2.4], [1.2, 1.9]]; const GAP = [[40, 1e9], [20, 200], [10, 60], [5, 24], [3, 12]];
const apart = (g, lv, a, b) => { if (g.t === 'gap') { const [lo, hi] = at(lv, GAP); const d = Math.abs(a - b); return d >= lo && d <= hi; } const [lo, hi] = at(lv, RATIO); const r = Math.max(a, b) / Math.min(a, b); return r >= Math.max(lo, g.min || 0) && r <= Math.max(hi, (g.min || 0) * 1.6); };
function pair(lv, not) {
  for (let i = 0; i < 400; i++) { const g = pick(DATA.groups.filter((x) => x.id !== not)); const a = pick(g.items), b = pick(g.items); if (a !== b && a.v !== b.v && apart(g, i < 250 ? lv : Math.max(1, lv - 1), a.v, b.v)) { const low = g.lo && Math.random() < 0.5; const right = (a.v > b.v) !== !!low ? 0 : 1; return { q: low ? g.lo : g.hi, g: g.id, unit: g.unit, a: [a, b], right }; } }
  const g = DATA.groups[0]; return { q: g.hi, g: g.id, unit: 'y', a: [g.items[0], g.items[40]], right: 1 };
}
const show = (v, u) => (u === 'y' ? String(v) : u === 'km2' ? `${Math.round(v).toLocaleString('en-US')} km²` : u === 'people' ? `${v > 1e7 ? Math.round(v / 1e6) : Math.round(v / 1e5) / 10} million` : u === 'mkm' ? `${Math.round(v)} million km` : `${v.toLocaleString('en-US')} ${u}`);
function five(lv) {
  const gmin = at(lv, [30, 15, 8, 4, 3]); const rmin = at(lv, [1.6, 1.45, 1.3, 1.22, 1.16]);
  for (let i = 0; i < 600; i++) {
    const g = pick(DATA.groups.filter((x) => (i > 400 ? x.id === 'year' : true))); const s = shuffle(g.items).slice(0, 5).sort((a, b) => a.v - b.v); let ok = s.length === 5;
    for (let k = 1; k < s.length && ok; k++) ok = g.t === 'gap' ? s[k].v - s[k - 1].v >= gmin : s[k].v / s[k - 1].v >= Math.max(rmin, g.min || 0);
    if (ok && lv >= 4 && (g.t === 'gap' ? s[4].v - s[0].v > 90 : i < 300 && s[4].v / s[0].v > (lv === 4 ? 40 : 14))) ok = false;
    if (ok) return { g, s: g.desc ? s.reverse() : s };
  }
  const g = DATA.groups[0]; return { g, s: [1066, 1492, 1789, 1912, 1969].map((y) => g.items.find((x) => x.v === y)) };
}

// ------------------------------------------------------------ the map
const inside = (ring, x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const segD = (a, b, x, y) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)); return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y); };
function hitCountry(name, x, y, tol) { const c = WORLD.find((w) => w.n === name); if (!c) return false; for (const r of c.p) { if (inside(r, x, y)) return true; for (let i = 1; i < r.length; i++) if (segD(r[i - 1], r[i], x, y) <= tol) return true; } return false; }
const SHORT = { 'United States of America': 'the USA', 'United Kingdom': 'the UK', 'United Arab Emirates': 'the UAE', Philippines: 'the Philippines' };

// ------------------------------------------------------------ the maze
function maze(lv) {
  const W = 300, H = 400, rows = at(lv, [3, 4, 4, 5, 6]), gap = at(lv, [84, 76, 68, 62, 58]), rh = H / rows, walls = [], gates = [], holes = [], r = at(lv, [13, 14, 14, 15, 15]); let side = Math.random() < 0.5 ? 1 : -1; const start = [side > 0 ? 26 : W - 26, rh / 2];
  const sides = [];
  for (let i = 0; i < rows - 1; i++) { const y = (i + 1) * rh; const gx = side > 0 ? W - gap : 0; walls.push([side > 0 ? 0 : gap, y - 5, W - gap, 10]); gates.push([gx, y - 5, gap, 10]); sides.push(side); side = -side; }
  sides.push(side);
  const n = at(lv, [2, 3, 4, 6, 7]); const slots = shuffle([...Array(rows).keys()].flatMap((i) => (rows > 4 ? [0.36, 0.64] : [0.32, 0.5, 0.68]).map((u) => [i, u])));
  for (const [i, u] of slots) { if (holes.length >= n) break; if (holes.some((h) => h[3] === i && Math.abs(h[0] - u * W) < 70)) continue; const up = Math.random() < 0.5; holes.push([u * W, i * rh + (up ? r + 7 : rh - r - 7), r, i]); }
  const last = sides[rows - 1]; return { W, H, walls, gates, holes: holes.map((h) => h.slice(0, 3)), start, exit: [last > 0 ? W - 28 : 28, H - rh / 2, 20] };
}

const J = (v) => JSON.parse(JSON.stringify(v));

// secs: the clock. grace: extra seconds that still count as a near miss. noBarrel: more time wouldn't mean anything.
const CH = {
  trivia: {
    title: 'Trivia streak', secs: 45, short: 'Get 4 out of 5 questions right.',
    make: (lv) => ({ qs: at(lv, MIX).map((d) => { const q = question(d); const o = shuffle(q.o.map((t, i) => ({ t, ok: i === 0 }))); return { q: q.q, o: o.map((x) => x.t), a: o.findIndex((x) => x.ok) }; }), i: 0, res: [], last: null }),
    input(s, a, api) { if (a.k !== 'ans' || s.last || s.i >= 5) return; const ok = Number(a.i) === s.qs[s.i].a; s.res.push(ok); s.last = { pick: Number(a.i), right: s.qs[s.i].a, ok, text: s.qs[s.i].o[s.qs[s.i].a] }; api.sfx(ok ? 'right' : 'wrong'); api.sync(); const r = s.res.filter(Boolean).length; const fin = r >= 4 || s.res.length - r >= 3 || s.res.length === 5; api.after(ok ? 750 : 1350, () => { if (fin) return api.done(); s.i++; s.last = null; api.sync(); }); },
    result: (s) => near(s.res.filter(Boolean).length, 4, 3), pub: (s) => ({ q: s.qs[s.i].q, o: s.qs[s.i].o, i: s.i, n: 5, res: s.res, last: s.last }), priv: (s) => ({ q: s.qs[s.i].q, o: s.qs[s.i].o, i: s.i, last: s.last }),
    bot: (s, p) => (s.last ? null : { k: 'ans', i: Math.random() < p ? s.qs[s.i].a : rnd(4) }), pace: 3600, shout: true,
  },
  higher: {
    title: 'Higher or lower', secs: 40, short: 'Get 5 out of 6 right.',
    make: (lv) => { const ps = []; let not = null; for (let i = 0; i < 6; i++) { const p = pair(lv, not); not = p.g; ps.push(p); } return { ps, i: 0, res: [], last: null }; },
    input(s, a, api) { if (a.k !== 'ans' || s.last || s.i >= 6) return; const p = s.ps[s.i]; const ok = Number(a.i) === p.right; s.res.push(ok); s.last = { pick: Number(a.i), right: p.right, ok, a: p.a.map((x) => ({ n: x.n, v: show(x.v, p.unit) })) }; api.sfx(ok ? 'right' : 'wrong'); api.sync(); const r = s.res.filter(Boolean).length; const fin = r >= 5 || s.res.length - r >= 3 || s.res.length === 6; api.after(ok ? 800 : 1300, () => { if (fin) return api.done(); s.i++; s.last = null; api.sync(); }); },
    result: (s) => near(s.res.filter(Boolean).length, 5, 4), pub: (s) => ({ q: s.ps[s.i].q, o: s.ps[s.i].a.map((x) => x.n), i: s.i, n: 6, res: s.res, last: s.last }), priv: (s) => ({ q: s.ps[s.i].q, o: s.ps[s.i].a.map((x) => x.n), i: s.i, last: s.last }),
    bot: (s, p) => (s.last ? null : { k: 'ans', i: Math.random() < p ? s.ps[s.i].right : 1 - s.ps[s.i].right }), pace: 2300, shout: true,
  },
  order: {
    title: 'Put it in order', secs: 50, short: 'Put all five in order. Two tries.',
    make: (lv) => { const { g, s } = five(lv); const o = shuffle([0, 1, 2, 3, 4]); return { q: g.ord, ends: g.ends, unit: g.unit, items: s, o, put: [], tries: 0, marks: null, lock: [] }; },
    input(s, a, api) {
      if (s.marks) return; if (a.k === 'undo') { for (let i = s.put.length - 1; i >= 0; i--) if (s.put[i] != null && !s.lock[i]) { s.put[i] = null; break; } api.sync(); return; }
      if (a.k !== 'put') return; const it = Number(a.i); if (!s.o.includes(it) || s.put.includes(it)) return; let slot = [0, 1, 2, 3, 4].find((i) => s.put[i] == null); if (slot == null) return; s.put[slot] = it; api.sfx('tap');
      if ([0, 1, 2, 3, 4].every((i) => s.put[i] != null)) { s.tries++; s.marks = s.put.map((x, i) => x === i); s.best = s.marks.filter(Boolean).length; const all = s.best === 5; api.sfx(all ? 'right' : 'wrong'); api.after(all ? 900 : 1900, () => { if (all || s.tries >= 2) return api.done(); s.lock = [...s.marks]; s.put = s.put.map((x, i) => (s.marks[i] ? x : null)); s.marks = null; api.sync(); }); }
      api.sync();
    },
    result: (s) => (s.best === 5 ? 'win' : s.best === 3 ? 'near' : 'fail'),
    pub: (s) => ({ q: s.q, ends: s.ends, left: s.o.filter((i) => !s.put.includes(i)).map((i) => s.items[i].n), slots: [0, 1, 2, 3, 4].map((i) => { if (s.put[i] == null) return null; const ok = s.marks ? s.marks[i] : s.lock[i] ? true : null; return { t: s.items[s.put[i]].n, ok, v: ok ? show(s.items[s.put[i]].v, s.unit) : null }; }), tries: s.tries }),
    priv: (s) => ({ q: s.q, ends: s.ends, o: s.o.map((i) => ({ i, t: s.items[i].n, on: s.put.includes(i) })), put: [0, 1, 2, 3, 4].map((i) => s.put[i] ?? null), marks: s.marks, lock: s.lock, tries: s.tries }),
    bot: (s, p) => { if (s.marks) return null; const slot = [0, 1, 2, 3, 4].find((i) => s.put[i] == null); const left = [0, 1, 2, 3, 4].filter((i) => !s.put.includes(i)); return { k: 'put', i: Math.random() < 0.25 + p * 0.6 && left.includes(slot) ? slot : pick(left) }; }, pace: 1500, shout: true,
  },
  maths: {
    title: 'Maths chain', secs: 45, short: 'Solve five quick sums.',
    make: (lv) => {
      const r = (a, b) => a + rnd(b - a + 1);
      const add = (lo, hi) => { const a = r(lo, hi), b = r(lo, hi); return [`${a} + ${b}`, a + b]; }, sub = (lo, hi, t) => { const a = r(lo, hi), b = r(4, t); return [`${a} - ${b}`, a - b]; }, mul = (a0, a1, b0, b1) => { const a = r(a0, a1), b = r(b0, b1); return [`${a} × ${b}`, a * b]; }, div = (lo, hi) => { const a = r(lo, hi), b = r(3, 9); return [`${a * b} ÷ ${b}`, a]; }, two = () => { const a = r(3, 9), b = r(3, 6), c = r(2, 9); return [`${a} × ${b} + ${c}`, a * b + c]; };
      const plan = at(lv, [[() => add(4, 12), () => mul(2, 5, 3, 9), () => sub(14, 25, 9), () => add(8, 19), () => mul(3, 6, 3, 9)], [() => add(8, 19), () => mul(3, 6, 4, 9), () => sub(21, 40, 12), () => div(3, 9), () => add(12, 29)], [() => add(13, 34), () => mul(4, 8, 4, 9), () => sub(31, 60, 15), () => div(4, 9), () => mul(5, 9, 6, 9)], [() => add(18, 45), () => mul(6, 9, 6, 9), () => sub(41, 80, 25), () => div(5, 12), () => two()], [() => add(25, 65), () => mul(6, 12, 6, 9), () => sub(52, 99, 38), () => two(), () => two()]]);
      const sums = []; for (const f of plan) { let x; do { x = f(); } while (sums.some((y) => y[0] === x[0] || y[1] === x[1])); sums.push(x); } return { sums, i: 0, typed: '', last: null, wrong: [] };
    },
    input(s, a, api) { if (s.last || s.i >= 5) return; if (a.k === 'type') { s.typed = String(a.v || '').replace(/[^0-9]/g, '').slice(0, 4); api.sync(); return; } if (a.k !== 'go' || !s.typed) return; const ok = Number(s.typed) === s.sums[s.i][1]; s.last = { ok, v: s.typed }; if (!ok) s.wrong.push(s.typed); api.sfx(ok ? 'right' : 'wrong'); api.sync(); api.after(ok ? 450 : 800, () => { s.typed = ''; s.last = null; if (ok) { s.i++; if (s.i >= 5) return api.done(); } api.sync(); }); },
    result: (s) => near(s.i + (s.last?.ok ? 1 : 0), 5, 4), pub: (s) => ({ sum: s.sums[Math.min(4, s.i)][0], i: s.i, n: 5, typed: s.typed, last: s.last }), priv: (s) => ({ sum: s.sums[Math.min(4, s.i)][0], i: s.i, typed: s.typed, last: s.last }),
    bot: (s, p) => (s.last ? null : s.typed ? { k: 'go' } : { k: 'type', v: String(s.sums[s.i][1] + (Math.random() < p ? 0 : pick([-10, -1, 1, 10]))) }), pace: 3300, shout: true,
  },
  memory: {
    title: 'Memory sequence', secs: 50, short: 'Watch the pattern, then copy it. Two tries.',
    make: (lv) => { const n = at(lv, [4, 5, 5, 6, 6]); const seq = []; for (let i = 0; i < n; i++) { let v = rnd(4); if (i > 1 && seq[i - 1] === v && seq[i - 2] === v) v = (v + 1) % 4; seq.push(v); } return { seq, step: at(lv, [820, 800, 760, 720, 680]), taps: [], bad: null, look: 0, best: 0 }; },
    begin(s, api) { s.ready = false; s.look++; s.at = Date.now(); api.after(500 + s.seq.length * s.step, () => { s.ready = true; api.sync(); }); },
    input(s, a, api) { if (a.k !== 'tap' || !s.ready || s.bad != null) return; const v = Number(a.i); const i = s.taps.length; if (i >= s.seq.length) return; s.taps.push(v); api.sfx(`note${v}`); if (v !== s.seq[i]) { s.bad = i; s.best = Math.max(s.best, i); api.sfx('wrong'); api.after(1000, () => { if (s.look >= 2) return api.done(); s.taps = []; s.bad = null; CH.memory.begin(s, api); api.sync(); }); } else if (s.taps.length === s.seq.length) { s.best = s.seq.length; api.sfx('right'); api.after(500, () => api.done()); } api.sync(); },
    result: (s) => near(Math.max(s.best, s.bad == null ? s.taps.length : 0), s.seq.length, s.seq.length - 1), pub: (s) => ({ n: s.seq.length, taps: s.taps, bad: s.bad, ready: !!s.ready, look: s.look, step: s.step, at: s.at, seq: s.ready ? null : s.seq }), priv: (s) => ({ seq: s.seq, step: s.step, taps: s.taps, bad: s.bad, ready: !!s.ready, look: s.look }),
    bot: (s, p) => (!s.ready || s.bad != null ? null : { k: 'tap', i: Math.random() < 1 - (1 - p) / 4 ? s.seq[s.taps.length] : rnd(4) }), pace: 750, shout: true,
  },
  scramble: {
    title: 'Unscramble', secs: 40, grace: 5, short: 'Find the word in the jumbled letters.',
    make: (lv) => { const L = at(lv, [5, 5, 6, 6, 7]); const w = fresh(`w${L}`, DATA.words[L], (x) => x[0]); let j; do { j = shuffle([...w[0]]); } while (w.includes(j.join(''))); return { w, j, put: [], last: null, tries: 0 }; },
    input(s, a, api) { if (s.last) return; if (a.k === 'put') { const i = Number(a.i); if (!(i >= 0 && i < s.j.length) || s.put.includes(i)) return; s.put.push(i); api.sfx('tap'); } else if (a.k === 'back') s.put.pop(); else if (a.k === 'clear') s.put = []; else return; if (s.put.length === s.j.length) { const t = s.put.map((i) => s.j[i]).join(''); const ok = s.w.includes(t); s.last = { ok }; s.tries++; api.sfx(ok ? 'right' : 'wrong'); if (ok) { s.solved = true; s.late = api.late(); } api.after(ok ? 700 : 650, () => { if (ok) return api.done(); s.put = []; s.last = null; api.sync(); }); } api.sync(); },
    result: (s) => (s.solved ? (s.late ? 'near' : 'win') : 'fail'), pub: (s, over) => ({ n: s.j.length, j: s.j, used: s.put, put: s.put.map((i) => s.j[i]), last: s.last, word: over ? s.w[0] : null }), priv: (s) => ({ j: s.j, put: s.put, last: s.last }),
    bot: (s, p) => { if (s.last) return null; if (s.go == null || s.put.length === 0) s.go = Math.random() < p * 0.45; const want = s.w[0][s.put.length]; const i = s.j.findIndex((c, k) => c === want && !s.put.includes(k)); const left = s.j.map((_, k) => k).filter((k) => !s.put.includes(k)); return { k: 'put', i: s.go && i >= 0 ? i : pick(left) }; }, pace: 620, shout: true,
  },
  odd: {
    title: 'Odd one out', secs: 40, short: 'Find the odd picture in five grids.',
    make: (lv) => { const n = at(lv, [3, 3, 4, 4, 5]); const kinds = shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 5); return { n, g: kinds.map((k) => ({ k, v: rnd(2), at: rnd(n * n), hard: lv >= 3 ? 1 : 0 })), i: 0, taps: [], hold: 0 }; },
    input(s, a, api) { if (a.k !== 'tap' || s.busy || s.i >= 5) return; const c = Number(a.i); if (!(c >= 0 && c < s.n * s.n)) return; const ok = c === s.g[s.i].at; s.taps.push({ c, ok }); s.busy = true; api.sfx(ok ? 'right' : 'wrong'); api.sync(); api.after(ok ? 380 : 1100, () => { s.busy = false; s.taps = []; if (ok) { s.i++; if (s.i >= 5) return api.done(); } api.sync(); }); },
    result: (s) => near(s.i, 5, 4), pub: (s) => ({ n: s.n, i: s.i, of: 5, g: s.g[Math.min(4, s.i)], taps: s.taps }), priv: (s) => ({ n: s.n, i: s.i, g: s.g[Math.min(4, s.i)], taps: s.taps, busy: !!s.busy }),
    bot: (s, p) => (s.busy ? null : { k: 'tap', i: Math.random() < 0.2 + p * 0.55 ? s.g[s.i].at : rnd(s.n * s.n) }), pace: 3700, shout: true,
  },
  steady: {
    title: 'Steady hand', secs: 50, short: 'Tilt the cannonball to the exit.',
    make: (lv) => ({ m: maze(lv), gate: 0, falls: 0, exit: false, x: null, y: null }),
    input(s, a, api) { if (a.k === 'pos') { s.x = Number(a.x) || 0; s.y = Number(a.y) || 0; api.relay({ k: 'pos', x: s.x, y: s.y }); return; } if (a.k === 'gate') { const g = Math.min(s.m.gates.length, Number(a.n) || 0); if (g > s.gate) { s.gate = g; api.sfx('tap'); api.sync(); } } if (a.k === 'hole') { s.falls++; api.sfx('fallhole'); api.sync(); } if (a.k === 'exit' && !s.exit) { s.exit = true; api.sfx('right'); api.sync(); api.after(400, () => api.done()); } },
    result: (s) => (s.exit ? 'win' : s.gate >= s.m.gates.length ? 'near' : 'fail'), pub: (s) => ({ m: s.m, gate: s.gate, falls: s.falls, exit: s.exit }), priv: (s) => ({ m: s.m, gate: s.gate, exit: s.exit }),
    bot: (s, p) => { s.bt = (s.bt || 0) + 1; const st = s.gate >= s.m.gates.length ? s.m.exit : [s.m.gates[s.gate][0] + 30, s.m.gates[s.gate][1]]; if (s.bt % 5 === 0) { if (Math.random() > 0.08 + p * 0.66) return { k: 'hole' }; return s.gate >= s.m.gates.length ? { k: 'exit' } : { k: 'gate', n: s.gate + 1 }; } const [x, y] = [s.x ?? s.m.start[0], s.y ?? s.m.start[1]]; return { k: 'pos', x: x + (st[0] - x) * 0.3, y: y + (st[1] - y) * 0.25 }; }, pace: 700,
  },
  watch: {
    title: 'Blind stopwatch', secs: 22, noBarrel: true, short: 'Stop the clock at exactly 7 seconds.',
    make: (lv) => ({ target: 7, vanish: at(lv, [4, 3.5, 3, 2.5, 2]) * 1000, tol: at(lv, [0.6, 0.5, 0.45, 0.35, 0.3]), go: null, t: null }),
    input(s, a, api) { if (a.k === 'go' && !s.go) { s.go = Date.now(); api.extend(14000); api.sfx('tap'); api.sync(); } if (a.k === 'stop' && s.go && s.t == null) { const real = (Date.now() - s.go) / 1000 / SP; const t = Number(a.t); s.t = Math.round((Math.abs(t - real) < 1.5 ? t : real) * 100) / 100; api.sync(); api.after(700, () => api.done()); } },
    result: (s) => { if (s.t == null) return 'fail'; const d = Math.abs(s.t - s.target); return d <= s.tol ? 'win' : d <= 1 ? 'near' : 'fail'; }, pub: (s) => ({ vanish: s.vanish, go: s.go, t: s.t, tol: s.tol }), priv: (s) => ({ vanish: s.vanish, go: s.go, t: s.t }),
    bot: (s, p) => (!s.go ? { k: 'go' } : (Date.now() - s.go) / SP > 6000 + s.bias * 1000 ? { k: 'stop', t: (Date.now() - s.go) / 1000 / SP } : ((s.bias = s.bias ?? 1 + (Math.random() - 0.5) * (2.3 - p * 1.7)), null)), pace: 120,
  },
  map: {
    title: 'Pin the map', secs: 50, short: 'Find three countries. Get the ring on them!',
    make: (lv) => { const t = at(lv, [[1, 1, 1], [1, 1, 1], [1, 1, 2], [1, 2, 2], [2, 2, 2]]); const c = []; for (const k of t) { let n; do { n = fresh(`map${k}`, DATA.mapTiers[k], (x) => x); } while (c.includes(n)); c.push(n); } return { c, i: 0, res: [], last: null, tol: at(lv, [11, 10, 9, 8, 7]) }; },
    input(s, a, api) { if (a.k === 'cur') { api.relay({ k: 'cur', x: Number(a.x) || 0, y: Number(a.y) || 0 }); return; } if (a.k !== 'pin' || s.last || s.i >= 3) return; const x = Number(a.x), y = Number(a.y); if (!Number.isFinite(x) || !Number.isFinite(y)) return; const ok = hitCountry(s.c[s.i], x, y, s.tol); s.res.push(ok); s.last = { x, y, ok, n: s.c[s.i] }; api.sfx(ok ? 'right' : 'wrong'); api.sync(); const r = s.res.filter(Boolean).length; api.after(ok ? 900 : 1700, () => { if (s.res.length >= 3 || s.res.length - r >= 2) return api.done(); s.i++; s.last = null; api.sync(); }); },
    result: (s) => near(s.res.filter(Boolean).length, 3, 2), pub: (s) => ({ find: SHORT[s.c[s.i]] || s.c[s.i], i: s.i, n: 3, res: s.res, last: s.last, tol: s.tol }), priv: (s) => ({ find: SHORT[s.c[s.i]] || s.c[s.i], i: s.i, last: s.last, tol: s.tol }),
    bot: (s, p) => { if (s.last) return null; const c = WORLD.find((w) => w.n === s.c[s.i]); const r = c.p.reduce((a, b) => (b.length > a.length ? b : a)); const mx = r.reduce((a, q) => a + q[0], 0) / r.length, my = r.reduce((a, q) => a + q[1], 0) / r.length; return Math.random() < p ? { k: 'pin', x: mx, y: my } : { k: 'pin', x: mx + 45, y: my - 24 }; }, pace: 4200, shout: true,
  },
  count: {
    title: 'Count it', secs: 28, short: 'Count the parrots. Everyone, shout!',
    make: (lv) => { const [lo, hi] = at(lv, [[7, 8], [8, 10], [9, 11], [10, 12], [11, 14]]); const n = lo + rnd(hi - lo + 1); const g = at(lv, [0, 1, 2, 3, 4]); const spots = []; for (let t = 0; spots.length < n + g && t < 4000; t++) { const x = 6 + Math.random() * 88, y = 9 + Math.random() * 82; const min = t < 2500 ? 12.5 : 10; if (spots.every((q) => Math.hypot(q[0] - x, (q[1] - y) * 0.72) > min)) spots.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, rnd(4), rnd(2)]); } const birds = spots.map((q, i) => [...q, i < n ? 0 : 1]); return { n: birds.filter((b) => !b[4]).length, birds: shuffle(birds), typed: '', ans: null }; },
    begin(s, api) { api.after(6000, () => { s.hidden = true; api.sync(); }); },
    input(s, a, api) { if (s.ans != null || !s.hidden) return; if (a.k === 'type') { s.typed = String(a.v || '').replace(/[^0-9]/g, '').slice(0, 2); api.sync(); return; } if (a.k === 'go' && s.typed) { s.ans = Number(s.typed); api.sync(); api.after(700, () => api.done()); } },
    result: (s) => { const v = s.ans ?? (s.typed ? Number(s.typed) : null); if (v == null) return 'fail'; const d = Math.abs(v - s.n); return d === 0 ? 'win' : d === 1 ? 'near' : 'fail'; }, pub: (s, over) => ({ birds: !s.hidden || over ? s.birds : null, typed: s.ans ?? s.typed, sent: s.ans != null, n: over ? s.n : null }), priv: (s) => ({ birds: !s.hidden ? s.birds : null, typed: s.typed, sent: s.ans != null }),
    bot: (s, p) => (!s.hidden || s.ans != null ? null : s.typed ? { k: 'go' } : { k: 'type', v: String(s.n + (Math.random() < p ? 0 : pick([-2, -1, 1, 2, 3]))) }), pace: 1500, shout: true,
  },
  draw: {
    title: 'Draw it', secs: 60, grace: 10, short: 'Draw the word. Everyone, shout your guesses!',
    make: (lv) => { const k = at(lv, [1, 2, 2, 3, 4]); return { w: fresh(`draw${k}`, DATA.draw[k], (x) => x), st: [], got: false }; },
    input(s, a, api) { if (a.k === 'st') { const p = (Array.isArray(a.p) ? a.p : []).slice(0, 80).map((q) => [Math.round(Number(q[0]) || 0), Math.round(Number(q[1]) || 0)]); if (!p.length || s.st.length > 600) return; const o = { c: Number(a.c) & 3, n: a.n ? 1 : 0, p }; s.st.push(o); api.relay({ k: 'st', o }); return; } if (a.k === 'clear') { s.st = []; api.relay({ k: 'clear' }); return; } if (a.k === 'got' && !s.got && s.st.length) { s.got = true; s.late = api.late(); api.sfx('right'); api.sync(); api.after(600, () => api.done()); } },
    result: (s) => (s.got ? (s.late ? 'near' : 'win') : 'fail'), pub: (s, over) => ({ st: over ? s.st : undefined, n: s.st.length, letters: s.w.replace(/[^ ]/g, '_'), word: over ? s.w : null }), priv: (s) => ({ w: s.w, got: s.got }),
    bot: (s, p) => { s.bt = (s.bt || 0) + 1; if (s.bt > 26 && Math.random() < 0.02 + p * 0.09) return { k: 'got' }; const x = 150 + rnd(700), y = 120 + rnd(500), q = []; for (let i = 0; i < 9; i++) q.push([x + Math.cos(i) * 60 + i * 6, y + Math.sin(i * 0.9) * 50]); return { k: 'st', c: s.bt & 3, n: 1, p: q }; }, pace: 900, shout: true,
  },
};
Object.assign(CH, require('./pk-more').MORE);
const KEYS = Object.keys(CH);
module.exports = { CH, KEYS, J, shuffle, pick, hitCountry, maze, five, pair, question, madeUp, DATA };
