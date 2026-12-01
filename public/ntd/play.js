/* NOTHING TO DECLARE on the phone: your suitcase, the contraband offer, your bribe. And the officer's buttons. */
(() => {
  const $ = (q) => document.querySelector(q); const esc = W.esc;
  const socket = io({ transports: ['websocket', 'polling'] }); window.__gnSocket = socket;
  const main = $('#main'); const top = $('#top');
  const params = new URLSearchParams(location.search); const TEST = params.has('test');
  const store = TEST ? sessionStorage : localStorage;
  $('#jcode').value = (params.get('room') || store.getItem('ntd:code') || '').toUpperCase();
  $('#jname').value = store.getItem('ntd:name') || (TEST ? '' : localStorage.getItem('wr:name') || '');
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch (e) { /* no vibration */ } };
  let S = null; let P = null; let joined = null; let screenKey = null;

  // ---------------------------------------------------------------- joining
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake && document.visibilityState === 'visible') { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && joined) { keepAwake(); if (!socket.connected) socket.connect(); } });
  function tryJoin(code, token) {
    const name = $('#jname').value.trim();
    socket.emit('player:join', { code, token, name, game: 'ntd' }, (r) => {
      if (r.redirect) { location.href = r.redirect; return; }
      if (r.error) { if (token) { store.removeItem(`ntd:token:${code}`); joined = null; } $('#jerr').textContent = r.error; $('#join').hidden = false; $('#app').hidden = true; return; }
      joined = { code: r.code, token: r.token }; store.setItem(`ntd:token:${r.code}`, r.token); store.setItem('ntd:code', r.code); store.setItem('ntd:name', name);
      if (!TEST) localStorage.setItem('wr:name', name);
      $('#join').hidden = true; $('#app').hidden = false; keepAwake();
    });
  }
  socket.on('connect', () => { if (joined) return tryJoin(joined.code, joined.token); const code = $('#jcode').value.trim().toUpperCase(); const tok = code && store.getItem(`ntd:token:${code}`); if (tok) tryJoin(code, tok); });
  $('#jform').onsubmit = (e) => { e.preventDefault(); $('#jerr').textContent = ''; const code = $('#jcode').value.trim().toUpperCase(); tryJoin(code, store.getItem(`ntd:token:${code}`)); };
  socket.on('moveTo', ({ url }) => { location.href = `${url}${TEST ? '&test' : ''}&auto=1`; });
  if (params.has('auto') && $('#jcode').value && $('#jname').value) setTimeout(() => $('#jform').requestSubmit(), 300);
  socket.on('kicked', () => { joined = null; $('#join').hidden = false; $('#app').hidden = true; $('#jerr').textContent = 'You were removed from the room.'; });
  socket.on('state', (s) => {
    W.syncClock(s.now); P = S; S = s; window.__S = s;
    if (P && (P.phase !== s.phase || P.round !== s.round)) { window.scrollTo(0, 0); main.scrollTop = 0; if (['PACK', 'DESK'].includes(s.phase) && (s.phase === 'PACK' || s.me?.officer || s.me?.atDesk)) buzz([60, 40, 60]); }
    render();
  });
  const send = (type, data = {}, cb) => socket.emit('act', { type, ...data }, (r) => { if (r?.error) toast(r.error); cb?.(r || {}); });
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('#toasts').appendChild(d); setTimeout(() => d.remove(), 2800); }

  // ---------------------------------------------------------------- helpers
  const me = () => S.me;
  const aed = (n) => `${n < 0 ? '-' : ''}AED ${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
  const P_ = (id) => S.players.find((p) => p.id === id);
  const name = (id) => esc(P_(id)?.name || 'Someone');
  const CAT = (c) => S.cats?.[c] || { name: c, icon: '📦' };
  const tv = (title, sub = '', ico = '📺') => `<div class="tv"><div class="ico">${ico}</div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;
  const photo = (it) => (it.img ? `<img src="${esc(it.img)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('nophoto');this.remove()">` : '');
  const card = (it, extra = '', badge = '') => `<div class="card c-${it.cat} ${it.img ? '' : 'nophoto'} ${extra}" data-uid="${it.uid}"><div class="ph">${photo(it)}<span class="ico">${CAT(it.cat).icon}</span>${badge}</div><b>${esc(it.name)}</b><span class="v">${aed(it.value)}</span></div>`;
  const mini = (it, mark = '') => `<div class="mini ${mark}"><span class="mi">${CAT(it.cat).icon}</span><b>${esc(it.name)}</b>${it.cat === 'contra' ? `<span>${aed(it.value)}</span>` : ''}</div>`;
  const placeWord = (n) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n] || `${n}th`;

  // ---------------------------------------------------------------- packing: what you take, and the bribe, kept here until you zip
  let take = []; let bribe = 0; let packRound = -1;
  function packState() {
    const m = me(); if (packRound !== S.round) { packRound = S.round; take = [...(m.take || [])]; bribe = m.bribe || 0; }
  }
  let pushT = null;
  function pushDraft(done = false) { clearTimeout(pushT); const go = () => send('pack', { take, bribe, done }); if (done) go(); else pushT = setTimeout(go, 250); }

  const R = {
    LOBBY() {
      const m = me(); const n = S.players.length; const bots = S.players.filter((p) => p.bot).length;
      const botbar = `<div class="row2"><button class="btn sm" data-a="addBot" ${n >= 8 ? 'disabled' : ''}>Add a bot</button>${bots ? `<button class="btn sm ghost" data-a="removeBots">Remove bots (${bots})</button>` : ''}</div>`;
      const start = m.vip ? `<button class="btn primary big" data-a="start" ${n < 2 ? 'disabled' : ''}>Open the gates</button><p class="hint">${n < 2 ? 'One more traveller needed. Add a friend or a bot.' : `${n} travellers. Start when everyone is in.`}</p>${botbar}` : `<p class="hint">${name(S.vipId)} starts the game.</p>`;
      return [`lobby|${n}|${m.vip}|${W.pickKey(S)}`, `<div class="hello" style="--c:${m.color}">${W.bust(m, 'lg')}<h2>Welcome aboard, ${esc(m.name)}</h2><p>Sneak contraband past customs. Get rich. Or get caught.</p></div>${W.picker(S, m.id)}${start}`];
    },
    INTRO() { return ['intro', tv('Listen to Brenda', 'The rules are on the TV.', '📢')]; },
    ROUND() {
      const s = S.searches;
      if (me().officer) return [`round${S.round}o`, `<div class="role off"><div class="ico">🛂</div><h2>You're the customs officer</h2><p>You don't pack this round. You get <b>${s} ${s === 1 ? 'search' : 'searches'}</b>.</p><p>Catch contraband: they pay you half its value. Search a clean bag: you pay them ${aed(S.rules.comp)}. Every bag you wave through pays you its bribe.</p></div>`];
      return [`round${S.round}`, `${tv(`${name(S.officer)} is on the desk`, `They only have ${s} ${s === 1 ? 'search' : 'searches'}. Get ready to pack.`, '🧳')}${me().lucky ? '<p class="lucky">🍀 Lucky break: you have the least cash, so your contraband is worth more this round.</p>' : ''}`];
    },
    PACK() {
      const m = me();
      if (m.officer) return ['pack-off', tv('They are packing', 'Watch their faces. Who looks nervous?', '🛂')];
      if (m.packed) return [`packed${S.round}`, `${tv('Zipped', 'Act natural. Try not to sweat.', '🤐')}${bagSummary()}`];
      packState();
      const offer = m.offer || []; const inBag = offer.filter((it) => take.includes(it.uid)); const value = inBag.reduce((s, it) => s + it.value, 0);
      const fine = Math.round(inBag.reduce((s, it) => s + (it.base || it.value), 0) * S.rules.fine / 100) * 100;
      const heavy = ['Light', 'A bit heavy', 'Heavy', 'Very heavy'][inBag.length];
      const cover = (m.cover || []).map((it) => mini(it)).join('');
      const offers = offer.map((it) => card(it, take.includes(it.uid) ? 'on' : '', take.includes(it.uid) ? '<em class="in">IN</em>' : '')).join('');
      const maxB = Math.min(S.rules.bribeMax, Math.max(0, m.cash));
      const odds = inBag.length ? `<div class="odds"><p class="win">Gets through: <b>+${aed(value)}</b></p><p class="lose">Caught: <b>-${aed(fine)}</b></p></div>` : `<div class="odds"><p class="clean">Clean bag. If they search it anyway, you get <b>+${aed(S.rules.comp)}</b>.</p></div>`;
      return [`pack${S.round}|${take.join(',')}|${bribe}`, `<div class="pk">
        <h2 class="h">Your suitcase</h2><p class="sub">Already inside, for cover:</p><div class="cover">${cover}</div>
        <h2 class="h">${m.lucky ? '🍀 Lucky offer' : 'The dodgy offer'}</h2><p class="sub">Tap to sneak them in. Each one makes your bag heavier on the scale.</p>
        <div class="offer">${offers}</div>
        <div class="weigh"><span>Your bag:</span><b>${heavy}</b><i style="--w:${inBag.length / 3}"></i></div>
        ${odds}
        <div class="bribe"><p class="lbl">Bribe for the officer <small>(paid only if you're waved through)</small></p><div class="brow"><button class="btn sm" data-a="bribe" data-d="-1000" ${bribe <= 0 ? 'disabled' : ''}>-1,000</button><b>${aed(bribe)}</b><button class="btn sm" data-a="bribe" data-d="1000" ${bribe + 1000 > maxB ? 'disabled' : ''}>+1,000</button><button class="btn sm" data-a="bribe" data-d="5000" ${bribe + 5000 > maxB ? 'disabled' : ''}>+5,000</button></div></div>
        <button class="btn primary big" data-a="zip">Zip it up</button></div>`];
    },
    BELT() { return [`belt${S.round}`, me().officer ? tv('Bags coming through', 'Get ready at the desk.', '🛄') : `${tv('On the belt', 'Your bag is heading to the desk.', '🛄')}${bagSummary()}`]; },
    DESK() {
      const m = me(); const b = S.x.bag; if (!b) return ['desk-x', tv('Next bag...', '', '🛂')];
      const step = S.step; const who = name(b.pid);
      const env = b.bribe ? `<p class="env">✉️ Bribe on the desk: <b>${aed(b.bribe)}</b></p>` : '';
      const dog = b.sniff ? `<p class="dog ${b.sniff}">${b.sniff === 'bark' ? '🐶 Biscuit barked!' : '🐶 Biscuit lost interest.'}</p>` : step === 'sniff' ? '<p class="dog">🐶 Biscuit is sniffing...</p>' : '';
      const head = `<div class="dhead"><small>At the desk</small><h2>${who}</h2><p class="kg">⚖️ ${b.kg} kg</p>${env}${dog}</div>`;
      const stamp = step === 'flagged' ? '<div class="res bad"><h3>Flagged for a search</h3><p>We will see what is inside at the end.</p></div>' : step === 'cleared' || step === 'auto' ? '<div class="res ok"><h3>Waved through</h3></div>' : '';
      if (m.officer) {
        const left = S.searchesLeft; const togo = (S.x.queue || []).filter((q) => !q.call).length;
        const can = step === 'talk' && !b.call;
        const btns = can ? `<p class="left">${left} ${left === 1 ? 'search' : 'searches'} left, ${togo} ${togo === 1 ? 'bag' : 'bags'} to go</p><div class="decide"><button class="btn red big" data-a="decide" data-w="search" ${left <= 0 ? 'disabled' : ''}>🔍 Search it</button><button class="btn green big" data-a="decide" data-w="wave">✅ Wave through</button>${m.canSniff ? '<button class="btn" data-a="decide" data-w="sniff">🐶 Send in Biscuit <small>(once per round)</small></button>' : ''}</div><p class="hint">Ask questions. Watch their face. Light bags are usually clean, but not always.</p>` : '';
        return [`desk-o|${b.id}|${step}|${b.bribe}|${b.sniff}|${m.canSniff}|${left}`, `<div class="desk">${head}${stamp || btns}</div>`];
      }
      if (m.atDesk) {
        const maxB = Math.min(S.rules.bribeMax, Math.max(0, m.cash));
        const raise = step === 'talk' ? `<div class="raise"><p class="lbl">Sweeten the deal?</p><div class="brow">${[1000, 2000, 5000].map((d) => `<button class="btn sm" data-a="raise" data-d="${d}" ${b.bribe + d > maxB ? 'disabled' : ''}>+${d.toLocaleString('en-US')}</button>`).join('')}</div><p class="hint">Only paid if you're waved through.</p></div>` : '';
        return [`desk-me|${b.id}|${step}|${b.bribe}|${b.sniff}`, `<div class="desk">${head}${stamp || `<div class="res"><h3>You're at the desk</h3><p>Act natural. Answer the questions. Don't look at the bag.</p></div>`}${raise}${bagSummary()}</div>`];
      }
      return [`desk|${b.id}|${step}|${b.bribe}|${b.sniff}`, `<div class="desk">${head}${stamp || `<div class="res"><h3>Heckle!</h3><p>Help ${name(S.officer)} decide. Or lead them astray.</p></div>`}</div>`];
    },
    REVEAL() {
      const b = S.x.bag; if (!b) return ['rev-intro', tv('The reveal', 'Every bag gets opened now.', '🔦')];
      const mine = b.pid === me().id; const off = me().officer; const r = b.result || {};
      const words = { smuggled: ['Smuggled!', `${name(b.pid)} keeps ${aed(b.value)}`], caught: ['Caught!', `${name(b.pid)} pays ${aed(r.fine)} to ${name(S.officer)}`], wrongly: ['Wrongly accused', `${name(S.officer)} pays ${name(b.pid)} ${aed(r.comp)}`], clean: ['Clean', r.paid ? `Bribe paid: ${aed(r.paid)}` : 'Nothing to see'] }[r.kind] || ['', ''];
      const cls = { smuggled: 'ok', caught: 'bad', wrongly: 'sorry', clean: '' }[r.kind] || '';
      const items = (b.take || []).map((it) => mini(it, 'contra')).join('') || '<p class="hint">No contraband.</p>';
      return [`rev|${b.id}`, `<div class="rev ${mine ? 'mine' : ''}"><small>${mine ? 'Your bag' : `${name(b.pid)}'s bag`}${off ? ' (you were the officer)' : ''}</small><div class="res ${cls}"><h3>${words[0]}</h3><p>${words[1]}</p></div><div class="minis">${items}</div></div>`];
    },
    SCORES() {
      const m = me(); const ranked = [...S.players].sort((a, b) => b.cash - a.cash); const place = ranked.findIndex((p) => p.id === m.id) + 1;
      const d = S.players.find((p) => p.id === m.id)?.delta || 0;
      return [`scores${S.round}`, `<div class="score"><div class="ico">${place === 1 ? '👑' : '💰'}</div><h2>${aed(m.cash)}</h2><p class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${aed(d)} this round</p><p>You're ${placeWord(place)} of ${ranked.length}.</p>${S.x.last ? '' : '<p class="hint">Next round coming up.</p>'}</div>`];
    },
    END() {
      const m = me(); const place = S.x.ranked.indexOf(m.id) + 1;
      const vip = m.vip ? '<div class="row2"><button class="btn primary" data-a="again">Play again</button><button class="btn" data-a="menu">Pick another game</button></div>' : `<p class="hint">${name(S.vipId)} picks what's next.</p>`;
      return [`end|${m.vip}`, `<div class="end"><div class="ico">${place === 1 ? '🏆' : '🧳'}</div><h2>${place === 1 ? 'You win!' : `You came ${placeWord(place)}`}</h2><div class="tot"><p><span>Final cash</span><b>${aed(m.cash)}</b></p></div>${vip}</div>`];
    },
  };
  function bagSummary() {
    const m = me(); const b = m.bag; const items = b ? b.take : (m.offer || []).filter((it) => (m.take || []).includes(it.uid));
    if (!items) return '';
    return `<div class="mybag"><small>In your bag</small>${items.length ? items.map((it) => mini(it, 'contra')).join('') : '<p>Nothing dodgy. Clean as a whistle.</p>'}${b?.bribe ? `<p class="env">✉️ Bribe: <b>${aed(b.bribe)}</b></p>` : ''}</div>`;
  }

  // ---------------------------------------------------------------- top bar and drawing
  function topHtml() {
    const m = me();
    const tag = m.officer && !['LOBBY', 'END'].includes(S.phase) ? '<span class="tag off">🛂 Officer</span>' : '';
    const cash = S.phase !== 'LOBBY' ? `<span class="cash ${m.cash < 0 ? 'neg' : ''}">${aed(m.cash)}</span>` : '';
    return `<div class="who" style="--c:${m.color}">${W.bust(m, 'sm')}<b>${esc(m.name)}</b></div>${tag}${cash}`;
  }
  function render() {
    if (!S || !S.me) return;
    document.body.dataset.phase = S.phase;
    mount(top, topHtml());
    const [key, html] = (R[S.phase] || (() => ['x', '']))();
    if (key !== screenKey) {
      // while packing, redraws keep your place on the screen
      const keep = key.startsWith(`pack${S.round}|`) && screenKey && screenKey.startsWith(`pack${S.round}|`); const y = main.scrollTop;
      screenKey = key; main.innerHTML = html;
      if (keep) main.scrollTop = y; else { main.classList.remove('in'); void main.offsetWidth; main.classList.add('in'); }
    }
  }
  main.addEventListener('click', (e) => {
    const c = e.target.closest('.offer .card[data-uid]');
    if (c && S.phase === 'PACK' && !me().packed && !me().officer) { const u = c.dataset.uid; take = take.includes(u) ? take.filter((x) => x !== u) : [...take, u]; buzz(take.includes(u) ? [10, 30, 10] : 10); render(); pushDraft(); return; }
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'start') send('start'); if (a === 'again') send('again'); if (a === 'menu') send('menu');
    if (a === 'addBot') send('addBot'); if (a === 'removeBots') send('removeBots');
    if (a === 'bust') { send('bust', { n: Number(b.dataset.n) }); buzz(10); }
    if (a === 'bribe') { const d = Number(b.dataset.d); const maxB = Math.min(S.rules.bribeMax, Math.max(0, me().cash)); bribe = Math.max(0, Math.min(maxB, bribe + d)); buzz(10); render(); pushDraft(); }
    if (a === 'zip') { buzz([40, 30, 40]); pushDraft(true); }
    if (a === 'raise') { buzz(20); send('bribe', { amt: (S.x.bag?.bribe || 0) + Number(b.dataset.d) }); }
    if (a === 'decide') { buzz([30, 20, 30]); send('decide', { what: b.dataset.w }); }
  });
})();
