/* PLANKED! TV: listens to the game, feeds the cartoon and the panels, and keeps the sound in step. */
(async () => {
  'use strict';
  const $ = (s) => document.querySelector(s), socket = window.__gnSocket, Q = new URLSearchParams(location.search), test = Q.has('test'); let S = null, code = null, lastFx = 0, started = false, capTimer = null, lastTick = 0, lastSmash = null;
  const cv = $('#c'), cx = cv.getContext('2d');
  const fit = () => { const s = Math.min(innerWidth / 1920, innerHeight / 1080); $('#stage').style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`; }; addEventListener('resize', fit); fit();
  await Promise.all([W.ready, Art.load(true), document.fonts.load('40px Piedra').catch(() => {}), document.fonts.load('40px Boogaloo').catch(() => {})]);
  const img = (n) => new Promise((r) => { const u = W.img(n); if (!u) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; }); const [seat, under] = await Promise.all([img('pk-seat'), img('pk-under')]); if (W.img('pk-logo')) Board.setLogo(W.img('pk-logo')); Show.prepare({ seat, under });

  // which sound each game event makes on its own (the cartoon plays the rest)
  const FX = { right: 'right', wrong: 'wrong', tap: 'tap', note0: 'note0', note1: 'note1', note2: 'note2', note3: 'note3', fallhole: 'fallhole', flip: 'flip', barrel: 'barrel', prizes: 'applause', curse: 'boom', grace: 'roll', cannon: 'boom', crack: 'crash', splash: 'splash', kick: 'thud', slice: 'whoosh', whoosh: 'whoosh', tink: 'tink', zap: 'squeal', roll: 'roll', boom: 'crash' };
  const musicFor = (s) => { const p = s.phase; if (p === 'LOBBY') return 'lobby'; if (p === 'END' || p === 'ENDING') return s.ending === 'rescued' ? 'rescued' : 'splash'; if (p === 'VERDICT') return null; if (s.stand) return 'stand'; if (p === 'PLAY') return s.steps <= 1 ? 'edge' : 'challenge'; return 'between'; };
  function caption(cue, on) { const el = $('#cap'); clearTimeout(capTimer); if (!on) { capTimer = setTimeout(() => { el.hidden = true; }, 250); return; } el.hidden = false; const side = ['CARD', 'READY', 'PLAY'].includes(S?.phase); el.className = `sail ${cue.who} ${side ? 'side' : ''}`; el.textContent = cue.text; }
  let cueId = null;
  function cue(c) {
    if (!c) { if (cueId && !PKA.held) { /* a newer moment cut it off */ PKA.hush(); Show.setTalk(null); cueId = null; caption(null, false); } return; } if (c.id === cueId) return; cueId = c.id;
    PKA.speak(c, (m, clock) => { if (cueId !== c.id) return; Show.setTalk({ who: c.who, m, clock }); caption(c, true); }, (id) => { if (cueId === id) { cueId = null; Show.setTalk(null); caption(null, false); } socket.emit('host:cueDone', { id }); });
  }
  function onState(s) {
    W.syncClock(s.now); const first = !S; S = window.__S = s; if (first) lastFx = s.fx.length ? s.fx[s.fx.length - 1].id : 0;
    if (!started) return;
    Show.phase(s); Board.render(s); cue(s.cue); PKA.music(musicFor(s));
    for (const f of s.fx) if (f.id > lastFx) { lastFx = f.id; if (FX[f.name]) PKA.fx(FX[f.name]); }
    if (s.smash && s.smash.id !== lastSmash) { lastSmash = s.smash.id; if (s.phase === 'PLAY') smashed(s.players.find((p) => p.id === s.smash.who)); }
  }
  // CRASH: who smashed the rum, for everyone to see
  function smashed(p) { if (!p) return; const el = document.createElement('div'); el.className = 'sail'; el.style.cssText = `position:absolute;left:40px;top:330px;width:780px;padding:16px 26px 22px;text-align:center;font-size:52px;line-height:1.05;background:${p.color};z-index:5;animation:pop .22s cubic-bezier(.2,1.8,.4,1)`; el.innerHTML = `<img src="${Icons.barrelUrl(true)}" alt="" style="width:190px;display:block;margin:0 auto"><h2 style="font-size:104px">+8 SECONDS</h2>${W.esc(p.name)} smashed the rum!`; $('#ui').appendChild(el); setTimeout(() => el.remove(), 1900); }
  socket.on('state', onState); socket.on('pk:in', (m) => { Board.relay(m); if (S) Board.paintLive(S); });
  const goMenu = () => { try { if (code) sessionStorage.setItem('gnPrev', code); sessionStorage.removeItem('pk-code'); } catch (e) { /* fine */ } location.href = test ? '/tv?test' : '/tv'; };
  socket.on('menu', goMenu);
  const saved = () => { try { return sessionStorage.getItem('pk-code'); } catch (e) { return null; } };
  function create() { let from = null; try { from = sessionStorage.getItem('gnPrev'); sessionStorage.removeItem('gnPrev'); } catch (e) { /* fine */ } socket.emit('host:create', { game: 'pk', test, from }, (r) => { code = r.code; try { sessionStorage.setItem('pk-code', code); } catch (e) { /* fine */ } }); }
  socket.on('connect', () => { const c = code || saved(); if (c) socket.emit('host:attach', { code: c, game: 'pk' }, (r) => { if (r?.error) { S = null; create(); } else code = r.code; }); else create(); });

  // the drawing loop: 24 pictures a second, and it slows its own size down if this computer struggles
  let prev = 0, lastF = -1, slow = 0, vt = 0; function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.1, (t - prev) / 1000); prev = t; if (!started || PKA.held) return; Show.tick(dt); vt += dt; const f = Math.floor(vt * 24); if (f === lastF) return; lastF = f; tock(); const a = performance.now(); Show.frame(cx, vt); const ms = performance.now() - a; slow = slow * .95 + ms * .05; if (slow > 30 && cv.width > 1280) { cv.width = 1280; cv.height = 720; slow = 8; } }
  // the clock, ticking, and the parts of the board that count
  function tock() {
    if (!S) return; const play = S.phase === 'PLAY' && S.d.go; const nw = W.now(); const left = play && S.endsAt ? (S.endsAt - nw) / 1000 : 0, on = play && nw >= S.d.go - 100; Show.clock({ on: on && !(S.ch?.key === 'watch' && S.ch.pub?.go), left: Math.min(left, 99), total: Math.max(S.ch?.secs || 30, left), late: S.late });
    if (play && nw < S.d.go) { const n = Math.ceil((S.d.go - nw) / 1000); if (n !== lastTick) { lastTick = n; PKA.fx('thud', .8, 1.2); Board.render(S); } } else if (play) { const n = Math.ceil(left); if (lastTick !== n) { lastTick = n; if (n > 0 && n <= 10 && S.ch?.live && S.ch.key !== 'watch') PKA.fx(n % 2 ? 'tick' : 'tock', n <= 5 ? 1.3 : .9); Board.render(S); } Board.paintLive(S); } else if (lastTick !== 0) lastTick = 0;
  }
  requestAnimationFrame(loop);

  $('#bOpen').onclick = () => { PKA.init(); PKA.warm(); $('#gate').hidden = true; started = true; if (S) onState(S); }; socket.connect();
  const tog = (id, k, n) => { $(id).onclick = () => { $(id).textContent = `${n} ${PKA.toggle(k) ? 'on' : 'off'}`; }; }; tog('#bMusic', 'music', 'Music'); tog('#bSfx', 'sfx', 'Sounds'); tog('#bVoice', 'voice', 'Voices');
  $('#bSkip').onclick = () => socket.emit('host:skip'); $('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); $('#bMenu').onclick = (e) => { e.preventDefault(); goMenu(); };
  addEventListener('keydown', (e) => { if (e.code === 'Space' && started && e.target === document.body) { e.preventDefault(); socket.emit('host:skip'); } });
  let mt; addEventListener('mousemove', () => { document.body.classList.add('mouse'); clearTimeout(mt); mt = setTimeout(() => document.body.classList.remove('mouse'), 2500); });
  window.PKTV = { get S() { return S; }, get code() { return code; }, start: () => socket.emit('host:start', {}, console.log), bot: () => socket.emit('host:addBot', {}, () => {}) };
})();
