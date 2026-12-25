/* PLANKED! TV sound: music that loops and ducks under the pirates, effects, and the voices with their mouth shapes.
   Every sound has a drawn-in-code stand-in, used until the real file is in public/assets/sfx or music. */
(function (G) {
  'use strict';
  let ctx = null, sfxOn = true, musicOn = true, voiceOn = true, held = false; let cur = null, bandTimer = null, speaking = null; const bufs = {};
  // name -> [file, stand-in, speed, volume]. The file wins when it exists.
  const S = {
    poke: ['pk-poke', 'poke', 1, 1], boing: ['pk-boing', 'boing', 1, .7], zip: ['pk-zip', 'zip', 1, .6], whistle: ['pk-whistle', 'whistle', 1, .4], crash: ['pk-crash', 'crack', .8, .9], scratch: ['pk-scratch', 'unzip', .8, .7], pop: ['pk-pop', 'pop', 1, .7], hook: ['pk-hook', 'whoosh', 1.3, .8],
    aaah: ['pk-scream', 'aaah', 1, .8], creak: ['pk-creak', 'creak', 1, .6], bend: ['pk-bend', 'twang', 1, .8], splash: ['pk-bigsplash', 'splash', 1, .9], plip: ['pk-smallsplash', 'splash', 1.7, .5], gull: ['pk-gull', 'gull', 1, .5], bleat: ['pk-goat', 'bleat', 1, .5], barrel: ['pk-barrel', 'crack', .7, 1], saw: ['pk-saw', 'creak', 1.7, .8], bell: ['pk-bell', 'tink', .5, .9],
    thud: ['', 'thud', 1, .8], tick: ['ntd-tick', 'tick', 1, .55], tock: ['ntd-tick', 'tick', .8, .7], gasp: ['sg-gasp', 'whoosh', .6, .7], cheer: ['sg-cheer', 'pop', 1, .8], trombone: ['trombone', 'unzip', .5, .7], roll: ['ntd-drumroll', 'roll', 1, .7], boom: ['', 'boom', 1, .8], whoosh: ['', 'whoosh', 1, .6], tink: ['', 'tink', 1, .6], gulp: ['', 'gulp', 1, .7], blink: ['', 'blink', 1, .5], squeal: ['', 'squeal', 1, .7], twang: ['', 'twang', 1, .8], crack: ['', 'crack', 1, .9],
    right: ['', 'ding2', 1, .7], wrong: ['', 'buzz', 1, .55], tap: ['', 'pop', 1.5, .45], note0: ['', 'pluck', 1, 1], note1: ['', 'pluck', 1.26, 1], note2: ['', 'pluck', 1.5, 1], note3: ['', 'pluck', 2, 1], flip: ['', 'whoosh', 1.5, .6], fallhole: ['', 'whistle', 1.8, .4], applause: ['applause', 'pop', 1, .7],
  };
  const has = (k, n) => n && W.manifest()[k]?.includes(`${n}.mp3`);
  function init() { ctx = Snd.init(); ctx.resume(); extra(); return ctx; }
  function extra() { // two small stand-ins the test scene didn't need
    const mk = (sec, fn) => { const n = Math.floor(sec * 44100), b = ctx.createBuffer(1, n, 44100), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = fn(i / 44100) * Math.min(1, (sec - i / 44100) * 40); return b; };
    bufs.ding2 = bufs.ding2 || mk(.55, (t) => { const f = t < .09 ? 1046 : 1568, u = t < .09 ? t : t - .09; return (Math.sin(t * 6.283 * f) + .3 * Math.sin(t * 6.283 * f * 2)) * Math.exp(-u * 8) * .55; });
    bufs.buzz = bufs.buzz || mk(.42, (t) => ((((t * 118) % 1) * 2 - 1) + (((t * 124) % 1) * 2 - 1)) * .35 * Math.min(1, t * 60));
  }
  async function load(path) { if (bufs[path] !== undefined) return bufs[path]; bufs[path] = null; try { bufs[path] = await ctx.decodeAudioData(await (await fetch(path)).arrayBuffer()); } catch (e) { bufs[path] = null; } return bufs[path]; }
  async function warm() { for (const [f] of Object.values(S)) if (has('sfx', f)) load(`/assets/sfx/${f}.mp3`); }
  function fx(name, vol = 1, rate = 1) {
    if (!ctx || !sfxOn || held) return; const d = S[name]; if (!d) return; const p = `/assets/sfx/${d[0]}.mp3`;
    if (has('sfx', d[0]) && bufs[p]) return void Snd.play(bufs[p], 0, d[3] * vol, rate); if (has('sfx', d[0])) load(p);
    Snd.play(bufs[d[1]] || d[1], 0, d[3] * vol, d[2] * rate);
  }
  // music: the real track if it's there, otherwise the little orchestra
  const TRACK = { lobby: ['pk-lobby', 'title'], between: ['pk-between', 'sneak'], challenge: ['pk-challenge', 'rage'], edge: ['pk-edge', 'panic'], stand: ['pk-stand', 'panic'], rescued: ['pk-rescued', 'waltz'], splash: ['pk-splash', 'sad'] };
  let bed = .42, duckN = 0;
  const level = () => { if (!ctx) return; const g = Snd.bus().musicBus.gain; g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(duckN ? bed * .38 : bed, ctx.currentTime, duckN ? .06 : .3); };
  function music(k) {
    if (!ctx || cur?.k === k) return; const old = cur; cur = { k }; clearInterval(bandTimer);
    if (old?.g) { old.g.gain.setTargetAtTime(0, ctx.currentTime, .25); setTimeout(() => { try { old.el.pause(); old.el.src = ''; } catch (e) { /* gone */ } }, 1200); }
    if (!k || !musicOn) return; const [file, tune] = TRACK[k]; const { musicBus } = Snd.bus();
    if (has('music', file)) { const el = new Audio(`/assets/music/${file}.mp3`); el.loop = true; const s = ctx.createMediaElementSource(el), g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(musicBus); g.gain.setTargetAtTime(1, ctx.currentTime, .4); el.play().catch(() => {}); Object.assign(cur, { el, g }); return; }
    const T = Scene.TUNES[tune], b = 60 / T.bpm, hz = (s) => { const m = /^([A-G]b?)(\d)$/.exec(s || ''); if (!m) return 0; const N = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }; return 440 * 2 ** ((N[m[1]] - 9) / 12 + +m[2] - 4); };
    let i = 0, next = ctx.currentTime + .1; const go = () => { if (held) return; if (next < ctx.currentTime) next = ctx.currentTime + .05; while (next < ctx.currentTime + .5) { const f = hz(T.bass[i % T.bass.length]); if (f) Snd.play('tuba', next, .6, f / 110, musicBus); if (i % 2) Snd.play('tick', next, .22, 1, musicBus); const rest = Math.floor(i / 16) % 3 === 2; if (!rest) for (let q = 0; q < 2; q++) { const g = hz(T.mel[(i * 2 + q) % T.mel.length]); if (g) Snd.play(T.i, next + q * b / 2, T.i === 'reed' ? .24 : .6, g / (T.i === 'reed' ? 440 : 220), musicBus); } next += b; i++; } }; go(); bandTimer = setInterval(go, 150);
  }
  // a voice line. Returns through onStart (with mouth shapes) and onEnd
  async function speak(cue, onStart, onEnd) {
    hush(); const me = (speaking = { id: cue.id }); const end = () => { if (speaking !== me) return; speaking = null; duckN = 0; level(); onEnd(cue.id); }; const read = 900 + cue.text.length * 55;
    if (!ctx || !cue.audio || !voiceOn) { // no recording: show the words, let them mumble quietly
      const m = Array.from({ length: Math.ceil(cue.text.length * .75) }, (_, i) => ['T', 'A', 'E', 'M', 'O', 'A', 'T', 'AH', 'F'][(i * 7 + cue.text.length) % 9]); onStart(m, () => (me.t0 = me.t0 || performance.now(), (performance.now() - me.t0) / 1000)); me.timer = setTimeout(end, read); return; }
    duckN = 1; level(); try { const raw = await load(cue.audio); if (speaking !== me) return; if (!raw) throw new Error('no audio'); const b = Snd.trim(raw); const t0 = ctx.currentTime + .03; me.src = Snd.play(b, t0, 1, 1, Snd.bus().voiceBus); onStart(Snd.mouths(b), () => ctx.currentTime - t0); me.src.onended = end; } catch (e) { onStart(['A', 'T', 'M', 'E'], () => (performance.now() / 1000) % .33); me.timer = setTimeout(end, read); }
  }
  function hush() { if (!speaking) return; const s = speaking; speaking = null; clearTimeout(s.timer); try { if (s.src) { s.src.onended = null; s.src.stop(); } } catch (e) { /* over */ } duckN = 0; level(); }
  G.PKA = { init, warm, fx, music, speak, hush, load, get on() { return !!ctx; }, get held() { return held; }, setBed(v) { bed = v; level(); },
    toggle(k) { if (k === 'music') { musicOn = !musicOn; const c = cur?.k; cur?.el?.pause(); clearInterval(bandTimer); cur = null; if (musicOn && c) music(c); return musicOn; } if (k === 'sfx') return (sfxOn = !sfxOn); voiceOn = !voiceOn; return voiceOn; } };
  // gn-controls.js calls this when a phone pauses the game
  G.AV = { hold(on) { held = on; if (!ctx) return; if (on) { ctx.suspend(); cur?.el?.pause(); } else { ctx.resume(); if (musicOn) cur?.el?.play().catch(() => {}); } } };
})(window);
