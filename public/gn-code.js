/* Shared by every game.
   On the TV: the room code stays in a corner all game, so anyone who drops out can rejoin with the same name.
   On phones: the first player gets a "Skip the explanation" button while the rules are being explained.
   Each game page sets window.__S (the latest state) and, on phones, window.__gnSocket. */
(() => {
  const isTV = !!window.__gnTV || /^\/tv(\/|$)/.test(location.pathname);
  const box = document.createElement('div'); box.id = 'gn-code'; document.body.appendChild(box);
  const css = document.createElement('style');
  css.textContent = `
    #gn-code .gn-code.tv { position: fixed; left: 1.1vh; bottom: 1.1vh; z-index: 800; display: grid; gap: .1vh; padding: .7vh 1.3vh; border-radius: 1.1vh;
      background: rgba(10,8,16,.78); color: #fff; border: .25vh solid rgba(255,255,255,.35); font: 600 1.35vh/1.15 system-ui, -apple-system, 'Segoe UI', sans-serif;
      box-shadow: 0 .4vh 1.4vh rgba(0,0,0,.35); pointer-events: none; -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
    #gn-code .gn-code small { font-size: 1.15vh; opacity: .75; }
    #gn-code .gn-code b { font-size: 1.6vh; }
    #gn-code .gn-code em { font-style: normal; font-weight: 900; font-size: 2.1vh; letter-spacing: .12em; color: #FFD23F; }
    body.gn-paused #gn-code .gn-code { display: none; }
    #gn-code .gn-skipintro { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(1rem + env(safe-area-inset-bottom)); z-index: 850;
      font: 800 1rem system-ui, -apple-system, 'Segoe UI', sans-serif; padding: .85rem 1.3rem; border-radius: 999px; border: 3px solid #000;
      background: #FFF6E9; color: #000; box-shadow: 0 4px 0 #000; white-space: nowrap; touch-action: manipulation; }
    #gn-code .gn-skipintro:active { transform: translate(-50%, 2px); box-shadow: 0 2px 0 #000; }
    #gn-code .gn-skipintro[disabled] { opacity: .6; }`;
  document.head.appendChild(css);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const host = (S) => { try { return new URL(S.joinUrl).host.replace(/^www\./, ''); } catch (e) { return location.host.replace(/^www\./, ''); } };
  let last = '';
  function draw() {
    const S = window.__S; let h = '';
    if (S && S.code) {
      if (isTV) {
        // not in the lobby (the big QR code is there), and not while paused (the paused screen covers it)
        if (S.phase && S.phase !== 'LOBBY') h = `<div class="gn-code tv"><small>Dropped out? Rejoin at</small><b>${esc(host(S))}</b><span>Code <em>${esc(S.code)}</em> · same name</span></div>`;
      } else if (S.me?.vip && ['INTRO'].includes(S.phase) && window.__gnSocket && !window.__gnNoSkip) {
        h = '<button class="gn-skipintro" type="button" data-gn-skip>⏭ Skip the explanation</button>';
      }
    }
    if (h !== last) { last = h; box.innerHTML = h; }
  }
  box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-gn-skip]')) return;
    window.__gnSocket?.emit('act', { type: 'skipIntro' }, () => {});
    try { navigator.vibrate?.(20); } catch (err) { /* fine */ }
    last = '<button disabled>'; box.innerHTML = '<button class="gn-skipintro" disabled>Skipping...</button>';
  });
  setInterval(draw, 400); draw();
})();
