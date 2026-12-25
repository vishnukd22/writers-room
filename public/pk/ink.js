/* PLANKED! drawing tools: thick, uneven, wobbling brush-pen shapes on a canvas.
   Everything a character is made of goes through here, so the whole cast looks like one show. */
(function (G) {
  'use strict';
  const INK = '#1B1026';
  const K = { c: null, boil: 0, wob: 1 };
  const R = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  // smooth curve through points. A third value of 1 makes that point a sharp corner.
  function spline(pts, closed, seg = 7, id = 0, amp = 1.3) {
    const n = pts.length, out = [];
    const p = pts.map((q, i) => (id ? [q[0] + (R(id * 13.7 + i * 7.3 + K.boil * 31.1) - .5) * 2 * amp * K.wob, q[1] + (R(id * 5.1 + i * 3.7 + K.boil * 17.9) - .5) * 2 * amp * K.wob, q[2]] : q));
    const at = (i) => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]);
    const m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      const t1 = b[2] ? [c[0] - b[0], c[1] - b[1]] : [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2];
      const t2 = c[2] ? [c[0] - b[0], c[1] - b[1]] : [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2];
      for (let k = 0; k < seg; k++) {
        const t = k / seg, t2_ = t * t, t3 = t2_ * t, h1 = 2 * t3 - 3 * t2_ + 1, h2 = t3 - 2 * t2_ + t, h3 = -2 * t3 + 3 * t2_, h4 = t3 - t2_;
        out.push([h1 * b[0] + h2 * t1[0] + h3 * c[0] + h4 * t2[0], h1 * b[1] + h2 * t1[1] + h3 * c[1] + h4 * t2[1]]);
      }
    }
    if (!closed) out.push([p[n - 1][0], p[n - 1][1]]);
    return out;
  }
  function trace(P, closed = true) { const c = K.c; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]); if (closed) c.closePath(); }
  function area(P) { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] * P[i][1] - P[i][0] * P[j][1]); return a; }
  // the ink outside a shape: thin at the top left, fat at the bottom right, like a brush pen
  function rim(P, w, id) {
    const n = P.length, s = area(P) > 0 ? 1 : -1, O = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = P[(i - 1 + n) % n], b = P[(i + 1) % n]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1;
      const nx = ty / l * s, ny = -tx / l * s;
      const k = w * (.52 + .72 * Math.max(0, nx * .5 + ny * .86) + .16 * Math.sin(i / n * 18.8 + id * 2.1));
      O[i] = [P[i][0] + nx * k, P[i][1] + ny * k];
    }
    return O;
  }
  let auto = 1;
  const reset = () => { auto = 1; };
  // filled, outlined shape. shade: [dx, dy, colour] = one hard shadow. inside(): draw things clipped to it.
  function shape(pts, fill, o = {}) {
    const c = K.c, id = o.id || auto++, w = o.w ?? 7;
    const P = o.raw ? pts : spline(pts, true, o.seg || 7, o.still ? 0 : id, o.amp ?? 1.3);
    if (w > 0) { trace(rim(P, w, id)); c.fillStyle = o.ink || INK; c.fill(); c.lineWidth = w * .5; c.lineJoin = 'round'; c.strokeStyle = o.ink || INK; trace(P); c.stroke(); }
    trace(P); c.fillStyle = fill; c.fill();
    if (o.shade || o.inside) {
      c.save(); trace(P); c.clip();
      if (o.inside) o.inside(P);
      if (o.shade) { const [dx, dy, col] = o.shade; c.beginPath(); c.rect(-4000, -4000, 8000, 8000); for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; i === P.length - 1 ? c.moveTo(q[0] + dx, q[1] + dy) : c.lineTo(q[0] + dx, q[1] + dy); } c.closePath(); c.fillStyle = col || 'rgba(43,10,74,.26)'; c.fill('evenodd'); }
      c.restore();
    }
    return P;
  }
  function ellPts(x, y, rx, ry, rot = 0, n = 8) { const o = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; o.push([x + ex * Math.cos(rot) - ey * Math.sin(rot), y + ex * Math.sin(rot) + ey * Math.cos(rot)]); } return o; }
  const ell = (x, y, rx, ry, fill, o = {}) => shape(ellPts(x, y, Math.max(.5, rx), Math.max(.5, ry), o.rot || 0), fill, o);
  // a single brush stroke that starts thin, gets fat and ends thin
  function brush(pts, w, o = {}) {
    const c = K.c, id = o.id || auto++, P = spline(pts, false, o.seg || 8, o.still ? 0 : id, o.amp ?? 1), n = P.length, L = [], Q = [], e0 = o.start ?? .25, e1 = o.end ?? .25;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, s = i / (n - 1);
      const k = w / 2 * (s < .5 ? lerp(e0, 1, Math.pow(s * 2, .7)) : lerp(e1, 1, Math.pow((1 - s) * 2, .7)));
      L.push([P[i][0] + nx * k, P[i][1] + ny * k]); Q.push([P[i][0] - nx * k, P[i][1] - ny * k]);
    }
    trace(L.concat(Q.reverse())); c.fillStyle = o.color || INK; c.fill();
    c.lineWidth = Math.max(.6, w * .12); c.lineJoin = 'round'; c.strokeStyle = o.color || INK; c.stroke();
  }
  // noodle arm or leg: a ribbon that can get fatter towards the hand
  function limb(pts, w0, w1, fill, o = {}) {
    const c = K.c, id = o.id || auto++, P = spline(pts, false, 9, id, 1), n = P.length, ow = o.w ?? 7;
    const rib = (ex, dx, dy) => { const L = [], Q = []; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, k = lerp(w0, w1, i / (n - 1)) / 2 + ex; L.push([P[i][0] + nx * k + dx, P[i][1] + ny * k + dy]); Q.push([P[i][0] - nx * k + dx, P[i][1] - ny * k + dy]); } return L.concat(Q.reverse()); };
    const cap = (i, ex, dx, dy) => { c.beginPath(); c.arc(P[i][0] + dx, P[i][1] + dy, Math.max(.5, lerp(w0, w1, i / (n - 1)) / 2 + ex), 0, 7); c.fill(); };
    c.fillStyle = INK; trace(rib(ow * .8, 1.2, 2)); c.fill(); if (!o.flat0) cap(0, ow * .8, 1.2, 2); cap(n - 1, ow * .8, 1.2, 2);
    c.fillStyle = fill; trace(rib(0, 0, 0)); c.fill(); cap(0, 0, 0, 0); cap(n - 1, 0, 0, 0);
    if (o.bands) { c.save(); trace(rib(0, 0, 0)); c.clip(); o.bands(P); c.restore(); }
    return P;
  }
  // where the elbow goes
  function arm(a, b, len, bend = 1) { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = Math.sqrt(Math.max(0, len * len - d * d)) / 2 * bend; const mx = a[0] + dx / 2 - dy / d * h, my = a[1] + dy / 2 + dx / d * h, q = Math.min(.17, Math.abs(h) / len * .4); return [a, [mx - dx * q + dy / d * h * q * .5, my - dy * q - dx / d * h * q * .5], [mx + dx * q + dy / d * h * q * .5, my + dy * q - dx / d * h * q * .5], b]; }

  // cartoon hand with three fingers and a thumb. kind: fist, open, point, splay, grip
  function hand(x, y, ang, kind, s, fill, flip = 1) {
    const c = K.c; c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s * flip);
    const w = 6 / Math.sqrt(s), F = (x0, y0, x1, y1, t = 11) => limb([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 - 1], [x1, y1]], t, t * .9, fill, { w });
    if (kind === 'open' || kind === 'splay') { const k = kind === 'splay' ? 1 : .55; F(12, -9, 34, -9 - 17 * k); F(15, 0, 40, 0); F(12, 9, 33, 9 + 17 * k); F(-2, -12, 6, -30, 12); }
    if (kind === 'point') { F(12, -6, 44, -8, 12); }
    ell(4, 0, 18, 16, fill, { w });
    if (kind === 'point') { F(10, 6, 17, 6, 9); F(-2, -10, 12, -14, 10); }
    if (kind === 'fist' || kind === 'grip') { brush([[14, -8], [20, -4], [14, 0]], 4); brush([[14, 1], [20, 5], [13, 9]], 4); F(-4, -8, 8, -13, 10); }
    c.restore();
  }

  // eye with lids. lid 0 = wide open, 1 = shut. low = bottom lid. look = [-1..1, -1..1]
  function eye(x, y, rx, ry, o = {}) {
    const c = K.c, look = o.look || [0, 0], lid = clamp(o.lid || 0), low = clamp(o.low || 0), w = o.w ?? 6;
    if (lid > .93) { brush([[x - rx, y + ry * .15], [x, y + ry * .45], [x + rx, y + ry * .1]], w * 1.5); return; }
    const pr = (o.pr ?? .26) * Math.min(rx, ry);
    shape(ellPts(x, y, rx, ry, o.rot || 0), o.white || '#FFFBEF', { w, inside: () => {
      const px = x + look[0] * (rx - pr * 1.15), py = y + look[1] * (ry - pr * 1.15);
      c.fillStyle = INK; c.beginPath();
      if (o.slot) c.rect(px - pr * 1.5, py - pr * .55, pr * 3, pr * 1.1); else c.ellipse(px, py, pr, pr * 1.12, 0, 0, 7); c.fill();
      if (o.veins) { c.strokeStyle = '#E8352B'; c.lineWidth = 2.4; for (let i = 0; i < 5; i++) { const a = i * 1.35 + .5; c.beginPath(); c.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry); c.lineTo(x + Math.cos(a + .15) * rx * .72, y + Math.sin(a + .15) * ry * .72); c.lineTo(x + Math.cos(a - .05) * rx * .55, y + Math.sin(a - .05) * ry * .55); c.stroke(); } }
      if (lid > 0) { const ly = y - ry * 1.1 + lid * ry * 2.1, t = o.tilt || 0; c.fillStyle = o.skin || '#F4A259'; c.beginPath(); c.moveTo(x - rx * 1.3, y - ry * 1.6); c.lineTo(x + rx * 1.3, y - ry * 1.6); c.lineTo(x + rx * 1.3, ly + t * rx); c.quadraticCurveTo(x, ly + ry * .16, x - rx * 1.3, ly - t * rx); c.fill(); c.strokeStyle = INK; c.lineWidth = w * .9; c.beginPath(); c.moveTo(x + rx * 1.3, ly + t * rx); c.quadraticCurveTo(x, ly + ry * .16, x - rx * 1.3, ly - t * rx); c.stroke(); }
      if (low > 0) { const ly = y + ry * 1.1 - low * ry * 1.3; c.fillStyle = o.skin || '#F4A259'; c.beginPath(); c.moveTo(x - rx * 1.3, y + ry * 1.6); c.lineTo(x + rx * 1.3, y + ry * 1.6); c.lineTo(x + rx * 1.3, ly); c.quadraticCurveTo(x, ly - ry * .22, x - rx * 1.3, ly); c.fill(); c.strokeStyle = INK; c.lineWidth = w * .8; c.beginPath(); c.moveTo(x + rx * 1.3, ly); c.quadraticCurveTo(x, ly - ry * .22, x - rx * 1.3, ly); c.stroke(); }
    } });
  }

  // the eight mouth shapes. open = how far, wide = how wide, teeth: 0 none, 1 top, 2 clenched
  const MOUTH = {
    M: { open: 0, wide: .8, teeth: 0 }, F: { open: .16, wide: .85, teeth: 1 }, E: { open: .26, wide: 1.16, teeth: 2 }, T: { open: .34, wide: .95, teeth: 1 },
    A: { open: .62, wide: 1, teeth: 1 }, O: { open: .66, wide: .58, teeth: 0 }, AH: { open: 1, wide: 1.08, teeth: 1 }, WAH: { open: 1.5, wide: 1.2, teeth: 1 },
  };
  function mouth(x, y, W, H, m, o = {}) {
    const c = K.c, w = W * m.wide / 2, h = H * m.open, sm = o.smile || 0, lw = o.w ?? 6;
    if (m.open < .07) { brush([[x - w, y - sm * 14], [x - w * .4, y + sm * 8], [x + w * .4, y + sm * 9], [x + w, y - sm * 16]], lw * 1.35); return; }
    const pts = [[x - w, y - sm * 12], [x - w * .55, y - h * .12 - sm * -4], [x, y - h * .08 + sm * 5], [x + w * .55, y - h * .14 - sm * -4], [x + w, y - sm * 13], [x + w * .84, y + h * .55], [x + w * .36, y + h * .97], [x - w * .32, y + h], [x - w * .82, y + h * .58]];
    shape(pts, '#5A0F33', { w: lw, inside: () => {
      if (m.open > .3) { c.fillStyle = '#FF6B7D'; c.beginPath(); c.ellipse(x + w * .08, y + h * 1.02, w * .66, h * .36, 0, 0, 7); c.fill(); c.strokeStyle = '#C93A5C'; c.lineWidth = lw * .7; c.beginPath(); c.moveTo(x + w * .08, y + h * .74); c.lineTo(x + w * .1, y + h); c.stroke(); }
      if (m.open > 1.25) { ell(x, y + h * .2, w * .07, h * .1, '#FF6B7D', { w: lw * .7 }); }
      const tooth = (a, b, d, up, col) => { const tx = x + a * w, tb = x + b * w, y0 = up ? y - h * .3 - 6 : y + h + 8, y1 = up ? y + d : y + h - d; c.beginPath(); c.moveTo(tx, y0); c.lineTo(tb, y0); c.lineTo(tb - 1.5, y1); c.lineTo(tx + 1.5, y1 + (up ? 2 : -2)); c.closePath(); c.fillStyle = col || '#FFF3DC'; c.fill(); c.strokeStyle = INK; c.lineWidth = lw * .55; c.stroke(); };
      const T = o.teeth || [[-.72, -.4, 1], [-.4, -.08, .8], [-.08, .24, 1.05], [.24, .5, .7, '#FFD84A'], [.5, .78, .95]];
      if (m.teeth) { const d = m.teeth === 2 ? h * .5 : Math.min(h * .3, H * .22); for (const t of T) tooth(t[0], t[1], d * (m.teeth === 2 ? 1 : t[2]), true, t[3]); }
      if (m.teeth === 2) for (const t of T) tooth(t[0] + .06, t[1] + .06, h * .5, false);
    } });
  }

  const sweat = (x, y, s = 1, ang = 0) => { const c = K.c; c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s); shape([[0, -20, 1], [9, 0], [0, 12], [-9, 0]], '#BDF3F0', { w: 4.5, amp: .6 }); c.restore(); };
  // chunky hand-lettered word: every letter sits at its own angle
  function word(str, x, y, size, fill, o = {}) {
    const c = K.c; c.save(); c.font = `${size}px ${o.font || 'Piedra'}, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const ws = [...str].map((ch) => c.measureText(ch).width + (o.gap || size * .03)), tot = ws.reduce((a, b) => a + b, 0); let cx = x - tot / 2;
    [...str].forEach((ch, i) => { const f = (o.each && o.each(i, str.length)) || {}; c.save(); c.translate(cx + ws[i] / 2 + (f.x || 0), y + (f.y || 0)); c.rotate((f.r ?? (R(i * 3.3 + (o.seed || 1)) - .5) * .16) + (R(i + K.boil * 9.1) - .5) * .02); c.scale(f.sx ?? 1, f.sy ?? 1);
      c.strokeStyle = o.ink || INK; c.lineWidth = size * .17; c.strokeText(ch, size * .035, size * .05); c.lineWidth = size * .13; c.strokeText(ch, 0, 0); c.fillStyle = fill; c.fillText(ch, 0, 0);
      if (o.shade) { c.save(); c.globalCompositeOperation = 'source-atop'; c.restore(); }
      c.restore(); cx += ws[i]; });
    c.restore(); return tot;
  }
  G.Ink = { INK, K, R, lerp, clamp, spline, trace, shape, ell, ellPts, brush, limb, arm, hand, eye, MOUTH, mouth, sweat, word, reset };
})(window);
