/* NOTHING TO DECLARE on the TV: the arrivals hall, the scale at the customs desk, the reveal, and the scores. */
(() => {
  const $ = (q) => document.querySelector(q);
  const esc = W.esc;
  const TEST = new URLSearchParams(location.search).has('test');
  const socket = io({ autoConnect: false, transports: ['websocket', 'polling'] });
  window.__gnSocket = socket;
  window.__gnTV = true;
  const stage = $('#stage'); const top = $('#top'); const dock = $('#dock'); const tannoy = $('#tannoy');
  let S = null; let P = null;
  const totals = {};

  // ---------------------------------------------------------------- boot
  $('#bOpen').onclick = async () => {
    AV.init(); await W.ready; $('#gate').classList.add('hide');
    try { if (!TEST) document.documentElement.requestFullscreen?.(); } catch (e) { /* fine */ }
    socket.connect();
  };
  const KEY = TEST ? 'ntdHostTest' : 'ntdHost';
  socket.on('connect', () => {
    const saved = sessionStorage.getItem(KEY);
    const create = () => { const from = sessionStorage.getItem('gnPrev'); sessionStorage.removeItem('gnPrev'); socket.emit('host:create', { game: 'ntd', test: TEST, from }, (r) => sessionStorage.setItem(KEY, r.code)); };
    if (saved) socket.emit('host:attach', { code: saved, game: 'ntd' }, (r) => { if (r.error) create(); }); else create();
  });
  function goMenu() { if (S) sessionStorage.setItem('gnPrev', S.code); sessionStorage.removeItem(KEY); location.href = TEST ? '/tv?test' : '/tv'; }
  socket.on('menu', goMenu);
  socket.on('state', (s) => { W.syncClock(s.now); P = S; S = s; window.__S = s; render(); effects(); preload(s.preload); });
  $('#bMusic').onclick = (e) => { e.target.textContent = AV.toggleMusic() ? 'Music on' : 'Music off'; lastMusic = null; music(); };
  $('#bSfx').onclick = (e) => { e.target.textContent = AV.toggleSfx() ? 'Sounds on' : 'Sounds off'; };
  $('#bVoice').onclick = (e) => { e.target.textContent = AV.toggleVoice() ? 'Brenda on' : 'Brenda off'; };
  $('#bSkip').onclick = () => socket.emit('host:skip');
  $('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  document.addEventListener('keydown', (e) => { if (e.code === 'Space' && S && S.phase !== 'LOBBY') { e.preventDefault(); socket.emit('host:skip'); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tv]'); if (!b) return;
    const a = b.dataset.tv;
    if (a === 'bot') socket.emit('host:addBot', {}, (r) => { if (r?.error) flash(r.error); });
    if (a === 'fill') { const need = Math.max(0, 4 - S.players.length); for (let i = 0; i < need; i++) socket.emit('host:addBot', {}); }
    if (a === 'nobots') socket.emit('host:removeBots', {});
    if (a === 'start') socket.emit('host:start', {}, (r) => { if (r?.error) flash(r.error); });
  });
  let flashT = null;
  function flash(t, ms = 2600) { tannoy.innerHTML = `<div class="bubble plain"><p>${esc(t)}</p></div>`; tannoy.className = 'show'; clearTimeout(flashT); flashT = setTimeout(() => { tannoy.className = ''; }, ms); }
  let heard = Date.now();
  socket.on('state', () => { heard = Date.now(); });
  setInterval(() => {
    if (!S || S.phase === 'LOBBY' || S.phase === 'END') return;
    if (Date.now() - heard > 40000) { heard = Date.now(); if (socket.connected) socket.emit('host:attach', { code: S.code, game: 'ntd' }, () => {}); else socket.connect(); }
  }, 5000);
  const warm = new Set();
  function preload(list) { (list || []).forEach((src) => { if (!src || warm.has(src)) return; warm.add(src); const i = new Image(); i.decoding = 'async'; i.src = src; }); }

  // ---------------------------------------------------------------- helpers
  const aed = (n) => `${n < 0 ? '-' : ''}AED ${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
  const P_ = (id) => S.players.find((p) => p.id === id);
  const name = (id) => esc(P_(id)?.name || 'Someone');
  const rot = (i) => ((i * 47) % 9) - 4;
  const T = () => { if (!S.endsAt) return ''; if (!totals[S.endsAt]) totals[S.endsAt] = Math.max(1, S.endsAt - W.now()); return `data-ends="${S.endsAt}" data-total="${totals[S.endsAt]}"`; };
  const timer = () => (S.endsAt ? `<div class="timer"><i ${T()} data-kind="bar"></i></div>` : '');
  const host = () => { try { return new URL(S.joinUrl).host; } catch (e) { return location.host; } };
  const CAT = (c) => S.cats?.[c] || { name: c, icon: '📦' };
  const img = (n) => W.img(n);
  // each traveller's suitcase is the same red case, turned to their colour
  const hueOf = (hex) => { const h = hex.replace('#', ''); const r = parseInt(h.slice(0, 2), 16) / 255; const g = parseInt(h.slice(2, 4), 16) / 255; const b = parseInt(h.slice(4, 6), 16) / 255; const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); if (mx === mn) return 0; const d = mx - mn; let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; return hh < 0 ? hh + 360 : hh; };
  const caseStyle = (p) => `--tint:hue-rotate(${Math.round(hueOf(p?.color || '#E8553D') - 8)}deg)`;
  const suitcase = (p, open = false, cls = '') => { const src = img(open ? 'ntd-case-open' : 'ntd-case-shut'); return src ? `<img class="case ${cls}" style="${caseStyle(p)}" src="${src}" alt="">` : `<div class="case drawn ${cls}" style="--c:${p?.color || '#E8553D'}">🧳</div>`; };
  const photo = (it) => (it.img ? `<img src="${esc(it.img)}" alt="" decoding="async" onerror="this.parentNode.classList.add('nophoto');this.remove()">` : '');
  const itemCard = (it, i, mark = '') => `<div class="item c-${it.cat} ${it.img ? '' : 'nophoto'} ${mark}" style="--r:${rot(i)}deg;--i:${i}"><div class="ph">${photo(it)}<span class="ico">${CAT(it.cat).icon}</span></div><div class="nm">${esc(it.name)}</div>${it.value != null ? `<div class="val">${aed(it.value)}</div>` : ''}${mark === 'bad' ? '<em class="mini seized">Seized</em>' : mark === 'cover' ? '<em class="mini ok">Legal</em>' : ''}</div>`;
  const stamp = (k) => { const src = img(`ntd-stamp-${k}`); const word = { cleared: 'CLEARED', seized: 'SEIZED', sorry: 'COMPENSATION' }[k]; return src ? `<img class="stampimg s-${k}" src="${src}" alt="${word}">` : `<div class="stampword s-${k}">${word}</div>`; };
  const brendaSrc = (mood) => img(`ntd-brenda-${{ suspicious: 'suspicious', gotcha: 'gotcha', sigh: 'sigh' }[mood] || 'calm'}`);
  const officerBadge = () => { const o = P_(S.officer); return o ? `<div class="officer" style="--c:${o.color}">${W.bust(o, 'md')}<div><small>Customs officer</small><b>${esc(o.name)}</b></div></div>` : ''; };

  // ---------------------------------------------------------------- the hall behind everything
  let artNow = null;
  function setHall() {
    const want = S.phase === 'DESK' || S.phase === 'REVEAL' ? 'ntd-desk' : S.phase === 'END' ? 'ntd-awards' : 'ntd-hall';
    if (want === artNow) return; artNow = want;
    const src = img(`${want}-soft`) || img(want); $('#art').style.backgroundImage = src ? `url("${src}")` : '';
    document.body.dataset.hall = want;
  }
  function topBar() {
    if (S.phase === 'LOBBY') return '';
    const logo = img('ntd-logo') ? `<img class="logo" src="${img('t-ntd-logo') || img('ntd-logo')}" alt="Nothing to Declare">` : '<div class="logo word">Nothing to Declare</div>';
    const round = S.round >= 0 && !['END', 'INTRO'].includes(S.phase) ? `<div class="round">Round <b>${S.round + 1}</b> of ${S.rounds}</div>` : '';
    return `${logo}${round}${S.officer && !['AWARDS', 'END', 'INTRO'].includes(S.phase) ? officerBadge() : '<span></span>'}`;
  }
  function dockHtml() {
    if (['LOBBY', 'INTRO', 'END', 'AWARDS'].includes(S.phase)) return '';
    return S.players.map((p) => {
      const off = p.id === S.officer;
      const st = S.phase === 'PACK' ? (off ? '<em class="st off">On the desk</em>' : p.packed ? '<em class="st ok">Zipped</em>' : '<em class="st wait">Packing</em>') : off ? '<em class="st off">Officer</em>' : '';
      return `<div class="pax ${off ? 'isoff' : ''} ${p.connected ? '' : 'gone'}" style="--c:${p.color}">${W.bust(p, 'md')}<div class="pt"><b>${esc(p.name)}</b><span class="${p.cash < 0 ? 'neg' : ''}">${aed(p.cash)}</span></div>${st}</div>`;
    }).join('');
  }

  // ---------------------------------------------------------------- the screens
  const R = {
    LOBBY() {
      const art = img('ntd-logo');
      const people = S.players.map((p, i) => `<div class="joiner" style="--c:${p.color};--r:${rot(i)}deg">${W.bust(p, 'md')}<b>${esc(p.name)}</b>${p.bot ? '<small>bot</small>' : ''}</div>`).join('');
      const n = S.players.length;
      return `<div class="lobby"><div class="poster">${art ? `<img src="${art}" alt="Nothing to Declare">` : '<h1 class="word">Nothing to Declare</h1>'}</div>
        <div class="boarding"><div class="pass"><div class="ph">Boarding pass</div><img class="qr" src="${S.qr || ''}" alt="Scan to join"><div class="code">${esc(S.code)}</div><p>Scan, or go to <b>${esc(host())}</b> and type the code.</p>
        <p class="fine">${n < 2 ? '2 to 8 travellers. The first phone starts the game.' : `${n} travellers. The first phone starts when everyone is in.`}</p>
        ${S.test ? '<div class="botbar"><button data-tv="bot">Add bot</button><button data-tv="fill">Fill to 4</button><button data-tv="nobots">No bots</button><button data-tv="start">Start</button></div>' : ''}</div>
        <div class="joiners">${people || '<p class="empty">Waiting for the first passenger...</p>'}</div></div></div>`;
    },
    INTRO() {
      if (S.step === 'welcome') return `<div class="center intro"><div class="brendabig"><img src="${brendaSrc('calm') || ''}" alt=""></div><h1 class="say">Welcome to Arrivals</h1><p class="lede">Supervisor Brenda is on the tannoy.</p></div>`;
      const r = S.rules;
      return `<div class="center rules"><h1 class="say">How customs works</h1><div class="cards c3">
        <div class="rcard" style="--r:-2deg"><div class="n">1</div><h3>Pack</h3><p>You get a suitcase and a dodgy offer of contraband. Sneak in as much as you dare.</p><p><b>More contraband = more money, and a heavier bag.</b></p></div>
        <div class="rcard green" style="--r:1.5deg"><div class="n">2</div><h3>The desk</h3><p>Each bag goes on the scale. The officer only has a few searches. Bribe them if you like.</p><p>Biscuit the beagle can sniff one bag a round.</p></div>
        <div class="rcard coral" style="--r:-1deg"><div class="n">3</div><h3>The reveal</h3><p><b>Got through:</b> keep the money.</p><p><b>Caught:</b> pay the officer half its value.</p><p><b>Clean bag searched:</b> the officer pays you ${aed(r.comp)}.</p></div>
        </div><p class="lede">Everyone starts with ${aed(r.start)}. Richest at the end wins. Whoever has the least cash gets a lucky offer each round.</p></div>`;
    },
    ROUND() {
      const o = P_(S.officer); const n = S.searches;
      const mags = Array.from({ length: n }, () => '<i>🔍</i>').join('');
      return `<div class="center round"><h2 class="kicker">${S.x.last ? 'Final round' : `Round ${S.round + 1}`}</h2><div class="badge" style="--c:${o?.color}">${W.bust(o, 'xl')}<em class="ribbon">Customs officer</em></div><h1 class="say">${name(S.officer)} is on the desk</h1><div class="mags">${mags}<span>${n} ${n === 1 ? 'search' : 'searches'} this round</span></div>${S.lucky ? `<p class="watchtag">🍀 Lucky break for <b>${name(S.lucky)}</b>: their contraband is worth more this round.</p>` : ''}</div>`;
    },
    PACK() {
      const trav = S.players.filter((p) => p.id !== S.officer);
      const cases = trav.map((p, i) => `<div class="packer ${p.packed ? 'done' : ''}" style="--i:${i}">${suitcase(p)}<b>${esc(p.name)}</b><span>${p.packed ? 'Zipped' : 'Packing...'}</span></div>`).join('');
      return `<div class="center pack"><h1 class="say">How much will you risk?</h1>${timer()}<div class="packers">${cases}</div><p class="lede">${name(S.officer)}, watch their faces. You get ${S.searches} ${S.searches === 1 ? 'search' : 'searches'}.</p></div>`;
    },
    BELT() {
      const q = S.x.queue || [];
      return `<div class="center belt"><h1 class="say">Onto the belt</h1><div class="conveyor"><div class="rail"></div><div class="xray">X-RAY</div><div class="run">${q.map((b, i) => `<div class="onbelt" style="--i:${i}">${suitcase(P_(b.pid), false, 'sm')}<b>${name(b.pid)}</b></div>`).join('')}</div></div></div>`;
    },
    DESK() {
      const b = S.x.bag; if (!b) return '';
      const owner = P_(b.pid); const step = S.step;
      const scale = `<div class="scale" id="form"><div class="fh">The scale</div><div class="kg"><b>${b.kg}</b><span>kg</span></div><div class="who">${W.bust(owner, 'md')}<b>${name(b.pid)}</b></div></div>`;
      const bribe = b.bribe > 0 ? `<div class="envelope" id="env"><small>On the desk</small><b>${aed(b.bribe)}</b></div>` : '';
      const middle = `<div class="onDesk">${suitcase(owner, false, step === 'cleared' || step === 'auto' ? 'thumped' : step === 'flagged' ? 'flag' : 'wobble')}${step === 'cleared' || step === 'auto' ? stamp('cleared') : step === 'flagged' ? '<div class="stampword s-search">SEARCH</div>' : ''}</div>`;
      let dog = '';
      if (step === 'sniff') dog = `<div class="dog">${img('ntd-dog-sniff') ? `<img src="${img('ntd-dog-sniff')}" alt="Biscuit sniffing">` : '🐶'}<b>Biscuit is sniffing...</b></div>`;
      else if (b.sniff) dog = `<div class="dog ${b.sniff}">${img(b.sniff === 'bark' ? 'ntd-dog-bark' : 'ntd-dog-sniff') ? `<img src="${img(b.sniff === 'bark' ? 'ntd-dog-bark' : 'ntd-dog-sniff')}" alt="Biscuit">` : '🐶'}<b>${b.sniff === 'bark' ? 'WOOF! Biscuit barked.' : 'Biscuit lost interest.'}</b></div>`;
      const mags = `<div class="mags small" id="tip">${Array.from({ length: S.searches }, (_, i) => `<i class="${i < S.searchesLeft ? '' : 'used'}">🔍</i>`).join('')}<span>${S.searchesLeft} left</span></div>`;
      let banner = '';
      if (step === 'talk' || step === 'sniff') banner = `<div class="banner talk"><b>${name(S.officer)}: search it, or wave it through?</b><span>Ask questions. Everyone else: heckle.</span>${timer()}</div>`;
      if (step === 'flagged') banner = `<div class="banner bad"><b>Flagged for a search</b><span>Opened at the end</span></div>`;
      if (step === 'cleared') banner = `<div class="banner ok"><b>Waved through</b>${b.bribe ? `<span>The envelope goes to ${name(S.officer)} if they get through</span>` : '<span>Next</span>'}</div>`;
      if (step === 'auto') banner = `<div class="banner ok"><b>No searches left</b><span>Straight through</span></div>`;
      const queue = (S.x.queue || []).map((q) => `<i class="${q.call === 'search' ? 'flag' : q.call ? 'done' : q.id === b.id ? 'now' : ''}" style="--c:${P_(q.pid)?.color}"></i>`).join('');
      return `<div class="desk"><div class="left">${scale}${bribe}</div><div class="mid">${middle}</div><div class="right">${mags}${dog}</div>${banner}<div class="queue">${queue}</div></div>`;
    },
    REVEAL() {
      const b = S.x.bag;
      if (!b) return `<div class="center"><h1 class="say">The reveal</h1><p class="lede">Every bag gets opened. Searched or not.</p></div>`;
      const owner = P_(b.pid); const r = b.result || {};
      const word = { smuggled: ['SMUGGLED!', `${name(b.pid)} keeps ${aed(b.value)}${r.paid ? `, and pays ${name(S.officer)} the ${aed(r.paid)} bribe` : ''}`, 'ok'], caught: ['CAUGHT!', `${name(b.pid)} pays ${name(S.officer)} ${aed(r.fine)}`, 'bad'], wrongly: ['WRONGLY ACCUSED', `${name(S.officer)} pays ${name(b.pid)} ${aed(r.comp)}`, 'sorry'], clean: ['CLEAN', r.paid ? `${name(b.pid)} paid a ${aed(r.paid)} bribe anyway` : 'Nothing to see here', ''] }[r.kind] || ['', '', ''];
      const items = [...(b.take || []).map((it, i) => itemCard(it, i, r.kind === 'caught' ? 'bad' : 'contra')), ...(b.cover || []).map((it, i) => itemCard({ ...it, value: null }, i + 3, 'cover'))].join('');
      return `<div class="center reveal"><div class="revhead"><div class="who" style="--c:${owner?.color}">${W.bust(owner, 'lg')}<b>${name(b.pid)}</b><small>${b.call === 'search' ? '🔍 Searched' : '✅ Waved through'} · ${b.kg} kg</small></div><div class="verdict ${word[2]}"><b>${word[0]}</b><span>${word[1]}</span></div></div><div class="onDesk opened">${suitcase(owner, true)}<div class="spill">${items}</div></div></div>`;
    },
    SCORES() {
      const ranked = [...S.players].sort((a, b) => b.cash - a.cash);
      // one zero line for everyone: positive bars grow right from it, negative ones grow left in red
      const pos = Math.max(1, ...ranked.map((p) => Math.max(0, p.cash))); const neg = Math.max(0, ...ranked.map((p) => Math.max(0, -p.cash)));
      const zero = neg ? (neg / (pos + neg)) * 100 : 0; const span = 100 - zero;
      const bar = (p) => { const w = p.cash >= 0 ? (p.cash / pos) * span : (-p.cash / (neg || 1)) * zero; const left = p.cash >= 0 ? zero : zero - w; return `<span class="track">${neg ? `<i class="zero" style="left:${zero}%"></i>` : ''}<i class="fill ${p.cash < 0 ? 'neg' : ''}" style="left:${left}%;width:${Math.max(0.8, w)}%"></i></span>`; };
      return `<div class="center scores"><h1 class="say">${S.x.last ? 'Final cash' : 'Cash in hand'}</h1><div class="bars">${ranked.map((p, i) => `<div class="bar ${p.cash < 0 ? 'neg' : ''}" style="--c:${p.color};--i:${i}">${W.bust(p, 'sm')}<b>${esc(p.name)}</b>${bar(p)}<em>${aed(p.cash)}</em><small class="${p.delta >= 0 ? 'up' : 'down'}">${p.delta >= 0 ? '+' : ''}${aed(p.delta)}</small></div>`).join('')}</div></div>`;
    },
    END() {
      const x = S.x;
      const order = x.ranked.map((id) => P_(id)).filter(Boolean);
      const podium = order.slice(0, 3); const show = [podium[1], podium[0], podium[2]].filter(Boolean);
      const steps = show.map((p) => { const place = x.ranked.indexOf(p.id) + 1; return `<div class="step s${place}" style="--c:${p.color}">${W.bust(p, place === 1 ? 'xl' : 'lg')}<b>${esc(p.name)}</b><span class="tot">${aed(p.cash)}</span><div class="block">${place}</div></div>`; }).join('');
      const rest = order.slice(3).map((p, i) => `<li>${i + 4}. ${W.bust(p, 'sm')}<b>${esc(p.name)}</b><span>${aed(p.cash)}</span></li>`).join('');
      const fun = (x.fun || []).map((f) => `<div class="fun"><small>${esc(f.title)}</small><b>${name(f.who)}</b><span>${esc(f.text)}</span></div>`).join('');
      return `<div class="center end"><h1 class="say gold">Richest traveller</h1><div class="podium">${steps}</div>${rest ? `<ol class="rest">${rest}</ol>` : ''}<div class="funs">${fun}</div></div>`;
    },
  };

  // ---------------------------------------------------------------- render
  let lastKey = '';
  function render() {
    if (!S) return;
    document.body.dataset.phase = S.phase; document.body.dataset.step = S.step || '';
    setHall(); mount(top, topBar()); mount(dock, dockHtml());
    const html = (R[S.phase] || (() => ''))();
    const key = `${S.phase}|${['sniff', 'talk'].includes(S.step) ? 'talk' : S.step}|${S.round}|${S.x?.bag?.id || ''}`;
    if (key !== lastKey) { lastKey = key; stage.classList.remove('enter'); void stage.offsetWidth; stage.classList.add('enter'); stage.innerHTML = html; stage.__html = html; }
    else if (stage.__html !== html) {
      // small changes (a bribe going up, a bag zipped) patch in place without replaying the entrance
      const t = document.createElement('div'); t.innerHTML = html;
      const same = ['#env', '#form', '#tip'].every((q) => !!t.querySelector(q) === !!stage.querySelector(q));
      if (same && S.phase === 'DESK') { ['#env', '#form', '#tip'].forEach((q) => { const n = t.querySelector(q); const el = stage.querySelector(q); if (n && el && el.innerHTML !== n.innerHTML) { el.innerHTML = n.innerHTML; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }); const b1 = t.querySelector('.banner'); const b0 = stage.querySelector('.banner'); if (b1 && b0) b0.outerHTML = b1.outerHTML; const d1 = t.querySelector('.right'); const d0 = stage.querySelector('.right'); if (d1 && d0 && d0.innerHTML !== d1.innerHTML) d0.innerHTML = d1.innerHTML; const q1 = t.querySelector('.queue'); const q0 = stage.querySelector('.queue'); if (q1 && q0) q0.innerHTML = q1.innerHTML; }
      else stage.innerHTML = html;
      stage.__html = html;
    }
    music(); talkTick();
  }
  let lastMusic = null;
  function music() {
    const ph = S.phase;
    let key = 'ntd-lobby'; let mood = 'lobby';
    if (ph === 'PACK' || ph === 'BELT' || ph === 'ROUND') { key = 'ntd-pack'; mood = 'casting'; }
    else if (ph === 'DESK' || ph === 'REVEAL') { key = 'ntd-desk'; mood = 'tense'; }
    else if (ph === 'SCORES') { key = 'ntd-scores'; mood = 'ratings'; }
    else if (ph === 'END') { key = 'ntd-awards'; mood = 'finale'; }
    AV.setBed(ph === 'DESK' ? 0.36 : 0.5);
    const id = `${key}|${mood}`;
    if (id !== lastMusic) { lastMusic = id; AV.music(key, mood); }
  }
  // the clock ticks under the arguing at the desk
  let tickT = null;
  function talkTick() {
    const on = S.phase === 'DESK' && ['talk', 'sniff'].includes(S.step);
    if (on && !tickT) tickT = setInterval(() => { if (S.phase === 'DESK' && ['talk', 'sniff'].includes(S.step)) AV.fx('ntd-tick', { gap: 3500, vol: 0.5 }); }, 4000);
    if (!on && tickT) { clearInterval(tickT); tickT = null; }
  }

  // ---------------------------------------------------------------- Brenda on the tannoy, and the sound effects
  let lastCue = null; let lastFx = 0; let capTimer = null; let lastPlayers = 0; let lastEnd = 0;
  function effects() {
    const cue = S.cue;
    if (cue && cue.id !== lastCue) {
      lastCue = cue.id;
      tannoy.innerHTML = `<div class="bubble"><img src="${brendaSrc(cue.mood) || ''}" alt=""><div><small>Supervisor Brenda</small><p>${esc(cue.text)}</p></div></div>`; tannoy.className = 'show';
      clearTimeout(capTimer);
      if (Date.now() - lastEnd > 6000) AV.fx('ntd-chime', { gap: 2500, vol: 0.45 }); // the tannoy chimes when Brenda starts talking after a quiet spell
      AV.speak(cue, (id) => { lastEnd = Date.now(); socket.emit('host:cueDone', { id }); capTimer = setTimeout(() => { if (lastCue === id) tannoy.className = ''; }, 700); });
    } else if (!cue && lastCue && AV.speakingId() === lastCue && S.phase !== 'DESK') { AV.stopVoice(); tannoy.className = ''; lastCue = null; } else if (!cue) { if (!AV.speakingId()) tannoy.className = ''; }
    const fresh = (S.fx || []).filter((f) => f.id > lastFx);
    if (P === null) lastFx = Math.max(0, ...(S.fx || []).map((f) => f.id)); else fresh.forEach((f) => { lastFx = Math.max(lastFx, f.id); AV.fx(f.name, { gap: 200 }); });
    if (S.phase === 'LOBBY' && S.players.length > lastPlayers && P) AV.fx('join');
    lastPlayers = S.players.length;
  }
})();
