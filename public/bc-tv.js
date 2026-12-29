/* BID-COIN! The TV is the auction yard: the animated yard is drawn by bc-stage.js, the words and pictures on top are here. */
(() => {
  const $ = (q) => document.querySelector(q);
  const esc = W.esc;
  const TEST = new URLSearchParams(location.search).has('test');
  const socket = io({ autoConnect: false, transports: ['websocket', 'polling'] });
  window.__gnSocket = socket;
  window.__gnTV = true;
  const stage = $('#stage'); const top = $('#top');  const caption = $('#caption'); let who = 'host';
  let S = null; let P = null;
  const totals = {};

  // ---------------------------------------------------------------- boot
  $('#bOpen').onclick = async () => {
    AV.init(); await W.ready; $('#gate').classList.add('hide'); startStage();
    try { document.documentElement.requestFullscreen?.(); } catch (e) { /* fine */ }
    socket.connect();
  };
  const KEY = TEST ? 'bcHostTest' : 'bcHost';
  socket.on('connect', () => {
    const saved = sessionStorage.getItem(KEY);
    const create = () => { const from = sessionStorage.getItem('gnPrev'); sessionStorage.removeItem('gnPrev'); socket.emit('host:create', { game: 'bc', test: TEST, from }, (r) => sessionStorage.setItem(KEY, r.code)); };
    if (saved) socket.emit('host:attach', { code: saved, game: 'bc' }, (r) => { if (r.error) { if (S && S.phase !== 'LOBBY') flash('The game server restarted, so that game ended. Here is a fresh one.', 9000); create(); } }); else create();
  });
  const speaking = (x) => !!AV.speakingId() && who === x;
  let staged = false; function startStage() { if (staged) return; staged = true; BCStage.init({ canvas: $('#yardcv'), toon: $('#toon'), hostSay: () => speaking('host'), sidSay: () => speaking('sid') }); }
  function goMenu() { if (S) sessionStorage.setItem('gnPrev', S.code); sessionStorage.removeItem(KEY); location.href = TEST ? '/tv?test' : '/tv'; }
  socket.on('menu', goMenu);
  socket.on('state', (s) => { W.syncClock(s.now); P = S; S = s; window.__S = s; if (s.auc) setAuc(s.auc, true); startStage(); BCStage.state(s, P); render(); effects(); preload(s.preload); });
  // the fast lane: every bid arrives as a tiny message and only the auction numbers are redrawn
  socket.on('bc:b', (a) => { if (!S) return; setAuc(a, false); });
  $('#bMusic').onclick = (e) => { e.target.textContent = AV.toggleMusic() ? 'Music on' : 'Music off'; lastMusic = null; music(); };
  $('#bSfx').onclick = (e) => { e.target.textContent = AV.toggleSfx() ? 'Sounds on' : 'Sounds off'; };
  $('#bVoice').onclick = (e) => { e.target.textContent = AV.toggleVoice() ? 'Auctioneer on' : 'Auctioneer off'; };
  $('#bSkip').onclick = () => socket.emit('host:skip');
  $('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  document.addEventListener('keydown', (e) => { if (e.code === 'Space' && S && S.phase !== 'LOBBY') { e.preventDefault(); socket.emit('host:skip'); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tv]'); if (!b) return;
    const a = b.dataset.tv;
    if (a === 'bot') socket.emit('host:addBot', {}, (r) => { if (r?.error) flash(r.error); });
    if (a === 'fill') { const need = Math.max(0, 3 - S.players.length); for (let i = 0; i < need; i++) socket.emit('host:addBot', {}); }
    if (a === 'nobots') socket.emit('host:removeBots', {});
    if (a === 'start') socket.emit('host:start', {}, (r) => { if (r?.error) flash(r.error); });
    if (a === 'menu') goMenu();
  });
  function flash(t, ms = 2500) { caption.textContent = t; caption.className = 'show'; setTimeout(() => { caption.className = ''; }, ms); }
  // a safety net: if the screen hears nothing for 40 seconds mid-game, reconnect and ask for the latest
  let heard = Date.now();
  socket.on('state', () => { heard = Date.now(); });
  socket.on('bc:b', () => { heard = Date.now(); });
  setInterval(() => {
    if (!S || S.phase === 'LOBBY' || S.phase === 'END') return;
    if (Date.now() - heard > 40000) { heard = Date.now(); if (socket.connected) socket.emit('host:attach', { code: S.code, game: 'bc' }, () => {}); else socket.connect(); }
  }, 5000);
  const warm = new Set();
  function preload(list) { (list || []).forEach((img) => { if (warm.has(img)) return; warm.add(img); const i = new Image(); i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.src = photo(img); }); }

  // ---------------------------------------------------------------- helpers
  const aed = (n) => `${n < 0 ? '-' : ''}AED ${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
  const num = (n) => Math.round(n).toLocaleString('en-US');
  const signed = (n) => `${n >= 0 ? '+' : '-'}${aed(Math.abs(n))}`;
  const T = () => { if (!S.endsAt) return ''; if (!totals[S.endsAt]) totals[S.endsAt] = Math.max(1, S.endsAt - W.now()); return `data-ends="${S.endsAt}" data-total="${totals[S.endsAt]}"`; };
  const timer = () => (S.endsAt ? `<div class="timer"><i ${T()} data-kind="bar"></i></div>` : '');
  const host = () => { try { return new URL(S.joinUrl).host; } catch (e) { return location.host; } };
  const P_ = (id) => S.players.find((p) => p.id === id);
  const name = (id) => (id === 'phantom' ? 'Mystery bidder' : esc(P_(id)?.name || 'Someone'));
  const rot = (i) => ((i * 47) % 9) - 4;
  const CATS = { tech: '📻', toys: '🧸', sports: '🏏', jewels: '💍', art: '🖼️', cars: '🚗', music: '🎸', fashion: '👢', antiques: '🏺', home: '☕', weird: '🦩', sealed: '🔒' };
  const RAR = { j: 'Junk', d: 'Decent', r: 'Rare', l: 'Legendary', x: 'Cursed', s: 'Sealed', c: 'Car', z: 'Disaster' };
  const CARD = {
    xray: ['X-Ray Specs', '🩻'], tip: ['Insider Tip', '🕵️'], plant: ['The Plant', '🪴'], freeze: ['Freeze', '🧊'], phantom: ['Phantom Bidder', '👻'],
    steal: ['Steal', '🦝'], tax: ['Tax Man', '🧾'], swap: ['Swap Meet', '🔁'], appraise: ['Appraiser', '🔍'], curse: ['Pass the Curse', '🧿'], lock: ['Lock', '🛡️'],
  };
  const photo = (img) => (img ? (/^(https?:)?\//.test(img) ? img : `/assets/bc/items/${img}.webp`) : null);
  const pic = (it) => (photo(it.img) ? `<img src="${esc(photo(it.img))}" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : `<div class="noph"><span>${CATS[it.cat] || '📦'}</span></div>`);
  const tagFor = (it) => (it.pending ? `<b>???</b><i>Real: ${num(it.worth)}</i>` : it.worth ? `<b>${aed(it.value)}</b><i>${it.fake ? 'Fake' : 'Real'}</i>` : it.sealed ? '<b>???</b><i>Sealed</i>' : `<b>${aed(it.value)}</b><i>${it.pct ? `${Math.round(it.pct * 100)}% of cash` : RAR[it.rar] || ''}${it.appraised ? ' x1.5' : ''}</i>`);
  // every find sits in one row: the more there are, the smaller they get
  const wide = (n) => `${Math.min(13.4, (89 - n * 0.75) / Math.max(1, n)).toFixed(2)}rem`;
  const itemCard = (it, i, cls = '') => `<div class="item r-${it.rar} ${it.back ? 'back' : ''} ${it.legend ? 'one' : ''} ${it.swapped ? 'swapped' : ''} ${cls}" style="--r:${rot(i)}deg;--i:${i}"><div class="ph">${pic(it)}</div><div class="nm">${esc(it.name)}</div><div class="tag">${tagFor(it)}</div>${it.legend ? '<em class="onebadge">One of a kind</em>' : ''}${it.was ? `<em class="wasbadge">Looked like: ${esc(it.was)}</em>` : ''}${it.swapped ? '<em class="stamp sw">Swapped</em>' : it.worth && !it.pending ? `<em class="stamp ${it.fake ? 'fk' : 're'}">${it.fake ? 'Fake' : 'Real'}</em>` : ''}</div>`;
  // the vault: small treasures in a row, the one being checked up close
  const small = (it, cls = '') => `<div class="vs ${cls} ${it.pending || it.value == null ? '' : it.fake ? 'fake' : 'real'}"><img src="${esc(photo(it.img))}" alt=""><b>${it.value == null ? num(it.worth) : num(it.value)}</b></div>`;
  const ART = '/assets/bc/art/'; const cut = (k, cls = '') => `<img class="cut ${cls}" src="${ART}${k}.webp?v=2" alt="">`; const hero = (p, cls = '') => cut(`c${String(p.bust).padStart(2, '0')}`, `hero ${cls}`);
  const cardArt = (k) => (W.img(`bc-pc-${k}`) ? `<img class="full" src="${W.img(`bc-pc-${k}`)}" alt="${esc(CARD[k]?.[0] || '')}">` : `<div class="cemo">${CARD[k]?.[1] || '🃏'}</div>`);

  // ---------------------------------------------------------------- frame
  const YARD = ['INTRO', 'LOCKER', 'PEEK', 'AUCTION', 'TAKE', 'BET', 'RESULT'];
  function topBar() {
    const lk = S.locker; const yard = YARD.includes(S.phase);
    const logo = '<div></div>';
    const mid = S.phase === 'BACKROOM' ? '<div class="lnum"><b>Sid\'s back room</b></div>' : lk && !yard && !['END', 'FINALE'].includes(S.phase) ? `<div class="lnum"><b>Locker ${lk.n}: ${esc(lk.origin)}</b></div>` : '<div></div>';
    return `${logo}${mid}<div class="code">${yard && lk ? `<small>Locker ${lk.n} of ${lk.total}</small>` : ''}<b>${esc(S.code)}</b>${S.phase === 'LOBBY' ? '' : `<small>Dropped out? ${esc(host())}/bc</small>`}</div>`;
  }

  // ---------------------------------------------------------------- the stage
  const R = {
    LOBBY() {
      const n = S.players.length;
      const art = W.img('bc-poster2');
      const tools = TEST ? `<div class="testbar" id="testbar"><button data-tv="bot">Add a bot</button><button data-tv="fill">Fill to 3</button><button data-tv="nobots">Remove bots</button><button data-tv="start" ${n < 2 ? 'disabled' : ''}>Start</button></div>` : '';
      return `<div class="lobby">
        <div class="lhead">${art ? `<img class="titleart" src="${art}" alt="BID-COIN!">` : '<h1 class="mark">BID-COIN!</h1>'}<p class="strap">Mystery lockers. ${aed(S.rules.start)} each. Richest at the end wins.</p></div>
        <div class="joincard"><img src="${S.qr || ''}" alt="QR code to join"><div><p>Scan, or go to</p><b class="url">${esc(host())}/bc</b><p>and enter</p><b class="big">${esc(S.code)}</b></div></div>
        <p class="hint" id="lhint">${n < 2 ? `${n} of 2 needed. Up to 8 can play.` : `${n} bidders. The first to join starts from their phone, and can add bots there too.`}</p>${tools}</div>`;
    },
    CAUTION() {
      const r = S.rules; const done = S.players.filter((p) => p.understood).length;
      return `<div class="center caution"><div class="cautionbox"><div class="ctape">CAUTION · CAUTION · CAUTION · CAUTION · CAUTION</div><h1>You can bid more than you have</h1>
        <ol><li>Bid past your cash and <b>Shifty Sid lends you the rest</b>. Automatically.</li><li>At the end you pay back <b>everything you borrowed, plus ${Math.round((r.sidRate - 1) * 100)}%</b>.</li><li>Can't pay? <b>You finish below zero.</b></li><li>Sid lends up to ${aed(r.sidCap)} per player, in all.</li></ol>
        <p class="ack">${S.step === 'confirm' ? `${done} of ${S.players.length} have tapped <b>I understand</b>` : 'Listen to Sid'}</p><div class="ctape">CAUTION · CAUTION · CAUTION · CAUTION · CAUTION</div></div></div>`;
    },
    INTRO() { return ''; },
    TUTORIAL() {
      const k = S.x.key; let body = '';
      const L3 = S.lines || []; const IT = { torch: 'p-torch', wallet: 'p-wallet', van: 'p-keys' };
      if (k === 'peek') body = `<div class="tpeek">${[['strat-1979', 'You saw this'], ['film-prop-ring', 'Noor saw this'], ['rubber-chicken', 'Sam saw this']].map(([p, t], i) => `<div class="tphone" style="--r:${rot(i)}deg;--i:${i}"><img src="/assets/bc/items/${p}.webp" alt=""><b>${t}</b></div>`).join('')}</div><p class="tnote">Tell nobody. Or lie.</p>`;
      if (k === 'bid') body = `<div class="tut-bid"><div class="bigprice">${num(S.rules.start * 0.3)}</div><div class="incs">${S.rules.inc.map((n) => `<span>+${num(n)}</span>`).join('')}</div></div><p class="tnote">5 seconds with no bids and it is SOLD.</p>`;
      if (k === 'more') body = `<div class="tmore">${L3.map((l, i) => `<div class="tl" style="--i:${i}">${cut(IT[l.k])}<b>${{ torch: 'Flashlight', wallet: 'Wallet', van: 'Van keys' }[l.k]}</b><small>${{ torch: 'Lost? You peek in the dark', wallet: 'Lost? Only 1 card', van: 'Lost? Pay 10% more' }[l.k]}</small></div>`).join('')}</div><p class="tnote">IN or OUT? Stay in and lose, and Sid keeps your thing. All out? The last bidder is stuck with the locker.</p>`;
      if (k === 'bet') body = '<div class="tut-bet"><div class="bb v-boom">BOOM<small>they make money</small></div><div class="bb v-bust">BUST<small>they lose money</small></div></div><p class="tnote">Bet on your phone.</p>';
      if (k === 'comeback') body = `<div class="tut-comeback"><div class="cb">${cut('p-cash')}<b>Team up</b><small>Two poor players, one big bid.</small></div><div class="cb">${cut('p-note')}<b>Sid lends</b><small>Bid past your cash. Pay back 50% more.</small></div><div class="cb">${cut('p-box')}<b>Secret sale</b><small>For the bottom half only.</small></div></div>`;
      if (k === 'cards') body = `<div class="tcols">${[['blue', 'While you peek', ['xray', 'tip', 'plant']], ['yellow', 'While you bid', ['freeze', 'phantom', 'steal']], ['red', 'After the door opens', ['tax', 'swap', 'appraise', 'curse']]].map(([c, t, l], i) => `<div class="tcol ${c}" style="--i:${i}"><div class="tfan">${l.slice(0, 3).map((x, n) => `<div class="pcard" style="--i:${n}">${cardArt(x)}</div>`).join('')}</div><b>${t}</b></div>`).join('')}</div><p class="tnote">One new card before every locker. Your phone lights up when a card can be used.</p>`;
      const prog = Array.from({ length: S.x.slides }, (_, i) => `<i class="${i === S.x.slide ? 'on' : i < S.x.slide ? 'done' : ''}"></i>`).join('');
      return `<div class="center tut"><div class="tprog">${prog}</div><h2 class="say">${esc(S.x.title || '')}</h2>${body}</div>`;
    },
    // the yard itself is all animation
    LOCKER() { return ''; }, PEEK() { const v = S.locker?.vault; return v ? `<div class="vault">${v.map((it) => `<div class="vs named"><img src="${esc(photo(it.img))}" alt=""><i>${esc(it.name)}</i><b>${num(it.worth)}</b></div>`).join('')}</div>` : ''; }, AUCTION() { return ''; }, TAKE() { return ''; }, BET() { return ''; }, RESULT() { return ''; },
    REVEAL() { return revealHtml(); },
    BACKROOM() {
      const x = S.x.br || {}; const st = S.step;
      if (st === 'invite') return `<div class="center backroom up"><h2 class="say">Psst. Secret sale</h2><p class="lede">${(x.invited || []).map(name).join(', ')} only.</p></div>`;
      if (st === 'bid') return `<div class="center backroom left"><h2 class="say">One secret bid each</h2><p class="lede">Highest gets the locker. Everyone else: Boom or Bust?</p>${timer()}<p class="count" id="brcount">${x.bids || 0} of ${(x.invited || []).length} bids in. ${x.betCount || 0} side bets.</p></div>`;
      if (st === 'none') return '<div class="center backroom left"><h2 class="say">No bids</h2><p class="lede">Sid is out of here.</p></div>';
      const bids = (x.allBids || []).map((b, i) => `<li class="${i === 0 && b.amt ? 'top' : ''}">${hero(P_(b.id), 'xs')}<span>${name(b.id)}</span><b>${b.amt ? aed(b.amt) : 'Passed'}</b></li>`).join('');
      if (st === 'won') return `<div class="center backroom left"><h2 class="say">${name(x.owner)} takes it</h2><ol class="brbids">${bids}</ol></div>`;
      const shown = (x.shown || []); const found = shown.reduce((t, it) => t + (it.value || 0), 0); const v = x.verdict;
      return `<div class="reveal"><div class="toprow"><div class="meter"><div><small>${name(x.owner)} paid</small><b>${aed(x.price)}</b></div><div><small>Found so far</small><b class="${found >= x.price ? 'g' : ''}">${aed(found)}</b></div>${v ? `<div class="verdict ${v.profit > 0 ? 'v-boom' : 'v-bust'}">${v.profit > 0 ? 'BOOM' : 'BUST'}<span>${signed(v.profit)}</span></div>` : ''}</div></div><div class="grid" style="--w:${wide(shown.length)}" id="grid">${shown.map((it, i) => itemCard(it, i, i === shown.length - 1 && !v ? 'new' : '')).join('')}</div>${betRow(x.bets)}</div>`;
    },
    AFTER() { return revealHtml(true); },
    FINALE() {
      const x = S.x;
      if (x.step === 'box') {
        const p = P_(x.who); const it = x.inner;
        return `<div class="center finale"><div class="owner">${hero(p, 'sm')}<b>${name(x.who)}'s sealed box</b></div><div class="boxes">${itemCard({ ...x.box, cat: 'sealed', rar: 's', sealed: true }, 0, it ? 'opened' : 'shake')}${it ? itemCard(it, 1, 'pop') : ''}</div>${it ? `<p class="lede">${esc(it.line || '')}</p>` : '<p class="lede">Drumroll...</p>'}</div>`;
      }
      if (x.step === 'repo') {
        const bills = (x.bills || []).map((b, i) => `<div class="bill" style="--r:${rot(i)}deg">${hero(P_(b.id), 'xs')}<b>${name(b.id)}</b><p>Borrowed<span>${aed(b.got)}</span></p><p class="tot">Owes Sid (+50%)<span>${aed(b.owe)}</span></p><p>Cash<span>${aed(b.before)}</span></p>${x.settled ? `<p class="${b.short ? 'short' : 'paidup'}">${b.short ? `Final: ${aed(b.after)}. IN DEBT TO SID` : `Paid in full. Final: ${aed(b.after)}`}</p>` : ''}</div>`).join('');
        return `<div class="center finale repo"><h2 class="say">Sid collects</h2><div class="bills">${bills}</div></div>`;
      }
      if (x.step === 'curse') return `<div class="center finale"><h2 class="say">The cursed bills</h2><div class="bills">${(x.bills || []).map((b, i) => `<div class="bill" style="--r:${rot(i)}deg">${hero(P_(b.id), 'xs')}<b>${name(b.id)}</b>${b.items.map((c) => `<p>${esc(c.name)}<span>${aed(c.value)}</span></p>`).join('')}<p class="tot">Total<span>${aed(b.total)}</span></p></div>`).join('')}</div></div>`;
      return `<div class="center"><h1 class="mark">The sealed boxes</h1><p class="lede">Everything locked up gets opened now.</p></div>`;
    },
    END() {
      const x = S.x; const ranks = x.ranks || [];
      const pod = ranks.slice(0, 3); const order = [pod[1], pod[0], pod[2]].filter(Boolean);
      const podium = order.map((p) => { const place = ranks.indexOf(p) + 1; return `<div class="step s${place}" style="--c:${p.color}">${hero(p, 'pod')}<b>${esc(p.name)}</b><span class="${p.cash < 0 ? 'neg' : ''}">${aed(p.cash)}</span>${p.cash < 0 ? '<em class="redstamp">IN DEBT TO SID</em>' : ''}<div class="block">${place}</div></div>`; }).join('');
      const rest = ranks.slice(3).map((p, i) => `<li>${i + 4}. ${esc(p.name)} <span class="${p.cash < 0 ? 'neg' : ''}">${aed(p.cash)}</span>${p.cash < 0 ? ' <em class="redstamp sm">IN DEBT TO SID</em>' : ''}</li>`).join('');
      const awards = (x.awards || []).map((a, i) => `<div class="award" style="--r:${rot(i)}deg"><small>${esc(a.title)}</small><b>${name(a.who)}</b><span>${esc(a.text)}</span></div>`).join('');
      return `<div class="center end"><h1 class="mark win">${esc(ranks[0]?.name || '')} wins!</h1><div class="podium">${podium}</div>${rest ? `<ol class="rest">${rest}</ol>` : ''}<div class="awards">${awards}</div><p class="hint">${esc(P_(S.vipId)?.name || 'The first player')} can play again, or go back to the game menu, from their phone.</p><button class="menubtn" data-tv="menu">Back to the game menu</button></div>`;
    },
  };

  function betRow(bets) {
    if (!bets) return '';
    return `<div class="betrow">${Object.entries(bets).map(([id, b]) => `<span class="chip ${b.won ? 'won' : 'lost'}">${name(id)}: ${b.pick === 'boom' ? 'Boom' : 'Bust'} ${b.won ? '+' : '-'}${num(b.paid ?? b.amt ?? 0)}${b.all ? ' ALL IN' : ''}</span>`).join('')}</div>`;
  }
  function revealHtml(after) {
    const lk = S.locker; const shown = lk.shown || []; const last = shown[shown.length - 1];
    const v = lk.verdict; const st = S.step;
    const grid = shown.map((it, i) => itemCard(it, i, i === shown.length - 1 && !v && !after ? 'new' : '')).join('');
    const plants = (lk.plants || []).map((p, i) => `<div class="item r-l planted" style="--r:${rot(i + 3)}deg"><div class="ph">${pic(p.item)}</div><div class="nm">${esc(p.item.name)}</div><em class="stamp pl">Planted by ${name(p.by)}</em></div>`).join('');
    const found = shown.reduce((s, it) => s + (it.sealed || it.swapped ? 0 : it.value), 0);
    const meter = lk.owner || lk.phantom ? `<div class="meter" id="meter"><div><small>Paid</small><b>${aed(lk.price)}</b></div><div><small>Found so far</small><b class="${found >= lk.price ? 'g' : ''}">${aed(found)}</b></div>${v ? `<div class="verdict ${v.profit > 0 ? 'v-boom' : 'v-bust'}">${v.profit > 0 ? 'BOOM' : 'BUST'}<span>${signed(v.profit)}</span></div>` : ''}</div>` : `<div class="meter" id="meter"><div><small>Nobody paid</small><b>AED 0</b></div><div><small>Worth</small><b>${aed(found)}</b></div></div>`;
    const spot = last && !v && !after && st !== 'plant' ? `<div class="spot" id="spot"><p class="line">${esc(last.line || '')}</p>${last.credit ? `<small class="credit">Photo: ${esc(last.credit)}</small>` : ''}</div>` : '';
    const backHint = st === 'back' && (!last || !last.back) ? '<div class="backhint">At the back...</div>' : '';
    const bets = betRow(lk.bets);
    
    if (lk.vault && !after && !v) return `<div class="reveal"><div class="toprow">${meter}</div><div class="vault" id="vrow">${shown.slice(0, -1).map((it) => small(it)).join('')}</div>${last ? `<div class="vbig" id="vbig">${itemCard(last, 1, last.pending ? 'chk' : '')}</div>` : '<div class="vbig"></div>'}</div>`;
    const afterBar = after ? `<div class="afterbar"><b>Red cards now!</b>${timer()}</div>` : '';
    return `<div class="reveal"><div class="toprow">${meter}${afterBar}</div>${backHint}<div class="grid" style="--w:${wide(shown.length + (lk.plants || []).length)}" id="grid">${grid}${plants}</div>${spot}${bets}</div>`;
  }

  // ---------------------------------------------------------------- the auction: every bid goes straight to the animated yard
  let AUC = null;
  function setAuc(a, fromState) {
    if (!a) return;
    if (AUC && a.seq < AUC.seq && !fromState) return; // an older message, ignore
    const prev = AUC; AUC = a; if (S) S.auc = a;
    if (prev && a.n > prev.n && S.phase === 'AUCTION') { AV.fx(a.leader === 'phantom' ? 'bc-phantom' : 'bc-bid', { gap: 60 }); if (AV.speakingId() && /Going/.test(caption.textContent)) { AV.stopVoice(); caption.className = ''; } }
    if (!fromState) BCStage.auc(a);
  }
  // ---------------------------------------------------------------- render
  function skeleton(root) { const c = root.cloneNode(true); c.querySelectorAll('[id]').forEach((n) => { n.innerHTML = ''; }); return c.innerHTML; }
  let lastKey = '';
  function render() {
    if (!S) return;
    document.body.dataset.phase = S.phase; document.body.dataset.step = S.step || '';
    document.body.classList.toggle('yard', YARD.includes(S.phase)); document.body.classList.toggle('vaultpeek', S.phase === 'PEEK' && !!S.locker?.vault); mount(top, topBar());
    const html = (R[S.phase] || (() => ''))();
    const key = `${S.phase}|${S.locker?.n || 0}|${S.phase === 'BET' || S.phase === 'BACKROOM' ? S.step : ''}|${S.phase === 'FINALE' ? `${S.x.step}${S.x.box?.name || ''}${S.x.who || ''}` : ''}|${S.phase === 'TUTORIAL' ? S.x.slide : ''}`;
    if (key !== lastKey) {
      lastKey = key; stage.classList.remove('enter'); void stage.offsetWidth; stage.classList.add('enter');
      stage.innerHTML = html; stage.__html = html; stage.__skel = skeleton(stage);
      setTimeout(() => stage.classList.remove('enter'), 1600);
    } else if (stage.__html !== html) {
      // patch the parts with an id in place; if anything else changed, redraw (without the entrance animation)
      const t = document.createElement('div'); t.innerHTML = html;
      const skel = skeleton(t);
      if (skel !== stage.__skel) stage.innerHTML = html;
      else t.querySelectorAll('[id]').forEach((n) => { const el = stage.querySelector(`#${n.id}`); if (el) mount(el, n.innerHTML); });
      stage.__html = html; stage.__skel = skel;
    }
    music();
  }
  let lastMusic = null;
  function music() {
    const ph = S.phase;
    let key = 'bc-lobby'; let mood = 'lobby';
    if (ph === 'PEEK' || ph === 'LOCKER' || ph === 'TAKE') { key = 'bc-peek'; mood = 'tense'; }
    else if (ph === 'AUCTION' || ph === 'BET') { key = 'bc-auction'; mood = 'pitch'; }
    else if (ph === 'REVEAL' || ph === 'AFTER' || ph === 'RESULT') { key = 'bc-reveal'; mood = 'ratings'; }
    else if (ph === 'FINALE' || ph === 'END') { key = 'bc-finale'; mood = 'finale'; }
    else if (ph === 'BACKROOM') { key = 'bc-backroom'; mood = 'tense'; }
    AV.setBed(ph === 'AUCTION' ? 0.42 : 0.5);
    const id = `${key}|${mood}`;
    if (id !== lastMusic) { lastMusic = id; AV.music(key, mood); }
  }

  // ---------------------------------------------------------------- the Auctioneer and sound effects
  let lastCue = null; let lastFx = 0; let capTimer = null; let lastPlayers = 0;
  function effects() {
    const cue = S.cue;
    if (cue && cue.id !== lastCue) {
      lastCue = cue.id; who = cue.who === 'sid' ? 'sid' : 'host'; caption.dataset.who = who; caption.textContent = cue.text; caption.className = /^(Going (once|twice)|SOLD)!$/.test(cue.text.trim()) ? '' : 'show';
      clearTimeout(capTimer);
      AV.speak(cue, (id) => { socket.emit('host:cueDone', { id }); capTimer = setTimeout(() => { if (lastCue === id) caption.className = ''; }, 500); });
    } else if (!cue && lastCue && AV.speakingId() === lastCue && S.phase !== 'AUCTION') { AV.stopVoice(); caption.className = ''; lastCue = null; } else if (!cue) { if (!AV.speakingId()) caption.className = ''; }
    const fresh = (S.fx || []).filter((f) => f.id > lastFx);
    if (P === null) lastFx = Math.max(0, ...(S.fx || []).map((f) => f.id)); else fresh.forEach((f) => { lastFx = Math.max(lastFx, f.id); AV.fx(f.name, { gap: 200 }); });
    if (S.phase === 'LOBBY' && S.players.length > lastPlayers && P) AV.fx('join');
    lastPlayers = S.players.length;
  }
})();
