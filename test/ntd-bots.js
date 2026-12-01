// Plays whole Nothing to Declare games with server-side bots, a robot TV and one robot "human" phone.
// The phone packs (sometimes smuggling, sometimes with a bribe), raises bribes at the desk, and as officer sniffs, searches or waves.
// Run the server with WR_SPEED=0.05 first. URL, N (bots, 1 to 7), GAMES, HUMAN=0 to skip the phone.
const { io } = require('socket.io-client');
const URL = process.env.URL || 'http://localhost:3100';
const N = Number(process.env.N || 3);
const GAMES = Number(process.env.GAMES || 1);
const HUMAN = process.env.HUMAN !== '0';
const sleep = (t) => new Promise((r) => setTimeout(r, t));

async function one() {
  const host = io(URL, { forceNew: true, transports: ['websocket'] });
  const code = await new Promise((r) => host.emit('host:create', { game: 'ntd', test: true }, (x) => r(x.code)));
  const phases = []; const seen = {}; let end = null; const stats = { desk: 0, search: 0, wave: 0, smuggled: 0, caught: 0, wrongly: 0, clean: 0, sniff: 0, bark: 0, bribesPaid: 0 };
  const leaks = []; let errors = 0;
  host.on('state', (s) => {
    const tag = s.phase + (s.step ? `:${s.step}` : '');
    if (phases[phases.length - 1] !== tag) phases.push(tag);
    if (s.cue && !seen[s.cue.id]) { seen[s.cue.id] = 1; setTimeout(() => host.emit('host:cueDone', { id: s.cue.id }), 20); }
    if (s.phase === 'DESK' && s.x.bag) {
      const b = s.x.bag; const k = b.id;
      if (b.take || b.value != null || b.n != null) leaks.push(`bag contents visible on the TV at the desk (${s.step})`);
      if (!seen[`d${k}`]) { seen[`d${k}`] = 1; stats.desk++; }
      if (b.call && !seen[`c${k}`]) { seen[`c${k}`] = 1; stats[b.call]++; }
      if (b.sniff && !seen[`s${k}`]) { seen[`s${k}`] = 1; stats.sniff++; if (b.sniff === 'bark') stats.bark++; }
    }
    if (s.phase === 'REVEAL' && s.x.bag?.result && !seen[`r${s.x.bag.id}`]) { const r = s.x.bag.result; seen[`r${s.x.bag.id}`] = 1; stats[r.kind]++; if (r.paid) stats.bribesPaid++; }
    if (s.phase === 'SCORES') {
      // the bars must match the cash, negative included
      for (const p of s.players) if (typeof p.cash !== 'number' || Number.isNaN(p.cash)) leaks.push('bad cash value');
    }
    if (s.phase === 'END') end = s;
  });
  if (HUMAN) {
    const ph = io(URL, { forceNew: true, transports: ['websocket'] }); let S = null; let busy = false; const done = {};
    await new Promise((r) => ph.emit('player:join', { code, name: 'Vishnu', game: 'ntd' }, r));
    ph.on('state', (s) => { S = s; });
    const act = (a) => new Promise((r) => ph.emit('act', a, (x) => { if (x?.error && !/afford|top out|No searches|Not now/.test(x.error)) { console.log('  phone error:', x.error, JSON.stringify(a)); errors++; } r(x); }));
    (async () => {
      while (!end) {
        await sleep(60); if (!S || busy || !S.me) continue; busy = true;
        const m = S.me;
        try {
          if (S.phase === 'PACK' && !m.officer && !m.packed && !done[`p${S.round}`]) {
            done[`p${S.round}`] = 1;
            // a check the server refuses a bribe over the top, then a real pack
            const n = Math.floor(Math.random() * 4); const take = (m.offer || []).slice(0, n).map((it) => it.uid);
            await act({ type: 'pack', take, bribe: 999999, done: false }); await sleep(120);
            if ((S.me.bribe || 0) > S.rules.bribeMax) { console.log('  BUG: bribe over the cap kept'); errors++; }
            await act({ type: 'pack', take, bribe: Math.random() < 0.4 ? 3000 : 0, done: true });
          }
          if (S.phase === 'DESK' && S.step === 'talk' && m.atDesk && !done[`r${S.x.bag.id}`] && Math.random() < 0.5) { done[`r${S.x.bag.id}`] = 1; await act({ type: 'bribe', amt: S.x.bag.bribe + 2000 }); }
          if (S.phase === 'DESK' && S.step === 'talk' && m.officer && !done[`o${S.x.bag.id}`]) {
            done[`o${S.x.bag.id}`] = 1;
            if (m.canSniff && Math.random() < 0.4) { await act({ type: 'decide', what: 'sniff' }); await sleep(400); }
            await act({ type: 'decide', what: Math.random() < 0.45 && S.searchesLeft > 0 ? 'search' : 'wave' });
          }
          // another player's phone must never show whose bag holds what before the reveal
          if (S.phase === 'DESK' && !m.officer && !m.atDesk && (S.x.bag?.take || S.x.bag?.value != null)) leaks.push('bag contents on another phone');
        } finally { busy = false; }
      }
      ph.close();
    })();
  }
  for (let i = 0; i < N; i++) await new Promise((r) => host.emit('host:addBot', {}, r));
  await sleep(300);
  const t0 = Date.now();
  host.emit('host:start', {}, (r) => { if (r?.error) console.log('start error', r.error); });
  while (!end && Date.now() - t0 < 600000) await sleep(200);
  host.close();
  if (!end) { console.log('DID NOT FINISH. Last phases:', phases.slice(-12).join(' > ')); return false; }
  const ranked = end.x.ranked.map((id) => { const p = end.players.find((q) => q.id === id); return `${p.name} ${p.cash}`; });
  console.log(`${N + (HUMAN ? 1 : 0)} players, ${end.rounds} rounds, in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log('  ', JSON.stringify(stats), 'phone errors', errors, 'leaks', [...new Set(leaks)].join('; ') || 0);
  console.log('   ranking:', ranked.join(' | '), '| fun:', end.x.fun.map((f) => f.title).join(', '));
  return !errors && !leaks.length;
}

(async () => { let ok = true; for (let i = 0; i < GAMES; i++) ok = (await one()) && ok; process.exit(ok ? 0 : 1); })();
