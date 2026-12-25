/* PLANKED! world: painted sky, chunky sea, the Soggy Biscuit, the plank, splashes and lettering. */
(function (G) {
  'use strict';
  const { INK, K, R, lerp, clamp, trace, shape, ell, brush, limb, word, spline } = G.Ink;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // paint inside an offscreen canvas with the same tools
  function paint(w, h, s, fn) { const o = cv(w * s, h * s), c = o.getContext('2d'); c.scale(s, s); const keep = K.c, b = K.boil; K.c = c; K.boil = 2; fn(c); K.c = keep; K.boil = b; return o; }
  function crooked(c, y, w, amp, col, seed) { c.fillStyle = col; c.beginPath(); c.moveTo(-20, y); for (let x = -20; x <= w + 60; x += 60) c.lineTo(x, y + (R(x * .013 + seed) - .5) * amp + Math.sin(x * .004 + seed) * amp * .8); c.lineTo(w + 60, 3000); c.lineTo(-20, 3000); c.fill(); }
  function dry(c, n, x0, y0, w, h, cols, seed, len = 260) { for (let i = 0; i < n; i++) { const x = x0 + R(i * 3.1 + seed) * w, y = y0 + R(i * 7.7 + seed) * h, l = len * (.3 + R(i + seed * 2)), t = 2 + R(i * 5 + seed) * 9; c.globalAlpha = .05 + R(i * 9 + seed) * .13; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 5 + R(i) * 10, x + l, y + (R(i * 2) - .5) * 9); c.lineTo(x + l * .93, y + t); c.quadraticCurveTo(x + l / 2, y + t + 4, x + 8, y + t); c.fill(); } c.globalAlpha = 1; }
  function grain(w, h, seed = 1) { const o = cv(w, h), c = o.getContext('2d'), d = c.createImageData(w, h); let s = seed * 9301 + 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = (s & 255); const on = v > 128 ? 255 : 20; d.data[i] = d.data[i + 1] = d.data[i + 2] = on; d.data[i + 3] = (v % 26); } c.putImageData(d, 0, 0); return o; }

  function make() {
    const W = {}; const g = W.grain = grain(480, 480, 3);
    const tex = (c, w, h) => { c.save(); c.fillStyle = c.createPattern(g, 'repeat'); c.scale(1.6, 1.6); c.fillRect(0, 0, w, h); c.restore(); };
    W.sky = paint(2500, 1300, .8, (c) => {
      c.fillStyle = '#34195E'; c.fillRect(0, 0, 2500, 1300);
      crooked(c, 170, 2500, 46, '#4A2378', 1); crooked(c, 330, 2500, 54, '#6A2F8E', 2.2); crooked(c, 500, 2500, 50, '#97408F', 3.1); crooked(c, 640, 2500, 40, '#CF5A7E', 4.4); crooked(c, 760, 2500, 34, '#F08A62', 5.2);
      dry(c, 520, 0, 0, 2500, 960, ['#2A1150', '#FFB27A', '#5B2A86', '#C44E86', '#7F3AA0'], 3, 420);
      for (let i = 0; i < 46; i++) { const x = R(i * 4.4) * 2500, y = R(i * 2.2) * 330, s = 2 + R(i) * 3.4; c.fillStyle = '#FFE9B0'; c.beginPath(); c.moveTo(x, y - s * 2); c.lineTo(x + s * .6, y); c.lineTo(x, y + s * 2); c.lineTo(x - s * .6, y); c.fill(); }
      tex(c, 2500, 1300);
    });
    W.sun = paint(560, 560, .8, (c) => { c.translate(280, 280); shape([[-190, -60], [-120, -178], [30, -205], [168, -124], [206, 30], [134, 168], [-14, 210], [-160, 142]], '#FFD84A', { w: 0, still: 1 }); c.globalAlpha = 1; shape([[-150, -40], [-92, -140], [26, -160], [130, -96], [160, 26], [100, 130], [-14, 160], [-124, 108]], '#FFE98C', { w: 0, still: 1 }); c.save(); c.globalCompositeOperation = 'source-atop'; dry(c, 90, -260, -260, 520, 520, ['#FF9E4A', '#fff'], 8, 160); c.restore(); });
    W.clouds = [0, 1, 2].map((k) => paint(760, 300, .8, (c) => {
      const cols = [['#F2A7B8', '#D9779C'], ['#B06BC0', '#8A4BA6'], ['#FFC9A0', '#E88F8A']][k];
      const top = [[20, 220], [70, 150 - k * 12], [170, 160], [210, 70 + k * 24], [340, 40 + k * 10], [430, 96], [540, 84 - k * 10], [600, 160], [720, 176], [744, 226], [380, 250]];
      shape(top, cols[0], { w: 0, still: 1, shade: [-6, -46, cols[1]] }); c.save(); c.globalCompositeOperation = 'source-atop'; dry(c, 60, 0, 30, 760, 240, ['#fff', '#7A2F8E'], k + 2, 200); c.restore();
    }));
    // the Soggy Biscuit. World box: x -1000..640, y -560..1240
    W.ship = paint(1640, 1800, 1, (c) => {
      c.translate(1000, 560); const wood = ['#A8623A', '#93512F', '#B8703F', '#874A2C'];
      // mast behind everything
      limb([[-330, 640], [-300, 100], [-322, -520]], 62, 44, '#7E4630', { id: 301, w: 8 }); for (let i = 0; i < 9; i++) brush([[-352 + R(i) * 14, 500 - i * 110], [-326, 508 - i * 110], [-296, 498 - i * 110]], 6, { id: 302 + i });
      // hull
      shape([[-1060, 560], [-700, 612], [-200, 606], [300, 598], [520, 586, 1], [566, 640], [500, 860], [330, 1060], [100, 1240], [-1060, 1300]], '#93512F', { id: 320, w: 11, still: 1, inside: () => {
        for (let r = 0; r < 9; r++) { let x = -1080 + R(r * 3) * 120; while (x < 640) { const l = 190 + R(x * .7 + r) * 210; c.fillStyle = wood[Math.floor(R(x + r * 9) * 4)]; c.fillRect(x, 610 + r * 66, l, 66); brush([[x, 612 + r * 66], [x + 4, 640 + r * 66], [x, 676 + r * 66]], 5); c.fillStyle = INK; c.fillRect(x + 12, 636 + r * 66, 6, 6); c.fillRect(x + l - 18, 640 + r * 66, 6, 6); x += l; } brush([[-1080, 676 + r * 66], [-300, 680 + r * 66], [640, 672 + r * 66]], 7, { start: 1, end: 1 }); }
        dry(c, 330, -1060, 600, 1700, 600, ['#5B2A1E', '#E0A060', '#5B2A86'], 5, 240);
        c.fillStyle = 'rgba(43,10,74,.42)'; c.beginPath(); c.moveTo(-1100, 900); c.quadraticCurveTo(-200, 820, 600, 720); c.lineTo(600, 1400); c.lineTo(-1100, 1400); c.fill();
      } });
      // patches, porthole
      shape([[-690, 700], [-560, 690], [-552, 790], [-684, 800]], '#C98A4B', { id: 330, w: 7, still: 1 }); for (const q of [[-676, 712], [-574, 704], [-566, 780], [-672, 786]]) ell(q[0], q[1], 5, 5, INK, { w: 0 });
      ell(330, 742, 48, 48, '#FFD84A', { id: 331, w: 8, still: 1 }); ell(330, 742, 31, 31, '#23104A', { id: 332, w: 6, still: 1 }); brush([[310, 726], [322, 718], [334, 718]], 6, { color: '#9FE8E0' });
      // name board
      c.save(); c.translate(-90, 742); c.rotate(-.035); shape([[-262, -44], [-120, -52], [120, -44], [268, -52], [262, 40], [100, 48], [-110, 40], [-268, 48]], '#E8B878', { id: 333, w: 8, still: 1, shade: [-6, -10, 'rgba(43,10,74,.25)'] }); word('THE SOGGY BISCUIT', 0, 2, 54, '#1B1026', { ink: '#E8B878', seed: 4 }); c.restore();
      // deck edge
      shape([[-1080, 566], [-400, 590], [300, 588], [560, 576], [572, 606], [300, 622], [-400, 626], [-1080, 602]], '#C98A4B', { id: 334, w: 9, still: 1, inside: () => dry(c, 80, -1080, 560, 1700, 70, ['#7E4630', '#FFE0A0'], 9, 200) });
      // rail
      for (let i = 0; i < 7; i++) { const x = -960 + i * 116; if (x > -190) break; limb([[x, 586], [x + 4, 520], [x, 470]], 24, 22, '#A8623A', { id: 340 + i, w: 7 }); }
      limb([[-1040, 462], [-600, 472], [-236, 464]], 30, 30, '#C98A4B', { id: 350, w: 8 });
      // junk on deck: cannonballs, a mop and a bathtub lifeboat
      for (const q of [[-262, 560], [-214, 562], [-238, 522]]) { ell(q[0], q[1], 27, 27, '#4C4168', { id: 360 + q[0], w: 7, still: 1 }); brush([[q[0] - 12, q[1] - 10], [q[0] - 4, q[1] - 16]], 6, { color: '#A79CC8' }); }
      c.save(); c.translate(-560, 420); c.rotate(.05); shape([[-120, -30], [120, -34], [104, 46], [60, 70], [-62, 72], [-104, 44]], '#FFF3DC', { id: 370, w: 8, still: 1, shade: [-10, -12, 'rgba(43,10,74,.25)'] }); limb([[-132, -32], [0, -26], [132, -36]], 17, 17, '#FFF3DC', { id: 371, w: 7 }); word('LIFEBOAT', 0, 22, 38, '#E8352B', { ink: '#FFF3DC' }); c.restore();
      c.save(); c.globalCompositeOperation = 'source-atop'; c.translate(-1000, -560); tex(c, 1640, 1800); c.restore();
    });
    return W;
  }
  function sky(W, cam, t) {
    const c = K.c, z = 1 + (cam.z - 1) * .22; c.save(); c.translate(960, 540); c.scale(z, z); c.translate(-cam.x * .1, -cam.y * .12 + 70);
    c.drawImage(W.sky, -1180, -740, 2500, 1300); c.save(); c.translate(330, 70); c.rotate(Math.sin(t * .7) * .05); c.scale(1 + Math.sin(t * 2.1) * .012, 1 - Math.sin(t * 2.1) * .012); c.drawImage(W.sun, -230, -230, 460, 460); c.restore();
    [[-760, -430, 1.05, 0, 11], [420, -470, .95, 1, 8], [-120, -300, .62, 2, 16], [900, -210, .8, 0, 13], [-900, -150, .6, 1, 19]].forEach((q, i) => { const x = ((q[0] + t * q[4] + 1500) % 3000) - 1500; c.drawImage(W.clouds[q[3]], x, q[1] + Math.sin(t * .8 + i) * 5, 760 * q[2], 300 * q[2]); });
    c.restore();
  }
  // one row of chunky waves
  function waves(y, amp, len, col, foam, t, sp, seed, x0, x1, o = {}) {
    const c = K.c, step = len / 6, off = t * sp, P = []; const f = (x) => { const u = ((x + off) / len) % 1, v = u < 0 ? u + 1 : u; return y - amp * Math.pow(Math.sin(v * Math.PI), 1.6) + Math.sin(t * 1.3 + x * .0023 + seed) * amp * .55; };
    for (let x = x0; x <= x1; x += step) P.push([x, f(x)]);
    c.beginPath(); c.moveTo(x0, y + 1600); for (const p of P) c.lineTo(p[0], p[1]); c.lineTo(x1, y + 1600); c.closePath(); c.fillStyle = col; c.fill();
    if (o.dark) { c.save(); c.clip(); c.fillStyle = o.dark; c.beginPath(); c.moveTo(x0, y + 1600); for (const p of P) c.lineTo(p[0], p[1] + amp * 1.5 + Math.sin(p[0] * .02 + seed) * 10); c.lineTo(x1, y + 1600); c.fill(); c.restore(); }
    if (foam) for (let i = Math.floor((x0 + off) / len); i < (x1 + off) / len; i++) { const cx = (i + .5) * len - off; brush([[cx - len * .27, f(cx - len * .27) + 11], [cx, f(cx) + 9], [cx + len * .2, f(cx + len * .2) + 10]], o.fw || 8, { id: 400 + (i & 31) + seed, color: foam, start: .1, end: .1 }); if (R(i * 3.3 + seed) > .45) brush([[cx - len * .2, f(cx) + amp + 26], [cx - len * .05, f(cx) + amp + 21], [cx + len * .12, f(cx) + amp + 27]], (o.fw || 8) * .7, { id: 440 + (i & 31) + seed, color: foam, start: .1, end: .1 }); }
  }
  const PX0 = 545, PY0 = 588; let PL = 990; // the plank's length can change: the last stand saws it shorter
  function plankAt(s, bend, wob = 0) { const u = s / PL, x = PX0 + s - Math.pow(bend / PL, 2) * .5 * s * u, y = PY0 + bend * Math.pow(u, 2.1) + Math.sin(u * Math.PI) * wob, d = 2.1 * bend / PL * Math.pow(Math.max(.0001, u), 1.1); return { x, y, a: Math.atan(d) }; }
  function plankPiece(s0, s1, bend, wob, o = {}) {
    const c = K.c, top = [], bot = [], n = 16; for (let i = 0; i <= n; i++) { const p = plankAt(lerp(s0, s1, i / n), bend, wob), h = 25; top.push([p.x, p.y]); bot.push([p.x - Math.sin(p.a) * h, p.y + Math.cos(p.a) * h]); }
    let P = top; if (o.jagR) { const a = top[n], b = bot[n]; P = P.concat([[a[0] + 20, a[1] + 5], [a[0] + 4, a[1] + 9], [b[0] + 26, b[1] - 8], [b[0] + 2, b[1] - 3]]); } P = P.concat(bot.slice().reverse()); if (o.jagL) { const a = top[0], b = bot[0]; P = P.concat([[b[0] - 18, b[1] - 6], [b[0] - 2, b[1] - 11], [a[0] - 22, a[1] + 8]]); }
    shape(P, '#D99A55', { raw: 1, w: 8, id: 480, inside: () => { c.strokeStyle = '#A8623A'; c.lineWidth = 5; c.beginPath(); top.forEach((q, i) => { const y = q[1] + 15 + Math.sin(i * 1.7) * 2; i ? c.lineTo(q[0], y) : c.moveTo(q[0], y); }); c.stroke(); c.fillStyle = '#FFD79A'; top.forEach((q, i) => { if (i < n) { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(top[i + 1][0], top[i + 1][1]); c.lineTo(top[i + 1][0], top[i + 1][1] + 6); c.lineTo(q[0], q[1] + 6); c.fill(); } }); } });
    if (s0 < 40) for (const s of [26, 62]) { const p = plankAt(s, bend, wob); ell(p.x, p.y + 11, 5, 5, INK, { w: 0 }); }
  }
  function splash(x, y, v, h, seed) {
    if (v <= 0 || v >= .95) return; const up = Math.sin(Math.pow(v, .55) * Math.PI), H = h * up, w = 78 + v * 150, n = 5, P = [[x - w * 1.3, y + 60], [x - w * 1.12, y - H * .12]];
    for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, k = (1 - Math.abs(u) * .5) * (.78 + R(i * 3 + seed) * .4), cx = x + u * w * (.95 + v * .45), f = 26 + h * .045, lean = u * 46; P.push([cx - f + lean * .4, y - H * k * .72], [cx + lean, y - H * k], [cx + f * .9 + lean * .5, y - H * k * .7]); if (i < n - 1) P.push([x + (u + 1 / (n - 1)) * w * 1.05, y - H * .3 * (1 - Math.abs(u) * .4)]); }
    P.push([x + w * 1.12, y - H * .12], [x + w * 1.3, y + 60]);
    shape(P, '#E2FFF8', { id: 500 + seed, w: 9, seg: 5, shade: [-16, -40, '#5FDCCB'] });
    for (let i = 0; i < 14; i++) { const a = -Math.PI * (.12 + .76 * R(i * 5 + seed)), sp = h * (1.1 + R(i * 2 + seed) * 1.3), dx = Math.cos(a) * sp * v * .8, dy = Math.sin(a) * sp * v * 1.7 + 2.5 * h * v * v; if (dy < 60) G.Ink.sweat(x + dx, y + dy, .9 + R(i + seed) * 1.1, Math.atan2(Math.sin(a) + 2.2 * v, Math.cos(a)) - Math.PI / 2 + Math.PI); }
  }
  function fin(x, y, d, s) { shape([[x - 40 * d * s, y + 14], [x - 20 * d * s, y - 28 * s], [x + 22 * d * s, y - 66 * s, 1], [x + 20 * d * s, y - 20 * s], [x + 44 * d * s, y + 14]], '#5C5F8E', { id: 520 + d, w: 7, shade: [-6 * d, -4, 'rgba(43,10,74,.3)'] }); }
  G.World = { make, sky, waves, plankAt, plankPiece, splash, fin, get PL() { return PL; }, setLen(v) { PL = v; }, PX0, PY0 };
})(window);
