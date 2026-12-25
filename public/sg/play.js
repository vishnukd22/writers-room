/* SHOTGUN on the phone: your part of the car. Big buttons, held down; the map for the navigator; pit-stop jobs; the tray. */
(() => {
  const $ = (q) => document.querySelector(q); const esc = W.esc;
  const socket = io({ transports: ['websocket', 'polling'] }); window.__gnSocket = socket;
  const main = $('#main'); const top = $('#top');
  const params = new URLSearchParams(location.search); const TEST = params.has('test');
  const store = TEST ? sessionStorage : localStorage;
  $('#jcode').value = (params.get('room') || store.getItem('sg:code') || '').toUpperCase();
  $('#jname').value = store.getItem('sg:name') || (TEST ? '' : localStorage.getItem('wr:name') || '');
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch (e) { /* no vibration */ } };
  let S = null; let P = null; let joined = null; let screenKey = null; let pos = null; let tilt = 0;

  // ---------------------------------------------------------------- joining
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake && document.visibilityState === 'visible') { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && joined) { keepAwake(); if (!socket.connected) socket.connect(); } else releaseAll(); });
  function tryJoin(code, token) {
    const name = $('#jname').value.trim();
    socket.emit('player:join', { code, token, name, game: 'sg' }, (r) => {
      if (r.redirect) { location.href = r.redirect; return; }
      if (r.error) { if (token) { store.removeItem(`sg:token:${code}`); joined = null; } $('#jerr').textContent = r.error; $('#join').hidden = false; $('#app').hidden = true; return; }
      joined = { code: r.code, token: r.token }; store.setItem(`sg:token:${r.code}`, r.token); store.setItem('sg:code', r.code); store.setItem('sg:name', name);
      if (!TEST) localStorage.setItem('wr:name', name);
      $('#join').hidden = true; $('#app').hidden = false; keepAwake();
    });
  }
  socket.on('connect', () => { if (joined) return tryJoin(joined.code, joined.token); const code = $('#jcode').value.trim().toUpperCase(); const tok = code && store.getItem(`sg:token:${code}`); if (tok) tryJoin(code, tok); });
  $('#jform').onsubmit = (e) => { e.preventDefault(); $('#jerr').textContent = ''; const code = $('#jcode').value.trim().toUpperCase(); tryJoin(code, store.getItem(`sg:token:${code}`)); };
  socket.on('moveTo', ({ url }) => { location.href = `${url}${TEST ? '&test' : ''}&auto=1`; });
  if (params.has('auto') && $('#jcode').value && $('#jname').value) setTimeout(() => $('#jform').requestSubmit(), 300);
  socket.on('kicked', () => { joined = null; $('#join').hidden = false; $('#app').hidden = true; $('#jerr').textContent = 'You were removed from the room.'; });
  socket.on('state', (s) => { W.syncClock(s.now); P = S; S = s; window.__S = s; if (P && P.phase !== s.phase) { releaseAll(); window.scrollTo(0, 0); if (['DRIVE', 'PIT', 'ENTRANCE', 'MAP'].includes(s.phase)) buzz([60, 40, 60]); } render(); });
  socket.on('sg:pos', (p) => { pos = p; if (TEST) window.__pos = p; if (p.r != null) tilt = p.r; drawMap(); trayMeter(); jobMeters(); });
  const send = (type, data = {}, cb) => socket.emit('act', { type, ...data }, (r) => { if (r?.error) toast(r.error); cb?.(r || {}); });
  const control = (k, v) => socket.emit('act', { type: 'in', k, v });
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('#toasts').appendChild(d); setTimeout(() => d.remove(), 2600); }

  // ---------------------------------------------------------------- held buttons: press sends 1, letting go sends 0
  const held = new Map();
  main.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return; e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    const k = b.dataset.k; const v = Number(b.dataset.v || 1); held.set(e.pointerId, { b, k }); b.classList.add('down'); control(k, v); buzz(18); if (k === 'hug') hugBtn = v;
  });
  const up = (e) => { const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); h.b.classList.remove('down'); if (![...held.values()].some((x) => x.k === h.k)) { control(h.k, 0); if (h.k === 'hug') hugBtn = 0; } };
  main.addEventListener('pointerup', up); main.addEventListener('pointercancel', up); main.addEventListener('lostpointercapture', up);
  function releaseAll() { for (const [, h] of held) { h.b.classList.remove('down'); control(h.k, 0); } held.clear(); if (typeof letGo === 'function') letGo(); }
  main.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------------------------------------------------------------- the screens
  const me = () => S.me;
  const tv = (title, sub = '', ico = '📺') => `<div class="tv"><div class="ico">${ico}</div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;
  const HELP = {
    steer: 'Two big buttons. Tap to nudge the car, hold to turn. Let go and the wheels straighten. The car drives forward by itself (cruise control).',
    brake: 'Hold to slow down and stop. The car drives forward by itself, so braking is your main job.',
    gear: 'Tap to switch between Drive and Reverse.', nitro: 'Three boosts per stage. Use them on straights.', horn: 'Honk and slow cars ahead pull over. Animals run away.',
    hug: 'You hold the cake in the back seat. Turns make it slide. Tilt your phone the other way to keep it in the middle. Good hugging softens every crash.',
    wipe: 'Mud, bird droppings and bugs land on the windscreen on the TV. Rub your phone screen back and forth to clean it.',
    nav: 'Your phone shows the road ahead and every danger before the TV does. Shout it out: bends, camels, roadblocks.',
    ring: 'The wedding rings are in a little box. Bumps knock them out. Drag them back before they slide out of a window.',
    photo: 'Dolly wants photos for the wedding album. Snap when something fun is in the frame on the TV. Six shots a stage. Good shots give the cake a bonus.',
    look: 'You have a gadget for each road, three uses a stage. Your phone tells you what it does.',
    gas: 'Hold to go. Let go to coast.',
  };
  const NAME = { steer: 'Steering', gas: 'Gas', brake: 'Brake', gear: 'Gearbox', nitro: 'Nitro', horn: 'Horn', hug: 'Hug the cake', wipe: 'Wipers', nav: 'Navigator', ring: 'The rings', photo: 'The camera', look: 'Your gadget' };
  const R = {
    LOBBY() {
      const m = me(); const n = S.players.length; const bots = S.players.filter((p) => p.bot).length;
      const botbar = `<div class="row2"><button class="btn sm" data-a="addBot" ${n >= 8 ? 'disabled' : ''}>Add a bot</button>${bots ? `<button class="btn sm ghost" data-a="removeBots">Remove bots (${bots})</button>` : ''}</div>`;
      const start = m.vip ? `<button class="btn primary big" data-a="start" ${n < 2 ? 'disabled' : ''}>Start the engine</button><p class="hint">${n < 2 ? 'One more passenger needed. Add a friend or a bot.' : `${n} in the car. Start when everyone is in.`}</p>${botbar}` : `<p class="hint">${esc(S.players.find((p) => p.id === S.vipId)?.name || 'The first player')} starts the game.</p>`;
      return [`lobby|${n}|${m.vip}|${W.pickKey(S)}`, `<div class="hello" style="--c:${m.color}">${W.bust(m, 'lg')}<h2>You're in, ${esc(m.name)}</h2><p>Everyone controls one part of the car. Your phone is your part.</p></div>${W.picker(S, m.id)}${start}`];
    },
    INTRO() { return ['intro', tv('Dolly is calling', 'Listen to the TV.', '📞')]; },
    MAP() {
      const x = S.x; const mine = me().vote;
      if (x.win != null) return [`map-res${x.win}`, tv(`${esc(x.opts[x.win].title)}`, 'That way it is.', '🗺️')];
      return [`map|${mine}`, `<h2 class="h">Which way?</h2><div class="votes">${x.opts.map((o, i) => `<button class="vote ${mine === i ? 'on' : ''}" data-a="vote" data-i="${i}"><img src="/assets/img/t-sg-stage-${o.key}.webp?v=2" alt=""><span>${o.route}</span><b>${esc(o.title)}</b></button>`).join('')}</div>`];
    },
    JOBS() {
      const m = me(); const k = S.stage?.key;
      if (k === 'entrance') return [`jobs-ent|${tiltReady()}`, `<div class="myjob"><small>The Grand Entrance</small><h1>Hold the tray</h1><p>Everyone holds the tray with their phone. Hold it flat. When the cake on the TV leans one way, tilt your phone the other way to keep it level.</p>${tiltAsk()}</div>`];
      const all = m.atoms || []; const atoms = all.includes('left') && all.includes('right') ? ['steer', ...all.filter((a) => a !== 'left' && a !== 'right')] : all;
      const gd = all.includes('look') && GADGET[k] ? `<p><b>This stage:</b> ${GADGET[k][0]} ${GADGET[k][1].toLowerCase()}. ${GADGET[k][2]}</p>` : all.includes('look') ? '<p><b>This stage:</b> a parking sensor. Your phone shows how far the car is from the spot. Shout it out.</p>' : '';
      return [`jobs|${S.stage?.tok}|${all.includes('hug') ? tiltReady() : ''}`, `<div class="myjob"><small>${esc(S.stage?.title || '')}</small><h1>${esc(m.role || 'Passenger')}</h1>${atoms.map((a) => `<p><b>${NAME[a]}:</b> ${HELP[a]}</p>`).join('')}${gd}${k === 'jump' && !all.includes('left') ? '<p><b>Everyone:</b> in the air, lean to keep the car level.</p>' : ''}${all.includes('hug') ? tiltAsk() : ''}<p class="hint">Starts when the TV says GO.</p></div>`];
    },
    DRIVE() { return driveScreen(); },
    PIT() { return pitScreen(); },
    RESULT() { const x = S.x; return [`res|${S.stage?.tok}`, tv(x.gone ? 'SPLAT' : `Cake: ${Math.round(x.cake)}%`, x.late ? 'Too late. The icing melted.' : x.lost ? `Lost ${x.lost}% on that stage.` : 'Not a scratch!', '🎂')]; },
    ENTRANCE() { return entranceScreen(); },
    END() {
      const m = me(); const x = S.x;
      const vip = m.vip ? '<button class="btn primary big" data-a="again">Play again</button><button class="btn big" data-a="menu">Back to the game menu</button>' : '<p class="hint">The first player can start another game.</p>';
      return ['end', `${tv(x.ending === 'perfect' ? 'The cake has arrived!' : x.ending === 'damaged' ? 'It is technically a cake' : 'It is a cupcake now', `The cake made it at ${x.cake}%.`, x.ending === 'ruined' ? '💔' : '🎂')}${vip}`];
    },
  };

  // ---------------------------------------------------------------- driving: one screen per job, always upright
  const GADGET = { rush: ['🙋', 'WAVE THEM OVER', 'Cars ahead pull over for you.'], night: ['🥕', 'THROW A SNACK', 'Camels and goats ahead go for the snack, off the road.'], chase: ['🎉', 'CONFETTI CANNON', 'Blinds the police behind you for a few seconds.'], jump: ['🛏️', 'PILLOW UNDER THE CAKE', 'Softens the landing. Use it in the air.'], dunes: ['🛏️', 'PILLOW UNDER THE CAKE', 'Softens the bumps for a few seconds.'] };
  function driveScreen() {
    const m = me(); const k = S.stage?.key; const atoms = m.atoms || []; const has = (a) => atoms.includes(a);
    const bits = [];
    if (has('left') || has('right')) bits.push(`<div class="wheelbtns"><button class="pad steerbtn l" data-k="left"><b>◀</b><small>LEFT</small></button><button class="pad steerbtn r" data-k="right"><b>▶</b><small>RIGHT</small></button></div><p class="tip">Tap to nudge. Hold to turn. Let go to go straight.</p>`);
    if (has('hug')) bits.push(`<div class="hugbox"><div class="plate" id="plate"><span class="hcake" id="hcake">🎂</span></div><p class="dip" id="hugtxt">Hold your phone flat. Tilt against the slide.</p><div id="hugask" hidden><button class="btn primary big" data-a="tilton">Turn on tilt</button><p class="hint">Your phone asks once. Tap Allow.</p></div><div class="tiltbtns" id="hugbtns" hidden><button class="pad lean-l" data-k="hug" data-v="-1">◀ TILT</button><button class="pad lean-r" data-k="hug" data-v="1">TILT ▶</button></div></div>`);
    if (has('wipe')) bits.push('<div class="wglass" id="wglass"><div class="wdirt" id="wdirt"></div><p>Rub the windscreen!<small>Back and forth, fast, when the TV gets dirty.</small></p></div>');
    if (has('nav')) bits.push('<div class="navbox"><canvas id="map"></canvas><div class="turn" id="turn"></div><div class="haz" id="haz"></div></div><p class="tip">Only you can see what is coming. Shout it out!</p>');
    if (has('ring')) bits.push('<div class="ringbox"><canvas id="rings"></canvas></div><p class="tip">Bumps knock the rings out of the box. Drag them back before they fly out of a window!</p>');
    if (has('photo')) bits.push('<div class="camera"><div class="vfph"><i></i><i></i><i></i><i></i><span>Watch the frame on the TV</span></div><button class="pad shutter" data-k="photo"><b>📸</b><small>SNAP</small></button><div class="film" id="film"></div><p class="tip">Snap when something fun is in the frame on the TV: an animal, the police, a crash, a jump.</p></div>');
    if (has('look')) {
      const gd = GADGET[k];
      bits.push(gd ? `<div class="gadget"><button class="pad gad" data-k="look"><b>${gd[0]}</b>${gd[1]}</button><div class="uses" id="uses"></div><p class="tip">${gd[2]}</p></div>` : `<div class="sensor"><small>${k === 'park' ? 'Parking sensor' : 'Distance to the pit box'}</small><b id="gap">--</b><p class="tip">Shout the distance to the Driver and the Pedals!</p></div>`);
    }
    const pedals = has('brake') ? '<button class="pad brake" data-k="brake">BRAKE</button>' : '';
    const small = ['gear', 'nitro', 'horn'].filter(has);
    const smalls = small.length ? `<div class="smalls n${small.length}">${small.map((a) => `<button class="pad ${a}" data-k="${a}">${a === 'gear' ? 'D / R' : a === 'nitro' ? 'NITRO' : 'HONK'}<small>${NAME[a]}</small></button>`).join('')}</div>` : '';
    if (pedals || smalls) bits.push(`<div class="pedrow">${pedals}${smalls}</div>`);
    const lean = k === 'jump' && !has('left') ? '<div class="lean"><button class="pad lean-l" data-k="lean" data-v="-1">◀ Lean</button><button class="pad lean-r" data-k="lean" data-v="1">Lean ▶</button></div>' : '';
    if (lean) bits.unshift(lean);
    const key = `drive|${S.stage?.tok}|${atoms.join(',')}`;
    return [key, `<div class="drive n${bits.length}">${bits.join('')}</div>`];
  }
  function letGo() { /* nothing to let go of: the buttons release themselves */ }

  // ---------------------------------------------------------------- the Cake Hugger: the cake slides on turns, you tilt against it
  let hugBtn = 0;
  // the tilt button and the fallback buttons switch on and off in place, so the screen never redraws under your fingers
  function hugUI() { const a = $('#hugask'); const b = $('#hugbtns'); if (a) a.hidden = tiltReady(); if (b) b.hidden = !TL.fallback; }
  function hugMeter() {
    hugUI(); const c = $('#hcake'); if (!c || !pos) return;
    const mine = TL.fallback ? hugBtn : TL.v; const err = (pos.bal || 0) + mine;
    c.style.left = `${Math.max(6, Math.min(94, 50 + err * 42))}%`;
    const pl = $('#plate'); if (pl) pl.style.transform = `rotate(${Math.round(mine * 25)}deg)`;
    const t = $('#hugtxt'); const bad = Math.abs(err) > 0.3;
    if (t) { t.textContent = !bad ? 'Steady. Nice hugging.' : err > 0 ? 'Sliding RIGHT! Tilt LEFT!' : 'Sliding LEFT! Tilt RIGHT!'; t.classList.toggle('on', bad); }
    if (Math.abs(err) > 0.55 && !hugMeter.b) { hugMeter.b = true; buzz(60); } if (Math.abs(err) < 0.4) hugMeter.b = false;
  }

  // ---------------------------------------------------------------- Wipers: rub back and forth
  const wp = { x: null, dir: 0, t: 0, dist: 0 };
  main.addEventListener('pointermove', (e) => {
    if (S?.phase !== 'DRIVE' || !e.target.closest('#wglass')) return;
    if (wp.x != null) { const dx = e.clientX - wp.x; wp.dist += Math.abs(dx); const dir = Math.sign(dx); if (dir && dir !== wp.dir && wp.dist > 30) { wp.dir = dir; wp.dist = 0; const now = performance.now(); if (now - wp.t > 110) { wp.t = now; control('wipe', 1); control('wipe', 0); buzz(8); } } }
    wp.x = e.clientX;
  });
  main.addEventListener('pointerup', () => { wp.x = null; });
  function wipeMeter() { const d = $('#wdirt'); if (!d || !pos) return; const n = Math.min(7, Math.round(pos.spl || 0)); if (d.dataset.n !== String(n)) { d.dataset.n = String(n); d.innerHTML = Array.from({ length: n }, (_, i) => `<i style="left:${(i * 37) % 80 + 6}%;top:${(i * 23) % 60 + 10}%"></i>`).join(''); } }

  // ---------------------------------------------------------------- the Ring Bearer: two rings, one little box, open windows
  const RG = { rings: [], last: null, t: 0, popT: 14, drag: null, tok: null, raf: 0 };
  function ringReset() { RG.rings = [0, 1].map((i) => ({ x: 0.45 + i * 0.1, y: 0.62, vx: 0, vy: 0, box: true, gone: 0 })); RG.last = pos?.jo ?? null; RG.popT = 10 + Math.random() * 8; RG.lost = 0; }
  function ringPop(power = 1) { let n = 0; RG.rings.forEach((r) => { if (r.box && !r.gone && Math.random() < 0.8) { n++; r.box = false; r.x = 0.5 + (Math.random() - 0.5) * 0.1; r.y = 0.55; r.vx = (Math.random() - 0.5) * 0.7 * power; r.vy = -(0.5 + Math.random() * 0.5) * power; } }); if (n) buzz([30, 20, 30]); }
  function ringLoop(now) {
    const c = $('#rings'); if (!c || S?.phase !== 'DRIVE') { RG.raf = 0; return; }
    RG.raf = requestAnimationFrame(ringLoop);
    if (RG.tok !== S.stage?.tok) { RG.tok = S.stage?.tok; ringReset(); }
    const dt = Math.min(0.05, (now - (RG.t || now)) / 1000); RG.t = now;
    if (pos && RG.last != null && pos.jo > RG.last && Math.random() < 0.6) ringPop(1); if (pos) RG.last = pos.jo;
    RG.popT -= dt; if (RG.popT <= 0) { RG.popT = 16 + Math.random() * 10; ringPop(0.7); } // potholes
    const push = (pos?.bal || 0) * 0.75; // the turns slide them to the side
    for (const r of RG.rings) {
      if (r.gone) { if (RG.lost >= 2) continue; r.gone -= dt; if (r.gone <= 0) { r.gone = 0; r.box = true; r.x = 0.5; r.y = 0.62; } continue; } // Dolly sends a spare, but only two a stage
      if (r.box || r === RG.drag) continue;
      r.vx += push * dt; r.vx *= Math.pow(0.6, dt); r.vy *= Math.pow(0.3, dt);
      r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.y < 0.08) { r.y = 0.08; r.vy = Math.abs(r.vy) * 0.5; } if (r.y > 0.92) { r.y = 0.92; r.vy = -Math.abs(r.vy) * 0.5; }
      if (r.x < 0.03 || r.x > 0.97) { r.gone = 7; RG.lost++; control('ring', -1); buzz([120, 60, 120]); toast(RG.lost >= 2 ? 'Both spares gone. No more rings this stage!' : 'A ring flew out of the window! Dolly is sending a spare.'); }
    }
    drawRings(c);
  }
  function drawRings(c) {
    const dpr = Math.min(2, devicePixelRatio || 1); const w = c.clientWidth; const h = c.clientHeight; if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = '#3A2F4F'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9FD8FF'; g.fillRect(0, 0, w * 0.035, h); g.fillRect(w * 0.965, 0, w * 0.035, h); // the windows
    g.font = '600 11px system-ui'; g.fillStyle = '#9FD8FF'; g.save(); g.translate(w * 0.06, h * 0.5); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('OPEN WINDOW', 0, 0); g.restore();
    g.save(); g.translate(w * 0.94, h * 0.5); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.fillText('OPEN WINDOW', 0, 0); g.restore();
    const bx = w * 0.5; const by = h * 0.62; const open = RG.rings.some((r) => !r.box && !r.gone);
    g.fillStyle = '#C2185B'; g.strokeStyle = '#FFD23F'; g.lineWidth = 3; g.beginPath(); g.roundRect(bx - 44, by - 26, 88, 52, 10); g.fill(); g.stroke();
    if (open) { g.fillStyle = '#E91E63'; g.beginPath(); g.roundRect(bx - 44, by - 62, 88, 22, 8); g.fill(); g.stroke(); }
    g.fillStyle = '#FFE9A8'; g.font = '700 12px system-ui'; g.textAlign = 'center'; g.fillText(RG.lost >= 2 && RG.rings.every((r) => r.gone) ? 'NO RINGS LEFT' : open ? 'PUT THEM BACK' : 'RINGS SAFE', bx, by + 44);
    RG.rings.forEach((r, i) => { if (r.gone) return; const x = r.box ? bx - 14 + i * 28 : r.x * w; const y = r.box ? by : r.y * h; g.strokeStyle = '#FFD23F'; g.lineWidth = r.box ? 5 : 7; g.beginPath(); g.arc(x, y, r.box ? 10 : 16, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#7FE3FF'; g.beginPath(); g.arc(x, y - (r.box ? 10 : 16), r.box ? 4 : 6, 0, Math.PI * 2); g.fill(); });
  }
  main.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('#rings'); if (!c) return; e.preventDefault();
    const rc = c.getBoundingClientRect(); const x = (e.clientX - rc.left) / rc.width; const y = (e.clientY - rc.top) / rc.height;
    let best = null; let bd = 0.12; for (const r of RG.rings) { if (r.box || r.gone) continue; const d = Math.hypot((r.x - x) * rc.width / rc.height, r.y - y); if (d < bd) { bd = d; best = r; } }
    if (best) { RG.drag = best; RG.dragId = e.pointerId; try { c.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } buzz(10); }
  });
  main.addEventListener('pointermove', (e) => { if (!RG.drag || e.pointerId !== RG.dragId) return; const c = $('#rings'); if (!c) return; const rc = c.getBoundingClientRect(); RG.drag.x = Math.max(0.05, Math.min(0.95, (e.clientX - rc.left) / rc.width)); RG.drag.y = Math.max(0.05, Math.min(0.95, (e.clientY - rc.top) / rc.height)); RG.drag.vx = 0; RG.drag.vy = 0; });
  const ringDrop = (e) => { if (!RG.drag || e.pointerId !== RG.dragId) return; const r = RG.drag; RG.drag = null; if (Math.abs(r.x - 0.5) < 0.2 && Math.abs(r.y - 0.62) < 0.14) { r.box = true; buzz([10, 20, 10]); } };
  main.addEventListener('pointerup', ringDrop); main.addEventListener('pointercancel', ringDrop);

  // ---------------------------------------------------------------- the little numbers that come with the TV's position updates
  function jobMeters() {
    if (S?.phase !== 'DRIVE' || !pos) return;
    hugMeter(); wipeMeter();
    const f = $('#film'); if (f && pos.film != null) f.innerHTML = `${'<i class="on"></i>'.repeat(Math.max(0, pos.film))}${'<i></i>'.repeat(Math.max(0, 6 - pos.film))}<span>${pos.film} shots left</span>`;
    const u = $('#uses'); if (u && pos.look != null) u.textContent = pos.look > 0 ? `${pos.look} left this stage` : 'All used up';
    const gb = $('.gad'); if (gb) gb.disabled = pos.look === 0;
    const gp = $('#gap'); if (gp && pos.gap != null) { gp.textContent = pos.gap > 40 ? 'Far' : `${pos.gap.toFixed(1)} m`; gp.className = pos.gap < 1.5 ? 'ok' : pos.gap < 6 ? 'near' : ''; if (pos.gap < 6 && (!jobMeters.bt || performance.now() - jobMeters.bt > Math.max(120, pos.gap * 140))) { jobMeters.bt = performance.now(); buzz(15); } }
    const hz = $('#haz'); if (hz) { const t = pos.haz || ''; if (hz.dataset.t !== t) { hz.dataset.t = t; hz.textContent = t; hz.classList.toggle('on', !!t); if (t) buzz(40); } }
    if ($('#rings') && !RG.raf) RG.raf = requestAnimationFrame(ringLoop);
  }

  // ---------------------------------------------------------------- Bee in the Car: swipe it out (everyone but the Driver)
  const beeEl = document.createElement('div'); beeEl.id = 'beefix'; document.body.appendChild(beeEl);
  function beeUpdate() {
    const html = S?.phase === 'DRIVE' && S.me ? beeLayer() : '';
    const key = html ? `${S.bee.id}|${S.bee.cleared}|${(S.me.atoms || []).includes('left')}` : '';
    if (beeEl.dataset.k !== key) { beeEl.dataset.k = key; beeEl.innerHTML = html; if (html && !S.bee.cleared) buzz([80, 40, 80, 40, 80]); }
    const i = beeEl.querySelector('.bar i'); if (i && S.bee) i.style.width = `${Math.round((S.bee.got / S.bee.need) * 100)}%`;
  }
  function beeLayer() {
    const b = S.bee; if (!b) return '';
    const driver = (me().atoms || []).includes('left');
    const crit = b.kind === 'bee' ? '🐝' : b.kind === 'pigeon' ? '🐦' : '🐐';
    if (driver) return `<div class="beebar">${crit} ${b.kind === 'bee' ? 'A bee! Your LEFT and RIGHT are swapped until it is gone!' : 'Your friends are getting it out. Keep driving!'}</div>`;
    return `<div class="beelayer ${b.cleared ? 'gone' : ''}" id="beelayer"><span class="crit">${crit}</span><h2>${b.cleared ? 'Got it!' : b.kind === 'bee' ? 'A BEE IN THE CAR!' : b.kind === 'pigeon' ? 'A PIGEON IN THE CAR!' : 'A GOAT IN THE CAR!'}</h2><p>${b.cleared ? 'Back to your job.' : 'Swipe it out! Fast!'}</p><div class="bar"><i style="width:${Math.round((b.got / b.need) * 100)}%"></i></div></div>`;
  }
  const bz = { x: null, y: null, d: 0, t: 0 };
  beeEl.addEventListener('pointerdown', (e) => { if (e.target.closest('#beelayer')) { e.preventDefault(); bz.x = e.clientX; bz.y = e.clientY; bz.d = 0; } });
  beeEl.addEventListener('pointermove', (e) => {
    if (bz.x == null || !e.target.closest('#beelayer')) return;
    bz.d += Math.hypot(e.clientX - bz.x, e.clientY - bz.y); bz.x = e.clientX; bz.y = e.clientY;
    if (bz.d > 90 && performance.now() - bz.t > 140) { bz.d = 0; bz.t = performance.now(); send('swat'); buzz(12); const c = $('#beelayer .crit'); if (c) { c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); } }
  });
  beeEl.addEventListener('pointerup', () => { bz.x = null; });
  // ---------------------------------------------------------------- the finale: your phone is the tray
  const TL = { on: false, asked: false, got: false, v: 0, sent: 99, t: 0, fallback: false };
  const tiltNeedsTap = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  function onOrient(e) {
    if (e.gamma == null && e.beta == null) return;
    const ang = (screen.orientation && screen.orientation.angle) || Number(window.orientation) || 0;
    const g = ang === 90 ? e.beta : ang === -90 || ang === 270 ? -e.beta : e.gamma;
    TL.got = true; TL.v = Math.max(-1, Math.min(1, (Number(g) || 0) / 30));
    if (Math.abs(TL.v) < 0.06) TL.v = 0;
    const now = performance.now();
    const hugging = S?.phase === 'DRIVE' && (S.me?.atoms || []).includes('hug');
    if ((S?.phase === 'ENTRANCE' || hugging) && (Math.abs(TL.v - TL.sent) >= 0.05 || now - TL.t > 400) && now - TL.t > 90) { TL.t = now; TL.sent = Math.round(TL.v * 20) / 20; control(hugging ? 'hug' : 'tilt', TL.sent); }
    trayMeter(); hugMeter();
  }
  function startTilt() {
    if (TL.on) return; TL.on = true; addEventListener('deviceorientation', onOrient); hugUI();
    setTimeout(() => { if (!TL.got) { TL.fallback = true; if (S?.phase === 'DRIVE') hugUI(); else { screenKey = null; render(); } } }, 2500); // no sensor: use the buttons
  }
  async function askTilt() {
    TL.asked = true;
    try { if (tiltNeedsTap()) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { TL.fallback = true; screenKey = null; render(); return; } } startTilt(); } catch (e) { TL.fallback = true; }
    screenKey = null; render();
  }
  const tiltReady = () => TL.fallback || (TL.on && (!tiltNeedsTap() || TL.asked));
  function tiltAsk() {
    if (tiltReady()) return TL.fallback ? '<p class="hint">No motion sensor found, so you get buttons instead.</p>' : '<p class="okline">✓ Tilt is on. Hold your phone flat, like a tray.</p>';
    return '<button class="btn primary big" data-a="tilton">Turn on tilt</button><p class="hint">Your phone asks once. Tap Allow.</p>';
  }
  function entranceScreen() {
    if (!tiltNeedsTap() && !TL.on && !TL.fallback) startTilt();
    const ready = tiltReady();
    const ctl = TL.fallback ? '<div class="tiltbtns"><button class="pad lean-l" data-k="tilt" data-v="-1">◀ TILT</button><button class="pad lean-r" data-k="tilt" data-v="1">TILT ▶</button></div>' : '';
    return [`ent|${ready}|${TL.fallback}`, `<div class="ent"><div class="sidelbl">YOU ARE HOLDING THE TRAY</div>
      <div class="traybox"><div class="tray" id="tray"><span class="cakei">🎂</span></div><div class="mine"><i id="myTilt"></i></div><small>Top: the cake on the TV. Bottom: your phone.</small></div>
      <p id="dip" class="dip"></p>${ready ? ctl : tiltAsk()}</div>`];
  }
  function trayMeter() {
    if (S?.phase !== 'ENTRANCE') return; const t = $('#tray'); if (!t) return;
    t.style.transform = `rotate(${Math.round(tilt * 40)}deg)`;
    const m = $('#myTilt'); if (m) m.style.left = `${Math.max(3, Math.min(97, 50 + TL.v * 47))}%`;
    const d = $('#dip'); const bad = Math.abs(tilt) > 0.12;
    if (d) { d.textContent = bad ? (tilt > 0 ? 'Leaning right! Tilt your phone LEFT' : 'Leaning left! Tilt your phone RIGHT') : ''; d.classList.toggle('on', bad); }
    if (bad && !trayMeter.b) { trayMeter.b = true; buzz(80); } if (!bad) trayMeter.b = false;
  }

  // ---------------------------------------------------------------- the navigator's map: heading up, the road ahead, and what's on it
  function drawMap() {
    const c = $('#map'); if (!c || !S?.x?.track || !pos) return;
    const dpr = Math.min(2, devicePixelRatio || 1); const w = c.clientWidth; const h = c.clientHeight; if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = S.stage?.key === 'night' ? '#0D1530' : S.stage?.key === 'dunes' ? '#E9C27E' : '#7FBF4D'; g.fillRect(0, 0, w, h);
    const sc = h / 110; const cx = w / 2; const cy = h * 0.7;
    const tf = (x, z) => { const dx = x - pos.x; const dz = z - pos.z; const c0 = Math.cos(-pos.h); const s0 = Math.sin(-pos.h); const rx = dx * c0 + dz * s0; const rz = -dx * s0 + dz * c0; return [cx - rx * sc, cy - rz * sc]; };
    const pts = S.x.track.pts;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [col, wd] of [['#1B1530', 11], ['#55526A', 8], ['#FFD23F', 1.4]]) { g.strokeStyle = col; g.lineWidth = wd * sc * (wd > 2 ? 0.95 : 1) + (wd > 2 ? 2 : 0); g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = tf(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); }
    const icon = { block: ['⛔', 22], cones: ['🚧', 22], slot: ['🅿️', 24], pit: ['⛽', 24], ramp: ['⤴️', 22], finish: ['💒', 26] };
    for (const mk of S.x.track.marks || []) { const [a, b] = tf(mk.x, mk.z); const ic = icon[mk.k]; if (!ic) continue; g.font = `${ic[1]}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ic[0], a, b); }
    for (const [x, z] of pos.cops || []) { const [a, b] = tf(x, z); g.fillStyle = Math.floor(Date.now() / 150) % 2 ? '#FF2340' : '#2F6BFF'; g.beginPath(); g.arc(a, b, 7, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#E2453E'; g.strokeStyle = '#1B1530'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - 13); g.lineTo(cx + 9, cy + 9); g.lineTo(cx - 9, cy + 9); g.closePath(); g.fill(); g.stroke();
    // what's coming: the bend 30 to 70 metres ahead
    const ahead = pts.map(([x, z]) => tf(x, z)).filter(([a, b]) => cy - b > 30 * sc && cy - b < 75 * sc && Math.abs(a - cx) < w);
    let txt = 'Straight on'; let arrow = '⬆';
    if (ahead.length) { const [a, b] = ahead[Math.floor(ahead.length / 2)]; const ang = Math.atan2(a - cx, cy - b) * 180 / Math.PI; if (ang < -28) { txt = 'Sharp left ahead'; arrow = '⬅'; } else if (ang < -10) { txt = 'Bear left'; arrow = '↖'; } else if (ang > 28) { txt = 'Sharp right ahead'; arrow = '➡'; } else if (ang > 10) { txt = 'Bear right'; arrow = '↗'; } }
    const t = $('#turn'); if (t && t.dataset.t !== txt) { t.dataset.t = txt; t.innerHTML = `<b>${arrow}</b>${txt}`; }
  }

  // ---------------------------------------------------------------- the pit stop: ten seconds, one job each
  let pit = null;
  function pitScreen() {
    const m = me(); const x = S.x;
    if (x.step === 'done') return ['pit-done', tv(`+${x.fix}% cake`, 'The pit crew did it. Back to the TV.', '🔧')];
    if (m.taskDone) return ['pit-wait', tv('Done!', 'Waiting for the others.', '✅')];
    const t = m.task;
    const html = {
      tyre: `<h2 class="h">Tighten the bolts</h2><p class="hint">Tap all five, fast.</p><div class="wheel">${[0, 1, 2, 3, 4].map((i) => `<button class="bolt" data-pit="bolt" style="--a:${i * 72}deg"></button>`).join('')}</div>`,
      fuel: '<h2 class="h">Fill the tank</h2><p class="hint">Hold the pump. Let go in the green.</p><div class="gaugev"><span id="fuel"></span><i></i></div><button class="pad gas" id="pump">HOLD TO PUMP</button>',
      wipe: '<h2 class="h">Clean the windscreen</h2><p class="hint">Swipe back and forth. Quick!</p><div class="glass" id="glass"><div id="mud"></div></div>',
      jack: '<h2 class="h">Pump the jack</h2><p class="hint">Tap as fast as you can.</p><div class="jackbar"><span id="jack"></span></div><button class="pad brake" data-pit="jack">PUMP!</button>',
      rose: '<h2 class="h">Fix a sugar rose</h2><p class="hint">Tap when the ring hits the rose.</p><div class="rosebox"><i id="ring"></i><b>🌹</b></div><button class="pad horn" data-pit="rose">PLACE IT</button>',
    }[t] || tv('Help out!', 'Watch the TV.', '🔧');
    return [`pit|${t}`, `<div class="pitjob">${html}</div>`];
  }
  function startPit() {
    if (pit || S.phase !== 'PIT' || me().taskDone || S.x.step === 'done') return;
    pit = { t0: performance.now(), n: 0, lvl: 0, pumping: false, dir: 0, swipes: 0, lastX: null, done: false, task: me().task };
    const loop = () => {
      if (!pit || pit.done || S.phase !== 'PIT') { pit = null; return; }
      const el = (performance.now() - pit.t0) / 1000;
      if (pit.task === 'fuel') { if (pit.pumping) pit.lvl = Math.min(1.1, pit.lvl + 0.016); const f = $('#fuel'); if (f) f.style.height = `${Math.min(100, pit.lvl * 100)}%`; }
      if (pit.task === 'rose') { const r = $('#ring'); if (r) { const ph = (el * 0.9) % 1; pit.ph = ph; r.style.transform = `translate(-50%,-50%) scale(${2.4 - ph * 2.2})`; } }
      if (el > 9.5) finishPit(pit.task === 'fuel' ? fuelScore() : pit.task === 'wipe' ? pit.swipes / 10 : pit.task === 'jack' ? pit.n / 18 : pit.task === 'tyre' ? pit.n / 5 : 0.3);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  const fuelScore = () => Math.max(0, 1 - Math.abs(pit.lvl - 0.82) * 3.5);
  function finishPit(score) { if (!pit || pit.done) return; pit.done = true; buzz([40, 30, 80]); send('pitDone', { score: Math.max(0, Math.min(1, score)) }); }
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pit]'); if (!b || !pit) return;
    const a = b.dataset.pit; buzz(15);
    if (a === 'bolt' && !b.classList.contains('ok')) { b.classList.add('ok'); pit.n++; if (pit.n >= 5) finishPit(1); }
    if (a === 'jack') { pit.n++; const j = $('#jack'); if (j) j.style.width = `${Math.min(100, (pit.n / 18) * 100)}%`; if (pit.n >= 18) finishPit(1); }
    if (a === 'rose') { const d = Math.abs((pit.ph ?? 0) - 0.95); finishPit(Math.max(0.2, 1 - Math.min(d, 1 - d) * 4)); }
  });
  main.addEventListener('pointerdown', (e) => { if (e.target.id === 'pump' && pit) { pit.pumping = true; buzz(10); } });
  main.addEventListener('pointerup', (e) => { if (pit?.task === 'fuel' && pit.pumping) { pit.pumping = false; if (pit.lvl > 0.1) finishPit(fuelScore()); } void e; });
  main.addEventListener('pointermove', (e) => {
    if (!pit || pit.task !== 'wipe' || !e.target.closest('#glass')) return;
    if (pit.lastX != null) { const dx = e.clientX - pit.lastX; const dir = Math.sign(dx); if (dir && dir !== pit.dir && Math.abs(dx) > 2) { pit.dir = dir; pit.swipes++; const mud = $('#mud'); if (mud) mud.style.opacity = String(Math.max(0, 1 - pit.swipes / 10)); if (pit.swipes >= 10) finishPit(1); } }
    pit.lastX = e.clientX;
  });

  // ---------------------------------------------------------------- top bar and drawing
  function topHtml() {
    const m = me(); const ph = S.phase;
    const cake = ['DRIVE', 'PIT', 'RESULT', 'ENTRANCE', 'JOBS', 'MAP'].includes(ph) ? `<span class="cake">🎂 ${Math.round(S.cake)}%</span>` : '';
    const role = ['DRIVE', 'JOBS'].includes(ph) && m.role ? `<span class="role">${esc(m.role)}</span>` : ph === 'ENTRANCE' ? '<span class="role">The tray</span>' : '';
    return `<div class="who" style="--c:${m.color}">${W.bust(m, 'sm')}<b>${esc(m.name)}</b></div>${role}${cake}`;
  }
  function render() {
    if (!S || !S.me) return;
    document.body.dataset.phase = S.phase; document.body.dataset.stage = S.stage?.key || '';
    mount(top, topHtml());
    const [key, html] = (R[S.phase] || (() => ['x', '']))();
    if (key !== screenKey) { screenKey = key; releaseAll(); main.innerHTML = html; main.classList.remove('in'); void main.offsetWidth; main.classList.add('in'); }
    if (S.phase === 'DRIVE' && (me().atoms || []).includes('hug') && !tiltNeedsTap() && !TL.on && !TL.fallback) startTilt();
    if (S.phase === 'PIT') startPit();
    drawMap(); jobMeters(); beeUpdate(); hugUI();
  }
  addEventListener('resize', drawMap);
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'tilton') { askTilt(); return; }
    if (a === 'start') send('start'); if (a === 'again') send('again'); if (a === 'menu') send('menu');
    if (a === 'addBot') send('addBot'); if (a === 'removeBots') send('removeBots');
    if (a === 'bust') { send('bust', { n: Number(b.dataset.n) }); buzz(10); }
    if (a === 'vote') { buzz(25); send('vote', { i: Number(b.dataset.i) }); }
  });
})();
