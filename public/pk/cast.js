/* PLANKED! cast. Every character is drawn from parts, standing on (0,0), so they can blink, talk, stretch and panic.
   Each function takes one plain object describing the pose. */
(function (G) {
  'use strict';
  const { INK, K, R, lerp, clamp, trace, shape, ell, ellPts, brush, limb, arm, hand, eye, mouth, sweat } = G.Ink;
  const SH = 'rgba(43,10,74,.27)';
  function at(p, fn) { const c = K.c, q = p.sq || 0; c.save(); c.translate(p.x || 0, p.y || 0); c.rotate(p.rot || 0); c.scale((p.s || 1) * (1 - q * .62) * (p.flip || 1), (p.s || 1) * (1 + q)); fn(c); c.restore(); }
  const local = (x, y, r, fn, sx = 1, sy = sx) => { const c = K.c; c.save(); c.translate(x, y); c.rotate(r); c.scale(sx, sy); fn(c); c.restore(); };

  // ------------------------------------------------------------------ CAPTAIN CRUMB: a bucket-sized man under a table-sized hat
  function crumb(p) {
    const skin = '#F6A45C', m = p.m, op = m.open, big = Math.max(0, op - .6), t = p.turn || 0, sway = p.sway || 0;
    at(p, (c) => {
      const HL = p.handL || [-96, -70], HR = p.handR || [96, -70], hy = -262 - op * 34 + (p.hy || 0), hx = (p.hx || 0) + t * 10;
      // coat tails drag behind
      shape([[-40, -120], [-92, -60], [-150 + sway * 20, -14], [-190 + sway * 34, 4, 1], [-120 + sway * 10, 4], [-40, -4]], '#A81E1E', { id: 11 });
      // legs
      limb([[-24, -60], [-26, -34], [-28, -14]], 11, 11, '#3A2560', { id: 12, w: 5 }); limb([[24, -60], [27, -34], [30, -14]], 11, 11, '#3A2560', { id: 13, w: 5 });
      for (const [bx, d] of [[-34, -1], [38, 1]]) shape([[bx - 16, -22], [bx + 14, -22], [bx + 18 + d * 4, -8], [bx + 26 + d * 6, 2], [bx - 18, 2]], '#4B2E22', { id: 14 + d, w: 6 });
      const back = p.armBack || [], sleeve = (sx, H, id, bend, kind, ang, flip) => {
        const a = arm([sx, -146], H, 118, bend);
        limb(a, 30, 46, '#E8352B', { id, w: 6 });
        const g = Math.atan2(H[1] - a[2][1], H[0] - a[2][0]), an = ang ?? g;
        hand(H[0] + Math.cos(g) * 24, H[1] + Math.sin(g) * 24, an, kind, .84, skin, flip);
        local(H[0], H[1], g, () => shape([[-12, -29], [12, -32], [17, 0], [12, 32], [-12, 29], [-7, 0]], '#FFD84A', { id: id + 1, w: 6 }));
      };
      if (p.behindL) sleeve(-54, HL, 20, p.bendL ?? 1, p.kindL || 'fist', p.angL, p.flipL || -1);
      if (p.behindR) sleeve(54, HR, 24, p.bendR ?? -1, p.kindR || 'fist', p.angR, p.flipR || 1);
      // coat
      shape([[-30, -176], [-64, -150], [-78, -90], [-104 + sway * 5, -26, 1], [-62, -20], [-30, -28], [0, -20], [34, -28], [66, -20], [108 + sway * 6, -30, 1], [80, -92], [64, -150], [30, -176]], '#E8352B', { id: 28, shade: [-16, -7, SH], inside: () => {
        c.fillStyle = '#FFF3DC'; c.beginPath(); c.moveTo(-20, -190); c.lineTo(22, -190); c.lineTo(34, -92); c.lineTo(46, 0); c.lineTo(-38, 0); c.lineTo(-30, -92); c.fill();
        brush([[-24, -178], [-32, -100], [-42, -10]], 6, { id: 29 }); brush([[24, -178], [36, -100], [50, -10]], 6, { id: 30 });
        c.fillStyle = '#4B2E22'; c.fillRect(-130, -94, 260, 21); brush([[-90, -95], [0, -91], [90, -97]], 5, { id: 31 }); brush([[-90, -73], [0, -69], [90, -75]], 5, { id: 32 });
      } });
      shape([[-19, -102], [21, -104], [22, -64], [-18, -62]], '#FFD84A', { id: 33, w: 6, inside: () => { c.fillStyle = '#4B2E22'; c.fillRect(-8, -94, 18, 20); } });
      ell(1, -130, 6, 6, '#FFD84A', { id: 34, w: 4 }); ell(2, -42, 6, 6, '#FFD84A', { id: 35, w: 4 });

      if (p.under) { sleeve(-54, HL, 20, p.bendL ?? 1, p.kindL || 'fist', p.angL, p.flipL || -1); sleeve(54, HR, 24, p.bendR ?? -1, p.kindR || 'fist', p.angR, p.flipR || 1); }
      // ------- head
      local(hx, hy + 96, p.hrot || 0, () => {
        c.translate(0, -96);
        const J = op * 92, jw = 118 + op * 12 + big * 34, cr = big * -14;
        // ears + ring
        ell(-88 - cr, -6, 20, 26, skin, { id: 40, w: 6 }); ell(90 + cr, -8, 18, 24, skin, { id: 41, w: 6 });
        c.lineWidth = 9; c.strokeStyle = INK; c.beginPath(); c.arc(-98, 30, 12, 0, 7); c.stroke(); c.lineWidth = 4.5; c.strokeStyle = '#FFD84A'; c.stroke();
        shape([[-60, -96], [0, -108], [60, -96], [80, -34], [jw, 30 + J * .3], [jw * .8, 88 + J * .85], [22, 108 + J], [-30, 108 + J], [-jw * .82, 86 + J * .85], [-jw, 26 + J * .3], [-80, -34]], skin, { id: 42, w: 8, shade: [-15, -8, SH], inside: () => {
          // five o'clock shadow
          c.fillStyle = '#B9707A'; c.beginPath(); c.moveTo(-160, 24 + J * .2); c.quadraticCurveTo(-70, 20, -34 + t * 16, 34); c.lineTo(40 + t * 16, 34); c.quadraticCurveTo(80, 18, 160, 20 + J * .2); c.lineTo(160, 260); c.lineTo(-160, 260); c.fill();
          c.fillStyle = INK; for (let i = 0; i < 20; i++) { const a = R(i * 7.7) * 2 - 1, b = R(i * 3.1); c.fillRect(a * jw * .82, 52 + b * 44 + J * .85, 4, 7); }
        } });
        mouth(t * 16, 44, 158, 92, m, { smile: p.smile || 0, w: 7 });
        // chin tuft
        shape([[-16 + t * 10, 100 + J], [18 + t * 10, 100 + J], [10 + t * 12 + sway * 6, 128 + J], [-8 + t * 14 + sway * 16, 156 + J, 1], [-12 + t * 10, 126 + J]], INK, { id: 44, w: 3 });
        // eyes: one far too big, one far too small
        const L = p.look || [0, 0], e = p.eye ?? 1;
        eye(-32 + t * 20, -44, 41 * e, 47 * e, { look: L, lid: p.lidL ?? p.lid ?? 0, low: p.low || 0, skin, pr: p.pr ?? .22, veins: p.veins, tilt: .22, w: 7 });
        eye(38 + t * 20, -36, 24 * e, 27 * e, { look: L, lid: p.lidR ?? p.lid ?? 0, low: p.low || 0, skin, pr: p.pr ? p.pr * 1.2 : .3, tilt: -.25, w: 7 });
        // nose
        shape([[-10 + t * 24, -22], [12 + t * 26, -22], [24 + t * 34, 14], [30 + t * 38, 30], [6 + t * 34, 42], [-20 + t * 30, 30], [-14 + t * 28, 10]], '#EE6A3C', { id: 47, w: 6.5, shade: [-6, -5, SH] });
        // moustache, thin and curly and proud
        const mu = (p.tash || 0) - op * 5; for (const d of [-1, 1]) brush([[(4 + t * 30 * d) * d, 40], [d * 48 + t * 22, 34 + mu], [d * 94 + t * 14, 48 + mu * 1.5], [d * 130 + t * 8, 26 + mu * 2.4], [d * 124 + t * 8, 2 + mu * 2.6], [d * 104 + t * 8, 8 + mu * 2.5], [d * 110 + t * 8, 22 + mu * 2.4]], 13, { id: 48 + d, start: .7, end: .3 });
        // brows
        const bl = p.browL ?? 0, br = p.browR ?? 0, an = p.brow ?? 1; // an: 1 furious, -1 worried
        brush([[-86 + t * 20, -94 - bl - an * 8], [-46 + t * 20, -96 - bl + an * 4], [-4 + t * 20, -82 - bl + an * 15]], 23, { id: 51, start: .5, end: .9 });
        brush([[14 + t * 20, -68 - br + an * 13], [44 + t * 20, -78 - br], [74 + t * 20, -78 - br - an * 13]], 20, { id: 52, start: .9, end: .5 });
        // ------- the hat
        const H = p.hat || {}; local((H.x || 0), -112 + (H.y || 0), (H.rot || 0) - .06, () => {
          c.scale(1 - (H.sq || 0) * .4, 1 + (H.sq || 0)); const fl = H.flop || 0;
          brush([[128, -70], [196, -150 - fl * 30], [262, -158 + fl * 50], [286, -96 + fl * 70]], 46, { id: 53, start: .35, end: .12 }); brush([[132, -72], [196, -144 - fl * 30], [256, -150 + fl * 50], [276, -104 + fl * 70]], 28, { id: 54, color: '#17B8A6', start: .35, end: .12 });
          shape([[-244, -38 + fl * 34], [-196, 2 + fl * 12], [-104, 24], [0, 30], [106, 22], [200, -6 + fl * 12], [250, -62 + fl * 36], [186, -72 + fl * 10], [132, -124], [72, -190], [-6, -222 + fl * -8], [-76, -178], [-126, -110], [-184, -58 + fl * 10]], '#46307A', { id: 55, w: 9, shade: [-20, -12, 'rgba(20,4,44,.4)'], inside: () => {
            brush([[-246, -28 + fl * 34], [-196, 0 + fl * 12], [-104, 20], [0, 25], [106, 18], [200, -10 + fl * 12], [252, -62 + fl * 36]], 24, { id: 56, color: '#FFD84A', start: .8, end: .8 });
            brush([[-250, -48 + fl * 34], [-196, -14 + fl * 12], [-104, 6], [0, 11], [106, 4], [200, -24 + fl * 12], [250, -78 + fl * 36]], 5, { id: 57, start: .8, end: .8 });
          } });
          // a bitten biscuit and crossbones
          for (const d of [-1, 1]) { limb([[-46 * d, -36], [46 * d, -122]], 12, 12, '#FFF3DC', { id: 58 + d, w: 5 }); for (const e2 of [-1, 1]) { const ex = 46 * d * e2, ey = -79 - 43 * e2; ell(ex - 6, ey - 4, 8, 8, '#FFF3DC', { w: 0 }); ell(ex + 6, ey + 3, 8, 8, '#FFF3DC', { w: 0 }); } }
          shape([[-34, -108], [-4, -118], [16, -112], [14, -98], [30, -96], [36, -78], [26, -52], [0, -42], [-28, -50], [-38, -78]], '#E8A94F', { id: 61, w: 6, shade: [-6, -5, SH] }); c.fillStyle = INK; for (const q of [[-14, -92], [6, -84], [-16, -66], [10, -60]]) { c.beginPath(); c.arc(q[0], q[1], 4.2, 0, 7); c.fill(); }
        });
      });
      if (!p.behindL && !p.under) sleeve(-54, HL, 20, p.bendL ?? 1, p.kindL || 'fist', p.angL, p.flipL || -1);
      if (!p.behindR && !p.under) sleeve(54, HR, 24, p.bendR ?? -1, p.kindR || 'fist', p.angR, p.flipR || 1);
    });
  }

  // ------------------------------------------------------------------ MISTER CHUNK: an upside-down pear with a sword and a conscience
  function sword(x, y, ang, s = 1, bend = 0) {
    local(x, y, ang, (c) => {
      const b = bend * 46;
      shape([[20, -13], [120, -22 + b * .4], [220, -30 + b], [296, -58 + b * 2, 1], [262, 8 + b * 1.7], [180, 26 + b * .8], [90, 20 + b * .2], [20, 13]], '#D5EEF0', { id: 70, w: 7, shade: [2, -14, 'rgba(23,100,130,.38)'] });
      brush([[56, -7], [130, -11 + b * .5], [204, -18 + b * .9]], 5, { id: 71, color: '#fff' });
      shape([[4, -36], [24, -40], [26, 0], [24, 40], [4, 34], [10, 0]], '#FFD84A', { id: 72, w: 6 }); limb([[8, 0], [-36, 0]], 19, 19, '#8A4B2A', { id: 73, w: 6 }); ell(-46, 0, 12, 12, '#FFD84A', { id: 74, w: 5 });
    }, s);
  }
  function chunk(p) {
    const skin = '#F3B48C', t = p.turn || 0, br = p.breath || 0;
    at(p, (c) => {
      const HL = p.handL || [-250, -190], HR = p.handR || [250, -250];
      const armL = () => { const a = arm([-204, -474], HL, 330, p.bendL ?? 1); limb(a, 74, 92, skin, { id: 80, w: 8, bands: (P) => brush([[P[14][0] - 40, P[14][1] - 14], [P[14][0], P[14][1] + 8], [P[14][0] + 44, P[14][1] - 10]], 5, { id: 81 }) }); const g = Math.atan2(HL[1] - a[2][1], HL[0] - a[2][0]); hand(HL[0] + Math.cos(g) * 34, HL[1] + Math.sin(g) * 34, p.angL ?? g, p.kindL || 'fist', 2.3, skin, p.flipL || -1); };
      const armR = () => { const a = arm([204, -474], HR, 330, p.bendR ?? -1); limb(a, 74, 92, skin, { id: 82, w: 8 }); const g = Math.atan2(HR[1] - a[2][1], HR[0] - a[2][0]), hx = HR[0] + Math.cos(g) * 34, hy = HR[1] + Math.sin(g) * 34; if (p.sword !== false) sword(hx, hy, p.sAng ?? g, 1, p.sBend || 0); hand(hx, hy, p.angR ?? p.sAng ?? g, p.kindR || 'grip', 2.3, skin, 1); };
      if (p.behindL) armL(); if (p.behindR) armR();
      // little legs, tiny feet
      for (const d of [-1, 1]) { limb([[46 * d, -118], [50 * d, -60], [50 * d, -20]], 54, 26, '#6B3FA0', { id: 84 + d, w: 7 }); shape([[50 * d - 24, -26], [50 * d + 20, -26], [50 * d + 24 + d * 10, -6], [50 * d + 30 + d * 12, 3], [50 * d - 28 + d * 8, 3]], '#4B2E22', { id: 87 + d, w: 7 }); }
      shape([[-88, -150], [-60, -96], [0, -84], [60, -96], [88, -150], [0, -190]], '#6B3FA0', { id: 90, w: 8 });
      // the body
      const B = br * 6, body = [[-84, -128], [-150 - B, -216], [-214 - B, -330], [-248, -440], [-228, -530], [-150, -584], [0, -600 - B * .5], [150, -584], [228, -530], [248, -440], [214 + B, -330], [150 + B, -216], [84, -128], [0, -110]];
      shape(body, skin, { id: 92, w: 10, shade: [-26, -8, SH], inside: () => {
        const hem = (x) => -236 + Math.pow(Math.abs(x) / 180, 2) * -26 - B * 2;
        c.save(); c.beginPath(); c.moveTo(-300, -700); c.lineTo(300, -700); c.lineTo(300, hem(300)); for (let x = 300; x >= -300; x -= 30) c.lineTo(x, hem(x) + Math.sin(x * .09) * 5); c.closePath(); c.clip();
        c.fillStyle = '#17B8A6'; c.fillRect(-320, -720, 640, 640);
        for (let i = 0; i < 6; i++) { const y = -584 + i * 66; brush([[-280, y - 24], [-120, y + 14], [0, y + 22 + B], [120, y + 14], [280, y - 24]], 31, { id: 93 + i, color: '#FFF3DC', start: .9, end: .9, amp: 2 }); }
        c.restore();
        brush([[-210, hem(210) - 2], [-100, hem(100) + 5], [0, hem(0) + 1], [100, hem(100) + 6], [210, hem(210)]], 8, { id: 100, start: .8, end: .8 });
        brush([[-8, -172], [2, -162], [12, -172]], 7, { id: 101 }); for (let i = 0; i < 4; i++) brush([[-24 + i * 14, -208 + (i % 2) * 6], [-20 + i * 14, -196 + (i % 2) * 6]], 3.5, { id: 102 + i });
      } });
      // the head: an egg on a cliff
      local((p.hx || 0) + t * 26, -566 + (p.hy || 0), p.hrot || 0, () => {
        ell(-60, -40, 15, 19, skin, { id: 110, w: 6 }); ell(60, -40, 15, 19, skin, { id: 111, w: 6 });
        shape([[-50, -98], [0, -114], [50, -98], [58, -46], [66, 0], [40, 36], [0, 42], [-40, 36], [-66, 0], [-58, -46]], skin, { id: 112, w: 8, shade: [-9, -5, SH], inside: () => { c.fillStyle = '#C99089'; c.beginPath(); c.moveTo(-90, -6); c.quadraticCurveTo(0, -22, 90, -6); c.lineTo(90, 70); c.lineTo(-90, 70); c.fill(); } });
        // bandana
        shape([[-58, -72], [-54, -104], [0, -128], [54, -104], [58, -72], [0, -84]], '#6B3FA0', { id: 113, w: 7, inside: () => { c.fillStyle = '#FFD84A'; for (const q of [[-34, -98], [-6, -108], [22, -96], [44, -90], [-14, -90]]) { c.beginPath(); c.arc(q[0], q[1], 5, 0, 7); c.fill(); } } });
        const kn = p.sway || 0; shape([[-54, -84], [-84, -94 + kn * 6], [-104, -76 + kn * 12, 1], [-80, -72 + kn * 6], [-92, -52 + kn * 14, 1], [-56, -72]], '#6B3FA0', { id: 114, w: 6 });
        const L = p.look || [0, 0], e = p.eye ?? 1, S = p.sad ?? 1;
        eye(-19 + t * 16, -48, 14 * e, 16 * e, { look: L, lid: p.lid || 0, low: p.low || 0, skin, pr: .4, tilt: -.35 * S, w: 5 }); eye(19 + t * 16, -48, 14 * e, 16 * e, { look: L, lid: p.lid || 0, low: p.low || 0, skin, pr: .4, tilt: .35 * S, w: 5 });
        const bh = (p.browH || 0) + (e - 1) * 14; brush([[-40 + t * 16, -66 - bh + S * 5], [-24 + t * 16, -74 - bh], [-8 + t * 16, -76 - bh - S * 7]], 9, { id: 115, start: .6, end: .6 }); brush([[8 + t * 16, -76 - bh - S * 7], [24 + t * 16, -74 - bh], [40 + t * 16, -66 - bh + S * 5]], 9, { id: 116, start: .6, end: .6 });
        mouth(t * 14, 8, 62, 30, p.m, { smile: p.smile ?? -.7, w: 5, teeth: [[-.6, -.1, 1], [.2, .6, .8]] });
        if (p.m.open < .4) brush([[-14 + t * 14, 24 + p.m.open * 20], [t * 14, 29 + p.m.open * 20], [14 + t * 14, 24 + p.m.open * 20]], 5, { id: 117 });
        shape([[-10 + t * 20, -34], [10 + t * 20, -34], [24 + t * 24, -12], [14 + t * 24, 1], [-14 + t * 24, 1], [-24 + t * 24, -12]], '#EE8A6A', { id: 118, w: 6, shade: [-5, -4, SH] });
      });
      if (!p.behindL) armL(); if (!p.behindR) armR();
    });
  }

  // ------------------------------------------------------------------ THE CREW
  const M0 = { open: 0, wide: .8, teeth: 0 };
  // Big Duncan: arms like hams, heart like a pudding
  function duncan(p) {
    const skin = '#D9824F', m = p.m || M0, sc = p.scream || 0;
    at(p, (c) => {
      const HL = p.handL || [-34, -330], HR = p.handR || [34, -330], leg = p.leg || 0;
      for (const d of [-1, 1]) { limb([[34 * d, -104], [40 * d + leg * 30, -56 - leg * 24], [36 * d + leg * 6, -14 - leg * 30]], 34, 17, skin, { id: 120 + d, w: 6 }); const fx = 38 * d + leg * 6, fy = -leg * 30; shape([[fx - 18, fy - 18], [fx + 14, fy - 18], [fx + 26, fy + 2], [fx - 20, fy + 2]], '#FFF3DC', { id: 123 + d, w: 6 }); }
      const a = (sx, H, b, id) => { const A = arm([sx, -286], H, 214, b); limb(A, 74, 40, skin, { id, w: 7 }); hand(H[0], H[1], Math.atan2(H[1] - A[2][1], H[0] - A[2][0]), p.kind || 'fist', 1.25, skin, sx < 0 ? -1 : 1); };
      if (p.armsBack) { a(-132, HL, p.bl ?? -1, 126); a(132, HR, p.br ?? 1, 127); }
      shape([[-46, -126], [-70, -190], [-150, -262], [-162, -318], [-96, -350], [0, -340], [96, -350], [162, -318], [150, -262], [70, -190], [46, -126], [0, -112]], skin, { id: 128, w: 8, shade: [-16, -6, SH], inside: () => {
        c.fillStyle = '#FFD84A'; c.beginPath(); c.moveTo(-84, -370); c.quadraticCurveTo(-74, -270, -120, -236); c.lineTo(-60, -100); c.lineTo(60, -100); c.lineTo(120, -236); c.quadraticCurveTo(74, -270, 84, -370); c.quadraticCurveTo(0, -270, -84, -370); c.fill();
        brush([[-86, -364], [-76, -272], [-126, -232]], 6, { id: 129 }); brush([[86, -364], [76, -272], [126, -232]], 6, { id: 130 }); brush([[-66, -336], [0, -292], [66, -336]], 6, { id: 131 }); } });
      shape([[-50, -138], [0, -126], [50, -138], [54, -104], [22, -96], [0, -86], [-22, -96], [-54, -104]], '#E8352B', { id: 132, w: 7 });
      local(p.hx || 0, -346 + (p.hy || 0), p.hrot || 0, () => {
        const J = m.open * 40; shape([[-36, -72], [0, -78], [36, -72], [40, -30], [38 + m.open * 10, 6 + J], [0, 22 + J], [-38 - m.open * 10, 6 + J], [-40, -30]], skin, { id: 134, w: 7, shade: [-7, -4, SH] });
        shape([[-42, -56], [-52, -82], [-38, -104], [-16, -100], [-4, -122], [22, -118], [26, -98], [46, -96], [52, -76], [42, -56], [0, -66]], '#B5471F', { id: 135, w: 6, shade: [-6, -5, SH], inside: () => { brush([[-20, -98], [-6, -88], [-12, -76]], 4, { id: 137 }); brush([[24, -100], [28, -86], [18, -78]], 4, { id: 138 }); } });
        limb([[-40, -56], [0, -62], [40, -56]], 12, 12, '#FFF3DC', { id: 136, w: 5 });
        const L = p.look || [0, 0], e = 1 + sc * .5; eye(-17, -34, 15 * e, 17 * e, { look: L, lid: p.lid || 0, skin, pr: .24 - sc * .08, w: 5 }); eye(17, -34, 15 * e, 17 * e, { look: L, lid: p.lid || 0, skin, pr: .24 - sc * .08, w: 5 });
        mouth(0, -6, 58, 46, m, { smile: -.8, w: 5, teeth: [[-.7, -.2, .8], [-.2, .25, .8], [.25, .7, .8]] });
      });
      if (!p.armsBack) { a(-132, HL, p.bl ?? -1, 126); a(132, HR, p.br ?? 1, 127); }
    });
  }
  // Granny Grapeshot: ninety percent bun
  function granny(p) {
    const skin = '#FFD2B0', m = p.m || M0, sc = p.scream || 0;
    at(p, (c) => {
      const HL = p.handL || [-52, -46], HR = p.handR || [54, -46], k = p.knock || 0;
      for (const d of [-1, 1]) { limb([[16 * d, -34], [14 * d - k * d * 9, -20], [18 * d, -6]], 9, 9, skin, { id: 140 + d, w: 5 }); shape([[18 * d - 13, -9], [18 * d + 10, -10], [18 * d + 15, 2], [18 * d - 14, 2]], '#E8352B', { id: 143 + d, w: 5 }); }
      if (p.bag !== false) local(HL[0] - 4, HL[1] + 2, (p.bagRot || 0), () => { c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.arc(0, 12, 17, Math.PI, 0); c.stroke(); limb([[4, 22], [-28, 2]], 26, 30, '#5C5470', { id: 147, w: 5 }); ell(-30, 1, 9, 12, INK, { id: 148, w: 3, rot: -.6 }); shape([[-28, 16], [26, 14], [34, 54], [-34, 56]], '#6B3FA0', { id: 146, w: 6, shade: [-6, -4, SH] }); ell(0, 24, 6, 5, '#FFD84A', { id: 149, w: 4 }); });
      const a = (sx, H, b, id) => { limb(arm([sx, -92], H, p.reach || 66, b), 17, 15, '#FF8FB1', { id, w: 5 }); hand(H[0], H[1], Math.atan2(H[1] + 80, H[0] - sx), p.kind || 'fist', .62, skin, sx < 0 ? -1 : 1); };
      if (p.armsBack) { a(-30, HL, p.bl ?? 1, 164); a(30, HR, p.br ?? -1, 165); }
      shape([[-22, -108], [-34, -80], [-46, -28], [0, -22], [46, -28], [34, -80], [22, -108]], '#8E5BC7', { id: 150, w: 6, shade: [-8, -4, SH], inside: () => { c.fillStyle = '#FF8FB1'; c.beginPath(); c.moveTo(-60, -130); c.lineTo(-10, -130); c.lineTo(-16, -44); c.lineTo(-60, -40); c.fill(); c.beginPath(); c.moveTo(60, -130); c.lineTo(10, -130); c.lineTo(16, -44); c.lineTo(60, -40); c.fill(); brush([[-10, -112], [-16, -44], [-50, -42]], 5, { id: 151 }); brush([[10, -112], [16, -44], [50, -42]], 5, { id: 152 }); } });
      local(0, -112 + (p.hy || 0), p.hrot || 0, () => {
        const J = m.open * 30, bb = p.bun || 0;
        shape([[-56, -86], [-74, -132], [-46 + bb * 8, -180], [4 + bb * 12, -194], [52 + bb * 8, -176], [74, -128], [54, -84], [0, -72]], '#CFC9DE', { id: 154, w: 7, shade: [-14, -8, SH], inside: () => { brush([[-60, -104], [-52, -150], [-6, -176], [44, -156], [48, -116], [14, -98], [-22, -112], [-24, -140], [4, -150], [20, -132]], 6, { id: 155, seg: 7 }); } });
        brush([[34, -152], [92, -196]], 9, { id: 158, color: '#E8352B', start: .9, end: .7 });
        shape([[-44, -76], [0, -90], [44, -76], [50, -36], [40, 2 + J], [0, 14 + J], [-40, 2 + J], [-50, -36]], skin, { id: 159, w: 7, shade: [-8, -4, SH] });
        for (const d of [-1, 1]) shape([[0, -94], [36 * d, -92], [56 * d, -66], [54 * d, -40, 1], [40 * d, -62], [16 * d, -74]], '#CFC9DE', { id: 160 + d, w: 6 });
        const L = p.look || [0, 0], e = 1 + sc * .28; eye(-22, -38, 20 * e, 20 * e, { look: L, lid: p.lid || 0, skin, pr: .24, w: 7 }); eye(22, -38, 20 * e, 20 * e, { look: L, lid: p.lid || 0, skin, pr: .24, w: 7 }); brush([[-5, -40], [0, -43], [5, -40]], 6);
        shape([[-6, -26], [6, -26], [10, -12], [-10, -12]], '#FF9E8A', { id: 162, w: 4.5 });
        mouth(0, m.open < .07 ? 1 : -4, m.open < .07 ? 34 : 54, 36, m, { smile: -.45, w: m.open < .07 ? 3.6 : 5, teeth: [[-.1, .3, 1]] });
      });
      if (!p.armsBack) { a(-30, HL, p.bl ?? 1, 164); a(30, HR, p.br ?? -1, 165); }
    });
  }
  // Nigel from Accounts: a pencil who boarded the wrong ferry
  function nigel(p) {
    const skin = '#FFC79A', m = p.m || M0, sc = p.scream || 0;
    at(p, (c) => {
      const HL = p.handL || [-42, -120], HR = p.handR || [30, -276], k = p.knock || 0;
      for (const d of [-1, 1]) { limb([[13 * d, -134], [15 * d - k * d * 10, -70], [17 * d, -12]], 21, 17, '#5C6B8A', { id: 170 + d, w: 6 }); shape([[17 * d - 14, -14], [17 * d + 10, -14], [17 * d + 26, 2], [17 * d - 16, 2]], '#2F2440', { id: 173 + d, w: 5 }); }
      const a = (sx, H, b, id) => { const A = arm([sx, -236], H, 150, b); limb(A, 19, 21, '#FFFBEF', { id, w: 6 }); hand(H[0], H[1], Math.atan2(H[1] - A[2][1], H[0] - A[2][0]), p.kind || 'fist', .82, skin, sx < 0 ? -1 : 1); };
      if (p.case !== false) local(HL[0] - 2, HL[1] + 10, p.caseRot || 0, () => { shape([[-34, 10], [34, 8], [36, 54], [-36, 56]], '#8A4B2A', { id: 176, w: 6, shade: [-7, -5, SH] }); c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.arc(0, 8, 11, Math.PI, 0); c.stroke(); ell(0, 22, 5, 5, '#FFD84A', { w: 4 }); });
      if (p.armsBack) { a(-28, HL, p.bl ?? 1, 190); a(28, HR, p.br ?? -1, 191); }
      shape([[-24, -258], [-34, -230], [-28, -140], [0, -128], [28, -140], [34, -230], [24, -258]], '#FFFBEF', { id: 177, w: 7, shade: [-8, -3, SH], inside: () => { c.fillStyle = '#3A2560'; c.fillRect(-60, -146, 120, 12); } });
      const nk = -300 + (p.hy || 0); limb([[0, -250], [(p.hx || 0) * .4, (nk - 250) / 2], [p.hx || 0, nk]], 19, 17, skin, { id: 178, w: 6 });
      shape([[-10, -258], [10, -258], [7, -238], [17 + (p.tie || 0) * 26, -170 - Math.abs(p.tie || 0) * 24], [3 + (p.tie || 0) * 32, -154 - Math.abs(p.tie || 0) * 30], [-9 + (p.tie || 0) * 20, -170 - Math.abs(p.tie || 0) * 18], [-6, -238]], '#E8352B', { id: 179, w: 5 });
      local(p.hx || 0, nk, p.hrot || 0, () => {
        const J = m.open * 44; ell(-37, -48, 9, 13, skin, { id: 180, w: 5 }); ell(37, -48, 9, 13, skin, { id: 181, w: 5 });
        shape([[-32, -106], [0, -122], [32, -106], [38, -52], [30, 0 + J * .8], [0, 12 + J], [-30, 0 + J * .8], [-38, -52]], skin, { id: 182, w: 7, shade: [-7, -3, SH] });
        for (let i = 0; i < 3; i++) brush([[-32 + i * 8, -98 - i * 6], [0 + i * 4, -132 - i * 7 - sc * 26], [38 - i * 2, -110 - i * 9 - sc * 34]], 5.5, { id: 183 + i, color: '#6E3B1E' });
        const L = p.look || [0, 0], e = 1 + sc * .3; eye(-16, -58, 16 * e, 18 * e, { look: L, lid: p.lid || 0, skin, pr: .22, w: 6 }); eye(18, -54, 16 * e, 18 * e, { look: L, lid: p.lid || 0, skin, pr: .22, w: 6 }); brush([[-2, -58], [3, -57]], 6, { start: 1, end: 1 }); brush([[-31, -60], [-39, -56]], 5, { start: 1, end: 1 }); brush([[33, -56], [39, -52]], 5, { start: 1, end: 1 });
        brush([[-32, -82 - sc * 10], [-16, -90 - sc * 10], [-6, -92 - sc * 10]], 7, { id: 186 }); brush([[8, -90 - sc * 10], [20, -88 - sc * 10], [36, -78 - sc * 10]], 7, { id: 187 });
        shape([[-3, -46], [7, -46], [15, -24], [-5, -23]], '#FF9E7A', { id: 188, w: 4.5 });
        mouth(1, -10, 46, 46, m, { smile: -.6, w: 5 });
        if (p.bagIn != null) { const b = p.bagIn; shape([[-9, -12], [11, -12], [15 + b * 15, 12 + b * 6], [21 + b * 15, 40 + b * 14], [0, 50 + b * 16], [-20 - b * 15, 40 + b * 14], [-13 - b * 15, 12 + b * 6]], '#D9A25F', { id: 189, w: 5, shade: [-6, -4, SH] }); brush([[-4, 14], [-7, 30 + b * 8]], 3.5); brush([[7, 16], [9, 28 + b * 8]], 3.5); }
      });
      if (!p.armsBack) { a(-28, HL, p.bl ?? 1, 190); a(28, HR, p.br ?? -1, 191); }
    });
  }
  // The Goat: a goat
  function goat(p) {
    at(p, (c) => {
      const f = '#F7F0E4', leg = p.leg || 0;
      for (const [x, i] of [[-52, 0], [-30, 1], [30, 2], [52, 3]]) { const l = (i % 2 ? 1 : -1) * leg; limb([[x, -62], [x + l * 12, -34], [x + l * 20, -10]], 12, 11, i % 2 ? f : '#DCD0C6', { id: 200 + i, w: 5 }); shape([[x + l * 20 - 8, -12], [x + l * 20 + 8, -12], [x + l * 20 + 11, 1], [x + l * 20 - 10, 1]], '#3A2560', { id: 205 + i, w: 3.5 }); }
      brush([[-72, -96], [-92, -116], [-100, -106 + (p.sway || 0) * 8]], 17, { id: 209, start: .8, end: .3 }); brush([[-72, -96], [-90, -112], [-97, -105 + (p.sway || 0) * 8]], 8, { id: 210, color: f, start: .8, end: .3 });
      shape([[-74, -90], [-58, -120], [0, -124], [56, -122], [76, -92], [60, -54], [0, -46], [-60, -52]], f, { id: 211, w: 7, shade: [-10, -6, SH] });
      shape([[-46, -128], [40, -130], [46, -90], [40, -44], [-42, -42], [-52, -88]], '#FF7A1E', { id: 212, w: 7, shade: [-9, -5, SH], inside: () => { c.fillStyle = '#FFF3DC'; c.fillRect(-60, -100, 120, 15); brush([[-3, -132], [0, -40]], 5, { id: 213 }); } });
      local(56 + (p.hx || 0), -124 + (p.hy || 0), p.hrot || 0, () => {
        const ch = p.chew || 0, cx = Math.sin(ch) * 9, cy = Math.max(0, Math.cos(ch)) * 8;
        for (const d of [-1, 1]) { brush([[14 * d, -84], [22 * d, -118], [44 * d, -128]], 19, { id: 214 + d, start: .9, end: .2 }); brush([[14 * d, -84], [21 * d, -114], [38 * d, -123]], 9, { id: 217 + d, color: '#C9A06A', start: .9, end: .2 }); shape([[30 * d, -66], [66 * d, -72 + (p.ear || 0) * 12], [72 * d, -58 + (p.ear || 0) * 16], [34 * d, -50]], '#E9B9A8', { id: 220 + d, w: 5 }); }
        shape([[-16 + cx, 18 + cy], [12 + cx, 18 + cy], [4 + cx, 46 + cy], [-4 + cx * 1.6, 54 + cy, 1]], '#DCD0C6', { id: 223, w: 5 });
        ell(cx, 6 + cy, 26, 18, f, { id: 224, w: 6 });
        shape([[-34, -86], [0, -94], [34, -86], [38, -52], [26, -18], [24, 2], [0, 8], [-24, 2], [-26, -18], [-38, -52]], f, { id: 225, w: 7, shade: [-7, -4, SH] });
        eye(-22, -58, 16, 16, { look: p.lookL || [-.5, .1], lid: p.lid || 0, skin: f, slot: 1, white: '#FFE48A', pr: .3, w: 5.5 }); eye(22, -58, 16, 16, { look: p.lookR || [.6, -.1], lid: p.lid || 0, skin: f, slot: 1, white: '#FFE48A', pr: .3, w: 5.5 });
        c.fillStyle = INK; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(9 * d, -12, 4, 5.5, d * .4, 0, 7); c.fill(); }
        brush([[-14 + cx * .5, 4 + cy * .4], [cx * .5, 8 + cy * .6], [16 + cx * .5, 3 + cy * .4]], 5, { id: 226 }); brush([[14 + cx, 6 + cy], [38 + cx * 1.4, 0 + cy * 2], [54 + cx * 2, 10 + cy * 2]], 5, { id: 227, color: '#5FA83A' });
      });
    });
  }
  // the seagull who weighs just enough
  function gull(p) {
    at(p, (c) => { const w = p.wing || 0, f = '#FFFBEF';
      for (const d of [-1, 1]) brush([[6 * d, -14], [6 * d, 0], [12 * d, 1]], 5, { color: '#FF8A1E', start: .8, end: .8 });
      shape([[-50, -34], [-24, -46], [6, -44], [16, -72], [34, -78], [48, -62], [40, -34], [20, -14], [-14, -12]], f, { id: 231, w: 6, shade: [-7, -5, SH] });
      if (p.fly) { shape([[-22, -40], [10, -42], [-6, -42 - w * 62], [-44, -46 - w * 84, 1], [-38, -40 - w * 30]], '#A9B4C8', { id: 232, w: 6 }); } else shape([[-58, -30], [-20, -42], [8, -34], [-8, -20], [-32, -18]], '#A9B4C8', { id: 232, w: 5 });
      shape([[46, -64], [72, -56], [46, -50]], '#FF8A1E', { id: 233, w: 5 }); eye(34, -63, 8, 8, { look: p.look || [.3, 0], pr: .45, lid: p.lid || 0, skin: f, w: 4 }); });
  }
  G.Cast = { crumb, chunk, sword, duncan, granny, nigel, goat, gull, at, local, SH };
})(window);
