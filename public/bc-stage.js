/* BID-COIN! The animated yard. Vishnu's cut-out characters, moved around on a canvas behind (and sometimes over) the words.
   BCStage.state(S, prev) on every update, BCStage.auc(a) on every bid. Everything else happens by itself. */
window.BCStage = (() => {
  const W0 = 1920; let H = 1080; const INK = '#0c141c'; const CR = '#F6E6C2'; const HZ = '#F5C518'; const RED = '#D8232A'; const GRN = '#23B26D'; const ICE = '#8FD8FF'; const GREY = '#8C96A8';
  const ART = '/assets/bc/art/'; const CARDCOL = { blue: '#3E8EDE', yellow: HZ, red: '#E5383F', lock: GREY };
  let cv; let g; let tcv; let tg; let R = 1; let S = null; let A = null; let running = false; let T = 0; let hostSay = () => false; let sidSay = () => false;
  const E = {}; const now = () => performance.now() / 1000; // E: when each thing last happened, in seconds
  const ago = (k) => (E[k] == null ? 999 : T - E[k]);
  // ---------------------------------------------------------------- pictures
  const I = {};
  function load(k, src) { if (I[k]) return I[k]; const m = new Image(); m.decoding = 'async'; m.onload = () => { m.ok = true; }; m.src = src || `${ART}${k}.webp?v=2`; I[k] = m; return m; }
  const NEED = ['grit', 'b-booth', 'p-torch', 'p-wallet', 'p-keys', 'p-paddle', 'p-tag', 'p-ice', 'p-note', 'p-coins', 'p-specs', 'auc-left', 'auc-right', 'auc-raise', 'auc-slam', 'auc-sweat', 'auc-wow', 'sid-coat', 'sid-shout', 'sid-sack', 'sid-point', 'sid-shock', 'sid-cash', 'gho-bid', 'gho-fly', 'gho-laugh'];
  const LATER = ['b-junk', 'b-loot', 'b-van', 'rac-run', 'rac-pull', 'rac-dizzy', 'tax-read', 'tax-lift', 'tax-slam', 'doll-float', 'doll-sit', 'doll-grin', 'app-look', 'app-joy', 'app-yuck', 'mys-bid', 'mys-caught', 'mys-run', 'crew-sofa', 'crew-stand', 'tip-whisper', 'hand-watch', 'p-lock', 'p-unlock', 'p-gavel', 'p-stamp', 'p-sack', 'p-box', 'p-cash'];
  const ITEM = { torch: 'p-torch', wallet: 'p-wallet', van: 'p-keys' }; const THINGS = ['torch', 'wallet', 'van'];
  const face = (p) => load(`c${String(p.bust).padStart(2, '0')}`);
  // ---------------------------------------------------------------- maths
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)); const seg = (t, a, b) => cl((t - a) / (b - a)); const mix = (a, b, k) => a + (b - a) * k;
  const eo = (k) => 1 - Math.pow(1 - k, 3); const ei = (k) => k * k * k; const back = (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const hop = (t, a, d, h) => (t < a || t > a + d ? 0 : Math.sin((Math.PI * (t - a)) / d) * h); const shk = (t, a, d, m) => (t < a || t > a + d ? 0 : Math.sin(t * 95) * m * (1 - (t - a) / d));
  const num = (n) => Math.round(n).toLocaleString('en-US'); const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
  // ---------------------------------------------------------------- sprites: anything with dots or thick outlines is drawn once and kept
  const SP = new Map();
  function sprite(key, w, h, draw) {
    const k = `${key}@${R}${I.grit?.ok ? 'g' : ''}`; let s = SP.get(k); if (s) { s.used = T; return s; }
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * R)); c.height = Math.max(1, Math.ceil(h * R)); const x = c.getContext('2d'); x.scale(R, R); draw(x, w, h);
    s = { c, w, h, used: T }; SP.set(k, s);
    if (SP.size > 260) for (const [q, v] of SP) if (T - v.used > 25) SP.delete(q);
    return s;
  }
  function dots(x, x0, y0, w, h, c, p, r) { x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip(); x.fillStyle = c; x.beginPath(); for (let j = 0, y = y0; y < y0 + h + p; y += p / 2, j++) for (let a = x0 + ((j % 2) * p) / 2; a < x0 + w + p; a += p) { const k = typeof r === 'function' ? r((a - x0) / w, (y - y0) / h) : r; if (k > 0.25) { x.moveTo(a + k, y); x.arc(a, y, k, 0, 7); } } x.fill(); x.restore(); }
  const font = (sz, f) => `${f === 'Bar' ? '800 ' : ''}${sz}px ${f === 'Bar' ? "'Barlow Semi Condensed'" : "'Ultra'"}, sans-serif`;
  function fit(x, s, sz, max, f) { x.font = font(sz, f); const w = x.measureText(s).width; return w > max ? Math.max(9, (sz * max) / w) : sz; }
  function text(x, s, px, py, sz, fill = CR, o = {}) { x.save(); x.translate(px, py); if (o.r) x.rotate(o.r); if (o.s) x.scale(o.s, o.s); if (o.max) sz = fit(x, s, sz, o.max, o.f); x.font = font(sz, o.f); x.textAlign = o.al || 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (o.sh) { x.fillStyle = o.sh; x.fillText(s, sz * 0.055, sz * 0.045); } if (o.st !== 0) { x.strokeStyle = o.stc || INK; x.lineWidth = o.st || sz * 0.22; x.strokeText(s, 0, 0); } x.fillStyle = fill; x.fillText(s, 0, 0); x.restore(); }
  const M = document.createElement('canvas').getContext('2d'); const measure = (s, sz, f) => { M.font = font(sz, f); return M.measureText(s).width; };
  function plankPath(x, w, h) { const e = (a, b) => Math.sin(a * 12.9 + b * 7.1) * 2.6; x.beginPath(); const N = Math.max(4, Math.round(w / 42)); for (let i = 0; i <= N; i++) x.lineTo(-w / 2 + (w * i) / N, -h / 2 + e(i, 1)); for (let i = 0; i <= 5; i++) x.lineTo(w / 2 + e(i, 2), -h / 2 + (h * i) / 5); for (let i = N; i >= 0; i--) x.lineTo(-w / 2 + (w * i) / N, h / 2 + e(i, 3)); for (let i = 5; i >= 0; i--) x.lineTo(-w / 2 + e(i, 4), -h / 2 + (h * i) / 5); x.closePath(); }
  // rust and scratches in the paint itself. They fade out towards the middle, so the words on top stay clean
  function worn(x, x0, y0, w, h, seed = 0, a = 1, clear = 1) {
    const m = I.grit; if (!m?.ok || w < 4 || h < 4) return; const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); const z = c.getContext('2d'); const ox = (seed * 173) % 500; const oy = (seed * 97) % 200;
    for (let i = -ox; i < w; i += m.width) for (let j = -oy; j < h; j += m.height) z.drawImage(m, i, j);
    if (clear) { z.globalCompositeOperation = 'destination-out'; z.translate(w / 2, h / 2); z.scale(w / 2, h / 2); const r = z.createRadialGradient(0, 0, 0.35, 0, 0, 1.12); r.addColorStop(0, 'rgba(0,0,0,.92)'); r.addColorStop(0.5, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); z.fillStyle = r; z.fillRect(-1, -1, 2, 2); }
    x.save(); x.globalAlpha *= a; x.drawImage(c, x0, y0); x.restore();
  }
  // a painted plank with words on it
  function plate(s, sz, fill, col = INK, o = {}) {
    const f = o.f; const max = o.max || 1700; const tw = Math.min(max, measure(s, sz, f)); const w = Math.max(o.w || 0, tw + sz * (o.pad ?? 1.1)); const h = sz * (o.h || 1.55); const m = 26;
    return sprite(`pl|${s}|${sz}|${fill}|${col}|${f}|${w | 0}|${o.sh || ''}`, w + m * 2, h + m * 2, (x) => {
      x.translate(w / 2 + m, h / 2 + m); plankPath(x, w, h); x.save(); x.translate(8, 10); x.fillStyle = 'rgba(6,10,15,.55)'; x.fill(); x.restore(); x.fillStyle = fill; x.fill(); x.strokeStyle = INK; x.lineWidth = cl(sz * 0.12, 4, 9); x.stroke();
      x.save(); x.clip(); dots(x, -w / 2, -h / 2, w, h, 'rgba(12,20,28,.26)', 9, (u, v) => Math.max(0, (v - 0.45) * 4.6)); worn(x, -w / 2, -h / 2, w, h, s.length + (sz | 0)); if (h > 60) { x.fillStyle = INK; for (const a of [-1, 1]) for (const b of [-1, 1]) { x.beginPath(); x.arc(a * (w / 2 - 17), b * (h / 2 - 15), 4.5, 0, 7); x.fill(); } } x.restore();
      text(x, s, 0, sz * 0.03, sz, col, { f, st: 0, max: tw + 1, sh: o.sh });
    });
  }
  function burstOf(s, sz, fill, col = INK, o = {}) {
    const tw = Math.min(o.max || 900, measure(s, sz)); const r = Math.max(tw * 0.5, sz * 1.05); const w = r * 3.3; const h = r * 2.1;
    return sprite(`bu|${s}|${sz}|${fill}|${col}`, w, h, (x) => {
      x.translate(w / 2, h / 2); x.beginPath(); const n = 17; for (let i = 0; i < n * 2; i++) { const a = (Math.PI * i) / n; const q = i % 2 ? r * 0.72 : r * (1 + 0.13 * Math.sin(i * 5.3)); x.lineTo(Math.cos(a) * q * 1.4, Math.sin(a) * q * 0.82); } x.closePath();
      x.save(); x.translate(11, 13); x.fillStyle = 'rgba(6,10,15,.55)'; x.fill(); x.restore(); x.fillStyle = fill; x.fill(); x.strokeStyle = INK; x.lineWidth = 10; x.lineJoin = 'round'; x.stroke(); x.save(); x.clip(); dots(x, -w / 2, -h / 2, w, h, 'rgba(12,20,28,.22)', 11, (u, v) => Math.max(0, (v - 0.42) * 6)); x.restore();
      text(x, s, 0, 0, sz, col, col === INK ? { st: 0, sh: RED, max: o.max } : { max: o.max });
    });
  }
  function stamp(c, s, x, y, o = {}) { const k = o.s ?? 1; if (k <= 0.01) return; c.save(); c.translate(x, y); if (o.r) c.rotate(o.r); c.scale(k * (o.sx || 1), k * (o.sy || 1)); if (o.a != null) c.globalAlpha = o.a; c.drawImage(s.c, -s.w * (o.ax ?? 0.5), -s.h * (o.ay ?? 0.5), s.w, s.h); c.restore(); }
  // a picture, held at the bottom middle unless told otherwise
  function pic(c, k, x, y, h, o = {}) { const m = I[k]; if (!m || !m.ok) return; const w = (m.width * h) / m.height; c.save(); c.translate(x, y); if (o.r) c.rotate(o.r); c.scale((o.sx || 1) * (o.f ? -1 : 1), o.sy || 1); if (o.a != null) c.globalAlpha = o.a; c.drawImage(m, -w * (o.ax ?? 0.5), -h * (o.ay ?? 1), w, h); c.restore(); }
  function puff(c, x, y, k, s = 1, seed = 0) { if (k <= 0 || k >= 1) return; const C = []; for (let i = 0; i < 13; i++) { const a = Math.PI + (i / 12) * Math.PI; const d = eo(k) * 165 * s * (0.6 + 0.4 * Math.abs(Math.sin(i * 9 + seed))); C.push([x + Math.cos(a) * d * 1.7, y + Math.sin(a) * d * 0.42 - 6, Math.max(0, (34 + 16 * Math.sin(i * 5 + seed)) * s * Math.pow(1 - k, 0.7))]); } c.fillStyle = INK; for (const q of C) { c.beginPath(); c.arc(q[0], q[1], q[2] + 5 * s, 0, 7); c.fill(); } c.fillStyle = CR; for (const q of C) { c.beginPath(); c.arc(q[0], q[1], q[2], 0, 7); c.fill(); } }
  const dropS = (col) => sprite(`drop${col}`, 40, 44, (x) => { x.translate(20, 26); x.beginPath(); x.moveTo(0, -20); x.quadraticCurveTo(17, 5, 0, 14); x.quadraticCurveTo(-17, 5, 0, -20); x.fillStyle = col; x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke(); });
  const drop = (c, x, y, s) => stamp(c, dropS('#BFE4F5'), x, y, { s: s * 0.8 });
  const cardBack = (col) => sprite(`cb${col}`, 86, 118, (x) => { x.fillStyle = INK; x.beginPath(); x.roundRect(0, 0, 86, 118, 12); x.fill(); x.fillStyle = CR; x.beginPath(); x.roundRect(5, 5, 76, 108, 9); x.fill(); x.fillStyle = col; x.fillRect(12, 12, 62, 94); dots(x, 12, 12, 62, 94, 'rgba(12,20,28,.5)', 9, 2.4); text(x, 'B!', 43, 60, 34, CR); });

  // ---------------------------------------------------------------- the row of bidders
  let row = { k: 1, show: 1 }; let ROOF = 482; let U = 1; // U shrinks things on the roof when the screen is short
  const YARD = ['INTRO', 'LOCKER', 'PEEK', 'AUCTION', 'TAKE', 'BET', 'RESULT']; const SMALL = ['LOBBY', 'REVEAL', 'AFTER', 'BACKROOM'];
  const yard = () => S && YARD.includes(S.phase); const pl = () => S.players; const idx = (id) => S.players.findIndex((p) => p.id === id); const P = (id) => S.players.find((p) => p.id === id);
  function geo() {
    const n = Math.max(1, S.players.length); const gap = 14; const bw = Math.min(300, (W0 - 124 - (n - 1) * gap) / n); const kk = bw / 296; const k = row.k; const w = bw * mix(0.8, 1, (k - 0.6) / 0.4); const h = 252 * Math.max(kk, 0.86) * k; const by = H - h + (1 - row.show) * 700 - 30;
    return { n, w, h, by, ch: 356 * Math.min(1, kk * 1.12) * k, x: (i) => W0 / 2 + (i - (n - 1) / 2) * (w + gap * mix(0.8, 1, (k - 0.6) / 0.4)), kk, k };
  }
  function boothS(p, G, dark, small, win) {
    const own = p.own || {}; const w = Math.round(G.w); const h = Math.round(G.h);
    return sprite(`bo|${S.phase === 'LOBBY' ? 1 : 0}|${p.id}|${p.name}|${p.color}|${p.cash}|${p.debt}|${THINGS.map((k) => (own[k] ? 1 : 0)).join('')}|${dark ? 1 : 0}|${small ? 1 : 0}|${win ? 1 : 0}|${w}|${h}|${I['b-booth']?.ok ? 1 : 0}|${ITEM && I['p-keys']?.ok ? 1 : 0}`, w + 8, h + 8, (x) => {
      const m = I['b-booth']; if (m?.ok) x.drawImage(m, 0, 0, w + 8, h * 1.13); else { x.fillStyle = HZ; x.fillRect(0, 0, w + 8, h); }
      const px = (w + 8) * 0.16; const py = h * 0.216; const pw = (w + 8) * 0.671; const ph = h * 0.717; x.fillStyle = win ? '#FFD94A' : p.color; x.fillRect(px, py, pw, ph); { const z = x.createLinearGradient(0, py, 0, py + ph); z.addColorStop(0.3, 'rgba(12,20,28,0)'); z.addColorStop(1, 'rgba(12,20,28,.42)'); x.fillStyle = z; x.fillRect(px, py, pw, ph); } x.strokeStyle = INK; x.lineWidth = 5; x.strokeRect(px, py, pw, ph);
      const cx = px + pw / 2;
      if (!small) { const s = Math.min(pw / 3.45, h * 0.25); THINGS.forEach((k, i) => { const ix = cx + (i - 1) * s * 1.12; const iy = py + h * 0.155; const has = own[k]; x.save(); x.translate(ix, iy); x.rotate((i - 1) * 0.04); x.fillStyle = has ? CR : '#141c26'; x.fillRect(-s / 2, -s * 0.56, s, s * 1.12); x.lineWidth = 3.5; x.strokeStyle = has ? INK : GREY; if (!has) x.setLineDash([8, 6]); x.strokeRect(-s / 2, -s * 0.56, s, s * 1.12); x.setLineDash([]); if (has) { const im = I[ITEM[k]]; if (im?.ok) { const q = Math.min((s * 0.86) / im.width, (s * 0.9) / im.height); x.drawImage(im, (-im.width * q) / 2, (-im.height * q) / 2, im.width * q, im.height * q); } } else text(x, 'GONE', 0, 0, s * 0.34, '#FF6A5E', { f: 'Bar', st: 0, r: -0.3 }); x.restore(); }); }
      const ny = small ? py + ph * 0.32 : py + ph * 0.64; const cy = small ? py + ph * 0.72 : py + ph * 0.86;
      const lob = S.phase === 'LOBBY'; const owes = p.debt && !small;
      text(x, p.name.toUpperCase(), cx, lob ? py + ph * 0.5 : ny - (owes ? h * 0.03 : 0), small ? h * 0.24 : h * 0.128, '#fff', { max: pw * 0.92, st: 6 }); if (!lob) text(x, `${num(p.cash)}`, cx, cy - (owes ? h * 0.055 : 0), small ? h * 0.23 : h * 0.125, p.cash < 0 ? '#FFB3AB' : '#FFF3C4', { f: 'Bar', max: pw * 0.9, st: 5 });
      if (owes) { x.fillStyle = RED; x.fillRect(px + 3, py + ph * 0.885, pw - 6, ph * 0.105); text(x, `OWES SID ${num(p.debt)}`, cx, py + ph * 0.94, h * 0.072, '#fff', { f: 'Bar', max: pw * 0.88, st: 0 }); }
      if (dark) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(10,16,24,.55)'; x.fillRect(0, 0, w + 8, h + 8); }
    });
  }
  function faceS(p, h, dark) { const m = face(p); if (!m.ok) return null; const w = (m.width * h) / m.height; return sprite(`fa|${p.bust}|${Math.round(h)}|${dark ? 1 : 0}`, w, h, (x) => { x.drawImage(m, 0, 0, w, h); if (dark) { x.globalCompositeOperation = 'saturation'; x.fillStyle = '#777'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(14,20,30,.58)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0, w, h); } }); }

  const st = () => (S.phase === 'AUCTION' ? A?.stake || null : null);
  const isOut = (id) => { if (S.phase === 'AUCTION') { if (!A || !A.inn) return false; const k = st(); if (k) { if (k.auto?.[id] && T - (E.slam || 0) > 1.4) return true; if (k.pick && k.pick[id] !== 'in' && k.ask.includes(id)) return T - (E.show || 0) > 0.4 + k.ask.indexOf(id) * 0.55; } return !A.inn.includes(id); } if (S.phase === 'BACKROOM') return !(S.x.br?.invited || []).includes(id); return false; };
  const winners = () => { const lk = S.locker; if (S.phase === 'AUCTION') return A?.done && A.leader && A.leader !== 'phantom' ? A.team || [A.leader] : []; if (['TAKE', 'BET', 'REVEAL', 'AFTER', 'RESULT'].includes(S.phase) && lk?.owner) return lk.syn?.members || [lk.owner]; if (S.phase === 'BACKROOM' && S.x.br?.owner) return [S.x.br.owner]; return []; };
  function bidder(i, G) {
    const p = pl()[i]; const id = p.id; const x0 = G.x(i); const small = G.k < 0.8; const k = G.ch / 356; let x = x0; let y = 0; let r = 0; let sx = 1; let sy = 1;
    const out = isOut(id); const win = winners().includes(id); const off = !p.connected; const c = Math.sin(T * 3.1 + i * 1.7); sy = 1 + c * 0.012; sx = 1 - c * 0.008; r = Math.sin(T * 1.6 + i * 2) * 0.012;
    const b = ago(`bid:${id}`); y -= hop(b, 0, 0.34, 46 * k); if (b > 0.34 && b < 0.5) { sy *= 0.93; sx *= 1.05; }
    y -= hop(ago('slam'), 0.45 + 0.02, 0.42, 50 * k); r += shk(T, (E.slam ?? -9) + 0.45, 0.7, 0.05);
    y -= hop(ago(`hop:${id}`), 0, 0.42, 52 * k); r += shk(T, E[`shake:${id}`] ?? -9, 0.7, 0.07);
    const s = st(); if (s && s.step === 'ask' && s.ask.includes(id) && !s.done.includes(id)) { x += Math.sin(T * 46 + i) * 2.4 * k; r += Math.sin(T * 38 + i) * 0.008; }
    if (out) { const q = eo(seg(ago(`out:${id}`), 0, 0.35)); y += 42 * k * (E[`out:${id}`] == null ? 1 : q); r -= 0.05; } else if (E[`out:${id}`] != null) E[`out:${id}`] = null;
    if (out && E[`out:${id}`] == null) E[`out:${id}`] = T;
    const party = win && ((S.phase === 'AUCTION' && A?.done && !A.alone) || S.phase === 'TAKE' || ago('boom') < 4 || (S.phase === 'RESULT' && (S.locker?.result?.profit || 0) > 0)); if (party) { y -= Math.abs(Math.sin(T * 7.2 + i)) * 40 * k; r += Math.sin(T * 7.2) * 0.04; }
    const sad = ago(`lost:${id}`); if (sad < 6) { y += 16 * k; r += i % 2 ? 0.05 : -0.05; if (sad < 1.4) x += Math.sin(T * 60) * 4 * k * (1 - sad / 1.4); }
    if ((ago('bust') < 6 || (S.phase === 'RESULT' && (S.locker?.result?.profit || 0) < 0)) && win) { y += 26 * k; r += 0.07; }
    const fr = S.phase === 'AUCTION' && A?.frozen?.[id] && A.at + A.frozen[id] > performance.now() && !A.done && !(st() && T - E.slam > 0.45);
    if (fr) { sx = 1; sy = 1; r = 0; x = x0; }
    const cb = G.by + 58 * k;
    // the paddle comes up from behind the booth
    if (b < 0.95 && S.phase === 'AUCTION') { const q = back(seg(b, 0, 0.18)) * (1 - ei(seg(b, 0.62, 0.92))); const side = i >= G.n - 1 || i % 3 === 1 ? -1 : 1; const px = x0 + side * G.w * 0.39; const py = cb - q * 352 * k; pic(g, 'p-paddle', px, py, 172 * k, { ay: 0.4, r: 0.16 * side + Math.sin(T * 20) * 0.03 }); if (q > 0.2) text(g, String(((hash(id) % 89) + 10)), px, py - 10 * k, 58 * k, INK, { st: 0, r: 0.12 * side }); }
    // torches while peeking
    if (S.phase === 'PEEK' && !p.ready && p.own?.torch !== false && !off) { const q = back(seg(ago('phase'), 0.2 + i * 0.05, 0.5 + i * 0.05)); const tx = x0 + G.w * 0.4; const ty = cb - q * 250 * k; const a = -0.9 + Math.sin(T * 1.8 + i * 2.1) * 0.28; g.save(); g.translate(tx, ty); g.rotate(a); g.globalAlpha = 0.34 + 0.05 * Math.sin(T * 9 + i); const b2 = sprite('beam', 460, 260, (z) => { z.beginPath(); z.moveTo(0, 118); z.lineTo(460, 0); z.lineTo(460, 260); z.lineTo(0, 142); z.closePath(); z.clip(); z.fillStyle = 'rgba(245,230,170,.55)'; z.fillRect(0, 0, 460, 260); dots(z, 0, 0, 460, 260, '#FFF3C4', 13, (u) => 6.6 - u * 5); }); g.drawImage(b2.c, 26 * k, -130 * k, 460 * k, 260 * k); g.restore(); pic(g, 'p-torch', tx, ty, 74 * k, { ay: 0.5, r: a }); }
    const lead = S.phase === 'AUCTION' && A && !A.done && !out && (A.leader === id || (A.team || []).includes(id)); if (lead) { const h = sprite('halo', 420, 420, (z) => { z.translate(210, 210); z.beginPath(); for (let i = 0; i < 32; i++) { const t = (Math.PI * i) / 16; const q = i % 2 ? 128 : 205; z.lineTo(Math.cos(t) * q, Math.sin(t) * q); } z.closePath(); z.fillStyle = HZ; z.fill(); z.lineWidth = 8; z.strokeStyle = INK; z.stroke(); }); stamp(g, h, x0, cb - 190 * k, { s: k * (G.kk < 0.8 ? 0.8 : 0.98), r: 0.1 }); }
    const f = faceS(p, Math.round(G.ch), out || off); if (f) stamp(g, f, x, cb + y, { ay: 1, r, sx: sx * (lead ? 1.07 : 1), sy: sy * (lead ? 1.07 : 1) });
    if (!small && !out && s && (s.step === 'ask' || s.step === 'slam') && T - E.slam > 1.2) for (let j = 0; j < 3; j++) { const q = (T * 1.25 + j * 0.37 + i * 0.21) % 1; drop(g, x + (j - 1) * 80 * k + (j - 1) * q * 46 * k, cb - 300 * k - Math.sin(q * 3) * 40 * k + q * 50 * k, (1 - q) * 1.1 * k); }
    if (sad > 0.05 && sad < 6 && !small) for (const z of [-1, 1]) for (let j = 0; j < 4; j++) { const q = (T * 1.7 + j * 0.25) % 1; drop(g, x + z * (34 + q * 110) * k, cb - 190 * k - Math.sin(q * 3.1) * 60 * k + q * 70 * k, (1 - q * 0.6) * 1.25 * k); }
    // X-ray specs drop on, a whisper in the ear, an ice block
    const xr = ago(`xray:${id}`); if (xr < 3) { const q = back(seg(xr, 0, 0.3)); pic(g, 'p-specs', x, cb - 214 * k - (1 - q) * 300 * k + y, 120 * k, { ay: 0.5, r: Math.sin(T * 14) * 0.05 * (1 - seg(xr, 0.4, 1)), s: 1, a: 1 - seg(xr, 2.6, 3) }); }
    if (fr) { const q = seg(ago(`ice:${id}`), 0, 0.22); const iy = cb + 6 - (1 - ei(q)) * 700; g.save(); g.globalAlpha = 0.66; const m = I['p-ice']; if (m?.ok) g.drawImage(m, x0 - G.w * 0.58, iy - G.ch * 0.98, G.w * 1.16, G.ch * 1.02); g.restore(); const left = Math.ceil((A.at + A.frozen[id] - performance.now()) / 1000); text(g, String(left), x0, iy - G.ch * 0.5, 96 * k, '#fff'); puff(g, x0, G.by, seg(ago(`ice:${id}`), 0.2, 0.7), 0.7 * k, i); }
  }
  const sad2 = 0;
  function booth(i, G) {
    const p = pl()[i]; const x = G.x(i); const y = G.by - shk(T, (E.slam ?? -9) + 0.45, 0.6, 7); const small = G.k < 0.8; const out = isOut(p.id); const win = winners().includes(p.id);
    const s = boothS(p, G, out || !p.connected, small, win); stamp(g, s, x, y, { ay: 0 });
    if (!small && p.cards) { const q = 0.4 * Math.max(0.7, G.kk); for (let j = 0; j < Math.min(3, p.cards); j++) stamp(g, cardBack('#3a4656'), x - G.w * 0.4 + j * 15 * G.kk, y + 14 * G.kk, { s: q, r: -0.2 + j * 0.17, ay: 0.85 }); }
    const k = st(); const tab = (A?.table?.[p.id] || []); if (S.phase === 'AUCTION' && !small) {
      // whatever is on the table sits up on the counter
      const up = [...tab]; if (k && T - E.slam > 1.3 && !out && k.give?.[p.id] && !tab.includes(k.give[p.id])) up.push(k.give[p.id]);
      up.forEach((it, j) => { const live = k && it === k.give?.[p.id]; const q = live ? back(seg(T - E.slam, 1.3 + i * 0.05, 1.65 + i * 0.05)) : 1; const sz = 74 * G.kk; pic(g, ITEM[it], x + (j - (up.length - 1) / 2) * sz * 1.05, y + 10 * G.kk - (live ? 6 + Math.sin(T * 8 + i) * 4 : 0), sz * q * (it === 'torch' ? 0.8 : 0.95), { ay: 0.72, r: live ? Math.sin(T * 9 + i) * 0.1 : (j - 1) * 0.08 }); });
    }
  }
  function tags(i, G) {
    const p = pl()[i]; const id = p.id; const x = G.x(i); const ph = S.phase; const small = G.k < 0.8; const y = G.by - (small ? G.ch * 0.92 : 330 * (G.ch / 356)); const sz = small ? 22 : Math.max(26, 38 * G.kk); const tilt = (i % 2 ? 0.05 : -0.05);
    const tag = (t, fill, col, a = 9, z = sz) => { const q = back(seg(a, 0, 0.2)); stamp(g, plate(t, z, fill, col, { max: G.w * 0.98, pad: 0.9 }), x, y + (small ? 6 : 0), { s: q, r: tilt }); };
    if (!p.connected) return tag('AWAY', GREY, INK);
    const teamed = ['PEEK', 'AUCTION'].includes(ph) && (S.locker?.synds || []).some((z) => z.members.includes(id));
    if (ph === 'PEEK') { if (teamed) tag('TEAMED UP', '#B79BFF', INK, 9, sz * 0.8); else if (p.ready) tag('SEEN IT', GRN, INK); else if (p.own?.torch === false) tag('IN THE DARK', '#141c26', '#FF9C92', 9, sz * 0.8); return 0; }
    if (ph === 'AUCTION') {
      const k = st(); const fr = A?.frozen?.[id] && A.at + A.frozen[id] > performance.now() && !A.done && !(st() && T - E.slam > 0.45); if (fr) return tag('FROZEN', ICE, INK);
      if (k && T - E.slam > 1.3) {
        if (k.stuck.includes(id)) return tag(k.step === 'alone' ? 'ALL ALONE!' : 'STUCK IN!', RED, CR, T - E.slam - 1.3, sz * 0.86);
        if (k.auto?.[id]) return tag(k.auto[id] === 'gone' ? 'NOTHING LEFT' : 'NO MONEY', GREY, INK, T - E.slam - 1.3, sz * 0.8);
        if (k.ask.includes(id)) { if (k.pick) { const a = T - (E.show || T) - 0.4 - k.ask.indexOf(id) * 0.55; if (a > 0) return tag(k.pick[id] === 'in' ? 'IN' : 'OUT', k.pick[id] === 'in' ? GRN : GREY, INK, a, sz * 1.15); return tag('...', CR, INK); } if (k.step === 'ask') return tag(k.done.includes(id) ? 'DECIDED' : 'IN OR OUT?', k.done.includes(id) ? CR : HZ, INK, 9, sz * 0.72); return 0; }
      }
      if (isOut(id)) return tag('OUT', GREY, INK); if (teamed && !A?.done && !(A?.team || []).includes(id) && ago(`bid:${id}`) > 1.05) return tag('TEAM', '#B79BFF', INK, 9, sz * 0.8);
      const b = ago(`bid:${id}`); if (b < 1.05 && E[`inc:${id}`]) text(g, `+${num(E[`inc:${id}`])}`, x, y - 44 - eo(b) * 50, 48 * Math.max(0.75, G.kk) * (b < 0.15 ? back(b / 0.15) : 1), HZ, { r: -0.06 });
      if (A && (A.leader === id || (A.team || []).includes(id)) && !A.done) tag('WINNING', HZ, INK, b - 0.05, sz * 1.12);
      return 0;
    }
    if (ph === 'BET' && S.step === 'bet') { if (winners().includes(id)) return tag(S.locker.stolen ? 'STOLE IT!' : 'BOUGHT IT', RED, CR, 9, sz * 0.9); if (p.bet) tag((S.locker.betBy || []).includes(id) ? 'BET IN' : 'NO BET', (S.locker.betBy || []).includes(id) ? GRN : GREY, INK, 9, sz * 0.86); }
    if (ph === 'RESULT') { const net = (z) => z.cash - (z.debt || 0); const n = 1 + pl().filter((z) => net(z) > net(p)).length; const w = ['1ST', '2ND', '3RD'][n - 1] || `${n}TH`; tag(w, n === 1 ? HZ : n === 2 ? CR : n === 3 ? '#E0935A' : GREY, INK, ago('phase') - 0.7 - (G.n - n) * 0.22, sz * (n === 1 ? 1.45 : 1.05)); }
    if (ph === 'BACKROOM' && isOut(id)) tag('NOT INVITED', GREY, INK, 9, 18);
    if ((ph === 'REVEAL' || ph === 'AFTER') && winners().includes(id)) tag('OWNER', RED, CR, 9, 22);
    return 0;
  }

  // ---------------------------------------------------------------- backgrounds
  const BG = { yard: 'bc-yard3', inside: 'bc-unit', lane: 'bc-backroom2', repo: 'bc-repo2', caught: 'bc-caught2', end: 'bc-finale' }; const bgOf = () => (['REVEAL', 'AFTER'].includes(S.phase) || (S.phase === 'FINALE' && S.x.step !== 'repo') ? 'inside' : S.phase === 'BACKROOM' || (S.phase === 'FINALE' && S.x.step === 'repo' && !S.x.repo) ? 'lane' : S.phase === 'FINALE' && S.x.step === 'repo' ? 'repo' : 'yard');
  // while people bid, the yard goes dark, grey and out of focus, so only the price and the players stand out
  const QUIET = ['AUCTION', 'TAKE', 'BET']; const calm = () => (S.phase === 'AUCTION' ? eo(seg(ago('phase'), 0, 0.7)) : QUIET.includes(S.phase) ? 1 : 0);
  function backdrop(kind, clipRoof) {
    const m = I[BG[kind]]; if (!m || !m.ok) { if (!clipRoof) { g.fillStyle = '#101820'; g.fillRect(-60, -60, W0 + 120, H + 120); } return; }
    if (kind === 'yard') { const s = 1.28; const iw = 1672 * s; g.save(); if (clipRoof) { g.beginPath(); g.rect(-200, ROOF - 4, W0 + 400, H + 200); g.clip(); } else { g.fillStyle = '#0E161D'; g.fillRect(-60, -60, W0 + 120, H + 120); } const top = ROOF - 470 * s - 4; const end = top + 941 * s; const quiet = I['bc-yard3-calm']; const ca = quiet?.ok ? calm() : 0; const lay = (z) => { g.drawImage(z, -24, top, iw, 941 * s); if (end < H + 10) g.drawImage(z, 0, z.height * 0.957, z.width, z.height * 0.043, -24, end - 2, iw, H - end + 90); };
      if (ca < 1) lay(m); if (ca > 0) { g.globalAlpha = ca; lay(quiet); g.globalAlpha = 1; } g.restore(); return; }
    const sc = Math.max(W0 / m.width, H / m.height) * 1.02; g.drawImage(m, (W0 - m.width * sc) / 2, (H - m.height * sc) * (kind === 'inside' ? 0.35 : kind === 'yard' ? 0.6 : 0.5), m.width * sc, m.height * sc);
  }
  const dimAll = (a) => { if (a > 0.01) { g.fillStyle = `rgba(6,10,16,${a})`; g.fillRect(-120, -120, W0 + 240, H + 240); } };

  // ---------------------------------------------------------------- people on the roof
  function auctioneer() {
    const ph = S.phase; let k = 'auc-left'; let y = 0; let r = 0; const x = W0 * (ph === 'AUCTION' ? 0.655 : ['INTRO', 'LOCKER', 'PEEK'].includes(ph) ? 0.57 : 0.455); const talk = hostSay() ? Math.abs(Math.sin(T * 13)) * 9 : 0; const a = ago('phase'); let h = 338; const rise = (d = 0) => (1 - back(seg(a, d, d + 0.35))) * 420;
    if (ph === 'INTRO') { k = Math.floor(T / 1.6) % 2 ? 'auc-right' : 'auc-left'; y = rise(0.5); } else if (ph === 'LOCKER') { if (S.step === 'deal') return; k = 'auc-left'; y = E.prevYard ? 0 : rise(0.1); } else if (ph === 'PEEK') { k = Math.floor(T / 3) % 2 ? 'auc-right' : 'auc-left'; }
    else if (ph === 'AUCTION') {
      const s = st(); if (s) { const q = T - E.slam; k = 'auc-wow'; y = eo(seg(q, 0.75, 1.15)) * 420 - hop(q, 0.45, 0.3, 30); } else if (A?.done && A.leader) { const q = ago('sold'); if (A.alone || q > 0.05) { k = 'auc-slam'; y = hop(q, 0, 0.2, -14); } if (q > 1.4) k = 'auc-sweat'; } else { const li = A?.leader ? idx(A.leader) : -1; const G = geo(); k = li < 0 ? 'auc-right' : G.x(li) < x ? 'auc-left' : 'auc-right'; y = (1 - back(seg(ago('resume'), 0, 0.35))) * 420 - hop(ago('anybid'), 0, 0.28, 28); if (A?.calls === 2) { k = 'auc-raise'; r = Math.sin(T * 30) * 0.012; } else if (A && A.price >= 50000) k = ago('anybid') > 1.2 ? 'auc-sweat' : k; }
    } else if (ph === 'RESULT') { const v = S.locker?.result?.profit; y = rise(0.2); k = !S.locker?.result?.owner ? 'auc-left' : v > 0 ? 'auc-wow' : 'auc-sweat'; } else if (ph === 'TAKE') k = 'auc-sweat'; else if (ph === 'BET') { if (S.step === 'none') k = 'auc-sweat'; else return; } else return;
    if (k === 'auc-raise') h = 392; if (y < 400) pic(g, k, x, ROOF + 40 * U + y * U - talk, h * U, { r, ax: k === 'auc-left' ? 0.62 : k === 'auc-right' ? 0.38 : 0.5 });
  }
  const SX = () => 0.8;
  function sidRoof() {
    const ph = S.phase; const x = W0 * SX(); const h = 430 * U; const base = ROOF + 10; const s = st(); const talk = sidSay() ? Math.abs(Math.sin(T * 11)) * 8 : 0;
    const shadow = () => { g.fillStyle = 'rgba(8,12,18,.6)'; g.beginPath(); g.ellipse(x, ROOF + 2, 150 * U, 12, 0, 0, 7); g.fill(); };
    if (ph === 'LOCKER' && S.step === 'deal') { const a = ago('deal'); shadow(); pic(g, a < 2.4 ? 'sid-cash' : 'sid-point', W0 * 0.5, base - hop(a, 0, 0.3, 40) - Math.abs(Math.sin(a * 9)) * (a < 2.2 ? 12 : 0), h, { r: a < 2.2 ? Math.sin(a * 10) * 0.05 : 0 }); return; }
    if (ph === 'RESULT' && S.x.shopOpen) { shadow(); pic(g, 'sid-coat', x, base - hop(ago('phase'), 1, 0.3, 40), h, { r: Math.sin(T * 3) * 0.014 }); return; }
    if (ph !== 'AUCTION') return;
    if (s) {
      const q = T - E.slam; let k = 'sid-shout'; let y = 0; let sx = 1; let sy = 1; let r = 0;
      if (q < 0.45) y = -mix(H, 0, ei(seg(q, 0, 0.45))); else { const z = q - 0.45; if (z < 0.5) { const e = Math.exp(-z * 9) * Math.cos(z * 26); sy = 1 - 0.24 * e; sx = 1 + 0.2 * e; } if (s.step === 'ask' || s.step === 'show') { k = 'sid-point'; r = Math.sin(T * 5) * 0.015; y = -hop(ago('ask'), 0, 0.25, 24); } if (s.step === 'alone') { k = 'sid-coat'; y = -Math.abs(Math.sin(T * 8)) * 20; } }
      shadow(); pic(g, k, x, base + y - talk, h, { sx, sy, r }); return;
    }
    if (!A || A.done) { if (A?.level > 0 && A.done) { shadow(); pic(g, 'sid-point', x, base - talk, h); } return; }
    if (A.level > 0) { shadow(); pic(g, 'sid-coat', x, base - hop(ago('anybid'), 0, 0.24, 16) - talk, h, { r: Math.sin(T * 4) * 0.01 }); return; }
    // before his first line, he slowly rises from behind the roof as the price gets close
    if (A.next) { const q = seg(A.price, A.next.at - 9000, A.next.at); if (q > 0) { g.save(); g.beginPath(); g.rect(0, -200, W0, ROOF + 196); g.clip(); pic(g, 'sid-point', x, base + h * (0.98 - 0.42 * eo(q)) + Math.sin(T * 2) * 4, h); g.restore(); } }
  }
  function ghostRoof() { if (S.phase !== 'AUCTION' || !A || A.leader !== 'phantom') return; const a = ago('ghost'); const x = W0 * (st() ? 0.53 : 0.74); const y = ROOF - 60 * U + Math.sin(T * 2.6) * 14; if (a < 0.7) { const q = eo(a / 0.7); pic(g, 'gho-fly', mix(-300, x, q), y - 40 - Math.sin(q * 3) * 120, 250 * U, { a: 0.95 }); } else pic(g, A.done ? 'gho-laugh' : 'gho-bid', x, y, 330 * U, { a: 0.95, r: Math.sin(T * 1.7) * 0.05 }); }

  // ---------------------------------------------------------------- signs and numbers over the yard
  // the auction board: 1. the price, 2. who is winning, 3. how long is left. Nothing else on it.
  const BW = 1080; const BH = 432;
  const boardS = () => sprite('board', BW + 40, BH + 40, (x) => {
    x.translate(BW / 2 + 20, BH / 2 + 20); plankPath(x, BW, BH); x.save(); x.translate(9, 11); x.fillStyle = 'rgba(4,7,11,.7)'; x.fill(); x.restore(); x.fillStyle = '#0d1319'; x.fill(); x.save(); x.clip(); worn(x, -BW / 2, -BH / 2, BW, BH, 3, 0.35);
    x.restore(); plankPath(x, BW, BH); x.strokeStyle = INK; x.lineWidth = 16; x.stroke(); x.strokeStyle = '#8a5a24'; x.lineWidth = 7; x.stroke(); x.fillStyle = '#c98b3c'; for (const a of [-1, 1]) for (const b of [-1, 1]) { x.beginPath(); x.arc(a * (BW / 2 - 24), b * (BH / 2 - 22), 7, 0, 7); x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke(); }
  });
  function leaderText() { const nm = (id) => (P(id)?.name || 'SOMEONE').toUpperCase(); if (!A.leader) return A.done ? 'NOBODY BID' : 'NO BIDS YET'; if (A.leader === 'phantom') return A.done ? 'A GHOST GOT IT' : 'A GHOST IS WINNING'; const t = A.team; const w = t ? t.map(nm).join(' + ') : nm(A.leader); return A.done ? (A.alone ? `${w} IS STUCK WITH IT` : `${w} ${t ? 'GET' : 'GETS'} IT`) : `${w} ${t ? 'ARE' : 'IS'} WINNING`; }
  function priceTag() {
    if (S.phase !== 'AUCTION' || !A) return; const s = st(); const q = s ? 1 - eo(seg(T - E.slam, 0.45, 0.7)) : eo(seg(ago('resume'), 0, 0.35)); if (q <= 0) return;
    const a = ago('anybid'); const v = Math.round(mix(E.oldPrice ?? A.price, A.price, eo(seg(a, 0, 0.2))) / 500) * 500; const near = A.next && !A.done && A.price >= A.next.at - 4000; const calls = A.done || !A.leader ? 0 : A.calls || 0;
    g.save(); g.translate(62 + (BW / 2) * U, 20 * U + (BH / 2) * U - (1 - q) * 560); g.scale(U, U); stamp(g, boardS(), 0, 0);
    const lab = A.done ? (A.leader ? 'FINAL PRICE' : 'NO SALE') : calls === 2 ? 'GOING TWICE!' : calls === 1 ? 'GOING ONCE!' : A.leader ? 'PRICE NOW' : 'STARTS AT'; const c = ago(`call${calls}`); const loud = calls;
    text(g, lab, 0, -170, loud ? 62 : 38, calls === 2 ? '#FF5A48' : loud ? HZ : CR, { st: 0, s: calls ? 1 + 0.35 * hop(c, 0, 0.25, 1) : 1, f: loud ? undefined : 'Bar' });
    const z = 1 + 0.07 * hop(a, 0, 0.28, 1); text(g, num(v), shk(T, T - a, 0.3, 7), -42, 212, a < 0.22 ? '#fff' : HZ, { max: BW - 110, st: 20, s: z, sh: 0 });
    // who is winning, in their own colour, with their face
    const L = A.leader && A.leader !== 'phantom' ? P(A.leader) : null; const pop = A.leader ? 1 + 0.04 * hop(a, 0.03, 0.3, 1) : 1; const col = L ? L.color : A.leader ? CR : '#39424f'; const W1 = BW - 90; g.save(); g.translate(0, 107); g.scale(pop, pop);
    g.fillStyle = INK; g.fillRect(-W1 / 2 - 6, -54, W1 + 12, 108); g.fillStyle = col; g.fillRect(-W1 / 2, -48, W1, 96); const fx = -W1 / 2 + 78; if (L) { const f = faceS(L, 150, false); if (f) { g.save(); g.beginPath(); g.rect(-W1 / 2, -100, 170, 148); g.clip(); stamp(g, f, fx, 62, { ay: 1 }); g.restore(); } } else if (A.leader) pic(g, 'gho-bid', fx, 62, 150);
    text(g, leaderText(), A.leader ? 72 : 0, 3, 74, A.leader ? INK : CR, { st: 0, max: W1 - (A.leader ? 210 : 60) }); g.restore();
    if (!A.done) { const left = cl((A.dl - (performance.now() - A.at)) / Math.max(1, A.win)); g.fillStyle = '#2a3441'; g.fillRect(-W1 / 2, 174, W1, 22); g.fillStyle = left < 0.4 ? RED : HZ; g.fillRect(-W1 / 2, 174, W1 * left, 22); }
    g.restore();
    if (A.next && !s && !A.done) { const pk = near ? 1 + Math.sin(T * 9) * 0.03 : 1; const b = plate(`        SID STOPS YOU AT ${num(A.next.at)}`, 32, near ? RED : CR, near ? CR : INK, { f: 'Bar', pad: 1.2 }); const y = ROOF - 34 * U + (1 - q) * 200; stamp(g, b, W0 * 0.8, y, { s: pk, r: -0.012 }); pic(g, ITEM[A.next.k], W0 * 0.8 - b.w / 2 + 68, y, 46 * pk, { ay: 0.5 }); }
  }
  const roofSign = (a, t1, t2, o = {}) => { const k = back(seg(a, o.d || 0, (o.d || 0) + 0.3)); const u = o.out != null ? ei(seg(a, o.out, o.out + 0.25)) : 0; const y = mix(-260, o.y ?? 150, k) * U - u * 560; const x = o.x ?? W0 * 0.3; const r = (o.r ?? -0.03) + Math.sin(a * 9) * 0.05 * Math.exp(-a * 2.6); const A1 = plate(t1, o.sz || 88, o.fill || HZ, o.col || INK, { sh: o.sh === undefined ? RED : o.sh, max: o.max || 1000 }); if (t2) { const q = back(seg(a, (o.d || 0) + 0.25, (o.d || 0) + 0.5)); const B = plate(t2, o.sz2 || 44, o.fill2 || CR, o.col2 || INK, { f: 'Bar', max: o.max || 1000 }); stamp(g, B, x, y + mix(20, (o.sz || 88) * 1.28 + (o.sz2 || 44) * 0.2, q) * U, { r: r * 0.4, s: U }); } g.strokeStyle = INK; g.lineWidth = 9; for (const s of [-0.36, 0.36]) { g.beginPath(); g.moveTo(x + s * A1.w * U, -20); g.lineTo(x + s * A1.w * U, y - 40 * U); g.stroke(); } stamp(g, A1, x, y, { r, s: U }); };
  const NAMES = { torch: 'FLASHLIGHTS', wallet: 'WALLETS', van: 'VAN KEYS' };
  function signs() {
    const ph = S.phase; const lk = S.locker; const a = ago('phase'); if (ph === 'BET' && lk?.caught && a < 2.6) return; const nm = (id) => (id === 'phantom' ? 'NOBODY' : (P(id)?.name || 'SOMEONE').toUpperCase());
    if (ph === 'INTRO') roofSign(a, 'BID-COIN!', `${num(S.rules.start)} EACH. ${S.rules.lockers} LOCKERS.`, { x: W0 * 0.24, sz: 96, y: 150, d: 0.2 });
    if (ph === 'LOCKER' && S.step !== 'deal' && lk) roofSign(a, `LOCKER ${String(lk.n).padStart(2, '0')}`, (lk.origin || '').toUpperCase(), { x: W0 * 0.24, sz: 96, max: 820, fill: lk.special === 'mega' ? '#FFD94A' : HZ });
    if (ph === 'LOCKER' && S.step === 'deal') { roofSign(ago('deal'), 'ONE CARD EACH', 'CHECK YOUR PHONE', { x: W0 * 0.24, sz: 74 }); }
    if (ph === 'PEEK' && lk?.vault) { roofSign(a, 'REAL OR FAKE?', `${lk.vault.length} TREASURES. YOU KNOW ONE SECRET.`, { x: W0 * 0.3, sz: 62, sz2: 32, y: 92 }); clock(W0 * 0.64, 92 * U, 420); return 0; }
    if (ph === 'PEEK' && lk) { const my = lk.special === 'mystery'; roofSign(a, my ? 'NO PEEKING!' : 'PEEK ON YOUR PHONE', my ? 'IT IS A PURE GAMBLE' : `${lk.count} THINGS INSIDE. EVERYONE SEES SOMETHING DIFFERENT.`, { x: W0 * 0.235, sz: my ? 84 : 62, sz2: 33, max: 860 }); clock(W0 * 0.235, 300 * U, 560); cardCall('BLUE CARDS NOW!', 'blue', a); }
    if (ph === 'AUCTION') {
      const s = st(); if (s) { const q = T - E.slam; if (q < 1.25) { stamp(g, burstOf('SLAM!', 100, RED, CR), W0 * 0.565, 165 * U, { s: back(seg(q, 0.45, 0.6)) * U, r: -0.1 }); } else if (s.step !== 'alone') roofSign(q - 1.2, 'SID WANTS MORE!', `PRICE: ${num(A.price)}. ${NAMES[s.k]} ON THE TABLE.`, { x: W0 * 0.31, sz: 88, sz2: 45 });
        if (s.step === 'ask' && s.until) { const left = Math.ceil((s.until - W.now()) / 1000); if (left > 0) { const f = 1 - (((s.until - W.now()) / 1000) % 1); stamp(g, burstOf(String(left), 104, RED, CR), W0 * 0.625, 330 * U, { s: (f < 0.2 ? back(f / 0.2) : 1) * U * 0.95, r: 0.08 }); } }
        if (s.step === 'alone') { const z = ago('alone'); stamp(g, burstOf(s.leader === 'phantom' ? 'EVERYONE RAN!' : 'LEFT ALONE!', 96, HZ, INK, { max: 760 }), W0 * 0.36, 215 * U, { s: back(seg(z, 0, 0.2)) * U, r: -0.05 }); } }
      else if (A && !A.done && A.n === 0 && ago('phase') < 3.4) cardCall('YELLOW CARDS NOW!', 'yellow', a);
      if (A?.done && A.leader) { const q = ago('sold'); stamp(g, burstOf('SOLD!', 104, RED, CR), 62 + (BW + 105) * U, 96 * U, { s: back(seg(q, 0.05, 0.22)) * U * 0.9, r: 0.1 }); }
    }
    if (ph === 'RESULT' && lk) {
      const r = lk.result || {}; const up = r.profit > 0; const who = r.syn ? r.syn.map(nm).join(' + ') : r.owner ? nm(r.owner) : null; const last = lk.n >= lk.total;
      roofSign(a, who ? `${who} ${up ? 'MADE' : 'LOST'} ${num(Math.abs(r.profit || 0))}` : r.caught ? `${nm(r.caught.id)} GOT CAUGHT` : r.phantom ? 'THE GHOST KEPT IT' : 'NOBODY BOUGHT IT', last ? 'THAT WAS THE LAST ONE' : `NEXT: LOCKER ${lk.n + 1} OF ${lk.total}`, { x: W0 * 0.26, sz: 70, max: 860, fill: who ? (up ? GRN : RED) : CR, col: who && !up ? CR : INK, sh: 0 });
      if (S.x.shopOpen) { stamp(g, plate("SID'S SHOP: BUY YOUR THINGS BACK ON YOUR PHONE", 34, HZ, INK, { f: 'Bar', max: 760 }), W0 * 0.73, ROOF - 44 * U, { s: back(seg(a, 1.1, 1.35)) * U, r: 0.015 }); }
    }
    if (ph === 'TAKE') roofSign(a, 'SID KEEPS THEM', 'BID HIGH, LOSE THINGS', { x: W0 * 0.24, sz: 74, sz2: 38 });
    if (ph === 'BET' && lk) {
      if (S.step === 'none') return roofSign(a, 'NO TAKERS', "LET'S SEE WHAT YOU MISSED", { x: W0 * 0.24, sz: 84, sz2: 38 });
      const own = lk.syn ? lk.syn.members.map(nm).join(' + ') : lk.owner ? nm(lk.owner) : null; roofSign(a, 'BOOM OR BUST?', own ? `${own} PAID ${num(lk.price)}${lk.delivery ? ' (NO VAN: +10%)' : ''}. BET ON YOUR PHONE.` : 'NOBODY GETS IT. BET ON YOUR PHONE.', { x: W0 * 0.33, sz: 92, sz2: 42, max: 1150 }); clock(W0 * 0.33, 322 * U, 620);
      if (lk.caught) { pic(g, 'mys-caught', W0 * 0.77, ROOF + 10 - hop(a, 0, 0.4, 60), 420 * U, { r: Math.sin(T * 20) * 0.01 }); stamp(g, burstOf('CAUGHT!', 70, RED, CR), W0 * 0.66, 110 * U, { s: back(seg(a, 0.2, 0.4)) * U, r: -0.1 }); } else if (!own) pic(g, 'gho-laugh', W0 * 0.77, ROOF - 30 + Math.sin(T * 3) * 14, 340 * U); else { cardCall('LAST CHANCE TO STEAL!', 'yellow', a); }
    }
    return 0;
  }
  function clock(x, y, w) { if (!S.endsAt) return; const tot = (E.total = E.endsAt === S.endsAt ? E.total : Math.max(1, S.endsAt - W.now())); E.endsAt = S.endsAt; const q = cl((S.endsAt - W.now()) / tot); g.fillStyle = INK; g.fillRect(x - w / 2 - 5, y - 5, w + 10, 28); g.fillStyle = '#2a3441'; g.fillRect(x - w / 2, y, w, 18); g.fillStyle = q < 0.25 ? RED : HZ; g.fillRect(x - w / 2, y, w * q, 18); }
  // "YELLOW CARDS NOW!": three cards of that colour jump up and wobble
  function cardCall(t, col, a) { const q = back(seg(a, 0.6, 0.85)); if (q <= 0) return; const au = S.phase === 'AUCTION'; const x = W0 * (au ? 0.86 : 0.77); const y = (au ? 262 : 205) * U; const c = CARDCOL[col]; for (let i = -1; i <= 1; i++) stamp(g, cardBack(c), x + i * 78 * U, y - 30 * U - Math.abs(Math.sin(a * 5 + i)) * 22 * U, { s: 1.25 * q * U, r: i * 0.2 + Math.sin(a * 9 + i) * 0.06 }); stamp(g, plate(t, 44, c, col === 'yellow' ? INK : CR, { max: 640 }), x, y + 92 * U, { s: q * U * (au ? 0.78 : 1), r: -0.03 }); }

  // ---------------------------------------------------------------- bigger moments
  function dealt(G) { if (S.phase !== 'LOCKER' || S.step !== 'deal') return; const a = ago('deal'); pl().forEach((p, i) => { if (p.dealt === false) return; const t0 = 0.35 + i * 0.17; const q = seg(a, t0, t0 + 0.55); if (q <= 0) return; const x1 = G.x(i); const y1 = G.by - 6; const x = mix(W0 * 0.5, x1, eo(q)); const y = mix(ROOF - 190 * U, y1, q) - Math.sin(q * Math.PI) * 220 * U; if (q >= 1 && !E[`dl${i}`]) { E[`dl${i}`] = T; E[`hop:${p.id}`] = T; } stamp(g, cardBack('#3a4656'), x, y - (q >= 1 ? hop(T, E[`dl${i}`] || T, 0.3, 16) : 0), { s: 0.95, r: (1 - q) * 9 + (q >= 1 ? 0.06 * (i % 2 ? 1 : -1) : 0) }); }); }
  function sidWalk(G) {
    if (S.phase !== 'TAKE') return; const a = ago('phase'); const D = 4.7; const x = mix(-440, W0 + 440, seg(a, 0.35, 0.35 + D)); const h = 690 * cl(H / 1080, 0.8, 1); const base = H - 14; const q = a * 9.2; const y = -Math.abs(Math.sin(q)) * 26; const list = S.locker?.taken || []; let got = 0;
    list.forEach((t, j) => { const i = idx(t.id); if (i < 0) return; const gx = G.x(i); const same = list.slice(0, j).filter((z) => z.id === t.id).length; const t0 = 0.35 + (D * (gx + 150 + 440 + same * 46)) / (W0 + 880); const k = seg(a, t0, t0 + 0.5); if (k > 0 && !E[`tk${j}`]) { E[`tk${j}`] = T; E[`lost:${t.id}`] = T; AV.fx('pk-zip', { gap: 40 }); } if (k >= 0.9) got++; t.k0 = k; });
    g.fillStyle = 'rgba(8,12,18,.55)'; g.beginPath(); g.ellipse(x, base - 2, 210, 16, 0, 0, 7); g.fill(); pic(g, 'sid-sack', x, base + y, h, { r: Math.sin(q) * 0.035, sy: 1 - 0.025 * Math.cos(q * 2), sx: 1 + 0.03 * got }); puff(g, x - 150, base, (T * 2.3) % 1, 0.45, Math.floor(T * 2.3));
    list.forEach((t, j) => { const i = idx(t.id); const k = t.k0; if (k > 0 && k < 1) { const x1 = x - 115; const y1 = base - h * 0.76; pic(g, ITEM[t.k], mix(G.x(i), x1, k), mix(G.by, y1, k) - Math.sin(k * 3.14) * 190, mix(88, 56, k), { ay: 0.5, r: k * 7 }); } const z = T - (E[`tk${j}`] || T + 9) - 0.42; if (z > 0 && z < 0.4) text(g, 'YOINK!', x - 70, base - h - 20 - 40 * z, 64, HZ, { r: -0.1, s: back(seg(z, 0, 0.13)) }); });
  }
  function rain(kind, cx, a, dur) { if (a > dur) return; const N = 30; for (let j = 0; j < N; j++) { const q = (a * (0.35 + 0.15 * Math.sin(j * 7)) + j / N) % 1.15; const x = cx + Math.sin(j * 3.7) * 520 + Math.sin(a * 2 + j) * 24; const y = -80 + q * (H + 60); pic(g, j % 3 ? 'p-note' : 'p-coins', x, y, j % 3 ? 48 : 44, { ay: 0.5, r: j * 2.4 + a * (j % 2 ? 2 : -2), a: 1 - seg(a, dur - 0.6, dur) }); } }
  function spill(a, cx, y0) { for (let j = 0; j < 24; j++) { const k = a * (0.9 + 0.3 * Math.sin(j * 7)); const x = cx + Math.sin(j * 3.7) * 420 * eo(cl(k * 1.6)); const y = y0 - Math.sin(cl(k * 0.9) * 1.57) * (300 + 90 * Math.sin(j * 5)) + Math.max(0, k - 0.8) * 320; if (y < H + 60) pic(g, j % 3 ? 'p-note' : 'p-coins', x, y, 46, { ay: 0.5, r: j * 2.4 + a * (j % 2 ? 2 : -2) }); } }
  function doorRoll() { const a = ago('open'); if (a > 1.5) return; const m = I['bc-door']; const q = ei(seg(a, 0.3, 1.25)); const j = a < 0.3 ? Math.sin(T * 70) * 4 : 0; g.save(); g.translate(j, -q * (H + 80)); if (m?.ok) g.drawImage(m, -40, -40, W0 + 80, H + 90); else { g.fillStyle = '#6d7a8c'; g.fillRect(-40, -40, W0 + 80, H + 90); } stamp(g, plate(String(S.locker?.n || 0).padStart(2, '0'), 190, HZ), W0 / 2, H * 0.36); g.restore(); }
  function endings(G) {
    const w = winners()[0]; const i = w ? idx(w) : -1; const cx = i >= 0 ? G.x(i) : W0 / 2;
    const bo = ago('boom'); if (bo < 5 && i >= 0) { const q = back(seg(bo, 0, 0.4)); pic(g, 'b-loot', cx, G.by + 30, 330 * q * Math.min(1, G.kk + 0.2)); }
    return { cx, i };
  }
  function overEndings(G, z) {
    const bo = ago('boom'); if (bo < 5.4) rain('b', z.cx, bo, 5.2);
    const bu = ago('bust'); if (bu < 5.2 && z.i >= 0) { const q = ei(seg(bu, 0.1, 0.42)); const e = bu > 0.42 ? Math.exp(-(bu - 0.42) * 8) * Math.cos((bu - 0.42) * 24) : 0; pic(g, 'b-junk', z.cx, G.by + 26 - (1 - q) * H, 300 * Math.min(1, G.kk + 0.25), { sy: 1 - 0.18 * e, sx: 1 + 0.12 * e, r: 0.02 }); puff(g, z.cx, G.by + 20, seg(bu, 0.42, 1), 1); }
  }

  // ---------------------------------------------------------------- one frame of the yard
  function scene() {
    const ph = S.phase; const G0 = H; ROOF = Math.round(cl(G0 - 624, 300, 500)); U = cl(ROOF / 482, 0.62, 1.04);
    const want = SMALL.includes(ph) ? 0.6 : 1; const show = YARD.includes(ph) || SMALL.includes(ph) ? 1 : 0; const d = Math.min(1, (T - (scene.last || T)) * 7); scene.last = T; row.k += (want - row.k) * d; row.show += (show - row.show) * d; if (Math.abs(row.k - want) < 0.004) row.k = want;
    const s = shk(T, (E.slam ?? -9) + 0.45, 0.7, 24) + shk(T, E.sold ?? -9, 0.45, 12) + shk(T, (E.bust ?? -9) + 0.42, 0.5, 14); const z = 1 + 0.08 * eo(seg(ago('slam'), 0.43, 0.55)) * (1 - eo(seg(ago('slam'), 0.9, 1.3)));
    g.save(); g.translate(W0 * 0.65, 90); g.scale(z * 1.012, z * 1.012); g.translate(-W0 * 0.65 + s, -90 + Math.cos(T * 80) * Math.abs(s) * 0.7);
    const kind = bgOf(); backdrop(kind); const G = geo();
    const stk = st() ? eo(seg(T - E.slam, 0.45, 0.65)) : 0;
    if (kind === 'yard') {
      if (stk) { dimAll(stk * 0.42); const sp = sprite(`spot${ROOF}`, 560, ROOF + 60, (x, w, h) => { x.beginPath(); x.moveTo(220, 0); x.lineTo(340, 0); x.lineTo(540, h); x.lineTo(20, h); x.closePath(); x.clip(); x.fillStyle = 'rgba(245,197,24,.22)'; x.fillRect(0, 0, w, h); dots(x, 0, 0, w, h, HZ, 14, (u, v) => 2.2 + v * 3.4); }); g.globalAlpha = stk; g.drawImage(sp.c, W0 * SX() - 280, -56, 560, ROOF + 60); g.globalAlpha = 1; }
      if (['LOBBY', 'END', 'TUTORIAL', 'CAUTION'].includes(ph)) dimAll(ph === 'LOBBY' ? 0.25 : 0.45);
      auctioneer(); if (ph !== 'LOBBY') { backdrop('yard', true); if (['END', 'TUTORIAL', 'CAUTION'].includes(ph)) { g.fillStyle = 'rgba(6,10,16,.45)'; g.fillRect(-120, ROOF - 4, W0 + 240, H); } if (stk) { g.fillStyle = `rgba(6,10,16,${stk * 0.42})`; g.fillRect(-120, ROOF - 4, W0 + 240, H); } }
      sidRoof(); ghostRoof(); puff(g, W0 * SX(), ROOF + 6, seg(ago('slam'), 0.45, 1), 1.2 * U);
    } else if (kind === 'inside') dimAll(0.12); else dimAll(kind === 'end' ? 0.5 : kind === 'repo' ? 0.15 : 0.12);
    if (kind === 'inside') doorRoll();
    if (kind === 'lane' && ph === 'BACKROOM') { const k = { invite: 'sid-coat', bid: 'sid-cash', none: 'sid-shock', won: 'sid-point' }[S.step] || 'sid-coat'; const talk = sidSay() ? Math.abs(Math.sin(T * 11)) * 10 : 0; if (['invite', 'bid', 'none', 'won'].includes(S.step)) { const sc = Math.max(W0 / 1672, H / 941) * 1.02; const by = (H - 941 * sc) / 2 + 800 * sc; const x = W0 / 2 + (1480 - 836) * sc; const q = 1 - eo(seg(ago('phase'), 0, 0.5)); g.fillStyle = 'rgba(4,6,10,.6)'; g.beginPath(); g.ellipse(x + q * 600, by - 4, 170 * sc, 13 * sc, 0, 0, 7); g.fill(); pic(g, k, x + q * 600, by - talk, 478 * sc, { r: Math.sin(T * 1.5) * 0.012 }); } }
    if (kind === 'lane' && ph === 'FINALE') { pic(g, 'crew-stand', W0 * 0.14, H + 30, 640, { r: Math.sin(T * 1.2) * 0.006 }); pic(g, S.x.settled ? 'sid-sack' : 'sid-point', W0 * 0.88, H + 30 - (sidSay() ? Math.abs(Math.sin(T * 11)) * 10 : 0), 700); }
    if (ph === 'FINALE' && S.x.step === 'curse') pic(g, 'doll-grin', W0 * 0.89, H * 0.62 + Math.sin(T * 2) * 26, 520, { r: Math.sin(T * 1.3) * 0.08, ay: 0.5 });
    // the vault: the Appraiser looks, thinks, and reacts
    if (ph === 'REVEAL' && S.locker?.vault && ['check', 'stamp', 'back'].includes(S.step)) {
      const sh = S.locker.shown || []; const it = sh[sh.length - 1]; const key = `${sh.length}|${S.step}`; if (E.appk !== key) { E.appk = key; E.app = T; } const q = ago('app'); const base = G.by + 58 * G.k - G.ch * 0.86; const k = S.step === 'stamp' && it ? (it.fake ? 'app-yuck' : 'app-joy') : 'app-look';
      pic(g, k, W0 * 0.74 + (k === 'app-look' ? Math.sin(T * 2.2) * 16 : k === 'app-yuck' ? shk(T, T - q, 0.6, 14) : 0), base - (k === 'app-joy' ? Math.abs(Math.sin(q * 7)) * 50 : 0), 340 * U, { f: k !== 'app-joy' });
    }
    if (ph === 'TUTORIAL' || ph === 'CAUTION') { const talk = hostSay() || sidSay() ? Math.abs(Math.sin(T * 13)) * 12 : 0; if (ph === 'CAUTION') pic(g, 'sid-cash', W0 * 0.87, H + 60 - talk, 760, {}); else pic(g, S.x.key === 'more' ? 'sid-point' : 'auc-right', W0 * 0.12, H + (S.x.key === 'more' ? 40 : 6) - talk - hop(ago('slide'), 0, 0.35, 40), S.x.key === 'more' ? 720 : 470, { f: false }); }
    if (row.show > 0.02) {
      const z2 = ph === 'REVEAL' || ph === 'AFTER' || ph === 'BACKROOM' ? endings(G) : null;
      const N = pl().length; for (let i = 0; i < N; i++) bidder(i, G); for (let i = 0; i < N; i++) booth(i, G); for (let i = 0; i < N; i++) tags(i, G);
      const wi = winners(); if (ph === 'AUCTION' && A?.done && wi.length && !A.alone) spill(ago('sold'), G.x(idx(wi[0])), G.by - 120);
      if (z2) overEndings(G, z2); dealt(G); sidWalk(G);
    }
    if (ph === 'END') { const a = ago('phase'); if (a < 14) rain('e', W0 / 2 + Math.sin(a * 0.7) * 300, a, 14); }
    g.restore();
    if (S.phase === 'BET' && S.locker?.caught && ago('phase') < 2.6) { const a = ago('phase'); const m = I['bc-caught2']; if (m?.ok) { const z = Math.max(W0 / m.width, H / m.height) * (1.02 + 0.05 * a); g.save(); g.globalAlpha = 1 - ei(seg(a, 2.35, 2.6)); g.translate(W0 / 2 + shk(T, T - a, 0.6, 18), H / 2); g.rotate(-0.01); g.drawImage(m, (-m.width * z) / 2, (-m.height * z) / 2, m.width * z, m.height * z); g.restore(); } }
    if (yard()) { priceTag(); signs(); }
  }

  // ---------------------------------------------------------------- the card cartoons: three seconds each, over everything
  const queue = []; let cur = null; let seenToon = 0; const FULL = { plant: 1, steal: 1, tax: 1, swap: 1, appraise: 1, curse: 1, lock: 1 }; const TL = 2.95;
  const snd = (at, name, o) => { const k = `${cur.id}|${at}|${name}`; if (cur.t >= at && !cur.said[k]) { cur.said[k] = 1; AV.fx(name, { gap: 30, ...o }); } };
  function person(p, x, y, h, o = {}) { if (!p) return; const f = faceS(p, h, o.dark); if (f) stamp(tg, f, x, y, { ay: 1, r: o.r || 0, sx: o.f ? -(o.sx || 1) : o.sx || 1, sy: o.sy || 1 }); if (o.name !== false) stamp(tg, plate(p.name.toUpperCase(), 40, p.color, INK, { max: 330 }), x, y + 22, { r: -0.02 }); }
  const polaroid = (img, w = 250) => { const m = img ? load(`it:${img}`, img) : null; return sprite(`po|${img}|${m?.ok ? 1 : 0}|${w}`, w + 20, w * 1.2 + 20, (x) => { x.translate(10, 10); x.fillStyle = INK; x.fillRect(-5, -5, w + 10, w * 1.2 + 10); x.fillStyle = CR; x.fillRect(0, 0, w, w * 1.2); const q = w * 0.9; if (m?.ok) x.drawImage(m, w * 0.05, w * 0.05, q, q); else { x.fillStyle = '#2a3441'; x.fillRect(w * 0.05, w * 0.05, q, q); text(x, '?', w / 2, w / 2, w * 0.5, CR); } }); };
  const TOON = {
    plant(t, s, a, b, y) {
      // you all saw it... and it was never there
      snd(0.05, 'pk-pop'); snd(1.0, 'whoosh'); snd(1.3, 'laugh', { vol: 0.5 }); const X = 900; const gone = eo(seg(t, 1.05, 1.55)); person(a, 330, y - (t > 1.3 ? Math.abs(Math.sin(t * 8)) * 34 : 0), 400);
      stamp(tg, polaroid(s.img, 300), X + gone * 1300, y - 205, { r: -0.04 + gone * 0.5, s: back(seg(t, 0, 0.25)) }); if (t < 1.05) text(tg, 'YOU SAW THIS', X, y - 10, 58, CR, { r: -0.03 }); const hx = t < 0.7 ? 2300 : t < 1.05 ? mix(2300, X + 330, eo(seg(t, 0.7, 1.05))) : X + 330 + gone * 1300; pic(tg, 'hand-watch', hx, y - 20, 380, { r: 0.05 }); if (t > 1.1) puff(tg, X, y - 40, seg(t, 1.1, 1.7), 1.1);
      return t > 1.2 ? ['PLANTED!', `${a?.name || ''} PUT THE ${(s.item || '').toUpperCase()} THERE`, 1.2] : null;
    },
    steal(t, s, a, b, y) {
      snd(0, 'whoosh'); snd(0.55, 'mn-chains', { vol: 0.5 }); snd(1.0, 'pk-boing'); snd(2.0, 'laugh', { vol: 0.5 }); const L = 470; const Rr = 1450; const lx = t < 0.95 ? Rr - 230 : mix(Rr - 230, L + 330, eo(seg(t, 0.95, 2.0)) * 0.98) + (t < 2 ? Math.sin(t * 34) * 5 : 0);
      const scared = t > 0.9; person(b, Rr + (scared ? Math.sin(t * 50) * 5 : 0), y, 400, { r: scared ? 0.08 : 0 }); person(a, L - 170, y - (t > 2 ? Math.abs(Math.sin(t * 8)) * 34 : 0), 400);
      const m = I['bc-door']; tg.save(); tg.translate(lx, y - 10); tg.rotate(t > 0.95 && t < 2 ? Math.sin(t * 20) * 0.03 : 0); if (m?.ok) tg.drawImage(m, -160, -300, 320, 300); tg.strokeStyle = INK; tg.lineWidth = 9; tg.strokeRect(-160, -300, 320, 300); stamp(tg, plate(String(s.n || '?').padStart(2, '0'), 62, HZ), 0, -210); tg.restore();
      const rx = t < 0.5 ? mix(-260, lx - 420, eo(t / 0.5)) : lx - 390; if (t < 0.55) pic(tg, 'rac-run', rx, y - Math.abs(Math.sin(t * 22)) * 24, 330); else if (t < 2.05) { pic(tg, 'rac-pull', rx, y - Math.abs(Math.sin(t * 16)) * 10, 280); } else pic(tg, 'rac-run', rx + 40, y - Math.abs(Math.sin(t * 12)) * 30, 320, { f: true }); if (t > 0.95 && t < 2) puff(tg, lx + 150, y, (t * 2.6) % 1, 0.5, Math.floor(t * 2.6));
      return t > 1.75 ? ['STOLEN!', `${a?.name || ''} PAYS ${num(s.price || 0)}`, 1.75] : null;
    },
    tax(t, s, a, b, y) {
      snd(0.75, 'mn-slam'); snd(0.85, 'ntd-cash'); const X = 1290; person(b, X + 240 + shk(T, cur.at + 0.78, 0.6, 9), y, 400, { r: t > 0.8 ? 0.09 : 0 }); person(a, 330, y - (t > 1.5 ? Math.abs(Math.sin(t * 8)) * 34 : 0), 400);
      if (t < 0.75) pic(tg, 'tax-lift', X - 260, y - mix(620, 0, eo(seg(t, 0, 0.35))), 470, { r: Math.sin(t * 30) * 0.01 }); else pic(tg, 'tax-slam', X - 250, y + shk(T, cur.at + 0.75, 0.4, 12), 430); puff(tg, X - 170, y, seg(t, 0.75, 1.3), 1);
      for (let j = 0; j < 14; j++) { const q = seg(t, 0.95 + j * 0.06, 1.75 + j * 0.06); if (q > 0 && q < 1) pic(tg, j % 3 ? 'p-note' : 'p-coins', mix(X + 200, 330, q), mix(y - 160, y - 210, q) - Math.sin(q * 3.14) * (190 + 40 * Math.sin(j * 5)), 62, { ay: 0.5, r: q * 9 + j }); }
      return t > 0.78 ? ['TAXED!', `${a?.name || ''} TAKES 15%${s.amount ? `: ${num(s.amount)}` : ''}`, 0.78] : null;
    },
    swap(t, s, a, b, y) {
      snd(0.5, 'rg-swap'); snd(1.55, 'pk-pop'); const L = 380; const Rr = 1540; const q = eo(seg(t, 0.55, 1.5)); person(a, L, y - (t > 1.6 ? Math.abs(Math.sin(t * 8)) * 34 : 0), 400); person(b, Rr, y, 400, { r: t > 1.5 ? 0.08 : 0 });
      const lift = Math.sin(q * 3.14) * 170; const good = polaroid(s.img); stamp(tg, good, mix(Rr - 270, L + 270, q), y - 190 - lift, { r: 0.08 + q * 6.28 }); if (s.mine) stamp(tg, polaroid(s.mineImg), mix(L + 270, Rr - 270, q), y - 190 + lift * 0.5, { r: -0.08 - q * 6.28 }); else pic(tg, 'p-cash', mix(L + 270, Rr - 270, q), y - 170 + lift * 0.5, 150, { ay: 0.5, r: q * 6.28 });
      return t > 1.5 ? ['SWAPPED!', `${a?.name || ''} TAKES THE ${(s.item || '').toUpperCase()}`, 1.5] : null;
    },
    appraise(t, s, a, b, y) {
      snd(0.3, 'pk-pop'); snd(1.3, 'ntd-cash'); snd(1.35, 'px-levelup', { vol: 0.6 }); person(a, 330, y - (t > 1.4 ? Math.abs(Math.sin(t * 8)) * 34 : 0), 400); stamp(tg, polaroid(s.img, 330), 960, y - 215, { r: -0.03 + Math.sin(t * 3) * 0.02, s: 1 + 0.12 * hop(t, 1.3, 0.35, 1) }); if (t < 1.35) pic(tg, 'app-look', 1370 + Math.sin(t * 3) * 14, y, 440, { f: true }); else pic(tg, 'app-joy', 1390, y - Math.abs(Math.sin(t * 7)) * 60, 440);
      const v = t < 0.6 ? s.was : t < 1.35 ? mix(s.was, s.now, seg(t, 0.6, 1.35)) : s.now; stamp(tg, plate(num(Math.round((v || 0) / 50) * 50), 74, t > 1.35 ? GRN : CR, INK), 960, y + 20, { r: 0.03, s: 1 + 0.2 * hop(t, 1.35, 0.3, 1) });
      return t > 1.35 ? ['+50%!', (s.item || '').toUpperCase(), 1.35] : null;
    },
    curse(t, s, a, b, y) {
      snd(0, 'mn-giggle'); snd(1.5, 'dundun', { vol: 0.7 }); const L = 400; const Rr = 1500; person(a, L, y - (t > 1.6 ? Math.abs(Math.sin(t * 8)) * 30 : 0), 400); person(b, Rr + (t > 1.5 ? Math.sin(t * 60) * 5 : 0), y, 400, { r: t > 1.5 ? -0.07 : 0 }); const q = seg(t, 0.25, 1.5); const x = mix(L + 60, Rr - 70, q); if (q < 1) pic(tg, 'doll-float', x, y - 330 - Math.sin(q * 3.14) * 150 + Math.sin(t * 6) * 16, 330, { ay: 0.5, r: Math.sin(t * 3) * 0.16 }); else pic(tg, 'doll-sit', Rr - 120, y - 210 + hop(t, 1.5, 0.3, -20), 300, { r: Math.sin(t * 4) * 0.03 });
      return t > 1.5 ? ['CURSED!', `${b?.name || ''} GETS THE ${(s.item || '').toUpperCase()}`, 1.5] : null;
    },
    lock(t, s, a, b, y) {
      // a: whose Lock it was. b: the attacker, who bounces off
      snd(0.35, 'whoosh'); snd(0.7, 'mn-slam'); snd(0.75, 'pk-boing'); snd(1.3, 'trombone', { vol: 0.5 }); const X = 560; person(a, X, y, 400); const hit = 0.7; const d = seg(t, 0, hit); pic(tg, t < hit ? 'p-unlock' : 'p-lock', X + 120, y + 30 - (1 - ei(d)) * 760, 235 * (1 + 0.1 * hop(t, hit, 0.25, 1)), { a: 0.97 });
      const k = { steal: ['rac-run', 'rac-dizzy'], tax: ['tax-lift', 'tax-read'], curse: ['doll-float', 'doll-sit'], swap: ['rac-run', 'rac-dizzy'], freeze: ['p-ice', 'p-ice'] }[s.blocked] || ['rac-run', 'rac-dizzy']; const x = t < hit ? mix(1900, X + 330, ei(d)) : mix(X + 330, 1180, eo(seg(t, hit, 1.3))); const fly = t > hit ? Math.sin(seg(t, hit, 1.3) * 3.14) * 170 : 0; const dz = t > 1.2; pic(tg, dz ? k[1] : k[0], x, y - fly, dz && k[1] === 'rac-dizzy' ? 250 : 330, { f: !dz && k[0].startsWith('rac'), r: t > hit && !dz ? (t - hit) * 11 : 0, ay: t > hit && !dz ? 0.6 : 1 }); person(b, 1610, y, 390, { r: t > hit ? 0.09 : 0 });
      return t > hit ? ['BLOCKED!', `${a?.name || ''} HAD A LOCK`, hit] : null;
    },
  };
  const KCOL = { plant: 'blue', steal: 'yellow', tax: 'red', swap: 'red', appraise: 'red', curse: 'red', lock: 'lock' };
  function toons() {
    if (!cur && queue.length) { cur = { ...queue.shift(), at: T, said: {} }; tcv.style.display = 'block'; }
    if (!cur) { if (tcv.style.display !== 'none') { tcv.style.display = 'none'; tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, tcv.width, tcv.height); } return; }
    cur.t = T - cur.at; const t = cur.t; tg.setTransform(R, 0, 0, R, 0, 0); tg.clearRect(0, 0, W0, H); const io = eo(seg(t, 0, 0.18)) * (1 - ei(seg(t, TL - 0.18, TL)));
    tg.fillStyle = `rgba(6,10,16,${0.6 * io})`; tg.fillRect(0, 0, W0, H); const ph = Math.min(740, H * 0.76); const mid = H * 0.47; const col = CARDCOL[KCOL[cur.k]] || HZ;
    const strip = sprite(`strip|${col}|${ph | 0}`, W0 + 120, ph + 40, (x, w, h) => { x.translate(w / 2, h / 2); plankPath(x, w - 20, ph); x.fillStyle = col; x.fill(); x.save(); x.clip(); dots(x, -w / 2, -ph / 2, w, ph, 'rgba(12,20,28,.42)', 20, (u, v) => 0.6 + Math.abs(v - 0.42) * 8); x.fillStyle = 'rgba(12,20,28,.5)'; x.fillRect(-w / 2, ph * 0.33, w, ph); x.fillStyle = INK; x.fillRect(-w / 2, ph * 0.33 - 7, w, 9); x.restore(); x.strokeStyle = INK; x.lineWidth = 16; x.stroke(); });
    tg.save(); tg.translate(W0 / 2, mid); tg.rotate(-0.012); tg.scale(1, io); tg.drawImage(strip.c, -strip.w / 2, -strip.h / 2, strip.w, strip.h); tg.restore();
    if (io > 0.6) { tg.save(); tg.beginPath(); tg.rect(0, mid - ph / 2 - 60, W0, ph + 100); tg.clip(); const msg = TOON[cur.k]?.(t, cur, P(cur.by), P(cur.target), mid + ph * 0.36); tg.restore(); if (msg) { const q = back(seg(t, msg[2], msg[2] + 0.18)); stamp(tg, burstOf(msg[0], 104, KCOL[cur.k] === 'red' ? HZ : RED, KCOL[cur.k] === 'red' ? INK : CR, { max: 900 }), W0 / 2, mid - ph * 0.43, { s: q * 0.82, r: -0.05 }); if (msg[1]) stamp(tg, plate(msg[1].toUpperCase(), 46, CR, INK, { f: 'Bar', max: 1300 }), W0 / 2, mid + ph * 0.5 + 24, { s: back(seg(t, msg[2] + 0.12, msg[2] + 0.3)), r: 0.008 }); } }
    if (t >= TL || !TOON[cur.k]) cur = null;
  }

  // ---------------------------------------------------------------- news from the game
  function state(s, prev) {
    const first = !S; S = s; T = now(); if (s.auc) setA(s.auc, true);
    s.players.forEach(face);
    const key = `${s.phase}|${s.locker?.n || 0}|${s.phase === 'BET' || s.phase === 'BACKROOM' ? s.step : ''}`;
    if (key !== E.key) { E.prevYard = E.key && YARD.includes(E.key.split('|')[0]); E.key = key; E.phase = T; if (s.phase === 'REVEAL') { E.open = T; E.boom = E.bust = null; E.items = 0; } if (s.phase === 'AUCTION') { E.resume = T; E.slam = null; E.sold = null; E.oldPrice = null; } if (s.phase === 'TAKE') Object.keys(E).filter((k) => k.startsWith('tk')).forEach((k) => { E[k] = null; }); if (!['TAKE', 'BET', 'AUCTION'].includes(s.phase)) Object.keys(E).filter((k) => k.startsWith('lost:')).forEach((k) => { E[k] = null; }); if (s.phase === 'BACKROOM' && s.step === 'invite') { E.boom = E.bust = null; } }
    if (s.phase === 'LOCKER' && s.step === 'deal' && E.dealN !== s.locker?.n) { E.dealN = s.locker?.n; E.deal = T; for (let i = 0; i < 8; i++) E[`dl${i}`] = null; }
    if (s.phase === 'TUTORIAL' && E.slideN !== s.x.slide) { E.slideN = s.x.slide; E.slide = T; }
    // the owner reacts to what comes out of the locker
    if (s.phase === 'REVEAL' && s.locker?.shown) { const n = s.locker.shown.length; if (n > (E.items || 0)) { const it = s.locker.shown[n - 1]; for (const id of winners()) E[`${it.rar === 'x' || it.rar === 'z' ? 'shake' : 'hop'}:${id}`] = T + 0.25; } E.items = n; }
    const v = s.phase === 'REVEAL' ? s.locker?.verdict : s.phase === 'BACKROOM' && s.step === 'verdict' ? s.x.br?.verdict : null; const vk = v ? `${s.locker?.n}|${s.phase}|${s.x.br?.price || ''}` : null; if (v && E.vk !== vk) { E.vk = vk; if (winners().length) { if (v.profit > 0) E.boom = T; else E.bust = T; if (v.profit <= 0) setTimeout(() => AV.fx('pk-crash'), 420); } }
    const list = s.toons || []; if (first) { seenToon = Math.max(0, ...list.map((t) => t.id)); return; }
    list.filter((t) => t.id > seenToon).forEach((t) => { seenToon = Math.max(seenToon, t.id); if (FULL[t.k] && !(t.k === 'lock' && t.blocked === 'freeze')) queue.push(t); else if (t.k === 'freeze') { E[`ice:${t.target}`] = T; } else if (t.k === 'phantom') { E.ghost = T; } else if (t.k === 'xray') { E[`xray:${t.by}`] = T; AV.fx('ntd-xray', { vol: 0.5 }); } else if (t.k === 'tip') { E[`hop:${t.by}`] = T; AV.fx('mn-whisper', { vol: 0.6 }); } else if (t.k === 'buyback') E[`hop:${t.by}`] = T; else if (t.k === 'lock') { E[`hop:${t.by}`] = T; AV.fx('mn-slam', { vol: 0.6 }); } });
  }
  function setA(a, fromState) {
    const p = A; T = now(); if (p && a.seq === p.seq && fromState && p.stake?.step === a.stake?.step) { A = { ...a, at: p.at + (performance.now() - p.at) }; return; }
    A = { ...a, at: performance.now() }; if (!S || S.phase !== 'AUCTION') return;
    if (!p || a.n < p.n) { E.anybid = null; } else if (a.n > p.n) { E.oldPrice = p.price; E.anybid = T; const h = a.hist[a.hist.length - 1]; if (h && h.who !== 'phantom') { E[`bid:${h.who}`] = T; E[`inc:${h.who}`] = h.inc; } }
    if (a.calls && (!p || p.calls !== a.calls)) E[`call${a.calls}`] = T;
    const s0 = p?.stake?.step; const s1 = a.stake?.step; if (s1 && s1 !== s0) { if (s1 === 'slam') { E.slam = T; setTimeout(() => { AV.fx('mn-slam', { gap: 30 }); AV.fx('ntd-gasp', { gap: 30, vol: 0.7 }); }, 430); setTimeout(() => AV.fx('sting', { vol: 0.6 }), 1200); } if (s1 === 'ask') E.ask = T; if (s1 === 'show') { E.show = T; a.stake.ask.forEach((id, i) => setTimeout(() => AV.fx('lg-stamp', { gap: 30, vol: 0.8 }), 400 + i * 550)); } if (s1 === 'alone') { E.alone = T; AV.fx('trombone', { vol: 0.8 }); AV.fx('laugh', { vol: 0.6 }); } }
    if (!s1 && s0) E.resume = T; if (s1 && E.slam == null) E.slam = T - 3; if (s1 === 'show' && !E.show) E.show = T;
    if (a.done && !p?.done) E.sold = T;
  }
  // ---------------------------------------------------------------- the engine: draws every frame, and eases off on slow TVs
  let slow = 0; let frames = 0; let sum = 0; let lastT = 0; let q = 1;
  function size() { H = cl((W0 * innerHeight) / Math.max(1, innerWidth), 780, 1300); const w = Math.min(W0, Math.round(innerWidth * Math.min(2, devicePixelRatio || 1))) * q; R = Math.max(0.35, w / W0); for (const c of [cv, tcv]) { c.width = Math.round(W0 * R); c.height = Math.round(H * R); } document.documentElement.style.setProperty('--row', `${((252 * 0.62 + 232) / H) * 100}vh`); document.documentElement.style.setProperty('--roof', `${((H - Math.round(cl(H - 624, 300, 500)) + 16) / H) * 100}vh`); }
  function loop() {
    requestAnimationFrame(loop); if (!S || document.hidden) return; const t = performance.now(); const dt = t - lastT; lastT = t; T = t / 1000;
    if (dt < 200) { sum += dt; if (++frames >= 120) { const avg = sum / frames; frames = 0; sum = 0; if (avg > 30 && q > 0.5) { if (++slow > 1) { slow = 0; q = q > 0.7 ? 0.7 : 0.5; size(); SP.clear(); } } else slow = 0; } }
    g.setTransform(R, 0, 0, R, 0, 0); try { scene(); toons(); } catch (e) { if (!loop.err) { loop.err = 1; console.error('stage', e); } }
  }
  function init(o) {
    if (running) return; running = true; cv = o.canvas; tcv = o.toon; g = cv.getContext('2d'); tg = tcv.getContext('2d'); tcv.style.display = 'none'; hostSay = o.hostSay || hostSay; sidSay = o.sidSay || sidSay;
    Object.entries({ 'bc-yard3': 1, 'bc-yard3-calm': 1, 'bc-unit': 1, 'bc-backroom2': 1, 'bc-door': 1, 'bc-repo2': 1, 'bc-caught2': 1  }).forEach(([k]) => load(k, W.img(k) || `/assets/img/${k}.webp`)); NEED.forEach((k) => load(k)); setTimeout(() => LATER.forEach((k) => load(k)), 1500);
    size(); addEventListener('resize', () => { size(); SP.clear(); }); document.fonts?.ready?.then(() => SP.clear()); [["20px 'Ultra'"], ["800 20px 'Barlow Semi Condensed'"]].forEach(([f]) => document.fonts?.load?.(f).then(() => SP.clear()).catch(() => {})); loop();
  }
  return { init, state, auc: (a) => setA(a, false), E, busy: () => !!cur || queue.length > 0, play: (t) => queue.push(t) };
})();
