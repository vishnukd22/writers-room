/* BID-COIN! The phone: your peek, your paddle, your power cards. */
(() => {
  const $ = (q) => document.querySelector(q);
  const esc = W.esc;
  const socket = io({ transports: ['websocket', 'polling'] });
  window.__gnSocket = socket;
  const main = $('#main'); const hud = $('#hud'); const drawer = $('#drawer'); const picker = $('#picker');
  const params = new URLSearchParams(location.search);
  const TEST = params.has('test');
  const store = TEST ? sessionStorage : localStorage;
  $('#jcode').value = (params.get('room') || store.getItem('bc:code') || '').toUpperCase();
  $('#jname').value = store.getItem('bc:name') || store.getItem('lg:name') || (TEST ? '' : localStorage.getItem('wr:name') || '');
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch (e) { /* no vibration */ } };

  let S = null; let P = null; let joined = null; let lastNote = null; let screenKey = null; let AUC = null; let aucAt = 0; let lostAt = -9e9;

  // ---------------------------------------------------------------- joining
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake && document.visibilityState === 'visible') { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && joined) { keepAwake(); if (!socket.connected) socket.connect(); } });
  function tryJoin(code, token) {
    const name = $('#jname').value.trim();
    socket.emit('player:join', { code, token, name, game: 'bc' }, (r) => {
      if (r.redirect) { location.href = r.redirect; return; }
      if (r.error) { if (token) { store.removeItem(`bc:token:${code}`); joined = null; } $('#jerr').textContent = r.error; $('#join').hidden = false; $('#app').hidden = true; return; }
      joined = { code: r.code, token: r.token };
      store.setItem(`bc:token:${r.code}`, r.token); store.setItem('bc:code', r.code); store.setItem('bc:name', name);
      if (!TEST) localStorage.setItem('wr:name', name);
      $('#join').hidden = true; $('#app').hidden = false; keepAwake();
    });
  }
  socket.on('connect', () => {
    if (joined) return tryJoin(joined.code, joined.token);
    const code = $('#jcode').value.trim().toUpperCase(); const tok = code && store.getItem(`bc:token:${code}`);
    if (tok) tryJoin(code, tok);
  });
  $('#jform').onsubmit = (e) => { e.preventDefault(); $('#jerr').textContent = ''; const code = $('#jcode').value.trim().toUpperCase(); tryJoin(code, store.getItem(`bc:token:${code}`)); };
  socket.on('moveTo', ({ url }) => { location.href = `${url}${TEST ? '&test' : ''}&auto=1`; });
  if (params.has('auto') && $('#jcode').value && $('#jname').value) setTimeout(() => $('#jform').requestSubmit(), 300);
  socket.on('kicked', () => { joined = null; $('#join').hidden = false; $('#app').hidden = true; $('#jerr').textContent = 'You were removed from the room.'; });
  socket.on('state', (s) => { W.syncClock(s.now); P = S; S = s; window.__S = s; if (s.auc) takeAuc(s.auc, true); render(); notes(); feel(); });
  socket.on('bc:b', (a) => { if (S) takeAuc(a, false); });
  function send(type, data = {}, cb) { socket.emit('act', { type, ...data }, (r) => { if (r?.error && !r.stale) toast(r.error, 'bad'); cb?.(r || {}); }); }

  function toast(text, kind = 'info') { const t = document.createElement('div'); t.className = `toast ${kind}`; t.textContent = text; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3000); if (kind === 'bad') buzz([50, 30, 50]); }
  function notes() {
    const ns = S.me?.notes || []; const topId = ns.length ? ns[ns.length - 1].id : 0;
    if (lastNote === null) { lastNote = topId; return; }
    ns.filter((n) => n.id > lastNote).forEach((n) => toast(n.text, n.kind)); lastNote = Math.max(lastNote, topId);
  }
  function feel() {
    if (!P || !S.me) return;
    if (P.phase !== S.phase) { window.scrollTo(0, 0); closePicker(); }
    if (['PEEK', 'AUCTION', 'BET', 'BACKROOM'].includes(S.phase) && P.phase !== S.phase) buzz(S.phase === 'AUCTION' ? [80, 40, 80] : 40);
  }

  // ---------------------------------------------------------------- helpers
  const me = () => S.me;
  const P_ = (id) => S.players.find((p) => p.id === id);
  const aed = (n) => `${n < 0 ? '-' : ''}AED ${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
  const num = (n) => Math.round(n).toLocaleString('en-US');
  const name = (id) => (id === 'phantom' ? 'Mystery bidder' : esc(P_(id)?.name || 'Someone'));
  const CATS = { tech: '📻', toys: '🧸', sports: '🏏', jewels: '💍', art: '🖼️', cars: '🚗', music: '🎸', fashion: '👢', antiques: '🏺', home: '☕', weird: '🦩', sealed: '🔒' };
  const CARD = {
    xray: ['X-Ray Specs', 'blue', 'See three more things in this locker.'], tip: ['Insider Tip', 'blue', 'Find out roughly what this locker is worth.'],
    plant: ['The Plant', 'blue', 'Next locker, your rivals see something that is not really there.'], freeze: ['Freeze', 'yellow', "Freeze one rival. They can't bid for 10 seconds."],
    phantom: ['Phantom Bidder', 'yellow', 'A ghost bids 3,000 more. If nobody beats it, nobody gets the locker.'], steal: ['Steal', 'yellow', 'Right after SOLD, take the locker for the price plus 50%.'],
    tax: ['Tax Man', 'red', "Take 15% of this locker's profit."], swap: ['Swap Meet', 'red', "Swap your cheapest find for this locker's second-best one."],
    appraise: ['Appraiser', 'red', 'Your own locker only: its best find is worth 50% more.'], curse: ['Pass the Curse', 'red', 'Give your worst cursed thing to a rival.'],
    lock: ['Lock', 'lock', 'Blocks the next card a rival plays on you.'],
  };
  const WHEN = { xray: 'Use it while you peek', tip: 'Use it while you peek', plant: 'Use it while you peek', freeze: 'Use it while you bid', phantom: 'Use it while you bid', steal: 'Use it right after SOLD', tax: 'Use it after the door opens', swap: 'Use it after the door opens', appraise: 'Use it after the door opens', curse: 'Use it after the door opens', lock: 'Works by itself. Just keep it.' };
  const TARGET = { freeze: 1, curse: 1 };
  const art = (k, cls = '') => `<img class="cut ${cls}" src="/assets/bc/art/${k}.webp?v=2" alt="">`;
  const THING = { torch: ['flashlight', 'p-torch', 'You can barely see when you peek'], wallet: ['wallet', 'p-wallet', 'You can hold only 1 power card'], van: ['van keys', 'p-keys', 'You pay 10% extra on every locker'] };
  const photo = (img) => (img ? (/^(https?:)?\//.test(img) ? img : `/assets/bc/items/${img}.webp`) : null);
  const pic = (it) => (photo(it.img) ? `<img src="${esc(photo(it.img))}" alt="" referrerpolicy="no-referrer">` : `<span class="noph">${CATS[it.cat] || '📦'}</span>`);
  const tv = (title, sub = '', ico = 'auc-right') => `<div class="tv">${art(ico, 'big')}<h2 class="h">${title}</h2>${sub ? `<p class="lead">${sub}</p>` : ''}</div>`;
  const cardPic = (k) => `<img class="art" src="${W.img(`bc-pc-${k}`) || `/assets/img/bc-pc-${k}.webp`}" alt="${CARD[k][0]}">`;
  const cardBtn = (c, extra = '') => `<button class="pcard c-${CARD[c.k][1]} ${c.usable ? 'live' : ''}" data-a="card" data-k="${c.k}" ${c.usable ? '' : 'disabled'}>${cardPic(c.k)}${c.usable ? `<small>${CARD[c.k][2]}</small><u>Tap to use</u>` : ''}${extra}</button>`;
  const usable = (keys) => (me().hand || []).filter((c) => keys.includes(c.k) && c.usable);
  // only the cards that work right now. The rest of your hand is one tap away, at the top
  const cardsRow = (keys, col, extra = {}) => { const on = (me().hand || []).filter((c) => c.usable); if (!on.length) return ''; return `<div class="cnow c-${col}">${col === 'red' ? 'Red' : col === 'blue' ? 'Blue' : 'Yellow'} cards now!</div><div class="cardsrow n${on.length}">${on.map((c) => cardBtn(c, extra[c.k] || '')).join('')}</div>`; };
  // Sid's pawn shop: buy back what he took
  const shop = () => { const l = S.x.shop || []; return `<div id="shop">${l.length ? `<div class="shop">${art('sid-coat')}<div><b>Sid's shop</b>${l.map((t) => `<button class="btn shopb" data-a="buyback" data-k="${t.k}" ${t.can ? '' : 'disabled'}>${art(THING[t.k][1])}<span>Get your ${THING[t.k][0]} back<small>${THING[t.k][2]}</small></span><i>${num(t.buy)}</i></button>`).join('')}</div></div>` : ''}</div>`; };
  // side bets: choose an amount, then Boom or Bust
  let betAmt = null;
  function betPicker(opt, label) {
    const amts = [...(opt.amts || [])]; if (opt.all) amts.push('all');
    if (!amts.length) return '<div class="placed">Not enough cash to bet.</div>';
    if (!amts.includes(betAmt)) betAmt = amts[0];
    const chips = amts.map((a) => `<button class="chipbtn ${a === betAmt ? 'on' : ''} ${a === 'all' ? 'allin' : ''}" data-a="betAmt" data-v="${a}">${a === 'all' ? `ALL IN<small>${num(opt.all)}</small>` : num(a)}</button>`).join('');
    const why = opt.low ? 'You are in the bottom half: bet as much as you like.' : `Top half: up to ${aed(opt.max)}.`;
    return `${label ? `<p class="lead center">${label}</p>` : ''}<div class="chips" id="betchips">${chips}</div><p class="hint center">${why}</p><div class="bb"><button class="btn bt-boom" data-a="bet" data-pick="boom">BOOM<small>they profit</small></button><button class="btn bt-bust" data-a="bet" data-pick="bust">BUST<small>they lose</small></button></div><button class="btn ghost" data-a="bet" data-pick="none">No bet</button>`;
  }
  const placedHtml = (b) => `<div class="placed">${b === 'none' ? 'No bet this time.' : `You bet <b>${b === 'boom' ? 'BOOM' : 'BUST'}</b>.`}</div>`;
  const teamNames = (ids) => (ids || []).map((id) => esc(P_(id)?.name || '')).join(' + ');
  const secretCard = (it) => `<div class="secret ${it.secret}"><div class="ph">${pic(it)}<em>${it.secret === 'fake' ? 'FAKE' : 'REAL'}</em></div><p>The <b>${esc(it.name)}</b> is <b>${it.secret === 'fake' ? 'fake' : 'real'}</b>.</p>${it.secret === 'real' ? `<small>Worth ${num(it.worth)}</small>` : '<small>Worth almost nothing</small>'}</div>`;
  const recapHtml = (l) => (l.length ? `<div class="recap">${l.map((it) => `<span class="${it.secret || ''}">${pic(it)}<i>${esc(it.name)}${it.secret ? `: ${it.secret === 'fake' ? 'FAKE' : 'REAL'}` : ''}</i></span>`).join('')}</div>` : '');
  const peekCard = (it) => it.secret ? secretCard(it) : it.dark ? `<div class="peek dk"><div class="ph">${pic(it)}</div><div><b>Something in the dark</b><p>Sid has your flashlight.</p></div></div>` : `<div class="peek ${it.xray ? 'xr' : ''}"><div class="ph">${pic(it)}</div><div><b>${esc(it.name)}</b><p>${esc(it.line || '')}</p>${it.sealed ? '<em class="sealed">Sealed: opened at the very end</em>' : ''}${it.xray ? '<em class="xr">X-Ray</em>' : ''}</div></div>`;

  // ---------------------------------------------------------------- the paddle (the fast part)
  function takeAuc(a, fromState) {
    if (AUC && a.seq < AUC.seq && !fromState) return;
    const prev = AUC; AUC = a; aucAt = performance.now();
    if (prev && S.phase === 'AUCTION' && prev.leader === S.me?.id && a.leader !== S.me?.id && a.n > prev.n) { buzz([30, 30, 30]); lostAt = performance.now(); }
    if (S.phase === 'AUCTION' && a.stake?.step === 'slam' && prev?.stake?.step !== 'slam') { buzz([120, 60, 120]); window.scrollTo(0, 0); }
    if (S.phase === 'AUCTION') { const el = $('#paddle'); if (el) mount(el, paddle()); }
  }
  // Sid Wants More: everybody still in decides in secret, IN or OUT
  let said = null;
  function stakeHtml(a) {
    const k = a.stake; const m = me(); const [thing, im, why] = THING[k.give?.[m.id] || k.k]; const other = k.give?.[m.id] && k.give[m.id] !== k.k; const head = `<div class="skhead">Sid wants more!</div>${art(im, 'skitem')}`; const key = `${S.locker?.n}|${k.k}`;
    if (k.step === 'slam') return `<div class="stake">${head}<p>He wants something from everyone.</p></div>`;
    if (k.stuck.includes(m.id)) return `<div class="stake stuck">${head}<h2>You're stuck in!</h2><p>${k.step === 'alone' ? 'Everyone else ran. The locker is yours.' : `Your bid of ${num(a.price)} stands. If everyone else says OUT, you buy it.`}</p></div>`;
    if (k.auto?.[m.id]) return `<div class="stake">${head}<h2>You're out</h2><p>${k.auto[m.id] === 'gone' ? 'You have nothing left to give Sid. Buy your things back between lockers.' : 'You have reached the most you can spend.'}</p></div>`;
    if (!k.ask.includes(m.id)) return `<div class="stake">${head}<h2>You're out of this one</h2><p>Watch the TV.</p></div>`;
    const v = k.pick ? k.pick[m.id] : said && said.key === key ? said.v : null;
    if (k.step !== 'ask' || k.done.includes(m.id)) return `<div class="stake">${head}<h2>${v === 'in' ? "You're IN" : v === 'out' ? "You're OUT" : 'Locked in'}</h2><p>${k.step === 'ask' ? 'Keep it secret.' : 'Watch the TV.'}</p></div>`;
    return `<div class="stake">${head}<p>${other ? `He already has your ${THING[k.k][0]}. ` : ''}Bet your <b>${thing}</b> to stay in?<span class="secs" data-stk="${k.until || S.endsAt || 0}"></span></p>
      <button class="btn inbtn" data-a="stake" data-v="in">IN<small>Win: you keep it. Lose: Sid keeps it.<br>${why}.</small></button><button class="btn outbtn" data-a="stake" data-v="out">OUT<small>Your ${thing} ${/s$/.test(thing) ? 'are' : 'is'} safe. No more bids.</small></button></div>`;
  }
  function paddle() {
    const a = AUC; const m = me(); if (!a) return '';
    if (a.stake && !a.done) return stakeHtml(a);
    const mine = a.leader === m.id || (a.team || []).includes(m.id); const purse = m.purse ?? m.cash;
    const frozenMs = (a.frozen && a.frozen[m.id]) ? Math.max(0, a.frozen[m.id] - (performance.now() - aucAt)) : 0;
    const status = a.done ? (mine ? '<div class="status win">SOLD to you!</div>' : '<div class="status">SOLD</div>')
      : mine ? `<div class="status win">${a.team ? 'Your team is winning!' : 'You are winning!'}</div>`
      : a.leader === 'phantom' ? '<div class="status">A ghost is winning</div>'
      : a.leader ? `<div class="status" style="--c:${P_(a.leader)?.color}">${name(a.leader)} is winning</div>` : '<div class="status none">No bids yet</div>';
    const call = a.done ? '' : a.calls === 2 ? '<em class="call c2">Going twice!</em>' : a.calls === 1 ? '<em class="call c1">Going once</em>' : '';
    const out = !a.done && a.inn && !a.inn.includes(m.id);
    const btns = (a.inc || S.rules.inc || [500, 1000, 5000]).map((inc, i) => {
      const to = a.price + inc; const off = a.done || mine || frozenMs > 0 || to > purse;
      const team = m.team; const lend = !team && to > Math.max(0, m.cash) ? to - Math.max(0, m.cash) : 0;
      return `<button class="bid b${i} ${lend ? 'sid' : ''}" data-bid="${inc}" ${off ? 'disabled' : ''}><b>+${num(inc)}</b><span>${to > purse ? 'Too much' : lend ? `to ${num(to)}<i>Sid lends ${num(lend)}</i>` : `to ${num(to)}`}</span></button>`;
    }).join('');
    const nx = a.next && !a.done ? `<div class="nextline ${a.price >= a.next.at - 4000 ? 'near' : ''}">${art(THING[a.next.k][1])}Sid stops you at <b>${num(a.next.at)}</b></div>` : '';
    const teamTag = m.team ? `<div class="teambox">Team money: ${aed(purse)}</div>` : m.debt ? `<div class="teambox sidbox">Cash ${aed(Math.max(0, m.cash))}. You owe Sid ${aed(m.debt)}</div>` : '';
    // Sid's crew: fake bids for players under AED 5,000
    const cr = S.x.crew; let crew = '';
    if (cr) {
      const can = !a.done && cr.left > 0 && a.leader !== 'phantom' && !mine;
      crew = `<div class="crewbox">${W.img('t-bc-shill') ? `<img src="${W.img('t-bc-shill')}" alt="">` : ''}<div><b>Sid's crew</b><p>Fake bid +${num(cr.inc)}. Someone bids over it: Sid pays you ${num(cr.commission)}. Nobody does: you're caught, fined ${num(cr.fine)}.</p>
        <button class="btn shillbtn" data-a="shill" ${can ? '' : 'disabled'}>${cr.left > 0 ? `Fake bid (${cr.left} left)` : 'No fake bids left'}</button></div></div>`;
    }
    return `${teamTag}<div class="pricebox ${a.calls ? 'hot' : ''} ${performance.now() - lostAt < 700 ? 'lost' : ''}"><small>AED</small><b>${num(a.price)}</b>${call}</div>${out ? '<div class="status outst">You are out of this one</div>' : status}<div class="hammer"><i id="hbar"></i></div>${nx}
      <div class="bids ${frozenMs ? 'iced' : ''} ${cr ? 'crew' : ''}">${out || a.done ? '' : btns}${frozenMs && !out ? `<div class="ice">Frozen<span data-ice="${Date.now() + frozenMs}">${Math.ceil(frozenMs / 1000)}</span></div>` : ''}</div>${crew}`;
  }
  (function loop() {
    const el = document.getElementById('hbar');
    if (el && AUC) { const left = Math.max(0, AUC.dl - (performance.now() - aucAt)); el.style.transform = `scaleX(${AUC.done ? 0 : left / Math.max(1, AUC.win)})`; }
    document.querySelectorAll('[data-stk]').forEach((n) => { const v = String(Math.max(0, Math.ceil((Number(n.dataset.stk) - W.now()) / 1000))); if (n.textContent !== v) { n.textContent = v; if (Number(v) <= 3) buzz(20); } });
    document.querySelectorAll('[data-ice]').forEach((n) => { const s = Math.ceil((Number(n.dataset.ice) - Date.now()) / 1000); if (s <= 0) { const p = $('#paddle'); if (p) mount(p, paddle()); } else n.textContent = s; });
    requestAnimationFrame(loop);
  })();
  // bids go out on touch-down, not on release: every millisecond counts
  main.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-bid]'); if (!b || b.disabled || !AUC) return;
    e.preventDefault();
    const inc = Number(b.dataset.bid); const at = AUC.price;
    b.classList.add('sent'); buzz(15);
    socket.emit('act', { type: 'bid', inc, at }, (r) => {
      b.classList.remove('sent');
      if (r?.auc) takeAuc(r.auc, false);
      if (r?.stale) { toast(`${r.error}. Price is now ${aed(r.auc?.price || 0)}`, 'bad'); }
      else if (r?.error) toast(r.error, 'bad');
    });
  });

  // Sid's loan: once a game, for anyone under AED 5,000. Two taps, so nobody borrows by accident.
  const loanBox = () => {
    const l = S.x.loan; if (!l) return '<div id="loanbox"></div>';
    return `<div id="loanbox"><div class="loanbox"><b>Shifty Sid's loan</b><p>Borrow <b>${aed(l.got)}</b> now. Pay back <b>${aed(l.owe)}</b> at the end. Can't pay? Sid takes everything you have.</p><button class="btn loanbtn" data-a="loan">Borrow ${aed(l.got)}</button></div></div>`;
  };
  const debtLine = () => (me().debt ? `<p class="hint center debt">You owe Shifty Sid <b>${aed(me().debt)}</b> at the end (you borrowed ${aed(me().borrowed)}, plus 50%).</p>` : '');

  // ---------------------------------------------------------------- screens
  const R = {
    LOBBY() {
      const m = me(); const n = S.players.length;
      const bots = S.players.filter((p) => p.bot).length;
      const botbar = `<div class="botbar"><button class="btn sm" data-a="addBot" ${n >= 8 ? 'disabled' : ''}>Add a bot</button>${bots ? `<button class="btn ghost sm" data-a="removeBots">Remove bots (${bots})</button>` : ''}</div>`;
      const start = m.vip ? `<div id="startbox"><button class="btn primary big" data-a="start" ${n < 2 ? 'disabled' : ''}>Start BID-COIN!</button><p class="hint center">${n < 2 ? 'One more bidder needed. Add a friend or a bot.' : `${n} bidders${bots ? `, ${bots} of them bots` : ''}. Start when everyone is in.`}</p>${botbar}</div>` : `<p class="hint center" id="startbox">${name(S.vipId)} starts the game.</p>`;
      return [`lobby|${n}|${m.vip}|${W.pickKey(S)}`, `<div class="hello" style="--c:${m.color}">${W.bust(m, 'lg')}<h2>You're in, ${esc(m.name)}</h2><p>You start with ${aed(S.rules.start)} and three things: a flashlight, a wallet and van keys.</p></div>${W.picker(S, m.id)}
        <div class="howto"><p><b>Peek</b> at the locker on your phone. Everyone sees something different.</p><p><b>Bid</b> with the big buttons. Five seconds of silence and it's sold.</p><p><b>Bet</b> on whether the winner makes money.</p><p><b>Careful.</b> Bid too high and Sid comes for your things.</p><p>Richest at the end wins.</p></div>${start}`];
    },
    CAUTION() {
      const m = me(); const r = S.rules;
      const btn = m.understood ? `<p class="hint center">Got it. Waiting for the others (${S.players.filter((p) => p.understood).length} of ${S.players.length}).</p>` : '<button class="btn primary big" data-a="understand">I understand</button>';
      return [`caution|${m.understood}|${S.players.filter((p) => p.understood).length}`, `<div class="cautionph"><div class="ctape">CAUTION</div><h2>You can bid more than you have</h2>
        <p>Bid past your cash and <b>Shifty Sid lends you the rest</b>, automatically.</p><p>At the end you pay back <b>everything you borrowed, plus ${Math.round((r.sidRate - 1) * 100)}%</b>.</p><p>Can't pay? <b>You finish below zero.</b></p><p class="small">Sid lends up to ${aed(r.sidCap)} per player, in all.</p>${btn}</div>`];
    },
    INTRO() { return ['intro', tv('Eyes on the TV', 'The auctioneer is talking.')]; },
    TUTORIAL() { return [`tut${S.x.slide}`, `${tv(esc(S.x.title || 'How it works'), 'Watch the TV.', S.x.key === 'more' ? 'sid-point' : 'auc-right')}${me().vip ? '<button class="btn ghost" data-a="skipTutorial">Skip the rules</button>' : ''}`]; },
    LOCKER() {
      const lk = S.locker; const c = me().newCard; const h = me().handMax;
      if (S.step !== 'deal') return [`lk${lk.n}`, `${tv(`Locker ${lk.n}`, esc(lk.origin), 'auc-left')}${shop()}`];
      if (!c) return [`lk${lk.n}d`, tv('No card this time', '', 'sid-shock')];
      if (c === 'full') return [`lk${lk.n}d`, `${tv('No room!', h === 1 ? 'No wallet, so you can hold only 1 card. Use it.' : `You already hold ${h} cards. Use one.`, 'sid-cash')}${shop()}`];
      return [`lk${lk.n}d`, `<div class="newcard c-${CARD[c][1]}"><h2 class="h">New card!</h2>${cardPic(c)}<p>${CARD[c][2]}</p><em>${WHEN[c]}</em></div>`];
    },
    TAKE() {
      const lk = S.locker; const t = (lk.taken || []).filter((z) => z.id === me().id);
      if (!t.length) return [`take${lk.n}`, tv(lk.owner === me().id ? 'You got your things back' : 'Your things are safe', 'Watch the TV.', 'sid-sack')];
      return [`take${lk.n}`, `<div class="tv">${t.map((z) => art(THING[z.k][1], 'big gone')).join('')}<h2 class="h">Sid took your ${t.map((z) => THING[z.k][0]).join(' and ')}</h2>${t.map((z) => `<p class="lead">${THING[z.k][2]}.</p>`).join('')}<p class="lead">Buy it back in Sid's shop between lockers.</p></div>`];
    },
    PEEK() {
      const lk = S.locker; const m = me();
      const peeks = (m.peek || []).map(peekCard).join('');
      const tip = m.tip ? `<div class="tip">Insider tip: worth between <b>${aed(m.tip.lo)}</b> and <b>${aed(m.tip.hi)}</b></div>` : '';
      const body = peeks || `<div class="dark">${lk.special === 'mystery' ? 'Mystery locker. No peeking!' : 'Nothing to see.'}</div>`;
      const dl = S.x.deal; let deal = '';
      if (dl && dl.low && (dl.team || (dl.invites || []).length || (dl.mates || []).length)) {
        const inv = (dl.invites || []).map((i) => `<div class="invite">${W.bust(P_(i.from), 'sm')}<span><b>${name(i.from)}</b> wants to team up</span><button class="btn sm primary" data-a="synYes" data-id="${i.id}">Team up</button><button class="btn sm ghost" data-a="synNo" data-id="${i.id}">No</button></div>`).join('');
        const team = dl.team ? `<div class="teamline">Team ${teamNames(dl.team)}. You bid together with your cash pooled.</div>` : '';
        const mates = (dl.mates || []).map((mt) => `<button class="btn sm ${mt.invited ? 'ghost' : ''}" data-a="synInvite" data-id="${mt.id}" ${mt.invited ? 'disabled' : ''}>${mt.invited ? `Asked ${name(mt.id)}` : `Team up with ${name(mt.id)}`}</button>`).join('');
        deal = `<div class="deal" id="deal"><h3>Deal time</h3><p class="hint">You're in the bottom half. Pool your cash with another player for this locker. You split the cost and the profit.</p>${team}${inv}${mates ? `<div class="mates">${mates}</div>` : ''}</div>`;
      }
      const vlist = lk.vault ? `<h3 class="vh">Some of these are fakes</h3><ul class="found">${lk.vault.map((it) => `<li class="r-${it.top ? 'l' : 'r'}"><span class="t">${pic(it)}</span><b>${esc(it.name)}</b><em>${num(it.worth)}</em></li>`).join('')}</ul><p class="hint center">Prices if they are real. A fake is worth almost nothing.</p>` : '';
      return [`peek${lk.n}`, `<h2 class="h">${lk.vault ? (m.peek?.length > 1 ? 'Your secrets' : 'Your secret') : 'Your peek'}</h2><p class="lead">${lk.vault ? 'Only you know this. Tell the truth, or lie.' : `Keep a straight face. ${lk.count} things inside.`}</p><div id="peeks">${body}${tip}</div>${deal}<div id="pcards">${cardsRow(['xray', 'tip', 'plant'], 'blue')}</div>${shop()}
        <div id="readybox"><button class="btn primary big" data-a="ready" ${m.ready ? 'disabled' : ''}>${m.ready ? 'Waiting for the others' : 'Seen it'}</button></div>${vlist}${loanBox()}`];
    },
    AUCTION() {
      const m = me(); const lk = S.locker;
      const recap = recapHtml(m.peek || []);
      return [`auc${lk.n}`, `<div id="paddle" class="paddlebox">${paddle()}</div><div id="acards">${AUC?.stake && !AUC.done ? '' : cardsRow(['freeze', 'phantom'], 'yellow')}</div>${loanBox()}${recap}${m.tip ? `<p class="hint center">Tip: ${aed(m.tip.lo)} to ${aed(m.tip.hi)}</p>` : ''}`];
    },
    BET() {
      const lk = S.locker; const m = me(); const x = S.x;
      if (S.step === 'none') return ['nobid', tv('No takers', 'Nobody bid. Watch what you missed.', 'auc-sweat')];
      const mine = lk.owner === m.id || !!x.myTeam;
      const head = mine ? `<div class="bought"><h2 class="h">${x.myTeam ? 'Your team bought it!' : 'You bought it!'}</h2><p class="lead">${aed(lk.price)}. Fingers crossed.</p></div><p class="hint center">Everyone else is betting on whether you make money.</p>${recapHtml(m.peek || [])}` : lk.caught ? `<h2 class="h">${lk.caught.id === m.id ? 'You got caught!' : `${name(lk.caught.id)} got caught!`}</h2><p class="lead">${lk.caught.id === m.id ? `Nobody bid over your fake bid. Fined ${aed(lk.caught.fine)}.` : `They were faking bids for Shifty Sid. Nobody gets the locker.`} Will it boom anyway?</p>`
        : `<h2 class="h">${lk.phantom ? 'The mystery bidder won it' : `${name(lk.owner)} bought it`}</h2><p class="lead">For ${aed(lk.price)}. Will they make money?</p>`;
      const bet = mine ? '' : m.bet ? placedHtml(m.bet) : x.canBet && x.betOpt ? betPicker(x.betOpt, '') : '<div class="placed">Not enough cash to bet.</div>';
      const steal = usable(['steal']).length ? cardsRow(['steal'], 'yellow', { steal: `<em>Costs ${num(x.stealPrice)}</em>` }) : '';
      return [`bet${lk.n}|${lk.owner}`, `${head}<div id="stealbox">${steal}</div><div id="betbox">${bet}</div>`];
    },
    REVEAL() { return revealPhone(); },
    BACKROOM() {
      const x = S.x; const m = me(); const st = S.step;
      if (x.brInvited) {
        if (st === 'invite') return ['br-inv', tv('Psst. Over here.', 'Shifty Sid has a locker, just for the bottom half. Watch the TV.', 'sid-coat')];
        if (st === 'bid') {
          if (x.brBid != null) return ['br-done', tv(x.brBid ? `Your sealed bid: ${aed(x.brBid)}` : 'You passed', 'Nobody else can see it. Sid opens the bids soon.', 'sid-point')];
          const peek = (x.brPeek || []).map(peekCard).join('');
          const chips = (x.brOptions || []).map((v) => `<button class="btn brb" data-a="brBid" data-v="${v}">${num(v)}</button>`).join('');
          return ['br-bid', `<h2 class="h">Sid's locker</h2><p class="lead">You got one look inside. Make one secret bid. Highest takes it, and pays what they bid.</p><div id="peeks">${peek}</div><div class="brgrid">${chips}</div><button class="btn ghost" data-a="brBid" data-v="pass">Pass</button>`];
        }
      } else if (st === 'bid') {
        if (m.bet) return ['br-bet-done', placedHtml(m.bet)];
        if (x.canBet && x.betOpt) return ['br-bet', `<h2 class="h">Shifty Sid's sale</h2>${betPicker(x.betOpt, "The bottom half is bidding in secret on Sid's grubby locker. Will the winner make money?")}`];
        return ['br-watch', tv("Shifty Sid's back room", 'Only the bottom half is invited. Watch the TV.', 'sid-cash')];
      }
      if (st === 'invite') return ['br-out', tv("Shifty Sid's back room", 'Only the bottom half is invited. You can bet on it in a moment.', 'sid-cash')];
      return [`br-${st}`, tv("Sid's locker", 'Watch the TV.', 'sid-cash')];
    },
    AFTER() {
      const lk = S.locker; const m = me();
      const cs = usable(['tax', 'swap', 'appraise', 'curse']);
      if (m.passed || !cs.length) return [`after${lk.n}|done`, tv('Power cards', 'Waiting for the others.', 'app-look')];
      return [`after${lk.n}`, `<h2 class="h">${lk.owner === m.id ? 'Your locker' : lk.owner ? `${name(lk.owner)}'s locker` : 'This locker'}</h2><p class="lead">${lk.projected ? `Profit so far: ${aed(lk.projected.profit)}` : ''}</p>${cardsRow([], 'red')}<button class="btn ghost big" data-a="pass">Keep my cards</button>`];
    },
    RESULT() {
      const lk = S.locker; const m = me(); const r = lk.result || {};
      const rank = [...S.players].sort((a, b) => b.cash - a.cash).findIndex((p) => p.id === m.id) + 1;
      const sp = r.split?.[m.id]; const mine = sp ? `<p class="lead big ${sp.got - sp.paid >= 0 ? 'g' : 'rd'}">Your team share: ${sp.got - sp.paid >= 0 ? '+' : '-'}${aed(Math.abs(sp.got - sp.paid))}</p>` : r.owner === m.id ? `<p class="lead big ${r.profit >= 0 ? 'g' : 'rd'}">${r.profit >= 0 ? 'You made' : 'You lost'} ${aed(Math.abs(r.profit))}</p>` : '';
      return [`res${lk.n}`, `<div class="tv">${art('p-cash', 'big')}<h2 class="h">${aed(m.cash)}</h2>${mine}<p class="lead">You're ${ordinal(rank)} of ${S.players.length}.</p></div>${shop()}${debtLine()}${loanBox()}`];
    },
    FINALE() {
      if (S.x.step === 'repo') { const b = (S.x.bills || []).find((x) => x.id === me().id); return [`fin-repo${S.x.settled}`, tv('Sid collects', b ? (S.x.settled ? (b.short ? `You paid Sid ${aed(b.owe)}. You finish on ${aed(b.after)}. In debt to Sid.` : `You paid Sid back ${aed(b.owe)}. You finish on ${aed(b.after)}.`) : `You borrowed ${aed(b.got)}. You owe Sid ${aed(b.owe)}.`) : 'Watch the TV.', 'sid-cash')]; }
      return [`fin${S.x.step}${S.x.box?.name || ''}`, tv('The sealed boxes', 'Watch the TV.', 'p-box')];
    },
    END() {
      const m = me(); const ranks = S.x.ranks || []; const i = ranks.findIndex((p) => p.id === m.id);
      const vip = m.vip ? '<button class="btn primary big" data-a="again">Play again</button><button class="btn big" data-a="menu">Back to the game menu</button>' : `<p class="hint center">${name(S.vipId)} can start another game.</p>`;
      return ['end', `<div class="tv">${art(i === 0 ? 'b-loot' : 'b-junk', 'big')}<h2 class="h">${i === 0 ? 'You win!' : `You came ${ordinal(i + 1)}`}</h2><p class="lead ${(ranks[i]?.cash ?? m.cash) < 0 ? 'neg' : ''}">${aed(ranks[i]?.cash ?? m.cash)}</p>${(ranks[i]?.cash ?? m.cash) < 0 ? '<p class="redstamp">IN DEBT TO SID</p>' : ''}</div>${vip}`];
    },
  };
  function revealPhone() {
    const lk = S.locker; const m = me(); const shown = lk.shown || [];
    const list = shown.map((it) => `<li class="r-${it.rar}"><span class="t">${pic(it)}</span><b>${esc(it.name)}</b><em>${it.sealed || it.pending ? '???' : it.worth ? (it.fake ? 'FAKE' : aed(it.value)) : aed(it.value)}</em></li>`).reverse().join('');
    const mine = lk.owner === m.id;
    return [`rev${lk.n}`, `<h2 class="h">${mine ? 'Your locker!' : lk.owner ? `${name(lk.owner)}'s locker` : 'The locker'}</h2><p class="lead">Watch the TV. Here's what came out.</p><ul class="found" id="found">${list}</ul>`];
  }
  const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10] || 'th'}`;

  // the Lock works by itself, so there is no button for it. This line says it is there
  function lockLine() { if (!['LOCKER', 'PEEK', 'AUCTION', 'BET', 'AFTER'].includes(S.phase) || !(me()?.hand || []).some((c) => c.k === 'lock')) return ''; if (S.phase === 'LOCKER' && me().newCard === 'lock') return ''; return `<div class="lockline">${art('p-lock')}<span><b>Your Lock is on</b>It blocks the next card a rival plays on you.</span></div>`; }

  function hudHtml() {
    const m = me();
    const own = m.own || {};
    return `<div class="who" style="--c:${m.color}">${W.bust(m, 'sm')}<b>${esc(m.name)}</b></div><div class="own">${Object.keys(THING).map((k) => `<span class="${own[k] ? '' : 'no'}">${art(THING[k][1])}</span>`).join('')}</div><div class="money">${num(m.cash)}${m.debt ? `<small>Owes ${num(m.debt)}</small>` : ''}</div><button class="hcards" data-a="drawer" aria-label="Your cards">${m.hand.length ? m.hand.map((c) => `<i class="c-${CARD[c.k][1]}">${c.k === 'lock' ? art('p-lock') : ''}</i>`).join('') : '<i class="none"></i>'}</button>`;
  }
  function drawerHtml() {
    const m = me();
    const cards = m.hand.length ? m.hand.map((c) => `<div class="dcard">${cardPic(c.k)}<div><b>${CARD[c.k][0]}</b><p>${CARD[c.k][2]}</p><small>${WHEN[c.k]}</small></div></div>`).join('') : '<p class="hint">No power cards. You get one before every locker.</p>';
    const curse = m.cursed.length ? `<h3>Cursed things</h3><p class="hint">These cost you money at the end, unless you pass them on.</p>${m.cursed.map((c) => `<p class="row">${esc(c.name)}<b>${aed(c.value)}</b></p>`).join('')}` : '';
    const sealed = m.sealed.length ? `<h3>Sealed boxes</h3><p class="hint">Opened at the very end.</p>${m.sealed.map((s) => `<p class="row">${esc(s.name)}</p>`).join('')}` : '';
    const lock = `<h3>Your things</h3>${Object.keys(THING).map((k) => `<p class="row own2 ${m.own?.[k] ? '' : 'no'}">${art(THING[k][1])}<span>${m.own?.[k] ? `Your ${THING[k][0]}` : `Sid has your ${THING[k][0]}. ${THING[k][2]}.`}</span></p>`).join('')}`;
    const crew = `<h3>Shifty Sid</h3><p class="hint">Drop under ${aed(S.rules.crewLine || 5000)} and Sid recruits you. In auctions you can place fake bids for him.</p><p class="hint">Bid past your cash and Sid lends the rest (up to ${aed(S.rules.sidCap || 150000)}). You pay back the loan plus 50% at the end.${m.debt ? ` You owe him <b>${aed(m.debt)}</b>.` : ''}</p>`;
    return `<div class="sheet"><button class="btn ghost sm close" data-a="closeDrawer">Close</button><h3>Your power cards (${m.hand.length} of ${m.handMax || S.rules.hand})</h3>${cards}${lock}${curse}${sealed}${crew}</div>`;
  }

  // ---------------------------------------------------------------- render
  function skeleton(root) { const c = root.cloneNode(true); c.querySelectorAll('[id]').forEach((n) => { n.innerHTML = ''; }); return c.innerHTML; }
  function render() {
    if (!S || !S.me) return;
    document.body.dataset.phase = S.phase;
    mount(hud, hudHtml());
    if (!drawer.hidden) mount(drawer, drawerHtml());
    const [key, html0] = (R[S.phase] || (() => ['x', '']))(); const html = html0 + lockLine();
    if (key !== screenKey) { screenKey = key; main.innerHTML = html; main.__html = html; main.__skel = skeleton(main); main.classList.remove('in'); void main.offsetWidth; main.classList.add('in'); }
    else if (main.__html !== html) {
      // patch the parts with an id in place; if anything else changed, redraw the lot
      const t = document.createElement('div'); t.innerHTML = html;
      const skel = skeleton(t);
      if (skel !== main.__skel) { main.innerHTML = html; }
      else t.querySelectorAll('[id]').forEach((n) => { const el = main.querySelector(`#${n.id}`); if (el) mount(el, n.innerHTML); });
      main.__html = html; main.__skel = skel;
    }
  }

  // ---------------------------------------------------------------- taps
  function openPicker(k) {
    const rivals = S.players.filter((p) => p.id !== me().id);
    picker.innerHTML = `<div class="sheet"><h3>${CARD[k][0]}: pick a rival</h3><div class="people">${rivals.map((p) => `<button class="person" data-a="target" data-k="${k}" data-id="${p.id}" style="--c:${p.color}">${W.bust(p, 'md')}<b>${esc(p.name)}</b><small>${aed(p.cash)}</small></button>`).join('')}</div><button class="btn ghost big" data-a="closePicker">Cancel</button></div>`;
    picker.hidden = false;
  }
  function closePicker() { picker.hidden = true; picker.innerHTML = ''; }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'start') send('start');
    if (a === 'bust') { send('bust', { n: Number(b.dataset.n) }); buzz(10); }
    if (a === 'again') send('again');
    if (a === 'menu') send('menu');
    if (a === 'skipTutorial') send('skipTutorial');
    if (a === 'understand') { buzz([20, 40, 20]); send('understand'); }
    if (a === 'addBot') send('addBot');
    if (a === 'removeBots') send('removeBots');
    if (a === 'ready') { b.disabled = true; send('ready'); }
    if (a === 'betAmt') { betAmt = b.dataset.v === 'all' ? 'all' : Number(b.dataset.v); document.querySelectorAll('[data-a=betAmt]').forEach((x) => x.classList.toggle('on', x === b)); buzz(10); }
    if (a === 'bet') { document.querySelectorAll('[data-a=bet]').forEach((x) => { x.disabled = true; }); buzz(20); send('bet', { pick: b.dataset.pick, amt: betAmt }, (r) => { if (r.error) document.querySelectorAll('[data-a=bet]').forEach((x) => { x.disabled = false; }); }); }
    if (a === 'synInvite') { b.disabled = true; send('synInvite', { to: b.dataset.id }); }
    if (a === 'synYes' || a === 'synNo') { b.disabled = true; send('synAnswer', { id: b.dataset.id, yes: a === 'synYes' }); }
    if (a === 'brBid') { document.querySelectorAll('[data-a=brBid]').forEach((x) => { x.disabled = true; }); buzz(20); send('brBid', { amt: b.dataset.v === 'pass' ? 'pass' : Number(b.dataset.v) }, (r) => { if (r.error) document.querySelectorAll('[data-a=brBid]').forEach((x) => { x.disabled = false; }); }); }
    if (a === 'pass') send('pass');
    if (a === 'shill') { b.disabled = true; buzz(25); send('shill', {}, (r) => { if (r.auc) takeAuc(r.auc, false); if (r.ok) toast('Fake bid placed. Now look innocent.', 'good'); }); }
    if (a === 'loan') {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to shake on it'; b.classList.add('sure'); buzz(15); return; }
      b.disabled = true; buzz([30, 30, 60]); send('loan');
    }
    if (a === 'card') { const k = b.dataset.k; if (TARGET[k]) openPicker(k); else { b.disabled = true; buzz(25); send('card', { k }, (r) => { if (r.ok) toast(`${CARD[k][0]} played`, 'good'); }); } }
    if (a === 'target') { const k = b.dataset.k; closePicker(); buzz(25); send('card', { k, target: b.dataset.id }, (r) => { if (r.ok) toast(`${CARD[k][0]} played`, 'good'); }); }
    if (a === 'closePicker') closePicker();
    if (a === 'stake') { said = { key: `${S.locker?.n}|${AUC?.stake?.k}`, v: b.dataset.v }; document.querySelectorAll('[data-a=stake]').forEach((x) => { x.disabled = true; }); buzz([30, 30, 60]); send('stake', { v: b.dataset.v }, (r) => { if (r.error) document.querySelectorAll('[data-a=stake]').forEach((x) => { x.disabled = false; }); }); }
    if (a === 'buyback') { b.disabled = true; buzz(25); send('buyback', { k: b.dataset.k }, (r) => { if (r.ok) toast(`Your ${THING[b.dataset.k][0]} is back`, 'good'); }); }
    if (a === 'drawer') { drawer.hidden = false; mount(drawer, drawerHtml()); }
    if (a === 'closeDrawer') drawer.hidden = true;
  });
  drawer.addEventListener('click', (e) => { if (e.target === drawer) drawer.hidden = true; });
  picker.addEventListener('click', (e) => { if (e.target === picker) closePicker(); });
})();
