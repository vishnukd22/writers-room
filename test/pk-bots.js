'use strict';
// Robot crews play whole games of PLANKED! at high speed. node test/pk-bots.js [games per size]
process.env.WR_SPEED = process.env.WR_SPEED || '0.02';
const { Planked, STATS } = require('../server/planked'); const pausable = require('../server/pausable');
const N = Number(process.argv[2] || 4); const err = []; const oe = console.error; console.error = (...a) => { err.push(a.map(String).join(' ')); oe(...a); };
(async () => {
  const tot = {};
  for (let n = 2; n <= 8; n++) {
    const runs = await Promise.all([...Array(N)].map(() => new Promise((res) => {
      const seen = []; let last = ''; const g = new Planked('TEST', { toHost: (v) => { if (v.phase !== last) { last = v.phase; seen.push(v.phase); } if (v.steps < 0 || v.steps > 4) err.push('bad steps'); if (v.cue) setTimeout(() => g.cueFinished(v.cue.id), 3); const js = JSON.stringify(v.ch?.pub || {}); if (v.phase === 'PLAY') { if ((/"(a|sums|alts|w)":/.test(js) && !['higher', 'share', 'cannon', 'taboo'].includes(v.ch.key)) || (v.ch.key === 'emoji' && v.ch.pub.t && !v.ch.pub.last) || (v.ch.key === 'zoom' && v.ch.pub.t && !v.ch.pub.last) || (v.ch.key === 'memory' && v.ch.pub.ready && v.ch.pub.seq)) err.push(`leak in ${v.ch.key}: ${js.slice(0, 200)}`); } if (v.phase === 'END') { clearTimeout(t); res({ g, seen, v }); } }, toPlayer: () => {}, kicked: () => {}, host: () => {} }, { test: true });
      pausable.install(g, { shift: (dt) => g.shiftClock(dt) }); for (let i = 0; i < n; i++) g.addBot(); const t = setTimeout(() => { err.push(`stuck ${n} ${g.phase} ${g.chKey} ${JSON.stringify(g.d)}`); res(null); }, 150000); g.start(null);
    })));
    const ok = runs.filter(Boolean); const rescued = ok.filter((r) => r.g.ending === 'rescued').length; const early = ok.filter((r) => !r.seen.includes('SAW')).length; const turns = ok.map((r) => Object.values(r.g.sat)); const unfair = ok.filter((r) => r.g.ending === 'splash' && !r.seen.includes('SAW') && Object.values(r.g.sat).some((x) => !x)).length;
    if (unfair) err.push(`fell before everyone sat (${n})`); tot[n] = { rescued: `${rescued}/${ok.length}`, early, seats: ok[0]?.g.seats, turns: turns[0]?.join(','), awards: ok[0]?.v.d.awards.map((a) => a.title).join(', ') };
  }
  console.table(tot); const pc = {}; for (const [k, l] of Object.entries(require('../server/planked').BOTSTATS)) { const n = l.win + l.near + l.fail; pc[k] = { win: Math.round(l.win / n * 100), near: Math.round(l.near / n * 100), fail: Math.round(l.fail / n * 100), n }; } console.table(pc); console.log(STATS.games, 'games', err.length ? `PROBLEMS:\n${[...new Set(err)].slice(0, 10).join('\n')}` : 'no problems'); process.exit(err.length ? 1 : 0);
})();
