/* Plays the PLANKED! test scene: loads the voices, times the cartoon to them, and draws it. */
(async () => {
  const $ = (id) => document.getElementById(id), cv = $('c'), cx = cv.getContext('2d'), go = $('go'), note = $('note'), ui = $('ui'), cap = $('cap');
  try { await Promise.all([document.fonts.load('40px Piedra'), document.fonts.load('40px Boogaloo')]); } catch (e) { /* the scene still works in a plain font */ }
  Scene.prepare();
  let show = Scene.build(Scene.LINES.map((l) => l.est)), mouths = Scene.LINES.map(() => ['M']), raw = null, voices = null, raf = 0;
  Scene.frame(cx, show, 1.45, { mouths });
  // ask the website for the real voices (the page also works without them)
  let missing = Scene.LINES.length;
  if (window.PK_LINES) {
    go.textContent = 'The pirates are warming up'; note.textContent = 'Recording their lines. This can take a few seconds.';
    try { const j = await (await fetch(window.PK_LINES)).json(); raw = await Promise.all(j.lines.map(async (l) => (l.url ? (await fetch(l.url)).arrayBuffer() : null))); missing = raw.filter((b) => !b).length; if (missing) console.warn('PLANKED! voices', j); } catch (e) { console.warn(e); raw = null; }
  }
  note.textContent = !missing ? '' : window.PK_NOTE || (missing === Scene.LINES.length ? "The real voices didn't load, so the pirates will mumble. Try again in a minute." : 'Some lines didn\'t load, so the pirates will mumble those.');
  go.textContent = 'Play the scene'; go.disabled = false;
  async function ready() {
    if (voices) return; const c = Snd.init(); await c.resume();
    voices = []; for (let i = 0; i < Scene.LINES.length; i++) { const l = Scene.LINES[i]; let b = null; if (raw && raw[i]) { try { b = Snd.trim(await c.decodeAudioData(raw[i].slice(0))); } catch (e) { console.warn('line', i, e); } } voices.push(b || Snd.mumble(l.text, l.whisper ? 'whisper' : l.who, l.est)); }
    mouths = voices.map((b) => Snd.mouths(b)); show = Scene.build(voices.map((b) => b.duration)); Object.keys(Snd.FX).forEach((n) => Snd.get(n));
  }
  function play() {
    const c = Snd.init(), { musicBus, voiceBus } = Snd.bus(), t0 = c.currentTime + .15; cancelAnimationFrame(raf); Snd.stop();
    for (const q of show.cues) { if (q.line != null) Snd.play(voices[q.line], t0 + q.t, 1, 1, voiceBus); else Snd.play(q.n, t0 + q.t, q.v * .75, q.r); }
    Scene.band(show, t0, 0);
    musicBus.gain.cancelScheduledValues(0); musicBus.gain.setValueAtTime(.55, t0); for (const k of show.caps) { musicBus.gain.setTargetAtTime(.24, t0 + k.t - .05, .05); musicBus.gain.setTargetAtTime(.55, t0 + k.end, .12); }
    ui.classList.add('off'); let last = -1;
    const tick = () => { const t = Math.max(0, c.currentTime - t0); if (t >= show.total) { Scene.frame(cx, show, show.total - .05, { mouths }); go.textContent = 'Play it again'; ui.classList.remove('off'); return; } const f = Math.floor(t * 24); if (f !== last) { last = f; Scene.frame(cx, show, f / 24, { mouths, captions: cap.checked }); } raf = requestAnimationFrame(tick); }; tick();
  }
  go.onclick = async () => { go.disabled = true; go.textContent = 'Here we go'; await ready(); go.disabled = false; play(); };
  const fs = document.documentElement; if (!fs.requestFullscreen) $('full').hidden = true; $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : fs.requestFullscreen()).catch(() => {});
  window.PK = { get show() { return show; }, get voices() { return voices; }, ready, play, draw: (t, o) => Scene.frame(cx, show, t, { mouths, captions: cap.checked, ...o }) };
})();
