// The car: physics, collisions, the stage rules, the autopilot (bots and empty seats), the camera and the effects.
import { THREE, lerp, clamp, wrapA, ease, makeCake } from './world.js';
import { W, LANE } from './stages.js';

const UP = new THREE.Vector3(0, 1, 0);
export async function makeCar(world) {
  const g = new THREE.Group(); const body = world.glossy(await world.model('car/hatchback-red'), 0.28); body.scale.setScalar(1.22); g.add(body);
  const wheels = {}; body.traverse((o) => { if (/^wheel-/.test(o.name)) wheels[o.name] = o; });
  const cake = makeCake(1.22); cake.g.position.set(0, 0.55 * 1.22, -0.62 * 1.22); g.add(cake.g);
  // headlights: only switched on at night
  const lights = []; for (const x of [-0.42, 0.42]) { const sl = new THREE.SpotLight(0xFFF1C8, 0, 55, 0.48, 0.55, 1.2); sl.position.set(x, 0.75, 1.6); sl.target.position.set(x * 2, 0, 16); g.add(sl, sl.target); lights.push(sl); }
  const lens = new THREE.MeshStandardMaterial({ color: 0xFFF6D8, emissive: 0xFFF1C8, emissiveIntensity: 0 });
  for (const x of [-0.42, 0.42]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.05), lens); l.position.set(x, 0.62, 1.72); g.add(l); }
  const brakeM = new THREE.MeshStandardMaterial({ color: 0x661111, emissive: 0xFF2222, emissiveIntensity: 0 });
  for (const x of [-0.5, 0.5]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.05), brakeM); l.position.set(x, 0.72, -1.78); g.add(l); }
  world.scene.add(g);
  return { g, body, wheels, cake, lights, lens, brakeM };
}

export function createDrive(world, st, car, opts = {}) {
  const tr = st.tr; const sp = st.special; const key = st.key;
  const a0 = tr.at(st.startS);
  const L0 = key === 'park' ? 0.5 : LANE;
  const S = { x: a0.p.x + a0.r.x * L0, z: a0.p.z + a0.r.z * L0, h: a0.head, y: 0, v: 0, steerS: 0, yawRate: 0, vy: 0, air: false, roll: 0, rollV: 0,
    gear: 'D', nitro: 3, nitroT: 0, lights: key === 'night', battery: 100, s: st.startS, lat: LANE, off: false, done: false, pit: false, t: 0, hold: 0, splashT: 0, finishT: 0, crash: 0, bumpT: 0, horned: 0,
    hDir: 0, hT: 0, graceT: 0, bal: 0, kick: 0, err: 0, slideT: 0, hugOk: true, look: 3, pillowT: 0, jolts: 0, gap: null };
  const out = { hits: [], events: [] };
  let acc = 0; let accKind = 'hit'; let accT = 0; const cool = {};
  // Every hit costs half what it used to, and after a real crash there is a moment of grace, so one crash never turns into five.
  // A pillow under the cake (the Lookout) and a good hug (the Cake Hugger) soften it further.
  const DMG = 0.5; const GRACE = 1.5;
  const hugMul = () => (S.hugBot ? 0.8 : S.hugOk ? 0.6 : 1);
  const hit = (amt, kind, cd = 0.35) => {
    if (cool[kind] && S.t - cool[kind] < cd) return; cool[kind] = S.t;
    if (kind !== 'splash' && S.t < S.graceT) return;
    const big = amt >= 3 && kind !== 'offroad';
    amt *= DMG * (S.pillowT > 0 ? 0.4 : 1) * (kind === 'offroad' ? 1 : hugMul());
    acc += amt; if (amt >= 0.75 || kind !== 'offroad') accKind = kind;
    if (big) { S.graceT = S.t + GRACE; S.kick += (Math.random() < 0.5 ? -1 : 1) * 0.7; S.jolts++; }
  };
  // cruise control: the car drives itself forward at the stage's speed and eases off for sharp bends. The Pedals player brakes.
  const CRUISE = { rush: 19, park: 7, night: 14, jump: 27, chase: 19, pit: 18, dunes: 13 };
  function cruise() {
    if (S.gear === 'R') return S.v > -2.2 ? 1 : 0;
    const n = tr.nearest(S.x, S.z, S.s); let kA = 0; for (let x = 4; x < 34; x += 3) kA = Math.max(kA, Math.abs(tr.at(n.s + x).k));
    const vT = Math.min(CRUISE[key] || 18, Math.sqrt(30 / Math.max(kA, 1e-4)));
    return S.v < vT - 0.4 ? 1 : 0;
  }
  const ev = (k, data) => out.events.push({ k, ...data });
  const steerBuf = []; // the desert's slow steering
  let prevV = 0; let prevPos = new THREE.Vector3(S.x, 0, S.z); let prevVel = new THREE.Vector3(); let yPrev = 0; let vyG = 0;
  const fwd = () => new THREE.Vector3(Math.sin(S.h), 0, Math.cos(S.h));

  // ------------------------------------------------------------ the autopilot: drives every seat a bot (or nobody) has
  let parkPhase = 0; let parkT = 0;
  function auto(dt) {
    const o = { left: 0, right: 0, gas: 0, brake: 0, gear: null, nitro: false, horn: false, lights: null, lean: 0 };
    const n = tr.nearest(S.x, S.z, S.s);
    // which lane: dodge slow cars, cones and roadblocks
    let lane = 1; const look = 34;
    const staticBlock = (ln, from, to) => (sp.blocks || []).some((b) => b.lane === ln && b.s > from && b.s < to) || st.dyn.some((d) => d.kind === 'cone' && !d.hit && (() => { const q = tr.nearest(d.x, d.z, S.s); return q.s > from && q.s < to && Math.sign(q.lat) === ln; })());
    const slowCar = (ln, from, to) => st.dyn.some((d) => d.kind === 'car' && d.lane * ln > 0 && d.v > 0 && d.s > from && d.s < to && !d.pull);
    const oncoming = (from, to) => st.dyn.some((d) => d.kind === 'car' && d.v < 0 && d.s > from && d.s < to);
    // stay right; overtake on the left only when nothing is coming the other way
    if (staticBlock(1, n.s, n.s + look)) lane = -1;
    else if (key !== 'dunes' && slowCar(1, n.s, n.s + look) && !oncoming(n.s - 5, n.s + 110) && !staticBlock(-1, n.s, n.s + look)) lane = -1;
    if (S.lat < 0 && slowCar(1, n.s - 6, n.s + 4)) lane = -1; // finish the overtake first
    let abort = false;
    if (lane === -1 && !staticBlock(1, n.s, n.s + look) && oncoming(n.s, n.s + 55)) { lane = 1; abort = true; } // something coming: duck back in behind
    let latT = LANE * lane; let vT = 25;
    // follow whatever is in front in this lane
    for (const d of st.dyn) { if (d.kind !== 'car' || d.v < 0 || Math.min(Math.abs((d.lat ?? d.lane) - latT), Math.abs((d.lat ?? d.lane) - S.lat)) > 2.2) continue; const gap = d.s - n.s; if (gap > 0 && gap < 45) vT = Math.min(vT, Math.max(0, (d.v > 0 ? d.v : 0) + Math.sqrt(2 * 9 * Math.max(0, gap - 7.5)) - 1)); }
    const kA = (() => { let m = 0; for (let x = 0; x < 26; x += 3) m = Math.max(m, Math.abs(tr.at(n.s + x).k)); return m; })();
    vT = Math.min(vT, Math.sqrt(26 / Math.max(kA, 1e-4)));
    if (key === 'dunes') vT = Math.min(vT, 14);
    if (abort) vT = Math.min(vT, Math.max(0, S.v - 6));
    if (key === 'night') {
      vT = Math.min(vT, 19);
      // the animals: honk at the ones near the road, and stop for any that freeze in front of us
      for (const d of st.dyn) {
        if (d.kind !== 'animal' || d.state === 'flee' || d.state === 'gone') continue;
        const gap = d.s - n.s; const onRoad = Math.abs(d.lat) < W / 2 + 1;
        if (gap > 16 && gap < 42 && Math.abs(d.lat) < W / 2 + 3) o.horn = true;
        if (onRoad && gap > 0 && gap < 30) vT = Math.min(vT, Math.max(0, (gap - 7) * 0.9));
      }
    }
    if (key === 'park') {
      const slot = sp.slot; const along = n.s - slot.s;
      if (parkPhase === 0) { latT = 0.5; vT = Math.min(vT, clamp((slot.s + 8 - n.s) * 0.6, 0, 9)); if (along > 6 && Math.abs(S.v) < 0.6) parkPhase = 1; }
      if (parkPhase === 1) { o.gear = 'R'; if (S.gear === 'R') parkPhase = 2; }
      if (parkPhase >= 2) { latT = slot.lat; vT = -clamp(Math.abs(along) * 0.5, 0.6, 3); if (Math.abs(along) < 0.5) vT = 0; }
    }
    if (key === 'pit') { const d = sp.pit.s - n.s; if (d < 60) vT = Math.min(vT, clamp(Math.sqrt(Math.max(0, d) * 9), 0, 20)); latT = LANE; }
    if (key === 'jump') { vT = 30; if (n.s > sp.ramp.s - 70 && n.s < sp.ramp.s - 8 && S.nitro > 0 && S.nitroT <= 0) o.nitro = true; latT = 0; }
    // steering: aim at a point down the road (behind the car when reversing)
    const rev = S.gear === 'R' || vT < 0;
    const la = tr.at(n.s + (rev ? -4 : 5 + Math.abs(S.v) * (key === 'dunes' ? 0.6 : 0.45))); const tp = la.p.clone().addScaledVector(la.r, latT);
    let want = Math.atan2(tp.x - S.x, tp.z - S.z); if (rev) want = wrapA(want + Math.PI);
    let diff = wrapA(want - S.h); if (rev) diff = -diff;
    if (key === 'park' && parkPhase >= 2) { const hd = wrapA(la.head - S.h); diff = clamp((n.lat - latT) * 0.9 + hd * -1.6, -1, 1); if (Math.abs(n.s - sp.slot.s) < 3) diff = clamp(-hd * 3, -1, 1); }
    const sg = clamp(diff * (key === 'dunes' ? 3.2 : 4.5), -1, 1); if (sg > 0.02) o.left = sg; else if (sg < -0.02) o.right = -sg; // a smooth hand on the wheel
    const sv = S.gear === 'R' ? -S.v : S.v; const tv = Math.abs(vT);
    if ((key === 'park' && parkPhase >= 2) ? sv < tv - 0.2 : sv < tv - 1) o.gas = 1; else if (sv > tv + (key === 'park' ? 0.3 : 3)) o.brake = 1;
    if (vT === 0 && Math.abs(S.v) > 0.05) { o.gas = 0; o.brake = 1; }
    if (key !== 'park' && S.gear === 'R') o.gear = 'D';
    if (key !== 'park' && key !== 'pit' && key !== 'jump' && kA < 0.006 && S.v > 18 && S.nitro > 0 && S.nitroT <= 0 && Math.random() < 0.004) o.nitro = true;
    if (st.dyn.some((d) => d.kind === 'car' && d.lane > 0 && d.s - n.s > 16 && d.s - n.s < 30 && !d.pull)) o.horn = true;
    if (S.air) o.lean = clamp(S.roll * 2.6 + S.rollV * 0.6, -1, 1);
    // a bot Lookout uses its gadget when it helps
    if (S.look > 0) {
      if (key === 'chase' && S.boxT > 1.1) o.look = true;
      if (key === 'night' && st.dyn.some((d) => d.kind === 'animal' && (d.state === 'freeze' || d.state === 'wander') && d.s - n.s > 6 && d.s - n.s < 30 && Math.abs(d.lat) < W / 2 + 1)) o.look = Math.random() < 0.05;
      if (key === 'rush' && st.dyn.some((d) => d.kind === 'car' && d.v > 0 && d.s - n.s > 8 && d.s - n.s < 22 && Math.abs((d.lat ?? d.lane) - S.lat) < 2)) o.look = Math.random() < 0.02;
      if ((key === 'jump' && S.air && S.vy < 0) || (key === 'dunes' && S.pillowT <= 0 && Math.random() < 0.003)) o.look = S.pillowT <= 0;
    }
    return o;
  }

  // ------------------------------------------------------------ one step of the world
  function step(dt, human, mask) {
    out.hits = []; out.events = [];
    if (S.done || S.pit) { idle(dt); return out; }
    S.t += dt;
    const ap = auto(dt);
    // testing only (?test&fakehuman on the TV): a person-like driver who presses Left/Right buttons a quarter second late, and a person on the brake
    if (opts.fakeHuman) {
      const want = ap.left - ap.right; (S.fq || (S.fq = [])).push({ t: S.t, w: want, b: ap.brake }); let q = S.fq[0]; while (S.fq.length > 1 && S.fq[0].t < S.t - 0.25) q = S.fq.shift();
      mask.left = mask.right = mask.brake = false; human.left = q.w > 0.18 ? 1 : 0; human.right = q.w < -0.18 ? 1 : 0; human.brake = q.b; if (mask.gear && ap.gear && ap.gear !== S.gear) human.edges.gear = true;
    }
    // each control comes from its owner's phone, or from the autopilot if a bot (or nobody) has it
    const c = {}; for (const k of ['left', 'right', 'brake']) c[k] = mask[k] ? ap[k] : clamp(Number(human[k]) || 0, 0, 1);
    // gas: a person (old games), the autopilot when bots have the wheel and the pedals, otherwise cruise control
    const botCar = mask.left && mask.brake;
    c.gas = !mask.gas ? clamp(Number(human.gas) || 0, 0, 1) : botCar ? ap.gas : (c.brake ? 0 : cruise());
    if (mask.look && ap.look) human.edges.look = true;
    S.hugBot = !!mask.hug; S.hugger = mask.hug ? 0 : clamp(Number(human.hug) || 0, -1, 1);
    if (mask.gear && ap.gear && ap.gear !== S.gear) human.edges.gear = true;
    if (mask.nitro && ap.nitro) human.edges.nitro = true;
    if (mask.horn && ap.horn && S.t - S.horned > 2.5) human.edges.horn = true;
    if (S.pullT > 0) { S.pullT -= dt; c.gas = 0; c.brake = 1; c.left = 0; c.right = 0; human.edges.nitro = false; } // pulled over: the police make you stop
    S.ctl = c;
    const lean = (mask.lean ? ap.lean : 0) + (human.lean || 0);
    if (human.edges.gear) { S.gear = S.gear === 'D' ? 'R' : 'D'; ev('gear', { g: S.gear }); }
    if (human.edges.nitro && S.nitro > 0 && S.nitroT <= 0 && S.gear === 'D') { S.nitro--; S.nitroT = 1.6; ev('nitro'); }
    if (human.edges.horn) { S.horned = S.t; ev('horn'); for (const d of st.dyn) { if (d.kind === 'car' && d.lane > 0 && d.s - S.s > 0 && d.s - S.s < 32) d.pull = 3.2; if (d.kind === 'animal' && d.state !== 'gone' && d.s - S.s > -4 && d.s - S.s < 48 && d.state !== 'flee') { d.state = 'flee'; d.fleeLat = (d.lat === 0 ? 1 : Math.sign(d.lat)) * (W / 2 + 10); ev('scared', { type: d.type }); } } }
    if (human.edges.look && S.look > 0) gadget();
    human.edges = {};
    // steering. People press buttons: a tap nudges, holding builds the turn up over half a second, letting go straightens the wheels.
    const humanWheel = !(mask.left && mask.right); const LOCK = key === 'park' || key === 'pit' ? 0.85 : 0.6;
    let steer;
    if (humanWheel) {
      const dir = (c.left > 0 ? 1 : 0) - (c.right > 0 ? 1 : 0);
      if (dir !== S.hDir) { S.hDir = dir; S.hT = 0; } else S.hT += dt;
      steer = dir * Math.min(1, 0.3 + S.hT * 1.0) * LOCK; // full turn after about 0.7 seconds of holding
    } else steer = c.left - c.right;
    if (key === 'dunes' && humanWheel) { // only people feel the sand lag; the autopilot already allows for it
      steerBuf.push({ t: S.t, s: steer }); let d = steerBuf.delayed ?? 0; while (steerBuf.length && steerBuf[0].t <= S.t - 0.35) d = steerBuf.shift().s; steerBuf.delayed = d; steer = d; }
    const rate = (key === 'dunes' ? 2.2 : 3.2) * (Math.abs(steer) < Math.abs(S.steerS) ? (humanWheel ? 1.8 : 1.4) : 1); // back to centre quicker than it turns
    S.steerS += clamp(steer - S.steerS, -rate * dt, rate * dt);
    // engine and brakes
    const n0 = tr.nearest(S.x, S.z, S.s); S.off = Math.abs(n0.lat) > W / 2 + 0.6;
    const nitroOn = S.nitroT > 0; S.nitroT = Math.max(0, S.nitroT - dt);
    let vmax = nitroOn ? 36 : key === 'dunes' ? 21 : 25; if (S.off) vmax = key === 'dunes' ? 11 : 13;
    if (!S.air) {
      if (S.gear === 'D') { if (c.gas) S.v += (nitroOn ? 22 : S.v < 8 ? 15 : 11) * dt; if (nitroOn) S.v += 8 * dt; if (S.v > vmax) S.v = Math.max(vmax, S.v - 14 * dt); }
      else if (c.gas) S.v = Math.max(-9, S.v - 9 * dt);
      if (c.brake) { const d = 30 * dt; S.v = Math.abs(S.v) <= d ? 0 : S.v - Math.sign(S.v) * d; }
      if (!c.gas && !c.brake) { const d = (S.off ? 9 : 3) * dt; S.v = Math.abs(S.v) <= d ? 0 : S.v - Math.sign(S.v) * d; }
      if (S.off && Math.abs(S.v) > 8) { hit(1.2 * dt * 10, 'offroad', 0.9); if (Math.random() < 0.3) world.emit({ p: new THREE.Vector3(S.x, S.y + 0.3, S.z), v: new THREE.Vector3((Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2), life: 0.9, s0: 0.4, s1: 1.8, color: key === 'dunes' ? 0xE8C690 : 0x9BC27A, alpha: 0.5 }); }
      // turning
      const grip = key === 'dunes' ? 0.8 : 1;
      const fade = humanWheel ? 1 - 0.6 * Math.min(1, Math.abs(S.v) / 24) : 1 - 0.42 * Math.min(1, Math.abs(S.v) / 30); // people get softer steering at speed
      const yawT = S.steerS * 1.75 * clamp(Math.abs(S.v) / 6, 0, 1) * fade * Math.sign(S.v || 1) * grip;
      S.yawRate += (yawT - S.yawRate) * Math.min(1, dt * 9); // the body follows the wheels, a moment later
      S.h += S.yawRate * dt;
      // hands off the buttons: the car gently lines itself up with the road (not while parking or reversing)
      // driving aids for people: hands off, the car drifts back into its own lane; near the kerb, it nudges you back onto the road
      if (humanWheel && S.gear === 'D' && S.v > 4 && !nearSlot()) {
        const rel = wrapA(S.h - tr.at(n0.s).head); const lat = n0.lat; const edge = W / 2 - 0.5;
        if (S.hDir === 0 && Math.abs(rel) < 0.8) { const want = clamp((LANE - lat) * 0.05, -0.18, 0.18); S.h += (want - rel) * Math.min(1, dt * 1.8); }
        if (lat > edge && rel > 0) S.h -= rel * Math.min(1, dt * (S.hDir === 1 ? 2.5 : 4));
        if (lat < -edge && rel < 0) S.h -= rel * Math.min(1, dt * (S.hDir === -1 ? 2.5 : 4));
      }
    }
    S.x += Math.sin(S.h) * S.v * dt; S.z += Math.cos(S.h) * S.v * dt;
    // ground height: dunes, the ramp, and the air
    let ground = st.hfn ? st.hfn(S.x, S.z) : 0;
    const n = tr.nearest(S.x, S.z, S.s); S.s = n.s; S.lat = n.lat;
    if (key === 'jump') {
      const R = sp.ramp; const onRamp = n.s > R.s - 10 && n.s <= R.s && Math.abs(n.lat) < W / 2;
      if (onRamp) ground = (n.s - (R.s - 10)) / 10 * 2.4;
      const overRiver = n.s > R.s && n.s < R.s + R.gap;
      if (!S.air && n.s > R.s && n.s < R.s + 1.5 && S.y > 1.2) { S.air = true; S.vy = Math.abs(S.v) * 0.42 + 2; S.rollV = (Math.random() - 0.5) * 2.4; S.flightT = 0; ev('jump'); }
      if (!S.air && overRiver && !S.splashT) { S.air = true; S.vy = 0; }
      if (S.air) {
        S.flightT = (S.flightT || 0) + dt; S.vy -= 28 * dt; S.y += S.vy * dt;
        S.rollV += (Math.sin(S.t * 2.7) * 1.1 + Math.cos(S.t * 1.3) * 0.6 - lean * 3.6 - S.roll * 0.4) * dt; S.roll += S.rollV * dt; S.roll = clamp(S.roll, -1.2, 1.2);
        const landY = overRiver ? -6 : 0;
        if (overRiver && S.y < -0.6 && !S.splashT) { S.splashT = 1.4; S.v *= 0.3; hit(15, 'splash', 0); ev('splash'); for (let i = 0; i < 40; i++) world.emit({ p: new THREE.Vector3(S.x, 0.3, S.z), v: new THREE.Vector3((Math.random() - 0.5) * 8, 4 + Math.random() * 7, (Math.random() - 0.5) * 8), life: 1.2, s0: 0.5, s1: 0.2, color: Math.random() < 0.5 ? 0xBFE6FF : 0xFFFFFF, grav: -14, floor: 0.06 }); }
        if (!overRiver && S.y <= landY) { const imp = Math.max(0, -S.vy - 11) * 0.7 + Math.abs(S.roll) * 22; if (imp > 1) hit(Math.min(20, imp), 'land', 0); ev('land', { imp }); S.jolts++; S.kick += (Math.random() < 0.5 ? -1 : 1) * 0.6; S.y = 0; S.air = false; S.vy = 0; S.roll = 0; S.rollV = 0; car.cake.jolt(3 + imp * 0.4); }
      } else S.y = ground;
      if (S.splashT) { S.splashT -= dt; S.y = Math.max(-2.5, S.y); if (S.splashT <= 0) { S.splashT = 0; const b = tr.at(R.s - 75); S.x = b.p.x + b.r.x * LANE * 0.3; S.z = b.p.z + b.r.z * LANE * 0.3; S.h = b.head; S.v = 0; S.y = 0; S.air = false; S.roll = 0; S.s = R.s - 75; ev('respawn'); } }
    } else {
      S.y = ground;
      if (st.hfn) { const vyg = (ground - yPrev) / Math.max(dt, 1e-3); const ayg = (vyg - vyG) / Math.max(dt, 1e-3); vyG = vyg; if (ayg < -55 && S.v > 13 && S.t - S.bumpT > 0.7) { S.bumpT = S.t; hit(2, 'bump', 0.7); car.cake.jolt(4); S.kick += (Math.random() < 0.5 ? -1 : 1) * 0.45; S.jolts++; ev('bump'); } }
    }
    yPrev = ground;
    // the kerb: just past the edge of the road it bounces the car back, a small knock instead of a crash into a building or a tree
    if (!S.air && !nearSlot() && Math.abs(n.lat) > W / 2 + 0.9) {
      const side = Math.sign(n.lat); const rel = wrapA(S.h - tr.at(n.s).head); const b = tr.at(n.s);
      const over = Math.abs(n.lat) - (W / 2 + 0.9); S.x -= b.r.x * side * over; S.z -= b.r.z * side * over; S.lat = n.lat - side * over;
      if (rel * side > 0) { S.h -= rel * 0.6; S.v *= 0.85; if (S.t - (S.kerbT || 0) > 0.8) { S.kerbT = S.t; acc += 0.6; car.cake.jolt(2); ev('bump'); } }
    }
    // collisions
    if (!S.air) collide(dt);
    // traffic, cones, police
    stepDyn(dt);
    balance(dt);
    S.pillowT = Math.max(0, S.pillowT - dt);
    S.gap = key === 'park' ? Math.round(Math.hypot(...(() => { const b = tr.at(sp.slot.s); return [b.p.x + b.r.x * sp.slot.lat - S.x, b.p.z + b.r.z * sp.slot.lat - S.z]; })()) * 10) / 10
      : key === 'pit' ? Math.round(Math.hypot(...(() => { const b = tr.at(sp.pit.s); return [b.p.x + b.r.x * sp.pit.lat - S.x, b.p.z + b.r.z * sp.pit.lat - S.z]; })()) * 10) / 10 : null;
    // goals
    if (st.finishS != null && S.s >= st.finishS && !S.done) { S.done = true; ev('done'); }
    if (key === 'park') {
      const sl = sp.slot; const nn = tr.nearest(S.x, S.z, S.s); const hd = Math.abs(wrapA(S.h - tr.at(nn.s).head)); const par = Math.min(hd, Math.PI - hd);
      const inside = Math.abs(nn.s - sl.s) < 1.4 && Math.abs(nn.lat - sl.lat) < 0.7 && par < 0.24 && Math.abs(S.v) < 0.45;
      S.hold = inside ? S.hold + dt : 0; S.parkOk = inside; if (S.hold > 1.0) { S.done = true; ev('done'); }
      // a full car of bots slides the last bit in
      if (opts.allBots && parkPhase >= 2 && Math.abs(nn.s - sl.s) < 6) { parkT += dt; const b = tr.at(sl.s); const tx = b.p.x + b.r.x * sl.lat; const tz = b.p.z + b.r.z * sl.lat; const f = Math.min(1, dt * 1.5); S.x = lerp(S.x, tx, f); S.z = lerp(S.z, tz, f); S.h += wrapA(b.head - S.h) * f; S.v *= 0.9; if (parkT > 2.5) { S.v = 0; S.hold += dt * 2; } }
    }
    if (key === 'pit') { const p = sp.pit; const nn = tr.nearest(S.x, S.z, S.s); const inBox = Math.abs(nn.s - p.s) < 2.2 && Math.abs(nn.lat - p.lat) < 1.5 && Math.abs(S.v) < 0.5; S.hold = inBox ? S.hold + dt : 0; S.boxOk = inBox; if (S.hold > 0.5) { S.pit = true; S.v = 0; ev('pit'); } }
    // cake damage goes out in little bundles
    accT += dt; if (acc >= 1 && accT > 0.35) { out.hits.push({ amt: Math.round(acc * 10) / 10, kind: accKind }); acc = 0; accT = 0; accKind = 'hit'; }
    pose(dt, c, nitroOn);
    prevV = S.v;
    return out;
  }
  function nearSlot() { return (key === 'park' && Math.abs(S.s - sp.slot.s) < 30) || (key === 'pit' && Math.abs(S.s - sp.pit.s) < 30); }
  // the cake in the back: turning pushes it to the outside, bumps knock it about. The Cake Hugger tilts their phone against it.
  // bal > 0: sliding right. The hugger's tilt (left is negative) should cancel it.
  function balance(dt) {
    S.kick *= Math.pow(0.25, dt);
    const push = clamp(S.yawRate * S.v / 16, -1, 1) + S.kick + Math.sin(S.t * 1.7) * 0.08;
    S.bal += (clamp(push, -1, 1) - S.bal) * Math.min(1, dt * 4);
    if (S.hugBot) { S.err = 0; S.hugOk = true; S.slideT = 0; return; }
    S.err = clamp(S.bal + S.hugger, -1.5, 1.5); S.hugOk = Math.abs(S.err) < 0.3;
    S.slideT = Math.abs(S.err) > 0.6 ? S.slideT + dt : Math.max(0, S.slideT - dt * 2);
    if (S.slideT > 1.5) { S.slideT = 0; acc += 1; accKind = 'slide'; car.cake.jolt(3); ev('slide'); }
  }
  // the Lookout's gadget: three uses a stage, a different one for each road
  function gadget() {
    if (key === 'park' || key === 'pit') return; // the parking sensor is on their phone, nothing to press
    S.look--;
    if (key === 'rush') { for (const d of st.dyn) if (d.kind === 'car' && d.s - S.s > -2 && d.s - S.s < 70) d.pull = 5; ev('gadget', { g: 'wave' }); }
    else if (key === 'night') { for (const d of st.dyn) if (d.kind === 'animal' && d.state !== 'gone' && d.s - S.s > -4 && d.s - S.s < 60) { d.state = 'flee'; d.fleeLat = (d.lat === 0 ? 1 : Math.sign(d.lat)) * (W / 2 + 12); } ev('gadget', { g: 'snack' }); }
    else if (key === 'chase') { S.copCalm = S.t + 6; S.boxT = 0; (sp.cops || []).forEach((cp) => { if (cp.active && Math.abs(S.s - cp.s) < 45) { cp.s -= 25; cp.v *= 0.5; } }); ev('gadget', { g: 'confetti' }); }
    else { S.pillowT = key === 'jump' ? 4 : 3; ev('gadget', { g: 'pillow' }); }
  }
  function idle(dt) { S.t += dt; S.v *= Math.pow(0.05, dt); pose(dt, { gas: 0, brake: 1 }, false); stepDyn(dt); }

  function collide() {
    if (opts.allBots && key === 'park' && parkPhase >= 2) return;
    const f = fwd(); const circles = [[1.15, 0.86], [-1.15, 0.86]];
    for (const [off, rad] of circles) {
      const cx = S.x + f.x * off; const cz = S.z + f.z * off;
      for (const o of st.near(cx, cz)) {
        const dx = cx - o.x; const dz = cz - o.z; const d = Math.hypot(dx, dz); const min = rad + o.r;
        if (d >= min || d < 1e-4) continue;
        const nx = dx / d; const nz = dz / d; const push = min - d; S.x += nx * push; S.z += nz * push;
        const vn = (Math.sin(S.h) * nx + Math.cos(S.h) * nz) * S.v;
        if (vn < -0.5) {
          const imp = -vn; if (o.hitT && S.t - o.hitT < 1.0) { S.v *= 0.6; continue; } o.hitT = S.t; S.v *= o.kind === 'parked' || o.kind === 'super' ? 0.45 : 0.25;
          const kind = o.kind === 'super' ? 'scratch' : o.kind === 'parked' ? 'scratch' : 'hit';
          const dmg = o.kind === 'super' && imp < 1.5 ? 0 : clamp((imp - 2) * (o.kind === 'super' ? 1.1 : 1.0), o.kind === 'super' ? 3 : 0, 18);
          if (dmg > 0.3) { hit(dmg, kind, 0.25); crash(cx, cz, imp); if (window.__sgLog) window.__sgLog.push(['static', key, o.kind, Math.round(imp), Math.round(S.s), Math.round(S.lat * 10) / 10]); }
        }
      }
      for (const o of st.dyn) {
        if (o.kind === 'cone') { if (o.hit) continue; const dx = cx - o.x; const dz = cz - o.z; if (dx * dx + dz * dz < (rad + o.r) ** 2) { o.hit = true; const ff = fwd(); o.v.copy(ff).multiplyScalar(Math.abs(S.v) * 0.7 + 4).add(new THREE.Vector3((Math.random() - 0.5) * 5, 4 + Math.random() * 4, (Math.random() - 0.5) * 5)); o.w.set(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5); hit(1.2, 'hit', 0.2); ev('cone'); } continue; }
        if (o.kind === 'animal') {
          if (o.state === 'gone' || o.bonk > 0) continue; const ax = cx - o.x; const az = cz - o.z;
          if (ax * ax + az * az < (rad + o.r) ** 2) { const imp = Math.abs(S.v); o.bonk = 1; o.state = 'flee'; o.fleeLat = (o.lat === 0 ? 1 : Math.sign(o.lat)) * (W / 2 + 12); if (imp > 3) { hit(clamp(imp * 0.55, 2, 10), 'animal', 0.5); crash(cx, cz, imp * 0.6); S.v *= 0.45; } ev('bonk', { type: o.type }); }
          continue;
        }
        if (o.kind !== 'car') continue;
        const dx = cx - o.x; const dz = cz - o.z; const d = Math.hypot(dx, dz); const min = rad + o.r;
        if (d >= min || d < 1e-4) continue;
        const nx = dx / d; const nz = dz / d; S.x += nx * (min - d); S.z += nz * (min - d);
        const rel = Math.abs(S.v - (o.lane > 0 ? o.v : -Math.abs(o.v)) * Math.sign(S.v || 1));
        if (o.hitT && S.t - o.hitT < 1.2) { S.v *= 0.9; continue; }
        if (rel > 2.5) { o.hitT = S.t; hit(clamp((rel - 2) * 0.9, 1, 18), 'hit', 0.5); crash(cx, cz, rel); S.v *= 0.35; o.v *= 0.2; o.pull = 2.5; if (window.__sgLog) window.__sgLog.push(['car', key, o.lane, Math.round(rel), Math.round(S.s), Math.round(S.lat * 10) / 10]); }
      }
    }
  }
  function crash(x, z, imp) {
    S.crash = Math.min(1, 0.4 + imp / 20); ev('crash', { imp }); car.cake.jolt(3 + imp * 0.5); car.cake.lean = Math.min(1, car.cake.lean + imp / 60);
    const p = new THREE.Vector3(x, S.y + 0.6, z);
    for (let i = 0; i < 20 + imp * 2; i++) world.emit({ p, v: new THREE.Vector3((Math.random() - 0.5) * 10, 2 + Math.random() * 6, (Math.random() - 0.5) * 10), life: 0.5 + Math.random() * 0.4, s0: 0.14, s1: 0.05, color: 0xFFC24A, add: true, grav: -16, drag: 0.95 });
    const top = new THREE.Vector3(0, 1.8, -0.75).applyAxisAngle(UP, S.h).add(new THREE.Vector3(S.x, S.y, S.z));
    for (let i = 0; i < 10 + imp; i++) world.emit({ p: top, v: new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5), life: 1, s0: 0.22, s1: 0.16, color: Math.random() < 0.75 ? 0xFFF7EC : 0xFF6FA3, grav: -12, drag: 0.92 });
    for (let i = 0; i < 8; i++) world.emit({ p: p.clone().setY(S.y + 0.4), v: new THREE.Vector3((Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4), life: 1.3, s0: 0.8, s1: 3, color: 0xEDE4D8, alpha: 0.5, drag: 0.75 });
  }

  // traffic, flying cones and the police
  function stepAnimal(o, dt) {
    if (o.state === 'gone') return;
    o.bonk = Math.max(0, (o.bonk || 0) - dt);
    const gap = o.s - S.s; let moving = false;
    if (o.state === 'flee') {
      const sp = o.type === 'goat' ? 6 : 4.5; const dl = o.fleeLat - o.lat;
      o.lat += Math.sign(dl) * Math.min(Math.abs(dl), sp * dt); moving = true; o.face = Math.sign(dl);
      if (Math.abs(dl) < 0.2 || gap < -30) o.state = 'gone';
    } else if (o.state === 'freeze') {
      o.freezeT -= dt; if (o.freezeT <= 0 || gap < -3) o.state = 'wander';
    } else {
      // stops dead in the road if the car gets close (headlights!), otherwise ambles across and back
      if (gap > 0 && gap < 15 && Math.abs(o.lat) < W / 2 + 0.5 && !o.froze) { o.state = 'freeze'; o.freezeT = 2.8; o.froze = true; ev('freeze', { type: o.type }); }
      else if (o.rest > 0) o.rest -= dt;
      else { const dl = o.target - o.lat; o.lat += Math.sign(dl) * Math.min(Math.abs(dl), o.speed * dt); moving = true; o.face = Math.sign(dl); if (Math.abs(dl) < 0.05) { o.target = -o.target; o.rest = 1.5 + Math.random() * 2.5; } }
    }
    const b = tr.at(o.s); o.x = b.p.x + b.r.x * o.lat; o.z = b.p.z + b.r.z * o.lat;
    o.g.position.set(o.x, 0, o.z); o.g.rotation.y = b.head + (o.face >= 0 ? -Math.PI / 2 : Math.PI / 2) + (o.bonk > 0 ? Math.sin(S.t * 40) * 0.4 : 0);
    o.walk = (o.walk || 0) + (moving ? dt * (o.state === 'flee' ? 14 : 6) : 0);
    o.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(o.walk + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.5 : 0; });
    if (o.head) o.head.rotation.x = o.state === 'freeze' ? -0.35 : Math.sin(o.walk * 0.5) * 0.08;
  }
  function stepDyn(dt) {
    for (const o of st.dyn) {
      if (o.kind === 'cone') { if (!o.hit) continue; o.v.y -= 22 * dt; o.g.position.addScaledVector(o.v, dt); o.g.rotation.x += o.w.x * dt; o.g.rotation.z += o.w.z * dt; if (o.g.position.y < 0) { o.g.position.y = 0; o.v.multiplyScalar(0.45); o.v.y = Math.abs(o.v.y) * 0.4; o.w.multiplyScalar(0.6); } o.x = o.g.position.x; o.z = o.g.position.z; continue; }
      if (o.kind === 'animal') { stepAnimal(o, dt); continue; }
      if (o.kind !== 'car') continue;
      o.pull = Math.max(0, (o.pull || 0) - dt);
      const out = o.lat != null && o.lat > W / 2 + 0.8; const want = o.pull > 0 ? (o.lane > 0 && out ? 3 : Math.abs(o.v0) * 0.8) : Math.abs(o.v0);
      let want2 = want; if (o.v0 > 0 && Math.abs((o.lat ?? o.lane) - S.lat) < 2.2 && S.s - o.s > 0 && S.s - o.s < 14) want2 = Math.min(want, Math.max(0, S.v - 1)); // don't drive into the back of us
      const sp0 = Math.abs(o.v); o.v = Math.sign(o.v0) * (sp0 + clamp(want2 - sp0, -12 * dt, 4 * dt));
      o.s += o.v * dt;
      const dodge = o.lane < 0 && S.lat < 1.2 && o.s - S.s > -4 && o.s - S.s < 40 ? (key === 'chase' ? -2.1 : -1.3) : 0; // oncoming cars swerve for us (harder in the chase)
      const blockAhead = (sp.blocks || []).some((b) => Math.sign(b.lane) === Math.sign(o.lane) && (o.v > 0 ? b.s - o.s > -6 && b.s - o.s < 22 : o.s - b.s > -6 && o.s - b.s < 22));
      const latT = o.pull > 0 && o.lane > 0 ? W / 2 + 1.7 : blockAhead ? -o.lane * 0.35 : o.lane + dodge; o.lat = o.lat == null ? o.lane : lerp(o.lat, latT, Math.min(1, dt * 2));
      if (o.s < 1 || o.s > tr.L - 1) { o.g.visible = false; o.x = 1e6; o.z = 1e6; continue; }
      const b = tr.at(o.s); o.x = b.p.x + b.r.x * o.lat; o.z = b.p.z + b.r.z * o.lat; o.g.visible = true;
      o.g.position.set(o.x, (st.hfn ? st.hfn(o.x, o.z) : 0) + 0.02, o.z); o.g.rotation.y = b.head + (o.v < 0 ? Math.PI : 0) + (o.pull > 0 && o.lane > 0 ? 0.18 : 0);
    }
    // the police: they join the chase, one tries to get alongside, the others sit on your bumper.
    // Stay boxed in for two seconds and you are pulled over.
    if (sp.cops) {
      const flash = Math.floor(S.t * 7) % 2; let near = false;
      sp.cops.forEach((c, ci) => {
        if (!c.active) { if (S.s >= c.joinAt) { c.active = true; c.s = Math.max(1, S.s - 38); c.v = Math.max(12, S.v); c.lat = LANE; c.g.visible = true; ev('cop'); } else return; }
        const gap = S.s - c.s; const alongside = ci % 2 === 0;
        const calm = S.t < (S.copCalm || 0); // after a pull-over they hang back for a bit
        const want = calm ? 22 + ci * 6 : alongside ? 0 : 5.5; const top = 31 + Math.min(4, S.t * 0.05);
        let vT = clamp(S.v + (gap - want) * 0.9, 0, top);
        // a free lane next to the car for the one coming alongside; the others go for the bumper
        let lt = alongside ? (S.lat > 0 ? S.lat - 2.7 : S.lat + 2.7) : clamp(S.lat, -LANE, LANE);
        for (const b of sp.blocks || []) if (b.s - c.s > 0 && b.s - c.s < 18) lt = -b.lane * LANE;
        // the police get stuck behind traffic too
        for (const o of st.dyn) if (o.kind === 'car' && o.g.visible && Math.abs((o.lat ?? o.lane) - c.lat) < 2 && o.s - c.s > 0 && o.s - c.s < 12) { vT = Math.min(vT, Math.abs(o.v)); lt = -(o.lat ?? o.lane); }
        c.v += clamp(vT - c.v, -18 * dt, 15 * dt); c.s += c.v * dt;
        c.lat = lerp(c.lat, clamp(lt, -W / 2 + 0.8, W / 2 - 0.8), Math.min(1, dt * 1.8));
        const b = tr.at(c.s); c.x = b.p.x + b.r.x * c.lat; c.z = b.p.z + b.r.z * c.lat;
        c.g.position.set(c.x, 0.02, c.z); c.g.rotation.y = b.head + clamp((lt - c.lat) * 0.3, -0.3, 0.3);
        c.lights[0].material.emissiveIntensity = flash ? 5 : 0.2; c.lights[1].material.emissiveIntensity = flash ? 0.2 : 5; c.pl.color.set(flash ? 0xFF2340 : 0x2F6BFF); c.pl.intensity = 35;
        const d = Math.hypot(S.x - c.x, S.z - c.z);
        if (!calm && Math.abs(gap) < 3.2 && Math.abs(c.lat - S.lat) < 3.6) near = true; // right beside the car
        if (d < 2.4 && S.t - c.hitT > 2) { c.hitT = S.t; hit(3, 'police', 0); S.v *= 0.75; c.v *= 0.5; car.cake.jolt(4); crash((S.x + c.x) / 2, (S.z + c.z) / 2, 6); }
      });
      // boxed in: the pull-over clock fills; get clear and it drains
      S.boxT = clamp((S.boxT || 0) + (near && !(S.pullT > 0) ? dt : -dt * 0.7), 0, 2.5);
      if (S.boxT >= 2.5) { S.boxT = 0; S.pullT = 3; S.copCalm = S.t + 12; hit(8, 'police', 0); car.cake.jolt(6); ev('pulled'); sp.cops.forEach((c) => { c.s -= 30; c.v *= 0.4; }); }
    }
    if (sp.flashers) { const on = Math.floor(S.t * 3) % 2; sp.flashers.forEach((l, i) => { l.intensity = (on + i) % 2 ? 14 : 0; }); }
  }

  // ------------------------------------------------------------ how it looks: the car, the cake, smoke and skids
  function pose(dt, c, nitroOn) {
    const g = car.g; g.position.set(S.x, S.y + 0.02, S.z);
    const slip = clamp(S.yawRate * Math.abs(S.v) * 0.022, -0.42, 0.42);
    g.rotation.set(0, S.h + slip, 0);
    let pitch = clamp(-(S.v - prevV) / Math.max(dt, 1e-4) * 0.0018, -0.06, 0.06);
    if (st.hfn) { const ahead = st.hfn(S.x + Math.sin(S.h) * 1.4, S.z + Math.cos(S.h) * 1.4); const behind = st.hfn(S.x - Math.sin(S.h) * 1.4, S.z - Math.cos(S.h) * 1.4); pitch += -Math.atan2(ahead - behind, 2.8); }
    if (key === 'jump' && !S.air) { const R = sp.ramp; if (S.s > R.s - 10 && S.s <= R.s) pitch -= 0.235; }
    if (S.air) pitch = clamp(-S.vy * 0.025, -0.4, 0.3);
    car.body.rotation.x = pitch; car.body.rotation.z = clamp(-S.yawRate * S.v * 0.0035, -0.08, 0.08) + (S.air ? S.roll : 0);
    for (const [nm, w] of Object.entries(car.wheels)) { w.rotation.x += S.v * dt / 0.36; if (/front/.test(nm)) w.rotation.y = S.steerS * 0.45; }
    car.cake.g.rotation.x = car.body.rotation.x; car.cake.g.rotation.z = car.body.rotation.z;
    // the cake feels the car's acceleration
    const pos = new THREE.Vector3(S.x, 0, S.z);
    if (dt > 0) { const vel = pos.clone().sub(prevPos).divideScalar(dt); const ac = vel.clone().sub(prevVel).divideScalar(dt); prevVel.copy(vel); const yaw = S.h; const ax = ac.x * Math.cos(yaw) - ac.z * Math.sin(yaw); const az = ac.x * Math.sin(yaw) + ac.z * Math.cos(yaw); car.cake.step(clamp(ax, -60, 60), clamp(az, -60, 60), dt); }
    prevPos.copy(pos);
    const night = key === 'night'; const on = night; // at night the headlights are simply on
    car.lights.forEach((l) => { l.intensity = on ? 120 : 0; }); car.lens.emissiveIntensity = on ? 3 : night ? 0.1 : 0.4; car.brakeM.emissiveIntensity = c.brake ? 3 : 0.4;
    // smoke and skid marks while sliding
    if (Math.abs(S.yawRate * S.v) > 17 && Math.abs(S.v) > 9 && !S.air) { for (const sx of [-0.55, 0.55]) { const wp = new THREE.Vector3(sx, 0, -1.05).applyAxisAngle(UP, S.h + slip).add(pos); world.skid(wp.x, S.y, wp.z, S.h + slip); if (Math.random() < 0.6) world.emit({ p: wp.clone().setY(S.y + 0.25), v: new THREE.Vector3((Math.random() - 0.5) * 2, 0.8 + Math.random(), (Math.random() - 0.5) * 2), life: 1.2, s0: 0.5, s1: 2.4, color: key === 'dunes' ? 0xEACB92 : 0xF3ECE2, alpha: 0.5, drag: 0.8 }); } if (S.t - (S.screechT || 0) > 1.4) { S.screechT = S.t; ev('screech'); } }
    if (key === 'dunes' && Math.abs(S.v) > 6 && Math.random() < 0.5) { const wp = new THREE.Vector3((Math.random() - 0.5), 0.2, -1.6).applyAxisAngle(UP, S.h).add(pos); wp.y += S.y; world.emit({ p: wp, v: new THREE.Vector3(0, 0.7, 0), life: 1.1, s0: 0.5, s1: 2, color: 0xEAD0A0, alpha: 0.45 }); }
    if (nitroOn) for (let i = 0; i < 3; i++) { const ex = new THREE.Vector3(0.35, 0.38, -1.85).applyAxisAngle(UP, S.h).add(pos); ex.y += S.y; world.emit({ p: ex, v: fwd().multiplyScalar(-6 - Math.random() * 4).add(new THREE.Vector3((Math.random() - 0.5), Math.random() * 0.5, (Math.random() - 0.5))), life: 0.28, s0: 0.6, s1: 0.1, color: Math.random() < 0.5 ? 0x6FD6FF : 0xFF8A3D, add: true }); }
    S.crash *= Math.pow(0.02, dt);
  }

  // ------------------------------------------------------------ the camera
  const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false, fov: 40 };
  function camera(dt, intro = 0) {
    const a = tr.at(S.s); const f = new THREE.Vector3(Math.sin(a.head), 0, Math.cos(a.head)); const r = a.r;
    const carPos = new THREE.Vector3(S.x, S.y, S.z);
    const hf = new THREE.Vector3(Math.sin(S.h), 0, Math.cos(S.h)); const dir = f.clone().lerp(hf, 0.4).normalize();
    let want = carPos.clone().addScaledVector(dir, -8.8).addScaledVector(r, 1.1).add(new THREE.Vector3(0, key === 'night' ? 4.2 : 4.9, 0));
    let look = carPos.clone().addScaledVector(dir, 5).add(new THREE.Vector3(0, 0.9, 0)); let fov = 40; let speed = 3.2;
    // parking and the pit: a high, steady view so you can judge the gap
    const near = key === 'park' ? Math.abs(S.s - sp.slot.s) < 30 : key === 'pit' ? Math.abs(S.s - sp.pit.s) < 34 : false;
    if (near || S.pit) { const tgt = key === 'park' ? tr.at(sp.slot.s) : tr.at(sp.pit.s); const tp = tgt.p.clone().addScaledVector(tgt.r, key === 'park' ? sp.slot.lat : LANE); want = tp.clone().lerp(carPos, 0.5).addScaledVector(tgt.r, -7).addScaledVector(tgt.t, -6).add(new THREE.Vector3(0, 15, 0)); look = tp.clone().lerp(carPos, 0.5); speed = 2.2; fov = 42; }
    if (key === 'pit' && sp.pit.roof) for (const m of sp.pit.roof) m.visible = !(near || S.pit); // lift the roof off for the view from above
    if (S.air || S.splashT) { want = carPos.clone().addScaledVector(r, 12).addScaledVector(hf, -2).add(new THREE.Vector3(0, 3.5, 0)); look = carPos.clone(); speed = 4; fov = 46; }
    if (S.nitroT > 0) { fov = 50; want.addScaledVector(dir, -1.5); }
    if (intro > 0) { const k = ease(1 - intro); const crane = carPos.clone().addScaledVector(dir, -24).addScaledVector(r, 8).add(new THREE.Vector3(0, 20, 0)); want = crane.lerp(want, k); look = carPos.clone().add(new THREE.Vector3(0, 0.6, 0)).lerp(look, k); speed = 30; }
    if (!cam.init) { cam.pos.copy(want); cam.look.copy(look); cam.init = true; }
    const k = 1 - Math.exp(-dt * speed); cam.pos.lerp(want, k); cam.look.lerp(look, Math.min(1, k * 1.6));
    const shake = S.crash * 0.7; const C = world.camera;
    C.position.copy(cam.pos).add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake));
    if (st.hfn) C.position.y = Math.max(C.position.y, st.hfn(C.position.x, C.position.z) + 1.5);
    C.lookAt(cam.look); cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-dt * 4)); C.fov = cam.fov; C.updateProjectionMatrix();
    world.sun.position.copy(carPos).add(new THREE.Vector3(34, 46, 20)); world.sun.target.position.copy(carPos);
  }

  pose(0, {}, false);
  return { S, step, camera, auto, get progress() { return st.finishS ? clamp(S.s / st.finishS, 0, 1) : clamp(S.s / tr.L, 0, 1); } };
}
