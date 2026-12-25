/* PLANKED! cut-out animation. Every character, the ship, the sky and the sea are Vishnu's own pictures, cut into parts
   (see /assets/pk-art and rig.json). This file only moves those parts: jaws, eyelids, pupils, arms, stretching and squashing. */
(function (G) {
  'use strict';
  const { K, R, clamp } = G.Ink; const DIR = '/assets/pk-art/', IM = {}; let RIG = null;
  const WHO = ['granny', 'nigel', 'duncan', 'goat', 'chef', 'dolores', 'boom', 'tim'];
  const img = (n) => new Promise((r) => { const i = new Image(); i.onload = () => { IM[n] = i; r(); }; i.onerror = () => r(); i.src = `${DIR}${n}.webp`; });
  const Art = G.Art = { on: false, IM, async load(tv) { const [rig] = await Promise.all([fetch(`${DIR}rig.json`).then((r) => r.json()), ...WHO.map(img), img('drop'), ...(tv ? ['crumb', 'chunk', 'ship', 'flag', 'sky', 'clouds', 'wave'].map(img) : [])]); RIG = rig; Art.on = true; tint(); if (tv) world(); } };
  // a dark copy of each eyelid: the line along the bottom of a half-shut eye
  const LINE = {}; function tint() { for (const n in RIG) { if (!IM[n]) continue; for (const p in RIG[n]) for (const k of ['lid0', 'lid1']) { const q = RIG[n][p][k]; if (!q) continue; const c = document.createElement('canvas'); c.width = q[6]; c.height = q[7]; const x = c.getContext('2d'); x.drawImage(IM[n], q[4], q[5], q[6], q[7], 0, 0, q[6], q[7]); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#0B0608'; x.fillRect(0, 0, q[6], q[7]); LINE[`${n}${p}${k}`] = c; } } }

  // ---------------------------------------------------------------- one figure: put the parts together, then bend the whole picture
  const bufs = {};
  function buffer(key, w, h) { let b = bufs[key]; if (!b) { const cv = document.createElement('canvas'); b = bufs[key] = { cv, cx: cv.getContext('2d') }; } if (b.cv.width !== w || b.cv.height !== h) { b.cv.width = w; b.cv.height = h; } else { b.cx.setTransform(1, 0, 0, 1, 0, 0); b.cx.clearRect(0, 0, w, h); } return b; }
  const PAD = 56;
  function figure(name, pose, key, sc, o) {
    const r = RIG[name][pose], im = IM[name]; if (!r || !im) return null; const A = r.arm, x0 = r._w[0] - PAD, x1 = Math.max(r._w[1], A ? A[0] + A[2] + 60 : 0, r.marks ? r.marks[0] + r.marks[2] : 0) + PAD, y0 = Math.min(-r._h, A ? A[1] - 60 : 0) - PAD * 1.6, y1 = 14; const b = buffer(key, Math.ceil((x1 - x0) * sc), Math.ceil((y1 - y0) * sc)), c = b.cx;
    const base = () => c.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc); base(); c.imageSmoothingQuality = 'high';
    const part = (k, dx = 0, dy = 0) => { const q = r[k]; if (q) c.drawImage(im, q[4], q[5], q[6], q[7], q[0] + dx, q[1] + dy, q[2], q[3]); };
    const about = (x, y, rot, sx, sy, fn) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); c.translate(-x, -y); fn(); c.restore(); };
    if (r.arm) about(185, -258, o.arm || 0, 1, 1, () => part('arm'));
    part('body');
    const face = () => {
      if (r.up) { const j = r._j || 0, d = (o.open || 0) * 34 * Math.abs(j); if (j >= 0) { if (d > .5) part('smear'); part('jaw', 0, d); part('up'); part('hand'); } else { const e = (o.open - .35) * 40; part('up'); if (e > .5) part('smear'); part('jaw', 0, e); } }
      if (r.mouth) { const q = r.mouth, my = r._my != null; const cx = q[0] + q[2] / 2, cy = my ? q[1] + 6 : q[1] + q[3] * (o.mFlip ? .5 : .3); about(cx, cy, 0, o.mx ?? 1, (o.my ?? 1) * (o.mFlip ? -1 : 1), () => part('mouth')); }
      if (r.grass) about(102, -208, o.chew || 0, 1, 1, () => part('grass'));
      if (o.say && r._m) { const m = RIG.chunk.wave.mouth, w = 52 * (o.sayW || 1), h = 12 + 34 * o.say; c.drawImage(im, m[4], m[5], m[6], m[7], r._m[0] - w / 2, r._m[1] - 6, w, h); }
      for (const j of [0, 1]) {
        const L = r[`lid${j}`]; if (!L) continue; const cx = L[0] + L[2] / 2, cy = L[1] + L[3] / 2, e = o.eye || 1, P = r[`pup${j}`];
        about(cx, cy, 0, e, e, () => {
          if (e !== 1 && r[`eye${j}`]) part(`eye${j}`);
          if (P) { const lk = o.look || [0, 0], px = clamp(lk[0], -1, 1) * L[2] * .16, py = clamp(lk[1], -1, 1) * L[3] * .16, ps = o.pup || 1; about(P[0] + P[2] / 2, P[1] + P[3] / 2, 0, ps, ps, () => part(`pup${j}`, px / ps, py / ps)); }
          const lid = o.lid || 0; if (lid > .02) { const h = L[3] * Math.min(1, lid); c.save(); c.beginPath(); c.rect(L[0] - 2, L[1] - 2, L[2] + 4, h + 2); c.clip(); if (lid < .98) { c.drawImage(LINE[`${name}${pose}lid${j}`], L[0], L[1], L[2], L[3]); c.beginPath(); c.rect(L[0] - 2, L[1] - 2, L[2] + 4, h - 3); c.clip(); } part(`lid${j}`); c.restore(); }
        });
      }
    };
    if (o.hr || o.hy) { c.save(); c.translate(0, r._hy ?? 0); c.rotate(o.hr || 0); c.translate(0, -(r._hy ?? 0) + (o.hy || 0)); face(); c.restore(); } else face();
    if (o.marks) { const q = r.marks; if (q) about(q[0], q[1] + q[3], 0, o.marks, o.marks, () => part('marks')); }
    return { b, x0, x1, y0, y1, r };
  }
  // draw the finished picture in thin slices, so it can lean, wobble, bulge and stretch at the neck
  function lay(F, sc, o) {
    const c = K.c, { b, x0, x1, y0, y1, r } = F, W = x1 - x0, H = y1 - y0, n = o.slices || 26, sh = b.cv.height / n, dh = H / n, tall = r._h; const lean = o.lean || 0, wob = o.wob || 0, bul = o.bulge || 0, nk = o.neck && r._nk ? r._nk : null;
    let y = y1; for (let i = n - 1; i >= 0; i--) { const top = y0 + i * dh, mid = top + dh / 2, u = clamp(-mid / tall, 0, 1.3); let h = dh; if (nk && top + dh > nk[0] && top < nk[1]) h = dh * (1 + o.neck); const dx = lean * u * u * tall + (wob ? Math.sin(u * 8 + o.wt) * wob * u : 0), sx = 1 + (bul ? bul * Math.exp(-Math.pow((u - .42) / .22, 2)) : 0); y -= h; const ov = i < n - 1 ? Math.min(4, sh) : 0; c.drawImage(b.cv, 0, i * sh, b.cv.width, sh + ov, x0 * sx + dx, y, W * sx, h * (1 + ov / sh)); }
  }
  const drop = (x, y, s, a) => { const c = K.c, i = IM.drop; if (!i) return; c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.drawImage(i, -17, -20, 34, 40); c.restore(); };
  const blink = (t, sd, lid = 0) => { const n = Math.floor(t / 2.3 + sd * .37), a = n * 2.3 - sd * .85 + R(n + sd * 9) * 1.2, d = t - a; return d >= 0 && d < .16 ? 1 : lid; };

  // ---------------------------------------------------------------- the eight prisoners
  const H = { granny: 226, nigel: 286, duncan: 268, goat: 214, chef: 272, dolores: 300, boom: 184, tim: 288 }, SIZE = Object.fromEntries(WHO.map((w) => [w, [1, H[w]]])), FLIP = { granny: 1, duncan: 1, chef: 1, boom: 1, tim: 1 };
  function crew(who, o) {
    if (!Art.on) return; const rig = RIG[who].x, t = Math.floor((o.t || 0) * 12 + 1e-4) / 12, f = Math.round(t * 12), sd = o.seed || 1, md = o.mood || 'idle', j = (k, a) => (R((f + sd * 7) * 3.7 + k) - .5) * 2 * a, c = K.c; const s = H[who] / rig._h * (o.s ?? 1), goat = who === 'goat';
    const wn = Math.floor(t / 1.6 + sd * .7), wander = [(R(wn * 3.1 + sd) - .5) * 2, (R(wn * 5.3 + sd) - .5) * 1.1]; const p = { lid: blink(t, sd), look: wander, lean: Math.sin(t * 1.3 + sd) * .022, my: .94, chew: Math.sin(t * 9) * .1, marks: 0 }; let sq = Math.sin(t * 2.3 + sd) * .012, dx = 0, dy = 0, rot = 0, drops = 0, tears = 0;
    if (goat) { p.look = [0, 0]; p.marks = Math.sin(t * 9) > 0 ? 1 : 0; if (md === 'happy') dy = -Math.abs(Math.sin(t * 6 + sd)) * 14; if (md === 'panic') { p.look = [0, .3]; dx = j(1, 1.5); } if (md === 'shock') { p.eye = 1.12; p.marks = 0; p.chew = 0; } if (md === 'sad') p.lean = .05; }
    else if (md === 'hot') { dx = j(1, 2.4); p.look = [j(2, .9), j(3, .6)]; p.my = 1 + Math.sin(t * 26) * .06; p.lean = Math.sin(t * 5 + sd) * .02; drops = 2; }
    else if (md === 'panic') { dx = j(1, 5); dy = j(2, 3); sq = Math.sin(f * 1.7) * .06 + .03; p.eye = 1.2; p.pup = .75; p.look = [j(4, .9), j(5, .7)]; p.mx = 1.1; p.my = 1.32 + Math.sin(f * 2.1) * .14; p.wob = 5; p.wt = t * 26; p.neck = .7 + Math.sin(f * 1.9) * .35; p.marks = f % 4 < 3 ? 1 + (f % 2) * .08 : 0; p.lid = 0; drops = 4; }
    else if (md === 'shock') { sq = .07; p.eye = 1.3; p.pup = .6; p.look = [0, 0]; p.mx = .95; p.my = 1.3; p.neck = 1.3; p.marks = 1.1; p.lid = 0; }
    else if (md === 'happy') { const v = t * 7 + sd * 1.3; dy = -Math.abs(Math.sin(v)) * 24; sq = Math.abs(Math.sin(v)) * .1 - .05; rot = Math.sin(v) * .05; p.lean = Math.sin(v) * .07; p.mFlip = FLIP[who]; p.my = 1.06; p.look = [Math.sin(v) * .5, -.3]; }
    else if (md === 'phew') { p.lid = .55; sq = -.05; p.my = .72; p.look = [0, .5]; p.lean = .03; }
    else if (md === 'sad') { p.lid = Math.max(.42, p.lid); sq = -.05; p.look = [0, .9]; p.lean = .07 + Math.sin(t * 1.5) * .01; p.my = 1; tears = 1; }
    if (o.look) p.look = o.look;
    sq += o.sq || 0; const sc = rig._sc; const F = figure(who, 'x', o.key || `${who}${sd}`, sc, p); if (!F) return;
    c.save(); c.translate(o.x + dx * s * 2, o.y + dy * (o.s ?? 1)); c.rotate((o.rot || 0) + rot); c.scale(s * (1 - sq * .7), s * (1 + sq)); lay(F, sc, p); c.restore();
    const hh = H[who] * (o.s ?? 1), w = Math.min(70, (rig._w[1] - rig._w[0]) * s * .4); for (let i = 0; i < drops; i++) { const v = (t * 1.5 + R(i * 3.7 + sd)) % 1, d = i % 2 ? 1 : -1; if (v < .8) drop(o.x + d * (w * .7 + v * 60 * (o.s ?? 1)), o.y - hh * .9 + (v * v * 100 - v * 44) * (o.s ?? 1), .62 * (o.s ?? 1), d * (.6 + v)); }
    if (tears) for (const d of [-1, 1]) { const v = (t * .8 + (d + 1) * .25) % 1, L = rig[d < 0 ? 'lid0' : 'lid1']; if (L) drop(o.x + (L[0] + L[2] / 2) * s + d * v * 10, o.y + (L[1] + L[3]) * s + v * v * 120 * (o.s ?? 1), .5 * (o.s ?? 1), 0); }
  }
  if (G.Crew) { G.Crew.draw = crew; Object.assign(G.Crew.SIZE, SIZE); }

  // ---------------------------------------------------------------- the pirates. Each new pose lands with a squash, like a held drawing in a cartoon
  const last = {}; function pop(n, pose, t) { const q = last[n] = last[n] || { pose, at: -9 }; if (q.pose !== pose) { q.pose = pose; q.at = t; } const d = t - q.at; return d < 0 ? (q.at = -9, 0) : d < .08 ? -.13 : d < .16 ? .09 : d < .25 ? -.035 : 0; }
  Art.pirate = (n, o) => {
    if (!Art.on || !IM[n]) return; const t = o.t, c = K.c, k = (n === 'crumb' ? 1.03 : 1.3) * o.s, r = RIG[n][o.pose], sq = (o.sq || 0) + pop(n, o.pose, t); const F = figure(n, o.pose, n, r._sc, o); if (!F) return;
    c.save(); c.translate(o.x, o.y); c.rotate(o.rot || 0); c.scale(k * (1 - sq * .7) * (o.stx || 1), k * (1 + sq)); lay(F, r._sc, { slices: 34, ...o }); c.restore();
  };
  Art.drop = drop;
  Art.fit = (who, w, h) => { const r = RIG?.[who]?.x; return r ? Math.min(h / H[who], w / ((r._w[1] - r._w[0]) * H[who] / r._h)) : 1; };

  // ---------------------------------------------------------------- the world: the painted sky and sea, looping waves, and the Soggy Biscuit
  function world() {
    const W = G.World; if (!IM.sky || !IM.wave) return;
    W.sky = (_w, u, t) => { const c = K.c, z = 1 + (u.z - 1) * .4; c.fillStyle = '#7A3A8C'; c.fillRect(0, 0, 1920, 1080); c.save(); c.translate(960, 540); c.scale(z, z); c.translate(-(u.x - 600) * .1, -(u.y - 480) * .4); c.drawImage(IM.sky, -1200, -752, 2400, 1351); c.drawImage(IM.clouds, -1200 + Math.sin(t * .09) * 70, -752 + Math.sin(t * .7) * 5, 2400, 517); c.restore(); };
    W.waves = (y, amp, _l, _c, _f, t, sp, seed, x0, x1) => { const c = K.c, s = clamp(amp / 34, .5, 1) * .92, w = 650 * s, off = ((t * Math.abs(sp) * 1.15 + seed * 173) % w + w) % w, yy = y - 118 * s + Math.sin(t * 1.3 + seed) * amp * .3; for (let x = x0 - w + off; x < x1; x += w) c.drawImage(IM.wave, x, yy, w + 1, 619 * s); c.fillStyle = '#00706F'; c.fillRect(x0, yy + 600 * s, x1 - x0, 900); };
    Art.far = true; Art.ship = (p) => { const c = K.c; c.drawImage(IM.ship, -1697, -723, 1330 * 1.9, 1012 * 1.9); const f = IM.flag, n = 14, sw = f.width / n, dw = 210 * 1.9 / n; for (let i = 0; i < n; i++) { const v = 1 - i / n; c.drawImage(f, i * sw, 0, sw + 1, f.height, -1697 + 325 * 1.9 + i * dw, -723 + 19 + Math.sin(p * 6 + i * .55) * 15 * v, dw + 1, 142 * 1.9); } };
  }
})(window);
