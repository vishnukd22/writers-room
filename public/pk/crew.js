/* PLANKED! crew: the other four prisoners, and one function that poses any of the eight.
   Crew.draw(who, { x, y, s, rot, sq, mood, t, look, seed }) with mood: idle, panic, happy, sad, shock, phew, hot */
(function (G) {
  'use strict';
  const { INK, K, R, lerp, clamp, shape, ell, brush, limb, arm, hand, eye, mouth, MOUTH, sweat } = G.Ink; const { at, local, SH } = G.Cast;
  const M0 = MOUTH.M;
  // Chef Pinch: a lobster who really should not be in a kitchen
  function chef(p) {
    const m = p.m || M0, sc = p.scream || 0, red = sc ? '#FF2B1C' : '#F0462E';
    at(p, (c) => {
      const HL = p.handL || [-92, -150], HR = p.handR || [92, -150], k = p.knock || 0;
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) limb([[d * 24, -62 + i * 10], [d * (52 + i * 6), -58 + i * 14 + k * d * 4], [d * (44 + i * 15), 0]], 9, 7, '#C9341F', { id: 240 + i + d * 4, w: 5 });
      shape([[-30, -44], [-44, -24], [-62, -2], [0, -14], [62, -2], [44, -24], [30, -44]], '#C9341F', { id: 250, w: 6 });
      const claw = (sx, H, id) => { limb(arm([sx, -142], H, 128, sx < 0 ? 1 : -1), 17, 19, red, { id, w: 6 }); const a = Math.atan2(H[1] + 142, H[0] - sx), op = p.snap ?? .3; local(H[0], H[1], a, () => { shape([[-6, 0], [14, 22], [48, 28], [72, 8 + op * 14, 1], [44, 6 + op * 10], [24, 2]], red, { id: id + 1, w: 6, shade: [-5, -5, SH] }); shape([[-10, 6], [2, -28], [44, -42], [80, -8 - op * 16, 1], [46, -8 - op * 8], [22, 2]], red, { id: id + 2, w: 6, shade: [-5, -5, SH] }); }, .9); };
      shape([[-34, -168], [-46, -120], [-42, -70], [-28, -44], [0, -36], [28, -44], [42, -70], [46, -120], [34, -168]], red, { id: 252, w: 7, shade: [-9, -4, SH], inside: () => { for (const y of [-100, -78, -58]) brush([[-60, y - 4], [0, y + 6], [60, y - 4]], 5, { id: 253 + y, color: '#A32313' }); } });
      shape([[-30, -150], [30, -150], [36, -66], [0, -52], [-36, -66]], '#FFFBEF', { id: 255, w: 6, shade: [-6, -4, SH] }); ell(8, -92, 7, 5, '#E8A94F', { w: 3 });
      claw(-36, HL, 256); claw(36, HR, 260);
      local(p.hx || 0, -166 + (p.hy || 0), p.hrot || 0, () => {
        for (const d of [-1, 1]) brush([[d * 22, -58], [d * 58, -112], [d * (92 + (p.sway || 0) * 6), -96 + (p.sway || 0) * 10]], 6, { id: 264 + d, color: '#C9341F' });
        const J = m.open * 28; shape([[-40, -44], [0, -58], [40, -44], [44, -14], [32, 14 + J], [0, 22 + J], [-32, 14 + J], [-44, -14]], red, { id: 266, w: 7, shade: [-7, -4, SH] });
        for (const d of [-1, 1]) limb([[d * 16, -48], [d * 20, -66]], 9, 9, red, { id: 268 + d, w: 5 });
        shape([[-34, -84], [-44, -116], [-60, -142], [-34, -166], [-8, -160], [14, -172], [44, -160], [58, -138], [42, -114], [34, -84], [0, -78]], '#FFFBEF', { id: 270, w: 7, shade: [-10, -4, SH], inside: () => { brush([[-14, -118], [-18, -142]], 4); brush([[14, -118], [18, -142]], 4); } }); limb([[-34, -88], [0, -82], [34, -88]], 15, 15, '#FFFBEF', { id: 271, w: 6 });
        const L = p.look || [0, 0], e = 1 + sc * .35; eye(-21, -62, 15 * e, 16 * e, { look: L, lid: p.lid || 0, skin: red, pr: .26, w: 5.5 }); eye(21, -62, 15 * e, 16 * e, { look: L, lid: p.lid || 0, skin: red, pr: .26, w: 5.5 });
        mouth(0, -16, 52, 38, m, { smile: p.smile ?? .2, w: 5, teeth: [] }); if (m.open < .3) for (const d of [-1, 1]) brush([[d * 3, -26], [d * 18, -20], [d * 30, -30]], 6, { id: 272 + d });
      });
      if (sc) for (const d of [-1, 1]) for (let i = 0; i < 2; i++) { const v = ((p.t || 0) * 1.6 + i * .5 + (d + 1) * .2) % 1; ell(d * (54 + v * 40), -210 - v * 70, 9 + v * 12, 8 + v * 10, '#FFFBEF', { w: 4 }); }
    });
  }
  // Dolores: a mermaid who can't swim
  function dolores(p) {
    const skin = '#F2B08A', m = p.m || M0, sc = p.scream || 0;
    at(p, (c) => {
      const HL = p.handL || [-60, -132], HR = p.handR || [62, -140], w = p.sway || 0;
      shape([[-30, -128], [-40, -88], [-26, -48], [-2, -22], [-46, -14], [-76 + w * 5, 4, 1], [-20, 2], [6, -4], [34, 4], [84 + w * 5, 0, 1], [48, -20], [16, -24], [32, -56], [40, -92], [30, -128]], '#17B8A6', { id: 280, w: 7, shade: [-9, -4, SH], inside: () => { for (let i = 0; i < 4; i++) for (let j = -1; j < 2; j++) brush([[j * 22 - 9 + (i % 2) * 11, -116 + i * 20], [j * 22 + (i % 2) * 11, -109 + i * 20], [j * 22 + 9 + (i % 2) * 11, -116 + i * 20]], 4, { color: '#0E7F78', id: 281 + i * 3 + j }); } });
      const a = (sx, H, id, b) => { const A = arm([sx, -194], H, 122, b); limb(A, 16, 14, skin, { id, w: 5 }); const q = [lerp(A[0][0], A[1][0], .62), lerp(A[0][1], A[1][1], .62)]; ell(q[0], q[1], 17, 14, '#FF8A1E', { id: id + 1, w: 5, rot: Math.atan2(A[1][1] - A[0][1], A[1][0] - A[0][0]) }); hand(H[0], H[1], Math.atan2(H[1] - A[2][1], H[0] - A[2][0]), p.kind || 'open', .66, skin, sx < 0 ? -1 : 1); };
      if (p.armsBack) { a(-28, HL, 290, p.bl ?? 1); a(28, HR, 294, p.br ?? -1); }
      shape([[-24, -212], [-36, -188], [-26, -152], [-34, -118], [0, -110], [34, -118], [26, -152], [36, -188], [24, -212]], '#FF4F8B', { id: 298, w: 7, shade: [-7, -3, SH], inside: () => { c.fillStyle = skin; c.beginPath(); c.moveTo(-22, -224); c.quadraticCurveTo(0, -176, 22, -224); c.fill(); brush([[-23, -216], [0, -186], [23, -216]], 5); } });
      local(p.hx || 0, -214 + (p.hy || 0), p.hrot || 0, () => {
        const J = m.open * 28; shape([[-44, -8], [-62, -48], [-54, -98], [-14, -124], [34, -118], [66, -88], [58, -52], [72, -20], [54, 14 + w * 5], [36, -8], [0, 6]], '#FFB52E', { id: 300, w: 7, shade: [-10, -6, SH], inside: () => { brush([[-40, -92], [4, -104], [46, -80]], 5); brush([[50, -62], [54, -34], [58, -10]], 5); } });
        shape([[-34, -72], [0, -82], [34, -72], [38, -36], [26, 0 + J], [0, 12 + J], [-26, 0 + J], [-38, -36]], skin, { id: 302, w: 6.5, shade: [-7, -3, SH] });
        shape([[-40, -48], [-44, -86], [-4, -104], [40, -90], [42, -56], [20, -76], [-14, -72]], '#FFB52E', { id: 303, w: 6 });
        const L = p.look || [0, 0], e = 1 + sc * .32; for (const d of [-1, 1]) { eye(d * 16, -44, 14 * e, 15 * e, { look: L, lid: Math.max(p.lid || 0, sc ? 0 : .28), skin: '#8FD8E8', pr: .3, w: 5 }); for (let i = 0; i < 3; i++) brush([[d * (22 + i * 4), -54 + i * 5], [d * (31 + i * 4), -62 + i * 6]], 3.6, { start: .9, end: .3 }); }
        ell(-26, -20, 7, 5, '#FF8E9E', { w: 0 }); ell(26, -20, 7, 5, '#FF8E9E', { w: 0 }); if (m.open < .3) { shape([[-15, -10], [-6, -16], [0, -13], [6, -16], [15, -10], [0, 1]], '#E8352B', { id: 305, w: 4.5 }); brush([[-13, -9], [0, -7], [13, -9]], 2.6); } else mouth(0, -16, 44, 38, m, { smile: -.2, w: 5 }); brush([[-2, -28], [4, -24], [-1, -22]], 3.6);
        ell(-37, -20, 5, 5, '#FFFBEF', { w: 4 }); ell(37, -20, 5, 5, '#FFFBEF', { w: 4 });
      });
      if (p.ring) { local(0, -140, 0, () => { c.lineWidth = 30; c.strokeStyle = INK; c.beginPath(); c.ellipse(0, 0, 60 * p.ring, 20 * p.ring, 0, 0, 7); c.stroke(); c.lineWidth = 19; c.strokeStyle = '#FFFBEF'; c.stroke(); c.setLineDash([26, 26]); c.strokeStyle = '#E8352B'; c.stroke(); c.setLineDash([]); }); }
      if (!p.armsBack) { a(-28, HL, 290, p.bl ?? 1); a(28, HR, 294, p.br ?? -1); }
    });
  }
  // Baby Boom: nine months old, forty-year beard
  function boom(p) {
    const skin = '#FFCFA8', m = p.m || M0, sc = p.scream || 0;
    at(p, (c) => {
      const HL = p.handL || [-54, -52], HR = p.handR || [54, -52], k = p.knock || 0;
      for (const d of [-1, 1]) { limb([[d * 18, -30], [d * 24 + k * 4, -14]], 24, 20, skin, { id: 310 + d, w: 5.5 }); shape([[d * 24 - 13 + k * 4, -13], [d * 24 + 10 + k * 4, -14], [d * 24 + 15 + k * 4, 2], [d * 24 - 14 + k * 4, 2]], skin, { id: 313 + d, w: 5 }); }
      const a = (sx, H, id, b) => { limb(arm([sx, -66], H, 58, b), 18, 16, skin, { id, w: 5 }); ell(H[0], H[1], 11, 10, skin, { id: id + 1, w: 5 }); };
      shape([[-26, -86], [-40, -56], [-38, -26], [0, -18], [38, -26], [40, -56], [26, -86]], skin, { id: 316, w: 6.5, shade: [-7, -3, SH] });
      shape([[-42, -46], [0, -38], [42, -46], [38, -20], [16, -12], [0, -6], [-16, -12], [-38, -20]], '#FFFBEF', { id: 317, w: 6, shade: [-6, -3, SH] }); limb([[-8, -38], [8, -36]], 6, 6, '#17B8A6', { w: 4 });
      if (p.armsBack) { a(-30, HL, 318, 1); a(30, HR, 321, -1); }
      local(p.hx || 0, -84 + (p.hy || 0), p.hrot || 0, () => {
        const J = m.open * 26; ell(-58, -44, 12, 15, skin, { id: 324, w: 5 }); ell(58, -44, 12, 15, skin, { id: 325, w: 5 });
        shape([[-46, -92], [0, -108], [46, -92], [60, -50], [46, -8], [0, 4], [-46, -8], [-60, -50]], skin, { id: 326, w: 7, shade: [-9, -5, SH] });
        shape([[-61, -50], [-50, -34], [-30, -34], [0, -38], [30, -34], [50, -34], [61, -50], [60, -6 + J * .5], [38, 22 + J], [14, 34 + J], [0, 46 + J + (p.sway || 0) * 3], [-14, 34 + J], [-38, 22 + J], [-60, -6 + J * .5]], '#7A4524', { id: 327, w: 7, shade: [-9, -6, SH], inside: () => { for (const x of [-34, -14, 10, 32]) brush([[x, 4 + J], [x * .8, 22 + J]], 4); } });
        brush([[0, -104], [-10, -122], [8, -130], [14, -116], [4, -114]], 6, { id: 328, color: '#7A4524', start: .9, end: .5 });
        const L = p.look || [0, 0], e = 1 + sc * .2; eye(-20, -58, 16 * e, 18 * e, { look: L, lid: p.lid || 0, skin, pr: .42, w: 5.5 }); eye(20, -58, 16 * e, 18 * e, { look: L, lid: p.lid || 0, skin, pr: .42, w: 5.5 }); brush([[-36, -84 - sc * 6], [-20, -88 - sc * 8], [-6, -80 - sc * 6]], 9, { color: '#7A4524' }); brush([[6, -80 - sc * 6], [20, -88 - sc * 8], [36, -84 - sc * 6]], 9, { color: '#7A4524' });
        ell(0, -40, 9, 7, '#FF9E8A', { id: 330, w: 4.5 }); if (m.open > .12) mouth(0, -20, 56, 44, m, { smile: -.4, w: 5, teeth: [[-.14, .2, .8]] }); else if (!p.nodummy) { ell(0, -16, 15, 12, '#4FB6FF', { id: 331, w: 5 }); ell(0, -16, 6, 6, '#FFFBEF', { w: 4 }); } else mouth(0, -18, 40, 30, m, { smile: p.smile ?? .8, w: 5 });
        if (sc) for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const v = ((p.t || 0) * 2.2 + i * .25) % 1; sweat(d * (30 + v * 88), -64 - Math.sin(v * Math.PI) * 58 + v * 34, .72, d * (.5 + v * 2)); }
      });
      if (!p.armsBack) { a(-30, HL, 318, 1); a(30, HR, 321, -1); }
    });
  }
  // Tin Tim: a robot who rusts just thinking about it
  function tim(p) {
    const m = p.m || M0, sc = p.scream || 0, tin = '#9FB0C4', rust = '#C9723A';
    at(p, (c) => {
      const HL = p.handL || [-70, -96], HR = p.handR || [70, -96], k = p.knock || 0;
      for (const d of [-1, 1]) { limb([[d * 22, -66], [d * (24 - k * 6), -36], [d * 24, -10]], 14, 14, '#74839A', { id: 340 + d, w: 5.5 }); shape([[d * 24 - 20, -16, 1], [d * 24 + 20, -16, 1], [d * 24 + 23, 2, 1], [d * 24 - 23, 2, 1]], rust, { id: 343 + d, w: 6 }); }
      const a = (sx, H, id, b) => { const A = arm([sx, -142], H, 112, b); limb(A, 12, 12, '#74839A', { id, w: 5.5 }); const g = Math.atan2(H[1] - A[2][1], H[0] - A[2][0]); local(H[0], H[1], g, () => { for (const s of [-1, 1]) limb([[2, s * 3], [16, s * 14], [30, s * 7]], 8, 7, rust, { id: id + 1 + s, w: 5 }); ell(0, 0, 9, 9, tin, { w: 5 }); }); };
      if (p.armsBack) { a(-46, HL, 346, 1); a(46, HR, 350, -1); }
      shape([[-46, -160, 1], [46, -162, 1], [50, -64, 1], [-50, -62, 1]], tin, { id: 354, w: 7, shade: [-10, -5, SH], inside: () => { c.fillStyle = rust; c.beginPath(); c.moveTo(-60, -60); c.lineTo(-60, -96); c.quadraticCurveTo(-24, -100, -14, -60); c.fill(); c.beginPath(); c.moveTo(60, -170); c.lineTo(20, -170); c.quadraticCurveTo(28, -138, 60, -132); c.fill(); } });
      shape([[-26, -140, 1], [22, -141, 1], [24, -100, 1], [-25, -99, 1]], '#FFF3DC', { id: 355, w: 5 }); const n = (p.look?.[0] || 0) + (sc ? Math.sin((p.t || 0) * 40) * .8 : -.4); brush([[-1, -104], [-1 + n * 15, -130]], 4.5, { color: '#E8352B', start: 1, end: 1 });
      for (const q of [[-38, -150], [38, -152], [-40, -74], [40, -76]]) ell(q[0], q[1], 4.5, 4.5, INK, { w: 0 });
      if (!p.armsBack) { a(-46, HL, 346, 1); a(46, HR, 350, -1); }
      const lift = (p.hy || 0) - sc * 16; brush([[0, -160], [-10, -166 + lift * .3], [10, -172 + lift * .5], [-10, -178 + lift * .8], [6, -184 + lift]], 7, { id: 356, start: 1, end: 1 });
      local(p.hx || 0, -180 + lift, p.hrot || 0, () => {
        const J = m.open * 20, sq = sc ? Math.cos((p.t || 0) * 16) : 1; c.scale(sc ? Math.max(.3, Math.abs(sq)) : 1, 1);
        brush([[0, -84], [0, -108]], 7, { start: 1, end: 1 }); ell(0, -114, 9, 9, sc && Math.sin((p.t || 0) * 30) > 0 ? '#FFD84A' : '#E8352B', { id: 357, w: 5 });
        shape([[-44, -84, 1], [44, -86, 1], [48, -2 + J * .5, 1], [-47, 0 + J * .5, 1]], tin, { id: 358, w: 7, shade: [-10, -5, SH], inside: () => { c.fillStyle = rust; c.beginPath(); c.moveTo(60, 20); c.lineTo(10, 20); c.quadraticCurveTo(26, -14, 60, -20); c.fill(); } });
        for (const d of [-1, 1]) shape([[d * 46, -58, 1], [d * 60, -54, 1], [d * 60, -30, 1], [d * 46, -28, 1]], rust, { id: 360 + d, w: 5 });
        const L = p.look || [0, 0], e = 1 + sc * .25; for (const d of [-1, 1]) eye(d * 20, -52, 16 * e, 17 * e, { look: L, lid: p.lid || 0, skin: tin, white: '#FFF1A8', pr: .3, w: 6 });
        const h = 9 + m.open * 24; shape([[-28, -26, 1], [28, -27, 1], [29, -26 + h, 1], [-28, -25 + h, 1]], '#23104A', { id: 362, w: 5, inside: () => { c.strokeStyle = '#FFD84A'; c.lineWidth = 3.4; c.beginPath(); for (let i = 0; i <= 8; i++) { const x = -28 + i * 7, y = -26 + h / 2 + (i % 2 ? 1 : -1) * h * (m.open > .1 ? .34 : .12); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } });
      });
      if (sc) for (let i = 0; i < 4; i++) { const v = ((p.t || 0) * 1.3 + i * .25) % 1, d = i % 2 ? 1 : -1; local(d * (40 + v * 70), -170 - Math.sin(v * Math.PI) * 90 + v * 90, v * 9, () => shape([[-6, -6, 1], [6, -6, 1], [6, 6, 1], [-6, 6, 1]], rust, { w: 4 })); }
    });
  }
  const C = { ...G.Cast, chef, dolores, boom, tim };
  // size of each prisoner next to the others, and how tall they end up (for name tags and hats)
  const SIZE = { granny: [.86, 262], nigel: [.74, 318], duncan: [.7, 330], goat: [.86, 214], chef: [.78, 270], dolores: [.8, 280], boom: [.92, 208], tim: [.8, 250] };
  const f12 = (t) => Math.floor(t * 12 + 1e-4);
  const blink = (t, seed) => { const n = Math.floor(t / 2.7 + seed * .37), a = n * 2.7 - seed + R(n + seed * 9) * 1.4, d = t - a; return d >= 0 && d < .15 ? 1 : 0; };
  function draw(who, o) {
    const t = o.t || 0, sd = o.seed || 1, md = o.mood || 'idle', f = f12(t) + sd * 7, j = (k, a) => (R(f * 3.7 + k) - .5) * 2 * a, base = SIZE[who][0] * (o.s ?? 1);
    const pan = md === 'panic', hap = md === 'happy', shock = md === 'shock', sad = md === 'sad', phew = md === 'phew', hot = md === 'hot', nerv = md === 'idle' || hot;
    const br = Math.sin(t * 3.1 + sd), bounce = hap ? Math.abs(Math.sin(t * 9 + sd)) : 0, tr = pan ? 2.5 : hot ? 1.6 : nerv ? .5 : 0;
    const p = { x: o.x + j(1, tr), y: o.y - bounce * 26 * (o.s ?? 1), s: base, rot: o.rot || 0, sq: (o.sq || 0) + br * .008 + (hap ? (bounce < .15 ? -.09 : .04) : 0) + (phew ? Math.sin(Math.min(1, (t % 100)) * 0) : 0), flip: o.flip, t, scream: pan ? 1 : 0, look: o.look || (sad ? [0, .9] : hot ? [Math.sin(t * 2 + sd) > 0 ? .5 : -.5, .3] : [Math.sin(t * .7 + sd * 2) * .7, 0]), lid: sad ? .35 : hap ? 0 : blink(t, sd), sway: Math.sin(t * 3 + sd), knock: pan || hot ? Math.sin(t * 28) * .9 : 0, m: o.m || (pan ? MOUTH.WAH : hap ? MOUTH.AH : shock ? MOUTH.O : phew ? MOUTH.O : hot ? (f % 8 < 5 ? MOUTH.E : MOUTH.M) : M0), hy: hap ? 0 : pan ? j(4, 4) : 0 };
    const up = (x, y, a = 14) => { p.handL = [-x + j(5, a), y + j(6, a)]; p.handR = [x + j(7, a), y + j(8, a)]; };
    switch (who) {
      case 'granny': if (pan) { p.bagRot = Math.sin(t * 15) * 2.2; p.handL = [-46 + Math.sin(t * 15) * 30, -128 + Math.cos(t * 15) * 22]; p.handR = [58, -150 + j(6, 10)]; p.kind = 'fist'; } else if (hap) { up(56, -160, 6); p.kind = 'open'; p.bl = -1; p.br = 1; p.bagRot = Math.sin(t * 9); p.armsBack = 1; p.reach = 92; } else if (phew) p.handR = [20, -150]; p.bun = Math.sin(t * 5) * (pan ? 1 : .2); C.granny(p); break;
      case 'nigel': if (pan) { p.bagIn = .5 + .5 * Math.sin(t * 26); p.m = M0; p.handR = [6, -268]; p.handL = [-58, -112]; p.caseRot = Math.sin(t * 19) * .3; p.hy = j(3, 5); p.tie = Math.sin(t * 18) * .6; p.scream = 1; } else if (hap) { up(92, -330, 8); p.kind = 'open'; p.armsBack = 1; p.case = false; p.tie = Math.sin(t * 9); } else if (hot) { p.handL = [-14, -204]; p.handR = [18, -198]; p.case = false; } else { p.handR = [40, -128]; p.handL = [-58, -112]; } C.nigel(p); break;
      case 'duncan': if (pan) { up(186, -400); p.kind = 'splay'; p.armsBack = 1; p.leg = .2 + .2 * Math.sin(t * 22); } else if (hap) { up(150, -400, 5); p.armsBack = 1; } else if (shock) { up(60, -310, 2); } if (nerv && !hot) { p.handL = [-34, -318]; p.handR = [34, -318]; p.m = f % 10 < 6 ? MOUTH.E : MOUTH.M; } C.duncan(p); break;
      case 'goat': p.chew = t * (pan ? 9 : 7); p.m = undefined; p.scream = 0; p.x = o.x; p.ear = Math.sin(t * 3 + sd) > .9 ? 1 : 0; if (o.look) { p.lookL = o.look; p.lookR = o.look; } p.leg = hap ? Math.sin(t * 18) * .5 : 0; C.goat(p); break;
      case 'chef': if (pan || hap) { up(118, -232, pan ? 12 : 5); p.snap = .5 + .5 * Math.sin(t * 24); } else if (hot) { p.handL = [-70, -118]; p.handR = [70, -118]; p.snap = .5 + .5 * Math.sin(t * 30); } C.chef(p); break;
      case 'dolores': if (pan) { p.ring = .75 + ((t * 1.2 + sd) % 1) * .75; p.handR = [16, -206]; p.handL = [-14, -200]; p.m = MOUTH.O; p.scream = 1; } else if (hap) { up(84, -300, 6); p.armsBack = 1; p.bl = -1; p.br = 1; } else if (hot) { p.handL = [-30, -238]; p.handR = [30, -238]; p.armsBack = 0; } p.rot += Math.sin(t * 2.2 + sd) * .035; C.dolores(p); break;
      case 'boom': if (pan) { up(62, -108, 12); } else if (hap) { up(58, -124, 4); p.nodummy = 1; p.m = MOUTH.A; } C.boom(p); break;
      case 'tim': if (pan || hap) up(92, -236, pan ? 12 : 4); if (pan) p.armsBack = 1; C.tim(p); break;
    }
    if ((hot || pan) && who !== 'goat') { const H = SIZE[who][1] * (o.s ?? 1); for (let i = 0; i < (hot ? 4 : 2); i++) { const v = (t * 1.5 + R(i * 3.7 + sd)) % 1, d = i % 2 ? 1 : -1; if (v < .8) sweat(o.x + d * (30 + v * 60) * (o.s ?? 1), o.y - H * .92 + (v * v * 90 - v * 40) * (o.s ?? 1), .5 * (o.s ?? 1), d * (.9 + v)); } }
  }
  G.Crew = { draw, SIZE, NAMES: { granny: 'Granny Grapeshot', nigel: 'Nigel from Accounts', duncan: 'Big Duncan', goat: 'The Goat', chef: 'Chef Pinch', dolores: 'Dolores', boom: 'Baby Boom', tim: 'Tin Tim' }, BIO: { granny: 'Has a cannon in her handbag', nigel: 'Boarded the wrong ferry', duncan: 'Strong. Scared of everything', goat: 'Just a goat', chef: 'A lobster who cooks', dolores: "A mermaid who can't swim", boom: 'A baby with a beard', tim: 'A robot who hates water' } };
})(window);
