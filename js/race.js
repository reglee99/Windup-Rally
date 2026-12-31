/* Race simulation: karts, rivals, items. No DOM in here except through the `on` callbacks */
const BASE = 39, LAPS = 3;
const CLASSES = [{ name: 'Breezy', m: .84, ai: .9 }, { name: 'Brisk', m: 1, ai: .965 }, { name: 'Blustery', m: 1.17, ai: 1.0 }];
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
const ITEMS = {
  twist: { name: 'Key Twist', tip: 'A burst of speed' }, twist3: { name: 'Triple Twist', tip: 'Three bursts of speed' },
  marble: { name: 'Marble', tip: 'Rolls straight ahead and bounces off the rails' }, plane: { name: 'Paper Dart', tip: 'Chases the racer in front of you' },
  jam: { name: 'Jam Splat', tip: 'Drop it behind you' }, bubble: { name: 'Soap Bubble', tip: 'Blocks one hit' },
  magnet: { name: 'Magnet', tip: 'Pulls you towards the racer ahead' }, clock: { name: 'Snooze Clock', tip: 'Slows everyone ahead of you' }
};
// chance of each item for the front, middle and back of the pack
const ODDS = { twist: [2, 4, 4], twist3: [0, 1, 4], marble: [3, 3, 1], plane: [0, 3, 3], jam: [5, 2, 0], bubble: [4, 2, 1], magnet: [0, 2, 3], clock: [0, 0, 2] };
const ICE_GRIP = 1.5, idle = () => ({ steer: 0, gas: false, brake: false, drift: false, item: false, back: false });

class Race {
  constructor(track, entries, cls, opt = {}) {   // entries: [{d, b, human: index|-1}]
    Object.assign(this, { track, cls, opt, t: 0, state: 'grid', clock: 0, count: 3.6, done: 0, shots: [], jams: [], fx: [], on: () => { } });
    this.R = Math.random; this.laps = opt.laps || LAPS;
    this.karts = entries.map((e, i) => {
      const st = statsOf(e.d, e.b), a = track.at(-9 - i * 4.6, i % 2 ? 3.6 : -3.6);
      return { id: i, d: e.d, b: e.b, human: e.human, st, x: a.x, y: a.y, z: a.z, yaw: a.yaw, mv: a.yaw, v: 0, vy: 0, px: 0, pz: 0, steer: 0, i: -1, s: track.wrap(-9 - i * 4.6), off: 0, lap: -1, air: false, airT: 0, trick: false, drift: 0, charge: 0, tier: 0, boost: 0, spin: 0, slow: 0, inv: 0, item: null, uses: 0, roll: 0, bubble: 0, magnet: 0, cogs: 0, draft: 0, time: 0, lapT: 0, laps: [], best: 0, fin: 0, rank: i + 1, inp: idle(), prev: idle(), held: 0, lane: ((i * 37) % 7 - 3) * 1.2, laneT: 0, itemT: 0, skill: 1 - i * .008, stuck: 0, wrong: 0, last: 0 };
    });
    const T = track.def;
    this.boxes = opt.tt ? [] : T.boxes.flatMap(f => [-6, -3, 0, 3, 6].map(d => ({ s: f * track.len, d, ...track.at(f * track.len, d, 1.3), gone: 0 })));
    this.cogs = T.cogs.flatMap(([f, d]) => [0, 1, 2, 3].map(i => ({ ...track.at(f * track.len + i * 5, d, .9), gone: 0 })));
    this.movers = T.movers.map(([f], i) => ({ s: f * track.len, ph: i * 2.1, d: 0, x: 0, y: 0, z: 0, yaw: 0, r: 1.5 }));
  }
  prog(k) { return k.lap * this.track.len + k.s; }
  emit(n, k, x) { this.on(n, k, x); }
  start(k) { k.boost = Math.max(k.boost, 1); this.emit('boost', k); }

  step(dt) {
    const T = this.track; this.t += dt;
    if (this.state === 'grid') {
      const b = Math.ceil(this.count); this.count -= dt; const a = Math.ceil(this.count);
      if (a !== b && a > 0 && a < 4) this.emit('count', null, a);
      for (const k of this.karts) if (k.human >= 0) k.held = k.inp.gas ? k.held + dt : 0;
      if (this.count <= 0) {
        this.state = 'run'; this.emit('go');
        for (const k of this.karts) { if (k.human < 0) k.boost = this.R() * .7; else if (k.held > .15 && k.held < 1.05) this.start(k); else if (k.held > 1.9) { k.slow = 1; this.emit('msg', k, 'Overwound!'); } }
      } else { this.place(0); return; }
    }
    this.clock += dt;
    for (const m of this.movers) { m.d = Math.sin(this.t * .75 + m.ph) * (T.half - 1); Object.assign(m, T.at(m.s, m.d, m.r)); m.roll = -m.d / m.r; }
    for (const k of this.karts) { if (k.human < 0 || k.fin || k.auto) this.think(k, dt); this.move(k, dt); k.prev = { ...k.inp }; }
    this.bump(); this.things(dt); this.place(dt);
  }

  place() {
    const o = [...this.karts].sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : this.prog(b) - this.prog(a));
    o.forEach((k, i) => k.rank = i + 1); this.order = o;
  }

  move(k, dt) {
    const T = this.track, I = k.inp, st = k.st; let g = T.locate(k.x, k.z, k.i); k.i = g.i;
    const off = Math.abs(g.d) > T.half + .6, ice = !k.air && T.ice.some(p => { const a = T.ahead(p.s, g.s); return a > 0 && a < p.l; }) && !off;
    for (const f of ['boost', 'slow', 'inv', 'bubble', 'magnet']) k[f] = Math.max(0, k[f] - dt);
    k.offroad = off && !k.air; k.onIce = ice;
    let max = BASE * this.cls.m * (1 + (st.top - 3) * .014) * (1 + k.cogs * .005);
    if (k.human < 0) max *= this.cls.ai * k.skill * this.rubber(k);
    if (k.fin) max *= .75;
    if (k.boost > 0) max *= 1.32; else if (off) max *= .5;
    if (k.magnet > 0) max *= 1.2; if (k.slow > 0) max *= .62;
    if (k.spin > 0) {
      k.spin -= dt; k.v *= Math.exp(-2.6 * dt); k.drift = 0; k.charge = 0; k.tier = 0;
    } else {
      if (I.brake) { k.v -= (k.v > 0 ? 48 : 16) * dt; k.v = Math.max(k.v, -11); }
      else if (I.gas) { if (k.v < max) k.v = Math.min(max, k.v + (4 + (17 + st.acc * 2.6) * (1 - Math.max(0, k.v) / max) + (k.boost > 0 ? 34 : 0)) * dt); }
      else k.v *= Math.exp(-.7 * dt);
      if (k.v > max) k.v -= (k.v - max) * (off ? 3.4 : 1.8) * dt;
    }
    k.steer += (I.steer - k.steer) * Math.min(1, dt * 10);
    const press = I.drift && !k.prev.drift;
    if (press && !k.spin && k.spin <= 0) {
      if (k.air) { if (k.airT > .06 && !k.trick) { k.trick = true; k.trickT = 0; this.emit('hop', k); } }
      else { k.vy = 4; k.y += .05; k.air = true; k.airT = 0; k.hop = true; this.emit('hop', k); }
    }
    if (!I.drift && k.drift) { if (k.tier) { k.boost = Math.max(k.boost, [0, .65, 1.2, 1.9][k.tier]); this.emit('boost', k); } k.drift = 0; k.charge = 0; k.tier = 0; }
    if (I.drift && !k.drift && !k.air && Math.abs(k.steer) > .25 && k.v > 15 && !off && k.spin <= 0) { k.drift = Math.sign(k.steer); k.charge = 0; k.tier = 0; }
    if (k.drift) {
      if (k.v < 12 || (off && k.boost <= 0)) { k.drift = 0; k.charge = 0; k.tier = 0; }
      else { const into = k.steer * k.drift; k.charge += dt * (1 + .45 * into); const n = k.charge > 3 ? 3 : k.charge > 1.75 ? 2 : k.charge > .8 ? 1 : 0; if (n > k.tier) { k.tier = n; this.emit('tier', k, n); } }
    }
    const sf = clamp(Math.abs(k.v) / 13, 0, 1) * Math.sign(k.v || 1), hand = 1 + (st.turn - 3) * .055;
    let rate = k.drift ? k.drift * (1.12 + .8 * k.steer * k.drift) : k.steer * 1.55 * (1 - .22 * clamp(k.v / BASE, 0, 1.3));
    if (k.air) rate *= .35; if (k.spin > 0) rate = 0;
    k.yaw -= rate * hand * sf * dt;
    const grip = k.air ? .5 : ice ? ICE_GRIP : k.drift ? 3.6 : 11;
    k.mv += angDiff(k.yaw - k.mv) * Math.min(1, grip * dt);
    if (k.magnet > 0 && k.spin <= 0) { const q = this.order && this.order[k.rank - 2]; if (q && !q.fin) { const gap = this.prog(q) - this.prog(k); if (gap < 4) k.magnet = 0; else if (gap < 60) k.mv += clamp(angDiff(Math.atan2(q.x - k.x, q.z - k.z) - k.mv), -1, 1) * .9 * dt; } }
    k.x += (Math.sin(k.mv) * k.v + k.px) * dt; k.z += (Math.cos(k.mv) * k.v + k.pz) * dt; k.px *= Math.exp(-5 * dt); k.pz *= Math.exp(-5 * dt);

    // rails
    g = T.locate(k.x, k.z, k.i); k.i = g.i; const lim = T.edge - 1.15;
    if (Math.abs(g.d) > lim) {
      const q = Math.sign(g.d), ov = Math.abs(g.d) - lim; k.x -= g.rx * q * ov; k.z -= g.rz * q * ov;
      const into = (Math.sin(k.mv) * g.rx + Math.cos(k.mv) * g.rz) * q;
      if (into > 0 && k.v > 0) { if (into * k.v > 9) { this.emit('bump', k); k.drift = 0; k.charge = 0; k.tier = 0; } k.v *= 1 - Math.min(.5, into * .55); const along = Math.cos(k.mv - g.yaw) >= 0 ? g.yaw : g.yaw + Math.PI; k.mv = along + angDiff(k.mv - along) * -.25; k.yaw += angDiff(k.mv - k.yaw) * .35; k.px -= g.rx * q * 4; k.pz -= g.rz * q * 4; }
      g.d = q * lim;
    }
    // height
    const gy = g.y + T.rampAt(g.s, g.d); k.ground = gy;
    if (k.air) {
      k.vy -= 27 * dt; k.y += k.vy * dt; k.airT += dt;
      if (k.y <= gy) { k.y = gy; k.air = false; if (k.airT > .35) this.emit('land', k); if (k.trick) { k.boost = Math.max(k.boost, .9); this.emit('boost', k); } k.trick = false; k.hop = false; k.vy = 0; }
    } else {
      const vy = (gy - k.y) / dt;
      if (gy < k.y - .9 && k.v > 8) { k.air = true; k.airT = 0; k.vy = clamp(k.lastVy || 0, 0, 11) + 2; k.y += k.vy * dt; this.emit('jump', k); } else { k.y = gy; k.lastVy = vy; }
    }
    // laps
    const ds = g.s - k.s; k.s = g.s; k.off = g.d; k.time += k.fin ? 0 : dt; k.lapT += dt;
    if (ds < -T.len / 2) { k.lap++; if (k.lap > (k.top || 0)) { k.top = k.lap; k.laps.push(k.lapT); this.emit('lap', k, k.lap); if (k.lap >= this.laps && !k.fin) { k.fin = this.clock; this.done++; this.emit('finish', k); } k.lapT = 0; } if (k.lap === 0 && !k.crossed) { k.crossed = true; k.lapT = 0; } }
    else if (ds > T.len / 2) k.lap--;
    k.wrong = Math.cos(k.mv - g.yaw) * k.v < -4 ? k.wrong + dt : 0;
    // pads
    if (!k.air) for (const p of T.pads) { const a = T.ahead(p.s, g.s); if (a > 0 && a < p.l && Math.abs(g.d - p.d) < p.w + .6 && k.boost < .9) { k.boost = 1.1; this.emit('boost', k); } }
    // slipstream
    let dr = false; if (k.v > 25 && k.boost <= 0) for (const o of this.karts) if (o !== k) { const dx = o.x - k.x, dz = o.z - k.z, f = dx * Math.sin(k.mv) + dz * Math.cos(k.mv); if (f > 2.5 && f < 13 && Math.abs(dx * Math.cos(k.mv) - dz * Math.sin(k.mv)) < 1.4) dr = true; }
    k.draft = dr ? k.draft + dt : Math.max(0, k.draft - dt * 2); if (k.draft > 1.3) { k.draft = 0; k.boost = .8; this.emit('boost', k); }
    // items
    if (k.roll > 0) { k.roll -= dt; if (k.roll <= 0) { k.item = this.draw(k); k.uses = k.item === 'twist3' ? 3 : 1; k.itemT = 1 + this.R() * 5; this.emit('got', k); } }
    if (I.item && !k.prev.item && k.item && k.spin <= 0 && !k.fin) this.use(k, I.back);
  }
  rubber(k) { let b = null; for (const h of this.karts) if (h.human >= 0 && !h.auto && (!b || this.prog(h) > this.prog(b))) b = h; return b ? 1 + clamp((this.prog(b) - this.prog(k)) / 160, -1, 1) * .055 : 1; }
  draw(k) {
    const n = this.karts.length, r = n < 2 ? 1 : (k.rank - 1) / (n - 1), c = r < .25 ? 0 : r < .7 ? 1 : 2; let sum = 0;
    const w = Object.keys(ITEMS).map(i => { let q = ODDS[i][c]; if (k.rank === 1 && 'plane magnet clock'.includes(i)) q = 0; sum += q; return [i, q]; });
    let x = this.R() * sum; for (const [i, q] of w) if ((x -= q) < 0) return i; return 'twist';
  }
  use(k, back) {
    const it = k.item, f = back ? -1 : 1; if (--k.uses <= 0) k.item = null;
    if (it === 'twist' || it === 'twist3') { k.boost = Math.max(k.boost, 1.25); this.emit('boost', k); }
    if (it === 'bubble') { k.bubble = 9; this.emit('bubble', k); }
    if (it === 'magnet') { k.magnet = 5; this.emit('bubble', k); }
    if (it === 'clock') { for (const o of this.karts) if (o.rank < k.rank && !o.fin) { if (o.bubble > 0) o.bubble = 0; else { o.slow = 3.2; o.drift = 0; this.emit('snoozed', o); } } this.emit('snooze', k); }
    if (it === 'jam') { const p = this.track.at(k.s - 3.2, k.off); this.jams.push({ x: p.x, y: p.y + .06, z: p.z, s: this.track.wrap(k.s - 3.2), d: k.off, own: k.id, t: 0 }); this.emit('drop', k); }
    if (it === 'marble') { this.shots.push({ kind: it, x: k.x + Math.sin(k.yaw) * 3 * f, z: k.z + Math.cos(k.yaw) * 3 * f, y: k.y + .7, a: k.yaw + (back ? Math.PI : 0), v: 62, own: k.id, t: 0, life: 7, i: k.i }); this.emit('fire', k); }
    if (it === 'plane') { const q = this.order[k.rank - 2]; this.shots.push({ kind: it, x: k.x + Math.sin(k.yaw) * 3, z: k.z + Math.cos(k.yaw) * 3, y: k.y + 1.5, a: k.yaw, v: 56 * this.cls.m, own: k.id, t: 0, life: 9, i: k.i, to: q ? q.id : -1 }); this.emit('fire', k); if (q) this.emit('target', q); }
  }
  hit(k) {
    if (k.inv > 0 || k.spin > 0) return;
    if (k.bubble > 0) { k.bubble = 0; k.inv = .8; this.emit('pop', k); return; }
    k.spin = 1.15; k.inv = 2.6; k.boost = 0; k.magnet = 0; k.cogs = Math.max(0, k.cogs - 3); this.emit('hit', k);
  }
  bump() {
    const K = this.karts;
    for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d > 2.45 || Math.abs(a.y - b.y) > 1.8) continue;
      const nx = dx / d, nz = dz / d, wa = 2 + a.st.wt, wb = 2 + b.st.wt, o = (2.45 - d), fa = wb / (wa + wb), fb = 1 - fa, p = 5 + Math.abs(a.v - b.v) * .25;
      a.x -= nx * o * fa; a.z -= nz * o * fa; b.x += nx * o * fb; b.z += nz * o * fb; a.px -= nx * p * fa; a.pz -= nz * p * fa; b.px += nx * p * fb; b.pz += nz * p * fb;
      if (this.t - a.last > .3) { a.last = this.t; this.emit('bump', a); if (b.human >= 0) this.emit('bump', b); }
    }
  }
  things(dt) {
    const T = this.track, n2 = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
    for (const b of this.boxes) { if (b.gone > 0) { b.gone -= dt; continue; } for (const k of this.karts) if (n2(b, k, 2)) { b.gone = 4; if (!k.item && k.roll <= 0) k.roll = 1.1; this.emit('box', k, b); break; } }
    for (const c of this.cogs) { if (c.gone > 0) { c.gone -= dt; continue; } for (const k of this.karts) if (n2(c, k, 1.9) && k.y - c.y < 1.5) { c.gone = 9; k.cogs = Math.min(10, k.cogs + 1); this.emit('cog', k, c); break; } }
    for (const m of this.movers) for (const k of this.karts) if (n2(m, k, 2.4) && k.y < m.y + 1) this.hit(k);
    for (const j of this.jams) { j.t += dt; for (const k of this.karts) if (n2(j, k, 1.9) && !k.air && (j.t > 1 || k.id !== j.own)) { if (k.inv <= 0) { j.dead = true; this.hit(k); } break; } }
    for (const s of this.shots) {
      s.t += dt; s.life -= dt; const g = T.locate(s.x, s.z, s.i); s.i = g.i;
      if (s.kind === 'plane') {
        const o = s.to >= 0 ? this.karts[s.to] : null, near = o && Math.hypot(o.x - s.x, o.z - s.z) < 26, q = near ? o : T.at(g.s + 11, o ? clamp(o.off, -5, 5) : 0);
        s.a += clamp(angDiff(Math.atan2(q.x - s.x, q.z - s.z) - s.a), -4.2 * dt, 4.2 * dt); s.y += (g.y + 1.4 - s.y) * dt * 8; if (Math.abs(g.d) > T.edge) s.life = 0;
      } else {
        s.y = g.y + .65; const l = T.edge - .8; if (Math.abs(g.d) > l) { const q = Math.sign(g.d); s.x -= g.rx * q * (Math.abs(g.d) - l); s.z -= g.rz * q * (Math.abs(g.d) - l); if ((Math.sin(s.a) * g.rx + Math.cos(s.a) * g.rz) * q > 0) { s.a = 2 * g.yaw - s.a; this.emit('tick', null, s); } }
      }
      s.x += Math.sin(s.a) * s.v * dt; s.z += Math.cos(s.a) * s.v * dt;
      for (const k of this.karts) if ((k.id !== s.own || s.t > .7) && n2(s, k, 1.9) && Math.abs(s.y - k.y) < 2.6) { this.hit(k); s.life = 0; break; }
      for (const j of this.jams) if (!j.dead && n2(s, j, 1.6)) { j.dead = true; s.life = 0; }
    }
    this.jams = this.jams.filter(j => !j.dead && j.t < 60); this.shots = this.shots.filter(s => s.life > 0);
  }

  /* rival driving: aim at a point ahead, lean into bends, dodge trouble, drift the long corners */
  think(k, dt) {
    const T = this.track, I = k.inp = idle(), look = 8 + k.v * .34, s = k.s, c1 = T.curv(s + look), c2 = T.curv(s + look + 14);
    if ((k.laneT -= dt) < 0) { k.laneT = 2 + this.R() * 3; k.lane = (this.R() - .5) * 2 * (T.half - 3); }
    let d = clamp(k.lane * .6 + (c1 + c2) * 75, -T.half + 1.8, T.half - 1.8);
    if (!k.item && k.roll <= 0) for (const b of this.boxes) if (b.gone <= 0) { const a = T.ahead(s, b.s); if (a > 4 && a < 38 && Math.abs(b.d - k.off) < 4) { d = b.d; break; } }
    const dodge = (a, q, r) => { if (a > 0 && a < 26 && Math.abs(q - d) < r) d = q + (q > 0 ? -r : r); };
    for (const m of this.movers) dodge(T.ahead(s, m.s), T.half * Math.sin((this.t + T.ahead(s, m.s) / 38) * .75 + m.ph) * .85, 3.4);
    for (const j of this.jams) dodge(T.ahead(s, j.s), j.d, 2.6);
    const p = T.at(s + look, clamp(d, -T.half + 1.2, T.half - 1.2)), e = -angDiff(Math.atan2(p.x - k.x, p.z - k.z) - k.mv);
    I.steer = clamp(e * 3, -1, 1); I.gas = true;
    const cur = Math.abs(c1), cap = cur > .001 ? 1.62 / cur : 99; if (k.v > cap + 4 && !k.drift) { I.gas = false; if (k.v > cap + 10) I.brake = true; }
    if (k.drift) { I.drift = k.drift * e > -.12 && (cur > .009 || k.charge < .85); I.steer = clamp(k.drift * -.35 + e * 4, -1, 1); }
    else if (cur > .019 && Math.abs(c2) > .012 && Math.abs(e) > .12 && k.v > 22 && !k.onIce) { I.drift = !k.prev.drift || k.air || true; I.steer = Math.sign(c1); }
    if (k.air && k.airT > .15 && !k.hop && !k.trick) I.drift = !k.prev.drift;
    if (k.item && (k.itemT -= dt) < 0) {
      const f = this.order[k.rank - 2], b = this.order[k.rank], gf = f ? this.prog(f) - this.prog(k) : 999, gb = b ? this.prog(k) - this.prog(b) : 999, it = k.item;
      const ok = it === 'marble' ? gf < 30 && cur < .01 && Math.abs(f.off - k.off) < 3 : it === 'jam' ? gb < 25 : it.startsWith('twist') ? cur < .01 : it === 'plane' ? gf < 130 : it === 'magnet' ? gf > 12 : true;
      if (ok || k.itemT < -9) { I.item = !k.prev.item; k.itemT = I.item ? .8 : 0; }
    }
    // wedged against something: reverse out
    k.stuck = k.v < 4 && k.spin <= 0 && this.state === 'run' ? k.stuck + dt : k.rev > 0 ? k.stuck : 0;
    if (k.stuck > 1.2) { k.rev = .8; k.stuck = 0; } if (k.rev > 0) { k.rev -= dt; I.gas = false; I.brake = true; I.steer = -I.steer; }
  }
}
