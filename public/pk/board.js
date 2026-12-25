/* PLANKED! the panels over the cartoon: challenge board, cards, lobby, votes and prizes. */
(function (G) {
  'use strict';
  const $ = (s) => document.querySelector(s), esc = W.esc; const I = G.Icons;
  const put = (el, h) => { if (el.__h !== h) { el.__h = h; el.innerHTML = h; return true; } return false; };
  let world = null; fetch('/pk/world.json').then((r) => r.json()).then((w) => { world = w; }).catch(() => {});
  // a still portrait of a prisoner
  const face = (who, mood = 'idle', s = 1) => I.url(`face-${who}-${mood}-${s}`, 300, 360, () => G.Crew.draw(who, { x: 150, y: 350, s: s * G.Art.fit(who, 290, 322), mood, t: 1.31, seed: 2, look: [0, 0] }));
  const dots = (n, res, i) => `<div class="dots">${Array.from({ length: n }, (_, k) => `<i class="${res[k] === true ? 'ok' : res[k] === false ? 'no' : k === i ? 'now' : ''}">${res[k] === true ? '✓' : res[k] === false ? '✗' : k + 1}</i>`).join('')}</div>`;
  const q = (t) => `<p class="q ${t.length > 62 ? 'long' : ''}">${esc(t)}</p>`;
  const live = { st: [], cur: null, ball: null, w: null };
  const B = {
    trivia: (p) => [`Question ${p.i + 1} of 5`, q(p.q) + (p.last ? `<div class="ans ${p.last.ok ? 'ok' : 'no'}">${p.last.ok ? 'Right!' : 'Wrong. It was'} ${esc(p.last.text)}</div>` : '') + dots(5, p.res, p.i)],
    higher: (p) => [`Round ${p.i + 1} of 6`, q(p.q) + (p.last ? `<div class="pair">${p.last.a.map((x, i) => `<div class="${i === p.last.right ? 'r' : 'w'}">${esc(x.n)}<b>${esc(x.v)}</b></div>`).join('')}</div>` : '') + dots(6, p.res, p.i)],
    order: (p) => [p.tries ? 'Last try' : 'Two tries', `${q(p.q)}<div class="slots">${p.slots.map((s) => (!s ? '<div class="e"></div>' : s.ok == null ? '<div class="hid">?</div>' : `<div class="${s.ok ? 'ok' : 'no'}"><span>${esc(s.t)}</span><span>${esc(s.v || '')}</span></div>`)).join('')}</div>`],
    maths: (p) => [`Sum ${Math.min(3, p.i + 1)} of 3`, `<div class="typed ${p.last ? (p.last.ok ? 'ok' : 'no') : ''}">${esc(p.typed) || '...'}</div><div class="wrongs">${p.wrong.map((w) => `<s>${esc(w)}</s>`).join('')}</div>${dots(3, Array(p.i).fill(true), p.i)}`],
    memory: (p) => [`${p.n} to copy`, `${p.ready ? '' : q('Shh. They are watching the pattern.')}<div class="mem">${[0, 1, 2, 3].map((i) => `<i class="${p.taps.length && p.taps[p.taps.length - 1] === i ? 'on' : ''}"></i>`).join('')}</div><div class="beads">${Array.from({ length: p.n }, (_, i) => `<i class="${p.taps[i] != null ? `m${p.taps[i]}` : ''} ${p.bad === i ? 'bad' : ''}"></i>`).join('')}</div>`],
    scramble: (p) => [`${p.n} letters`, `<div class="tiles ${p.last ? (p.last.ok ? 'ok' : 'no') : ''}">${Array.from({ length: p.n }, (_, i) => `<i class="${p.put[i] ? '' : 'e'}">${p.put[i] || ''}</i>`).join('')}</div>${p.word ? `<div class="reveal">The word was <b>${esc(p.word)}</b></div>` : ''}`],
    odd: (p) => [`Grid ${Math.min(5, p.i + 1)} of 5`, `<div class="grid" style="grid-template-columns:repeat(${p.n},${Math.floor(500 / p.n)}px)">${Array.from({ length: p.n * p.n }, (_, c) => { const t = p.taps.find((x) => x.c === c); return `<i style="height:${Math.floor(500 / p.n)}px" class="${t ? (t.ok ? 'ok' : 'no') : ''}"></i>`; }).join('')}</div>${dots(5, Array(p.i).fill(true), p.i)}`],
    steady: (p) => [p.falls ? `Falls: ${p.falls}` : 'No falls yet', '<canvas id="mz" width="480" height="640"></canvas>'],
    watch: (p, over) => ['Stop at 7.00', p.t != null ? `<div class="stop ${Math.abs(p.t - 7) <= p.tol ? 'win' : 'no'}">${p.t.toFixed(2)}</div><div class="reveal">${Math.abs(p.t - 7) < .005 ? 'Exactly!' : `${Math.abs(p.t - 7).toFixed(2)} seconds ${p.t > 7 ? 'too late' : 'too early'}`}</div>` : '<div class="stop" id="sw">0.00</div>'],
    map: (p) => [`Country ${p.i + 1} of 3`, `<p class="q">Find ${esc(p.find)}</p><canvas id="mp" width="960" height="500"></canvas>${dots(3, p.res, p.i)}`],
    count: (p) => ['How many parrots?', `<canvas id="bd" width="960" height="540" ${p.n != null ? 'style="height:450px"' : ''}></canvas>${p.n != null ? `<div class="reveal">They said <b>${esc(p.typed || 'nothing')}</b>. There were <b>${p.n}</b></div>` : `<div class="typed" style="font-size:104px;min-height:104px">${p.birds ? '' : esc(p.typed) || '?'}</div>`}`],
    draw: (p) => [p.letters.replace(/_/g, '_ ').trim(), `<canvas id="dw" width="960" height="600" ${p.word ? 'style="height:480px"' : ''}></canvas>${p.word ? `<div class="reveal">It was <b>${esc(p.word)}</b></div>` : ''}`],
  };
  function map(cx, W_, H_, cur, last, find) {
    const X = (lon) => (lon + 180) / 360 * W_, Y = (lat) => (84 - lat) / 142 * H_; cx.clearRect(0, 0, W_, H_); cx.fillStyle = '#8FDDE0'; cx.fillRect(0, 0, W_, H_); if (!world) return;
    const path = (c) => { cx.beginPath(); for (const r of c.p) { r.forEach((q2, i) => (i ? cx.lineTo(X(q2[0]), Y(q2[1])) : cx.moveTo(X(q2[0]), Y(q2[1])))); cx.closePath(); } };
    cx.lineJoin = 'round'; cx.strokeStyle = '#1B1026'; for (const c of world) { path(c); cx.fillStyle = '#FFE0A8'; cx.fill(); cx.lineWidth = 1.4; cx.stroke(); }
    if (last) { const c = world.find((w) => w.n === last.n); if (c) { path(c); cx.fillStyle = last.ok ? '#3EC483' : '#E8352B'; cx.fill(); cx.lineWidth = 4; cx.stroke(); } pin(cx, X(last.x), Y(last.y), last.ok ? '#3EC483' : '#8E5BC7'); } else if (cur) { cx.strokeStyle = '#E8352B'; cx.lineWidth = 5; cx.beginPath(); cx.arc(X(cur.x), Y(cur.y), 24, 0, 7); cx.stroke(); pin(cx, X(cur.x), Y(cur.y), '#E8352B'); } void find;
  }
  function pin(cx, x, y, f) { cx.fillStyle = f; cx.strokeStyle = '#1B1026'; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(x, y); cx.bezierCurveTo(x - 26, y - 26, x - 21, y - 56, x, y - 56); cx.bezierCurveTo(x + 21, y - 56, x + 26, y - 26, x, y); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y - 36, 7, 0, 7); cx.fill(); }
  function maze(cx, m, b, k) { cx.save(); cx.scale(k, k); cx.fillStyle = '#D9A25F'; cx.fillRect(0, 0, m.W, m.H); cx.strokeStyle = '#B87C40'; cx.lineWidth = 1.5; for (let y = 12; y < m.H; y += 26) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(m.W, y + 3); cx.stroke(); } cx.fillStyle = '#17B8A6'; cx.strokeStyle = '#1B1026'; cx.lineWidth = 4; cx.beginPath(); cx.arc(m.exit[0], m.exit[1], m.exit[2], 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = '#FFF3DC'; cx.font = '13px Boogaloo'; cx.textAlign = 'center'; cx.fillText('EXIT', m.exit[0], m.exit[1] + 4); for (const h of m.holes) { cx.fillStyle = '#1B1026'; cx.beginPath(); cx.arc(h[0], h[1], h[2], 0, 7); cx.fill(); } for (const w of m.walls) { cx.fillStyle = '#7E4630'; cx.fillRect(...w); cx.strokeRect(...w); } if (b) { cx.fillStyle = '#4C4168'; cx.beginPath(); cx.arc(b.x, b.y, 11, 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = '#A79CC8'; cx.beginPath(); cx.arc(b.x - 4, b.y - 4, 3, 0, 7); cx.fill(); } cx.restore(); }
  const INKS = ['#1B1026', '#E8352B', '#17B8A6', '#2E6FD8'];
  function strokes(cx, st, k) { cx.fillStyle = '#fff'; cx.fillRect(0, 0, 9999, 9999); cx.lineCap = 'round'; cx.lineJoin = 'round'; let last = null; for (const s of st) { cx.strokeStyle = INKS[s.c]; cx.lineWidth = 9 * k; cx.beginPath(); const p0 = !s.n && last ? last : s.p[0]; cx.moveTo(p0[0] * k, p0[1] * k); for (const p of s.p) cx.lineTo(p[0] * k, p[1] * k); if (s.p.length === 1 && s.n) cx.lineTo(s.p[0][0] * k + .1, s.p[0][1] * k); cx.stroke(); last = s.p[s.p.length - 1]; } }
  function birds(cx, W_, H_, list) { cx.fillStyle = '#8FDDE0'; cx.fillRect(0, 0, W_, H_); if (!list) return; const s = W_ / 960; for (const b of [...list].sort((a, z) => a[1] - z[1])) cx.drawImage(I.bird(b[2], b[3], b[4]), b[0] / 100 * W_ - 58 * s, b[1] / 100 * H_ - 62 * s, 116 * s, 116 * s); }

  const boardEl = () => $('#board'), cardsEl = () => $('#cards');
  let sig = '';
  function board(S) {
    const el = boardEl(), c = S.ch, ph = S.phase, show = c && (ph === 'READY' || ph === 'PLAY' || (ph === 'VERDICT' && !S.d.shown)); el.hidden = !show; el.className = 'sail'; if (!show) { sig = ''; return; }
    if (sig !== `${S.seat}${S.stand?.i}${c.key}`) { sig = `${S.seat}${S.stand?.i}${c.key}`; Object.assign(live, { st: [], cur: null, ball: null }); el.__h = null; }
    const pub = c.pub, go = S.d.go && W.now() < S.d.go; const curse = ph === 'PLAY' && S.d.curse && W.now() < S.d.curseUntil ? { patch: 'Eyepatch curse!', sick: 'Seasick curse!', gull: 'Seagull curse!', hook: 'Hook curse!', rum: 'Double vision curse!' }[S.d.curse] : '';
    let right = '', body; if (ph === 'READY' || go) body = `<div class="rule"><img src="${I.icon(c.key, 2)}" alt=""><p>${esc(c.short)}</p>${ph === 'READY' && S.needTilt ? '<p style="font-size:44px">Turn on tilt on your phone</p>' : ''}</div>`; else [right, body] = B[c.key](pub, ph === 'VERDICT');
    const foot = c.shout ? 'EVERYONE, SHOUT!' : c.hide; put(el, `${curse ? `<div class="cursed">${curse}</div>` : ''}<div class="top"><img src="${I.icon(c.key)}" alt=""><h2>${esc(c.title)}</h2><span class="prog">${esc(right)}</span></div><div class="body">${body}${go ? `<div class="count3"><span>${Math.min(3, Math.ceil((S.d.go - W.now()) / 1000))}</span></div>` : ''}</div><div class="foot ${c.shout ? 'shout' : ''}">${S.late ? 'Extra time! A near miss is still possible!' : esc(foot || '')}</div>`); paintLive(S);
  }
  // the parts of the board that move many times a second
  function paintLive(S) {
    const p = S.ch?.pub; if (!p || boardEl().hidden) return; const k = S.ch.key;
    if (k === 'steady') { const c = $('#mz'); if (c) maze(c.getContext('2d'), p.m, live.ball || { x: p.m.start[0], y: p.m.start[1] }, 1.6); }
    if (k === 'map') { const c = $('#mp'); if (c) map(c.getContext('2d'), 960, 500, live.cur, p.last); }
    if (k === 'draw') { const c = $('#dw'); if (c) strokes(c.getContext('2d'), p.st || live.st, .96); }
    if (k === 'count') { const c = $('#bd'); if (c && c.__k !== String(!!p.birds)) { c.__k = String(!!p.birds); birds(c.getContext('2d'), 960, 540, p.birds); if (!p.birds) { const x = c.getContext('2d'); x.font = '90px Piedra'; x.textAlign = 'center'; x.fillStyle = '#1B1026'; x.fillText('They flew away!', 480, 300); } } }
    if (k === 'watch') { const c = $('#sw'); if (c) { const t = p.go ? (W.now() - p.go) : 0; const gone = p.go && t > p.vanish; c.textContent = !p.go ? '0.00' : gone ? '?.??' : (t / 1000).toFixed(2); c.classList.toggle('gone', !!gone); } }
  }
  function relay(m) { if (m.k === 'pos') live.ball = m; if (m.k === 'cur') live.cur = m; if (m.k === 'st') live.st.push(m.o); if (m.k === 'clear') live.st = []; }
  function cards(S) {
    const el = cardsEl(); el.hidden = S.phase !== 'CARD'; if (el.hidden) { el.__h = null; return; } const d = S.d, who = S.players.find((p) => p.id === d.who);
    if (d.picked == null || !el.__h) put(el, `<h2>${S.stand ? `Challenge ${S.stand.i + 1} of 3` : `${esc(who?.name || '')}, pick a card!`}</h2><div class="row">${[0, 1, 2].map((i) => `<div class="card" data-i="${i}"><div><div class="f"><img src="${I.cardBack()}" alt=""></div><div class="f b sail"></div></div></div>`).join('')}</div>`);
    if (d.picked != null && S.ch) el.querySelectorAll('.card').forEach((c) => { const on = Number(c.dataset.i) === d.picked; if (on && !c.classList.contains('pick')) { c.style.animation = 'none'; c.querySelector('.b').innerHTML = `<img src="${I.icon(S.ch.key)}" alt=""><h3>${esc(S.ch.title)}</h3>`; void c.offsetWidth; c.classList.add('pick'); } else if (!on) { c.style.animation = 'none'; void c.offsetWidth; c.classList.add('drop'); } });
  }
  function hud(S) {
    const el = $('#hud'); const on = ['CARD', 'READY', 'PLAY', 'MOVE', 'GRAB', 'VOTE', 'SAW'].includes(S.phase); el.hidden = !on; if (!on) return; const max = S.stand ? 2 : S.maxSteps, n = Math.min(S.steps, max);
    put(el, `<div class="sail">${S.stand ? `Last stand${S.stand.who && S.phase !== 'VOTE' ? ` ${S.stand.i + 1} of 3` : ''}` : `Hot seat ${S.seat} of ${S.seats}`}</div><div class="sail edge ${n <= 1 ? 'hot' : ''}">${n <= 0 ? 'Off the edge!' : n === 1 ? 'Last step!' : `${n} steps left`}<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'off'}"></i>`).join('')}</span></div><div class="sail rum">${[0, 1, 2].map((i) => `<img class="${i < S.barrels ? '' : 'gone'}" src="${I.barrelUrl(i >= S.barrels)}" alt="">`).join('')}</div>`);
  }
  let logo = null; function setLogo(u) { logo = u; }
  function lobby(S) { const el = $('#lobby'); el.hidden = S.phase !== 'LOBBY'; if (el.hidden) return; let host = ''; try { host = new URL(S.joinUrl).host.replace(/^www\./, ''); } catch (e) { host = location.host; } const n = S.players.length, vip = S.players.find((p) => p.id === S.vipId);
    put(el, `<div class="logo">${logo ? `<img src="${logo}" alt="PLANKED!">` : '<h1>PLANKED!</h1>'}</div><div class="join sail"><img src="${S.qr || ''}" alt="QR code to join"><span>or go to <strong>${esc(host)}</strong> and type</span><b>${esc(S.code)}</b></div><div class="who sail">${n === 0 ? 'Scan to come aboard. 2 to 8 prisoners.' : n < S.min ? 'One more prisoner, please.' : `${esc(vip?.name || 'The first player')} can start the game on their phone.`}</div>`); }
  function panel(S) {
    const el = $('#panel'), ph = S.phase; el.hidden = !['VOTE', 'END'].includes(ph); if (el.hidden) { el.__h = null; return; } const P = (id) => S.players.find((p) => p.id === id);
    if (ph === 'VOTE') { el.className = 'sail'; const res = S.d.step === 'result', vs = S.votes || []; put(el, `<h2>${res ? `${esc(P(S.d.win)?.name)} it is!` : 'Who goes in?'}</h2><p>${res ? 'Three challenges in a row. Stay on the plank and everyone is rescued.' : `One player faces three challenges. Vote on your phones. <span data-ends="${S.endsAt}"></span>`}</p><div class="cands">${S.players.map((p) => { const by = vs.filter((v) => v[1] === p.id); return `<div class="cand ${res && S.d.win === p.id ? 'win' : ''}" style="--c:${p.color}"><img src="${face(p.who, res && S.d.win === p.id ? 'panic' : 'idle')}" alt="">${esc(p.name)}<em>${res ? (by.length ? `${by.length} vote${by.length > 1 ? 's' : ''}` : '') : vs.some((v) => v[0] === p.id) ? 'has voted' : ''}</em></div>`; }).join('')}</div>`); }
    if (ph === 'END') { const won = S.ending === 'rescued'; el.className = `sail end ${won ? 'won' : ''}`; put(el, `<h2>${won ? 'RESCUED!' : 'SPLASH!'}</h2><p>${won ? 'Everybody lives. The Captain is furious.' : `Everybody fell in.${P(S.failer) ? ` ${esc(P(S.failer).name)} failed last. Just saying.` : ''}`}</p>${(S.d.awards || []).map((a) => { const p = P(a.who); return p ? `<div class="award"><img src="${face(p.who, 'happy')}" alt=""><div><h3>${esc(a.title)}</h3><span>${esc(p.name)}. ${esc(a.text)}</span></div></div>` : ''; }).join('')}<p style="margin:14px 0 0">${esc(P(S.vipId)?.name || 'The first player')} can start another voyage from their phone.</p>`); }
  }
  G.Board = { render(S) { hud(S); lobby(S); cards(S); board(S); panel(S); }, relay, paintLive, face, setLogo, map, maze, strokes, birds, INKS, put, B };
})(window);
