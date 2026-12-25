'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const { Game } = require('./game');
const { LandGrab } = require('./landgrab');
const { BidCoin } = require('./bidcoin');
const { Rigged } = require('./rigged');
const { Mansion } = require('./mansion');
const { Shotgun } = require('./shotgun');
const { NothingToDeclare } = require('./ntd');
const { Planked, STATS: PK_STATS } = require('./planked');
const pausable = require('./pausable');
const BCI = require('./bc-items');
const NTDI = require('./ntd-items');
const BCP = require('./bc-photos');
const voice = require('./voice');
const ai = require('./ai');
const PK_TEST = require('./pk-test-lines');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, '..', 'public');
const NM = path.join(__dirname, '..', 'node_modules');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 30000 });

app.get('/health', (_q, r) => r.send('ok'));
app.get('/tv', (_q, r) => r.sendFile(path.join(PUBLIC, 'menu.html')));
app.get('/tv/writers', (_q, r) => r.sendFile(path.join(PUBLIC, 'tv.html')));
app.get('/tv/landgrab', (_q, r) => r.sendFile(path.join(PUBLIC, 'lg-tv.html')));
// the front door: pick a game on the TV, or type a room code on a phone. Writers' Room's join links (/?room=CODE) still go straight to its phone page.
app.get('/', (q, r) => r.sendFile(path.join(PUBLIC, q.query.room ? 'play.html' : 'home.html')));
app.get('/play', (_q, r) => r.sendFile(path.join(PUBLIC, 'play.html')));
// which game is this room code for?
app.get('/join/:code', (q, r) => {
  const code = String(q.params.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const g = rooms.get(code);
  r.set('Cache-Control', 'no-store');
  if (!g) return r.status(404).json({ error: 'No game with that code. Check the TV.' });
  r.json({ path: phonePath(g.kind, code) });
});
app.get('/lg', (_q, r) => r.sendFile(path.join(PUBLIC, 'lg-play.html')));
app.get('/tv/bidcoin', (_q, r) => r.sendFile(path.join(PUBLIC, 'bc-tv.html')));
app.get('/bc', (_q, r) => r.sendFile(path.join(PUBLIC, 'bc-play.html')));
app.get('/tv/rigged', (_q, r) => r.sendFile(path.join(PUBLIC, 'rg-tv.html')));
app.get('/rg', (_q, r) => r.sendFile(path.join(PUBLIC, 'rg-play.html')));
app.get('/tv/mansion', (_q, r) => r.sendFile(path.join(PUBLIC, 'mn-tv.html')));
app.get('/mn', (_q, r) => r.sendFile(path.join(PUBLIC, 'mn-play.html')));
// every BID-COIN! item with its photo and who took it, for checking the photos and for the credits
app.get(['/bidcoin/gallery', '/bidcoin/credits'], (_q, r) => r.sendFile(path.join(PUBLIC, 'bc-gallery.html')));
app.get('/bidcoin/items.json', (_q, r) => {
  const row = (i) => { const f = BCP.info(i.id); return { id: i.id, name: i.name, cat: i.cat, rar: i.rar || 's', value: i.value ?? null, line: i.line, q: i.q, photo: BCP.urlFor(i.id), credit: f ? { text: f.credit, page: f.page } : null }; };
  r.set('Cache-Control', 'no-cache'); r.json({ items: [...BCI.ITEMS.map(row), ...BCI.CONTAINERS.map(row), ...NTDI.ITEMS.map((i) => row({ ...i, cat: `ntd-${i.cat}` }))], cats: { ...BCI.CATS, ...Object.fromEntries(Object.entries(NTDI.CATS).map(([k, c]) => [`ntd-${k}`, { ...c, name: `Nothing to Declare: ${c.name}` }])) }, status: BCP.status() });
});
// item photos, served from this website (the server keeps a copy of each one)
app.get('/bidcoin/photo/:id', async (q, r) => {
  try {
    const out = await BCP.serve(String(q.params.id).replace(/[^a-z0-9-]/gi, ''));
    if (!out) return r.status(404).end();
    if (out.redirect) return r.redirect(302, out.redirect);
    r.set('Cache-Control', 'public, max-age=604800'); r.type('jpg'); return r.sendFile(out.file);
  } catch (e) { return r.status(500).end(); }
});
// how the photo lookups are going (open it in a browser to check)
app.get('/bidcoin/photos-status', (_q, r) => { r.set('Cache-Control', 'no-cache'); r.json(BCP.status()); });
app.get('/audio/:id', (q, r) => {
  const buf = voice.audio(q.params.id);
  if (!buf) return r.status(404).end();
  r.set('Content-Type', 'audio/mpeg'); r.set('Cache-Control', 'public, max-age=86400'); r.send(buf);
});
// Which art, music and sound files exist, so the TV can fall back gracefully for the rest.
app.get('/assets-manifest', (_q, r) => {
  const list = (dir) => { try { return fs.readdirSync(path.join(PUBLIC, 'assets', dir)).filter((f) => !f.startsWith('.')); } catch (e) { return []; } };
  r.json({ img: list('img'), music: list('music'), sfx: list('sfx'), bc: list('bc/items').map((f) => f.replace(/\.webp$/, '')), ai: ai.enabled(), voice: voice.enabled() });
});
app.use('/fonts/baloo', express.static(path.join(NM, '@fontsource-variable', 'baloo-2'), { maxAge: '30d' }));
app.use('/fonts/courier', express.static(path.join(NM, '@fontsource', 'courier-prime'), { maxAge: '30d' }));
app.use('/fonts/kalam', express.static(path.join(NM, '@fontsource', 'kalam'), { maxAge: '30d' }));
app.use('/fonts/bungee', express.static(path.join(NM, '@fontsource', 'bungee'), { maxAge: '30d' }));
app.use('/fonts/shrikhand', express.static(path.join(NM, '@fontsource', 'shrikhand'), { maxAge: '30d' }));
app.use('/fonts/inter', express.static(path.join(NM, '@fontsource-variable', 'inter'), { maxAge: '30d' }));
// a quick health check for the narrator voices: open /voice-check in a browser
app.get('/voice-check', async (req, res) => { try { res.json(await voice.status()); } catch (e) { res.status(500).json({ error: e.message }); } });
app.use('/fonts/pixelify', express.static(path.join(NM, '@fontsource', 'pixelify-sans'), { maxAge: '30d' }));
app.use('/fonts/bricolage', express.static(path.join(NM, '@fontsource', 'bricolage-grotesque'), { maxAge: '30d' }));
app.use('/fonts/fell', express.static(path.join(NM, '@fontsource', 'im-fell-english'), { maxAge: '30d' }));
// Any installed font package: /fonts/pkg/<name>/... and /fonts/vpkg/<name>/... (variable fonts)
app.use('/fonts/pkg', express.static(path.join(NM, '@fontsource'), { maxAge: '30d' }));
app.use('/fonts/vpkg', express.static(path.join(NM, '@fontsource-variable'), { maxAge: '30d' }));
// Pictures and music can be cached for days. Code is always checked for updates, so a new upload shows up at once.
// three.js for Shotgun's 3D world
app.use('/vendor/three', express.static(path.join(NM, 'three'), { maxAge: '30d' }));
app.get('/tv/shotgun', (_q, r) => r.sendFile(path.join(PUBLIC, 'sg-tv.html')));
app.get('/sg', (_q, r) => r.sendFile(path.join(PUBLIC, 'sg-play.html')));
app.get('/tv/nothing-to-declare', (_q, r) => r.sendFile(path.join(PUBLIC, 'ntd-tv.html')));
app.get('/ntd', (_q, r) => r.sendFile(path.join(PUBLIC, 'ntd-play.html')));
// PLANKED! (in the works): a short animated test scene, spoken by the two pirates. The lines are fixed, so each is only paid for once per restart.
app.get('/tv/planked', (_q, r) => r.sendFile(path.join(PUBLIC, 'pk-tv.html')));
app.get('/pk', (_q, r) => r.sendFile(path.join(PUBLIC, 'pk-play.html')));
// how often each challenge is won, near-missed and failed at each difficulty since the last restart
app.get('/planked/stats', (_q, r) => r.json(PK_STATS));
// every line the pirates have recorded, as a zip. Put the files in public/assets/pk-voice and they never need recording again.
app.get('/planked/voice-pack', (_q, r) => { const z = voice.pkZip(); if (!z.n) return r.status(404).send('Nothing recorded yet. Open PLANKED! on the TV, join from a phone, wait three minutes, then try again.'); r.set('Content-Type', 'application/zip'); r.set('Content-Disposition', 'attachment; filename="planked-voices.zip"'); r.send(z.buf); });
app.get('/planked-test', (_q, r) => r.redirect('/tv/planked')); // the first test scene, now replaced by the real game
app.use('/vendor/gsap', express.static(path.join(NM, 'gsap', 'dist'), { maxAge: '30d' }));
app.get('/planked-test/lines', async (_q, r) => {
  r.set('Cache-Control', 'no-store');
  const lines = await Promise.all(PK_TEST.map(async (l) => { const a = await voice.act(l.text, l.who === 'chunk' ? voice.PK_CHUNK() : voice.PK_CRUMB()); return { id: l.id, url: a.url || null, error: a.error || undefined }; }));
  r.json({ voice: voice.enabled(), lines });
});
app.get('/shotgun-look', (_q, r) => r.sendFile(path.join(PUBLIC, 'sg-look.html')));
app.use('/assets', express.static(path.join(PUBLIC, 'assets'), { maxAge: '7d' }));
app.use(express.static(PUBLIC, { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));

const rooms = new Map();
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); } while (rooms.has(c)); return c; };
function originOf(socket) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const h = socket.handshake.headers;
  const proto = (h['x-forwarded-proto'] || '').split(',')[0] || (socket.handshake.secure ? 'https' : 'http');
  return `${proto}://${h['x-forwarded-host'] || h.host}`;
}
// kind: 'wr' (Writers' Room), 'lg' (Land Grab), 'bc' (BID-COIN!) or 'rg' (RIGGED!). test: the bot buttons.
const KINDS = ['wr', 'lg', 'bc', 'rg', 'mn', 'sg', 'ntd', 'pk'];
const phonePath = (kind, code) => (kind === 'lg' ? `/lg?room=${code}` : kind === 'bc' ? `/bc?room=${code}` : kind === 'rg' ? `/rg?room=${code}` : kind === 'mn' ? `/mn?room=${code}` : kind === 'sg' ? `/sg?room=${code}` : kind === 'ntd' ? `/ntd?room=${code}` : kind === 'pk' ? `/pk?room=${code}` : `/?room=${code}`);
async function createRoom(socket, kind = 'wr', test = false) {
  const code = newCode();
  const hooks = {
    toHost: (s) => io.to(`host:${code}`).emit('state', s),
    toPlayer: (pid, s) => io.to(`p:${pid}`).emit('state', s),
    kicked: (pid) => io.to(`p:${pid}`).emit('kicked'),
    menu: () => io.to(`host:${code}`).emit('menu'),
    blast: (ev, data) => io.to(`room:${code}`).emit(ev, data), // tiny instant messages to everyone in the room (bids)
    host: (ev, data) => io.to(`host:${code}`).emit(ev, data), // straight to the TV (Shotgun's controls)
  };
  const game = kind === 'lg' ? new LandGrab(code, hooks, { test }) : kind === 'bc' ? new BidCoin(code, hooks, { test }) : kind === 'rg' ? new Rigged(code, hooks, { test }) : kind === 'mn' ? new Mansion(code, hooks, { test }) : kind === 'ntd' ? new NothingToDeclare(code, hooks, { test }) : kind === 'pk' ? new Planked(code, hooks, { test }) : kind === 'sg' ? new Shotgun(code, hooks, { test }) : new Game(code, hooks);
  game.kind = kind;
  // pause, resume and quit from any phone (every game except the old Writers' Room)
  if (kind !== 'wr') pausable.install(game, { shift: (dt) => game.shiftClock?.(dt) });
  const origin = originOf(socket);
  game.joinUrl = `${origin}${phonePath(kind, code)}`;
  game.qr = await QRCode.toDataURL(game.joinUrl, { margin: 1, width: 360, color: { dark: '#1E2A3A', light: '#F6EAD4' } });
  rooms.set(code, game);
  return game;
}

io.on('connection', (socket) => {
  const ack = (fn, v) => { if (typeof fn === 'function') fn(v); };
  socket.on('host:create', async (a, fn) => {
    const g = await createRoom(socket, KINDS.includes(a?.game) ? a.game : 'wr', !!a?.test); socket.join(`host:${g.code}`); socket.join(`room:${g.code}`); socket.data = { code: g.code, host: true }; ack(fn, { code: g.code }); g.sync();
    // coming back from the game menu: send everyone from the last game straight into this one
    const old = a?.from && rooms.get(String(a.from).toUpperCase());
    if (old && old !== g) { const url = phonePath(g.kind, g.code); for (const p of old.players) if (!p.bot) io.to(`p:${p.id}`).emit('moveTo', { url }); }
  });
  socket.on('host:attach', (a, fn) => {
    const g = rooms.get(String(a?.code || '').toUpperCase());
    if (!g || (a?.game && a.game !== g.kind)) return ack(fn, { error: 'Room not found' });
    socket.join(`host:${g.code}`); socket.join(`room:${g.code}`); socket.data = { code: g.code, host: true }; ack(fn, { code: g.code }); g.sync();
  });
  socket.on('host:cueDone', (a) => { const g = rooms.get(socket.data?.code); if (g && socket.data.host && a?.id) g.cueFinished(a.id); });
  // Shotgun: the TV runs the driving and tells the server what happened
  socket.on('sg:report', (a) => { const g = rooms.get(socket.data?.code); if (g && socket.data.host && g.report) g.report(a); });
  socket.on('host:skip', () => { const g = rooms.get(socket.data?.code); if (g && socket.data.host) g.skip(null); });
  socket.on('host:start', (a, fn) => { const g = rooms.get(socket.data?.code); if (g && socket.data.host) ack(fn, g.start(null, a?.genre) || {}); });
  socket.on('host:addBot', (_a, fn) => { const g = rooms.get(socket.data?.code); if (g && socket.data.host && g.addBot) ack(fn, g.addBot()); });
  socket.on('host:removeBots', (_a, fn) => { const g = rooms.get(socket.data?.code); if (g && socket.data.host && g.removeBots) { g.removeBots(); ack(fn, {}); } });

  socket.on('player:join', (a, fn) => {
    const g = rooms.get(String(a?.code || '').trim().toUpperCase());
    if (!g) return ack(fn, { error: 'No game with that code. Check the TV.' });
    const want = KINDS.includes(a.game) ? a.game : 'wr';
    if (g.kind !== want) return ack(fn, { redirect: phonePath(g.kind, g.code) });
    const r = g.join(a.name, a.token, a.pron, a.act);
    if (r.error) return ack(fn, { error: r.error });
    socket.join(`p:${r.player.id}`); socket.join(`room:${g.code}`); socket.data = { code: g.code, pid: r.player.id };
    g.setConnected(r.player.id, true);
    ack(fn, { ok: true, token: r.player.token, code: g.code });
  });
  socket.on('act', (a, fn) => {
    const g = rooms.get(socket.data?.code); const pid = socket.data?.pid;
    if (!g || !pid) return ack(fn, { error: 'Not in a game' });
    try { ack(fn, g.act(pid, a) || {}); } catch (e) { console.error(e); ack(fn, { error: 'Something went wrong' }); }
  });
  socket.on('disconnect', async () => {
    const { code, pid } = socket.data || {}; const g = rooms.get(code);
    if (!g || !pid) return;
    const still = await io.in(`p:${pid}`).fetchSockets();
    if (!still.length) g.setConnected(pid, false);
  });
});

setInterval(() => { for (const [code, g] of rooms) if (Date.now() - g.lastActive > 6 * 3600 * 1000) { g.runId++; rooms.delete(code); } }, 10 * 60 * 1000);

// one bad moment in one room must never take every game down
process.on('uncaughtException', (e) => console.error('uncaught', e));
process.on('unhandledRejection', (e) => console.error('unhandled', e));

server.listen(PORT, () => console.log(`Party games on http://localhost:${PORT}  (TV: /tv)  AI: ${ai.enabled() ? 'on' : 'off'}  Voice: ${voice.enabled() ? 'on' : 'off'}`));
