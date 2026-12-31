/* Rendering, input, HUD, menus */
{
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('windup-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('windup-' + k, JSON.stringify(v)); } catch { } } };
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`, ORD = ['', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th'];
const cfg = Object.assign({ players: 1, speed: 1, d: [0, 6], b: [0, 0], sound: true, music: true }, store.get('cfg', {}));
const save = () => store.set('cfg', cfg);

/* ---------- item pictures ---------- */
const key = (x, y, s, c = '#ffb01f') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="2" width="8" height="24" rx="2" fill="#a86f0c"/><circle cx="-10" cy="-6" r="9" fill="none" stroke="${c}" stroke-width="7"/><circle cx="10" cy="-6" r="9" fill="none" stroke="${c}" stroke-width="7"/></g>`;
const ICON = {
  twist: key(32, 26, 1.1), twist3: key(18, 38, .62) + key(46, 38, .62) + key(32, 18, .62, '#e2442f'),
  marble: '<circle cx="32" cy="32" r="22" fill="#1fa3b0"/><path d="M14 40C24 20 38 48 50 22c6 16-4 32-18 32-8 0-15-6-18-14z" fill="#ffd23f"/><circle cx="24" cy="21" r="5" fill="#fff"/>',
  plane: '<path d="M4 34 60 8 42 56 28 42z" fill="#e2442f"/><path d="M60 8 28 42v14l8-8z" fill="#8f2417"/><path d="M60 8 4 34l24 8z" fill="#ff8d7c"/>',
  jam: '<path d="M8 44c-4-10 8-10 10-18S30 8 38 16s14 2 18 12-4 12 0 18-10 12-18 8-14 6-20 2-8-4-10-12z" fill="#b81f56"/><ellipse cx="27" cy="29" rx="7" ry="4" fill="#ff8fb4"/><circle cx="42" cy="38" r="3" fill="#ff8fb4"/>',
  bubble: '<circle cx="32" cy="32" r="24" fill="#c9f3fb" stroke="#4cc2d6" stroke-width="4"/><path d="M17 30a16 16 0 0 1 12-13" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>',
  magnet: '<path d="M12 10v24a20 20 0 0 0 40 0V10H40v24a8 8 0 0 1-16 0V10z" fill="#e2442f"/><path d="M12 10h12v11H12zM40 10h12v11H40z" fill="#8fa3ad"/>',
  clock: '<circle cx="16" cy="14" r="8" fill="#e0a93b"/><circle cx="48" cy="14" r="8" fill="#e0a93b"/><circle cx="32" cy="36" r="22" fill="#6b4fb8"/><circle cx="32" cy="36" r="16" fill="#fff"/><path d="M26 29h12L26 43h12" fill="none" stroke="#0a2c31" stroke-width="4" stroke-linejoin="round"/>'
};
const icon = n => `<svg viewBox="0 0 64 64" aria-hidden="true">${ICON[n]}</svg>`;
const cogSvg = `<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="#ffd23f" fill-rule="evenodd" d="M27 4h10l2 8 7 3 7-4 7 7-4 7 3 7 1 0v0l0 0 0 0-3 7 4 7-7 7-7-4-7 3-2 8H27l-2-8-7-3-7 4-7-7 4-7-3-7 3-7-4-7 7-7 7 4 7-3zM32 23a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/></svg>`;

/* ---------- renderer ---------- */
let R3;
try { R3 = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch { $('loading').textContent = 'This game needs WebGL, which this browser has turned off.'; throw new Error('no webgl'); }
let ratio = Math.min(devicePixelRatio || 1, 1.75);
R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap; R3.toneMapping = THREE.NoToneMapping;
const size = () => { R3.setPixelRatio(ratio); R3.setSize(innerWidth, innerHeight, false); placeHuds(); };
const scene = new THREE.Scene(), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 260 });
const cams = [0, 1].map(() => ({ c: new THREE.PerspectiveCamera(66, 1, .2, 1400), yaw: 0, init: false, shake: 0 }));

/* particles */
const PN = 900, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), ps = new Float32Array(PN), pd = Array.from({ length: PN }, () => ({ l: 0 })); let pi = 0;
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); pg.setAttribute('size', new THREE.BufferAttribute(ps, 1));
const pMat = new THREE.ShaderMaterial({ uniforms: { h: { value: 600 } }, transparent: true, depthWrite: false, vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float h;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*h/max(.5,-m.z);}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c,smoothstep(.5,.3,d)*.9);}' });
const pts = new THREE.Points(pg, pMat); pts.frustumCulled = false; scene.add(pts); const tc = new THREE.Color();
const puff = (x, y, z, col, sz, life, vx = 0, vy = 0, vz = 0, grav = 0) => { const p = pd[pi], i = pi * 3; pp[i] = x; pp[i + 1] = y; pp[i + 2] = z; tc.set(col).convertLinearToSRGB(); pc[i] = tc.r; pc[i + 1] = tc.g; pc[i + 2] = tc.b; Object.assign(p, { l: life, m: life, s: sz, vx, vy, vz, g: grav }); pi = (pi + 1) % PN; };
const burst = (x, y, z, cols, n, v = 7, sz = .5) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; puff(x, y, z, cols[i % cols.length], sz * (.6 + Math.random() * .8), .5 + Math.random() * .5, Math.cos(a) * v * Math.random(), 3 + Math.random() * v, Math.sin(a) * v * Math.random(), 14); } };
const stepParts = dt => { for (let i = 0; i < PN; i++) { const p = pd[i]; if (p.l <= 0) { ps[i] = 0; continue; } p.l -= dt; p.vy -= p.g * dt; pp[i * 3] += p.vx * dt; pp[i * 3 + 1] += p.vy * dt; pp[i * 3 + 2] += p.vz * dt; ps[i] = Math.max(0, p.l / p.m) * p.s; } for (const a of ['position', 'color', 'size']) pg.attributes[a].needsUpdate = true; };

/* ---------- portraits ---------- */
const shots = {}, pr = { w: 300, h: 240 };
function portraits() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(pr.w, pr.h);
  const s = new THREE.Scene(), h = new THREE.HemisphereLight('#ffffff', '#6fb5b8', 2.2), l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(3, 6, 5); s.add(h, l);
  const c = new THREE.PerspectiveCamera(30, pr.w / pr.h, .1, 50); c.position.set(3.7, 3, 7); c.lookAt(0, 1.25, 0);
  DRIVERS.forEach((D, d) => BODIES.forEach((_, b) => { const k = buildKart(d, b); s.add(k.g); r.render(s, c); shots[d + '-' + b] = r.domElement.toDataURL('image/png'); s.remove(k.g); k.g.traverse(o => { if (o.geometry && o.geometry !== wheelGeo.g && o.geometry !== keyGeo.g) o.geometry.dispose(); }); }));
  r.dispose(); r.forceContextLoss();
}

/* ---------- race set-up ---------- */
let track, race, G = null, props = [], mode = 'attract', paused = false, cup = null, humans = [], ghost = null, rec = null, endT = 0, now = 0;
const boxGeo = merge([[B(1.7, 1.7, 1.7), '#ff6b8a', 0, 0, 0], [B(1.76, 1.76, .4), '#ffd23f', 0, 0, 0], [B(.4, 1.76, 1.76), '#ffd23f', 0, 0, 0], [T(.3, .1, 12), '#ffd23f', .3, 1.05, 0], [T(.3, .1, 12), '#ffd23f', -.3, 1.05, 0]]);
const cogGeo = merge([[C(.55, .55, .22, 14), '#ffcf3f', 0, 0, 0, Math.PI / 2], [C(.22, .22, .26, 10), '#a86f0c', 0, 0, 0, Math.PI / 2], ...Array.from({ length: 8 }, (_, i) => [B(.2, .26, .22), '#ffcf3f', Math.sin(i / 8 * TAU) * .64, Math.cos(i / 8 * TAU) * .64, 0, 0, 0, -i / 8 * TAU])]);
const marbleGeo = merge([[S(.65, 18), '#1fa3b0'], [T(.5, .18, 18), '#ffd23f', 0, 0, .05, .5, .4]]);
const planeGeo = (() => { const g = new THREE.BufferGeometry(), v = [[0, .1, 1.3], [-.95, .3, -.9], [-.1, .1, -.7], [0, .1, 1.3], [.1, .1, -.7], [.95, .3, -.9], [0, .1, 1.3], [-.1, .1, -.7], [0, -.45, -.75], [0, .1, 1.3], [0, -.45, -.75], [.1, .1, -.7]].flat(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
const planeMat = new THREE.MeshLambertMaterial({ color: '#ff7a66', side: THREE.DoubleSide, emissive: '#7a1a10' });
const jamGeo = merge([[S(1, 16), '#b81f56', 0, 0, 0, 0, 0, 0, 1.6, .14, 1.4], ...[[1.4, .6], [-1.3, .8], [.5, -1.4], [-1, -1]].map(q => [S(.5, 10), '#b81f56', q[0], 0, q[1], 0, 0, 0, 1, .2, 1]), [S(.3, 8), '#ff8fb4', -.5, .12, .4, 0, 0, 0, 1.2, .3, .7]]);
const MOVER = { coast: merge(Array.from({ length: 6 }, (_, i) => [new THREE.SphereGeometry(1.5, 4, 14, i / 6 * TAU, TAU / 6), ['#ffffff', '#e2442f', '#ffffff', '#1fa3b0', '#ffffff', '#ffd23f'][i], 0, 0, 0, Math.PI / 2])), canyon: merge([[C(1.25, 1.25, .8, 20), '#c9922e', 0, 0, 0, Math.PI / 2], [C(.5, .5, 1, 12), '#5a3a22', 0, 0, 0, Math.PI / 2], ...Array.from({ length: 10 }, (_, i) => [B(.4, .5, .8), '#c9922e', Math.sin(i / 10 * TAU) * 1.4, Math.cos(i / 10 * TAU) * 1.4, 0, 0, 0, -i / 10 * TAU])]), snow: merge([[new THREE.IcosahedronGeometry(1.55, 1), '#ffffff'], [S(.3, 8), '#b9cfe8', 1.2, .8, .3], [S(.35, 8), '#b9cfe8', -.9, -1, .5]]), market: merge([[C(1.45, 1.45, 1.1, 20), '#ff4f7b', 0, 0, 0, Math.PI / 2], [C(1.2, 1.2, 1.2, 20), '#fff0d2', 0, 0, 0, Math.PI / 2], [B(1.7, .3, 1.25), '#ff9a2e', 0, 0, 0], [B(.3, 1.7, 1.25), '#ff9a2e', 0, 0, 0]]) };

function clearRace() { if (track) track.dispose(scene); if (G) scene.remove(G); track = G = null; }
function setup(ti, entries, m, opt = {}) {
  clearRace(); const D = TRACKS[ti]; mode = m;
  track = new Track(D); track.build(scene); track.ti = ti;
  scene.fog = new THREE.Fog(D.fog, ...D.fogR); hemi.color.set(D.amb[0]); hemi.groundColor.set(D.amb[1]); hemi.intensity = D.amb[2] * 1.12; sun.color.set(D.sun); sun.intensity = D.sunI * 1.02;
  race = new Race(track, entries, CLASSES[cfg.speed], { tt: opt.tt }); race.on = event;
  G = new THREE.Group(); scene.add(G);
  race.karts.forEach(k => { k.m = buildKart(k.d, k.b); G.add(k.m.g); k.vis = { roll: 0, flip: 0, spin: 0, y: k.y, tilt: 0 }; });
  humans = race.karts.filter(k => k.human >= 0).sort((a, b) => a.human - b.human);
  const add = (geo, mat, o) => { const q = new THREE.Mesh(geo, mat); q.castShadow = true; q.position.set(o.x, o.y, o.z); G.add(q); o.m = q; };
  race.boxes.forEach(b => add(boxGeo, matGloss, b)); race.cogs.forEach(c => add(cogGeo, matGloss, c)); race.movers.forEach(q => add(MOVER[D.id], matMatte, q));
  cams.forEach(c => { c.init = false; c.shake = 0; }); endT = 0; now = 0; ghost = rec = null;
  if (opt.tt) {
    rec = []; const g = store.get('ghost-' + D.id + '-' + cfg.speed, null);
    if (g) { ghost = { ...g, m: buildKart(g.d, g.b) }; const gm = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .35 }); ghost.m.g.traverse(o => { if (o.isMesh && o !== ghost.m.bubble) { o.material = gm; o.castShadow = false; } }); G.add(ghost.m.g); }
  }
  buildHuds(); drawMapBase(); R3.compile(scene, cams[0].c); acc = 0;
}
const rivals = used => { const l = DRIVERS.map((_, i) => i).filter(i => !used.includes(i)); for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
function attract() { cfgMenu(); setup(Math.random() * 4 | 0, rivals([]).map((d, i) => ({ d, b: i % 3, human: -1 })), 'attract'); race.count = .1; Sound.song(null); }
let last = null;
function startRace(ti) {
  const tt = cfg.mode === 'tt', n = tt ? 1 : cfg.players, me = Array.from({ length: n }, (_, i) => ({ d: cfg.d[i], b: cfg.b[i], human: i }));
  let e; if (tt) e = me; else if (cup) { cup.field = cup.field || [...rivals(me.map(x => x.d)).map(d => ({ d, b: Math.random() * 3 | 0, human: -1 })), ...me]; e = cup.round ? [...cup.field].sort((a, b) => (cup.pts[b.d] || 0) - (cup.pts[a.d] || 0)).reverse() : cup.field; } else e = [...rivals(me.map(x => x.d)).map(d => ({ d, b: Math.random() * 3 | 0, human: -1 })), ...me];
  last = ti; release(); show(null); setup(ti, e, 'race', { tt }); awake(); paused = false; race.count = 4.2; $('map').hidden = $('b-pause').hidden = false; $('touch').hidden = !(touchy && n === 1); document.body.classList.toggle('touch', touchy && n === 1);
  Sound.song(TRACKS[ti].song); humans.forEach(k => say(k, TRACKS[ti].name, 1.4)); size(); window.focus();
}

/* ---------- events from the race ---------- */
function event(n, k, x) {
  if (mode !== 'race') { if (n === 'box') burst(x.x, x.y, x.z, ['#ff6b8a', '#ffd23f'], 8); return; }
  const me = k && k.human >= 0, near = k && humans.some(h => Math.hypot(h.x - k.x, h.z - k.z) < 40), cam = me && cams[k.human];
  if (n === 'count') { humans.forEach(h => say(h, x, .9, true)); Sound.play('count'); }
  if (n === 'go') { humans.forEach(h => say(h, 'Go!', .9, true)); Sound.play('go'); }
  if (n === 'box') burst(x.x, x.y, x.z, ['#ff6b8a', '#ffd23f', '#ffffff'], 16);
  if (n === 'cog' && me) burst(x.x, x.y, x.z, ['#ffd23f'], 5, 4, .3);
  if (n === 'hit' && near) { burst(k.x, k.y + 1, k.z, ['#ffffff', '#ffd23f', '#e2442f'], 22, 9); Sound.play('hit'); }
  if (n === 'pop' && near) { burst(k.x, k.y + 1.4, k.z, ['#c9f3fb', '#ffffff'], 18, 8, .35); Sound.play('pop'); }
  if (n === 'land' && near) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; puff(k.x, k.y + .2, k.z, '#efe6da', .9, .45, Math.cos(a) * 5, 1, Math.sin(a) * 5); }
  if (cam && !calm) cam.shake = Math.max(cam.shake, { hit: 1, bump: .35, land: .3 }[n] || 0);
  if (me) buzz({ hit: 120, bump: 25, tier: 12, box: 15 }[n] || 0);
  if (n === 'finish') {
    if (me) { const w = k.rank === 1 || race.opt.tt; say(k, race.opt.tt ? 'Finished!' : `${k.rank}${ORD[k.rank]} place!`, 4); Sound.play(w ? 'win' : k.rank < 4 ? 'lap' : 'lose'); burst(k.x, k.y + 3, k.z, ['#ffd23f', '#e2442f', '#1fa3b0', '#ffffff'], 60, 12, .5); if (rec) endTrial(k); }
    return;
  }
  if (n === 'lap' && me && x > 0 && x < race.laps) { say(k, x === race.laps - 1 ? 'Final lap!' : `Lap ${x + 1}`, 1.5); Sound.play('lap'); if (x === race.laps - 1) Sound.song(TRACKS[track.ti].song, true); }
  if (n === 'msg' && me) say(k, x, 1.2);
  if (n === 'target' && me) { say(k, 'Dart incoming!', 1.1); Sound.play('tier'); }
  if (n === 'snoozed' && me) say(k, 'Snoozed!', 1.3);
  if (n === 'snooze') Sound.play('snooze');
  if (me && ['boost', 'tier', 'hop', 'box', 'got', 'cog', 'fire', 'drop', 'bubble', 'bump', 'land'].includes(n)) Sound.play(n);
}
function endTrial(k) { const id = track.def.id + '-' + cfg.speed, b = store.get('best-' + id, null); k.record = !b || k.fin < b; k.old = b; if (k.record) { store.set('best-' + id, k.fin); store.set('ghost-' + id, { d: k.d, b: k.b, p: rec }); } rec = null; }

/* ---------- input ---------- */
const keys = {}, tb = {}; let touchy = matchMedia('(pointer:coarse)').matches;
const MAP1 = [['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight'], ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'], ['Space', 'ShiftLeft', 'ShiftRight'], ['KeyE', 'KeyX', 'Enter'], ['KeyQ', 'KeyC']];
const MAP2 = [[['KeyA'], ['KeyD'], ['KeyW'], ['KeyS'], ['Space', 'ShiftLeft'], ['KeyE'], ['KeyQ']], [['ArrowLeft'], ['ArrowRight'], ['ArrowUp'], ['ArrowDown'], ['ShiftRight', 'Period'], ['Enter', 'Slash'], ['Comma']]];
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return; const live = mode === 'race' && !paused && !openId;
  if (live) { if (/^(Arrow|Space|Slash|Enter|Shift|Quote)/.test(e.code)) e.preventDefault(); if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) return pause(true); }
  else if (openId) { if (e.code === 'Escape') { openId === 'pause' ? pause(false) : back(); return; } if (/^Arrow/.test(e.code)) { e.preventDefault(); focusMove(/Up|Left/.test(e.code) ? -1 : 1); } }
  keys[e.code] = true; Sound.ctx && Sound.ctx.state === 'suspended' && Sound.ctx.resume();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'race' && !openId) pause(true); Sound.ctx && Sound.ctx.suspend(); } else { Sound.ctx && Sound.ctx.resume(); if (mode === 'race') awake(); } });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touchy = true; Sound.init(); });
addEventListener('pointerup', () => Sound.init());   // iOS only unlocks sound when the finger lifts
for (const n of ['gesturestart', 'contextmenu']) document.addEventListener(n, e => e.preventDefault());
const buzz = ms => { if (touchy && !calm) try { navigator.vibrate && navigator.vibrate(ms); } catch { } };
for (const b of document.querySelectorAll('#touch button')) { const set = v => e => { e.preventDefault(); tb[b.dataset.t] = v; if (v) tb.tap = b.dataset.t; b.classList.toggle('on', v); }; b.onpointerdown = e => { try { b.setPointerCapture(e.pointerId); } catch { } set(true)(e); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = set(false); }
// steering: the pad jumps to wherever the left thumb lands, then follows sideways movement
const zone = $('zone'), stick = $('stick'), knob = $('knob'); let sid = null, sx0 = 0;
const steerTo = x => { const v = clamp(x / 46, -1, 1); tb.steer = Math.abs(v) < .12 ? 0 : v; knob.style.transform = `translateX(${v * 44}px)`; };
zone.onpointerdown = e => { if (sid !== null) return; e.preventDefault(); sid = e.pointerId; sx0 = e.clientX; try { zone.setPointerCapture(sid); } catch { } Object.assign(stick.style, { left: Math.max(4, e.clientX - 84) + 'px', bottom: Math.max(4, innerHeight - e.clientY - 44) + 'px' }); sx0 = Math.max(88, e.clientX); steerTo(e.clientX - sx0); };
zone.onpointermove = e => { if (e.pointerId === sid) steerTo(e.clientX - sx0); };
const lift = e => { if (e && e.pointerId !== sid) return; sid = null; steerTo(0); stick.style.left = stick.style.bottom = ''; }; zone.onpointerup = zone.onpointercancel = zone.onlostpointercapture = lift;
const release = () => { lift(); for (const b of document.querySelectorAll('#touch button')) { tb[b.dataset.t] = false; b.classList.remove('on'); } };
const pads = () => { try { return [...navigator.getGamepads()].filter(p => p && p.connected); } catch { return []; } };
function readInput() {
  const gp = pads(), n = humans.length;
  humans.forEach((k, i) => {
    const m = n > 1 ? MAP2[i] : MAP1, on = j => m[j].some(c => keys[c]), I = { steer: on(1) - on(0), gas: on(2), brake: on(3), drift: on(4), item: on(5), back: on(6) };
    const p = n > 1 && gp.length === 1 ? (i === 1 ? gp[0] : null) : gp[i];   // a lone gamepad goes to player two
    if (p) { const b = j => p.buttons[j] && (p.buttons[j].pressed || p.buttons[j].value > .3), x = p.axes[0] || 0; if (Math.abs(x) > .16) I.steer = x; if (b(14)) I.steer = -1; if (b(15)) I.steer = 1; I.gas ||= b(7) || b(0); I.brake ||= b(6) || b(1); I.drift ||= b(5); I.item ||= b(4) || b(2); I.back ||= b(3); }
    if (n === 1 && !$('touch').hidden) { I.steer = clamp(I.steer + (tb.steer || 0), -1, 1); I.drift ||= !!tb.drift; I.item ||= !!tb.item || tb.tap === 'item'; tb.tap = null; I.brake ||= !!tb.brake; if (race.state !== 'grid' || race.count < .8) I.gas = !I.brake; }
    k.inp = I;
  });
}
let padPrev = [];
function menuPad() { const p = pads()[0]; if (!p) return; const b = p.buttons.map(x => x.pressed), hit = i => b[i] && !padPrev[i]; if (openId) { if (hit(12) || hit(14)) focusMove(-1); if (hit(13) || hit(15)) focusMove(1); if (hit(0)) document.activeElement && document.activeElement.click(); if (hit(1)) openId === 'pause' ? pause(false) : back(); } else if (hit(9)) pause(true); padPrev = b; }

/* ---------- HUD ---------- */
let H = [];
function buildHuds() {
  $('huds').innerHTML = ''; H = []; if (mode !== 'race') return;
  humans.forEach(k => { const e = document.createElement('div'); e.className = 'hud' + (humans.length > 1 ? ' split' : ''); e.innerHTML = `<div class="pos"></div><div class="lap"><b></b><span></span><span></span></div><div class="slot" hidden></div><div class="cogs">${cogSvg}<span>0</span></div><div class="msg"></div><div class="warn" hidden>Wrong way</div>`; $('huds').append(e); const q = s => e.querySelector(s); H.push({ e, pos: q('.pos'), lap: q('.lap b'), time: q('.lap span'), best: q('.lap span:last-child'), slot: q('.slot'), cogs: q('.cogs span'), msg: q('.msg'), warn: q('.warn'), until: 0, c: {} }); }); placeHuds();
}
function placeHuds() { const n = H.length, side = n > 1 && innerWidth > innerHeight; H.forEach((h, i) => { h.e.classList.toggle('edge', side); h.e.classList.toggle('far', side && i === 1); }); H.forEach((h, i) => Object.assign(h.e.style, n < 2 ? { inset: 0 } : side ? { top: 0, bottom: 0, left: i * 50 + '%', right: 50 - i * 50 + '%' } : { left: 0, right: 0, top: i * 50 + '%', bottom: 50 - i * 50 + '%' })); const m = $('map').style, b = $('b-pause').style; if (n > 1) Object.assign(m, { right: 'auto', left: '50%', top: side ? 'auto' : '50%', bottom: side ? '10px' : 'auto', transform: side ? 'translateX(-50%)' : 'translate(-50%,-50%)' }), Object.assign(b, { top: '10px', right: side ? '50%' : '12px', transform: side ? 'translateX(50%)' : '' }); else m.cssText = b.cssText = ''; }
function say(k, t, sec, big) { const h = H[k.human]; if (!h) return; h.msg.textContent = t; h.msg.className = 'msg' + (big ? ' n' : ''); void h.msg.offsetWidth; h.msg.classList.add('pop'); h.until = now + sec; }
const put = (h, k, v, f) => { if (h.c[k] !== v) { h.c[k] = v; f(v); } };
function hud() {
  humans.forEach((k, i) => {
    const h = H[i]; if (!h) return; const tt = race.opt.tt;
    put(h, 'pos', tt ? '' : k.rank, v => h.pos.innerHTML = v ? `${v}<small>${ORD[v]}</small>` : '');
    put(h, 'lap', clamp(k.lap + 1, 1, race.laps), v => h.lap.textContent = `Lap ${v} of ${race.laps}`);
    h.time.textContent = fmt(k.fin || race.clock);
    if (tt) put(h, 'best', store.b ?? (store.b = store.get('best-' + track.def.id + '-' + cfg.speed, 0)), v => h.best.textContent = v ? 'Best ' + fmt(v) : 'No best yet');
    const names = Object.keys(ITEMS), it = k.roll > 0 ? names[(now * 14 | 0) % names.length] : k.item;
    put(h, 'it', it ? it + k.uses : '', () => { h.slot.hidden = !it; if (it) h.slot.innerHTML = icon(it) + (k.roll <= 0 && k.uses > 1 ? `<em>${k.uses}</em>` : ''); });
    if (i === 0) put(h, 'tb', k.roll > 0 ? '' : k.item || '', v => { $('t-item').classList.toggle('full', !!v); $('t-item').innerHTML = v ? icon(v) : 'Item'; $('t-item').setAttribute('aria-label', v ? 'Use ' + ITEMS[v].name : 'Item'); });
    put(h, 'cogs', k.cogs, v => h.cogs.textContent = v); put(h, 'wr', k.wrong > .8 && !k.fin, v => h.warn.hidden = !v);
    if (h.until && now > h.until) { h.until = 0; h.msg.textContent = ''; }
  });
}
const mc = $('map'), mx = mc.getContext('2d'); let mb, mapF;
function drawMapBase() {
  mc.width = mc.height = 340; const [a, b, c, d] = track.p.reduce((o, p) => [Math.min(o[0], p.x), Math.max(o[1], p.x), Math.min(o[2], p.z), Math.max(o[3], p.z)], [1e9, -1e9, 1e9, -1e9]), s = 290 / Math.max(b - a, d - c);
  mapF = (x, z) => [170 - (x - (a + b) / 2) * s, 170 - (z - (c + d) / 2) * s]; mb = document.createElement('canvas'); mb.width = mb.height = 340; const g = mb.getContext('2d');
  g.lineJoin = 'round'; for (const [w, col] of [[24, '#0a2c31'], [15, '#ffffff']]) { g.beginPath(); track.p.forEach(p => g.lineTo(...mapF(p.x, p.z))); g.closePath(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
  const q = track.at(0, -8), r = track.at(0, 8); g.beginPath(); g.moveTo(...mapF(q.x, q.z)); g.lineTo(...mapF(r.x, r.z)); g.lineWidth = 7; g.strokeStyle = '#e2442f'; g.stroke();
}
function drawMap() { mx.clearRect(0, 0, 340, 340); mx.drawImage(mb, 0, 0); for (const k of [...race.karts].sort((a, b) => a.human - b.human)) { const [x, y] = mapF(k.x, k.z), me = k.human >= 0; mx.beginPath(); mx.arc(x, y, me ? 15 : 10, 0, TAU); mx.fillStyle = DRIVERS[k.d].kart; mx.fill(); mx.lineWidth = me ? 6 : 3; mx.strokeStyle = me ? '#e2442f' : '#0a2c31'; mx.stroke(); } }

/* ---------- per-frame visuals ---------- */
const TIER = ['#fff', '#ffffff', '#3ff0dc', '#ff4fae'];
function visuals(dt) {
  const t = race.t;
  for (const k of race.karts) {
    const m = k.m, v = k.vis; m.g.position.set(k.x, k.y, k.z); v.roll += k.v * dt / .45;
    const slip = k.drift ? -k.drift * .3 : 0; v.slip = lerp(v.slip || 0, slip, Math.min(1, dt * 9));
    v.spin = k.spin > 0 ? (1.15 - k.spin) / 1.15 * TAU * 2 : 0; if (k.trick) v.flip = Math.min(TAU, v.flip + dt * 11); else v.flip = 0;
    m.g.rotation.set(0, k.yaw + v.slip + v.spin, 0, 'YXZ');
    const sl = k.air ? clamp(-k.vy * .03, -.3, .3) : -Math.atan(track.at(k.s).slope * Math.cos(k.yaw - track.at(k.s).yaw) + (track.rampAt(k.s, k.off) ? .22 : 0)); v.tilt = lerp(v.tilt, sl, Math.min(1, dt * 10)); m.g.rotation.x = v.tilt;
    m.inner.rotation.set(0, v.flip, (k.steer || 0) * (k.drift ? .1 : .055) * Math.min(1, k.v / 20)); m.inner.position.y = k.air ? 0 : Math.sin(t * 34 + k.id) * .018 * (k.offroad ? 3.5 : 1);
    m.drv.rotation.z = -(k.steer || 0) * .16; m.wheels.forEach(([h, w], i) => { if (i < 2) h.rotation.y = -(k.steer || 0) * .42; w.rotation.x = v.roll; });
    m.key.rotation.z += dt * (1.5 + k.v * .22 + (k.boost > 0 ? 22 : 0)); m.bubble.visible = k.bubble > 0 && (k.bubble > 2 || Math.sin(t * 20) > 0); m.g.scale.y = k.slow > 0 ? .8 : 1; m.g.visible = !(k.inv > 0 && k.spin <= 0 && Math.sin(t * 40) > .3);
    const sx = Math.sin(k.yaw), cz = Math.cos(k.yaw), back = (o, z) => [k.x - sx * z - cz * o, k.y + .25, k.z - cz * z + sx * o];
    if (k.drift && !k.air) for (const o of [-1.1, 1.1]) if (Math.random() < .8) { const p = back(o, 1.2), c = TIER[k.tier]; puff(...p, k.tier ? c : '#e9e2da', k.tier ? .3 : .42, .3, (Math.random() - .5) * 5, 1.5 + Math.random() * 3, (Math.random() - .5) * 5, k.tier ? 9 : 0); }
    if (k.boost > 0) for (const o of [-.4, .4]) puff(...back(o, 2), Math.random() < .5 ? '#ffd23f' : '#ff6b2e', .5, .25, -sx * 4, 1, -cz * 4);
    if (k.offroad && k.v > 8 && Math.random() < .5) puff(...back((Math.random() - .5) * 2, 1.3), track.def.ground, .9, .5, 0, 2.2, 0);
    if (k.magnet > 0 && Math.random() < .5) puff(...back((Math.random() - .5) * 2, -2), '#e2442f', .3, .4, 0, 2, 0);
    if (k.slow > 0 && Math.random() < .12) puff(k.x, k.y + 3, k.z, '#b9a4ff', .6, .9, .6, 2, 0);
  }
  for (const b of race.boxes) { b.m.visible = b.gone <= 0; b.m.rotation.set(.25, t * 1.6 + b.d, 0); b.m.position.y = b.y + Math.sin(t * 2.4 + b.d) * .18; }
  for (const c of race.cogs) { c.m.visible = c.gone <= 0; c.m.rotation.y = t * 3; }
  for (const q of race.movers) { q.m.position.set(q.x, q.y, q.z); q.m.rotation.set(0, q.yaw, 0); q.m.rotateZ(-q.roll); }
  const sync = (list, geo, mat, f) => list.forEach(o => { if (!o.m) { o.m = new THREE.Mesh(geo(o), mat(o)); o.m.castShadow = true; G.add(o.m); props.push(o); } f(o); });
  sync(race.shots, o => o.kind === 'plane' ? planeGeo : marbleGeo, o => o.kind === 'plane' ? planeMat : matGloss, o => { o.m.position.set(o.x, o.y, o.z); o.m.rotation.set(o.kind === 'plane' ? 0 : o.t * 20, o.a, o.kind === 'plane' ? Math.sin(o.t * 9) * .3 : 0, 'YXZ'); if (Math.random() < .5) puff(o.x, o.y, o.z, o.kind === 'plane' ? '#ffffff' : '#7be0ea', .4, .35); });
  sync(race.jams, () => jamGeo, () => matGloss, o => o.m.position.set(o.x, o.y, o.z));
  props = props.filter(o => { if (race.shots.includes(o) || race.jams.includes(o)) return true; o.m.parent && o.m.parent.remove(o.m); return false; });
  if (ghost) { const i = race.clock * 10, a = ghost.p[Math.floor(i)], b = ghost.p[Math.floor(i) + 1]; ghost.m.g.visible = !!b; if (b) { const f = i % 1; ghost.m.g.position.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)); ghost.m.g.rotation.y = a[3] + angDiff(b[3] - a[3]) * f; } }
  track.animate(t, dt); stepParts(dt);
}
function chase(C, k, dt, asp) {
  const c = C.c; let a = k.mv + angDiff(k.yaw - k.mv) * .35; const back = k.inp.back && !k.fin;
  if (!C.init) { C.yaw = a; C.y = k.y; C.init = true; C.f = 66; }
  C.yaw += angDiff(a - C.yaw) * Math.min(1, dt * 7); C.y = lerp(C.y, k.y, Math.min(1, dt * (k.air ? 5 : 12)));
  let yaw = back ? k.yaw + Math.PI : C.yaw, dist = 7.6, h = 3.5; if (k.fin) { yaw += Math.min(2.6, (race.clock - k.fin) * .9); dist = 8.5; }
  if (race.state === 'grid' && !calm) { const u = clamp((race.count - 3) / 1.2, 0, 1); yaw += u * u * 1.8; dist += u * 5; h += u * 2; }
  C.f = lerp(C.f, 66 + (calm ? 0 : (k.boost > 0 ? 13 : 0) + k.v * .08), Math.min(1, dt * 5)); C.shake *= Math.exp(-6 * dt); const s = C.shake * .3;
  c.position.set(k.x - Math.sin(yaw) * dist + (Math.random() - .5) * s, C.y + h + (Math.random() - .5) * s, k.z - Math.cos(yaw) * dist); const f = k.fin ? 0 : 5;
  c.lookAt(k.x + Math.sin(yaw) * f, C.y + 1.5, k.z + Math.cos(yaw) * f); c.fov = asp < .8 ? Math.min(84, C.f + 12) : C.f; c.aspect = asp; c.updateProjectionMatrix();
}
function tour(dt) {   // title-screen camera follows the pack
  const k = race.order ? race.order[2] : race.karts[2], C = cams[0], a = race.t * .12, c = C.c; if (!C.init) { C.p = new THREE.Vector3(k.x, k.y, k.z); C.init = true; }
  C.p.lerp(new THREE.Vector3(k.x, k.y, k.z), Math.min(1, dt * 5)); const q = k.mv + Math.PI + Math.sin(a) * 1.1; C.yaw = C.yaw + angDiff(q - C.yaw) * Math.min(1, dt * 1.5); c.position.set(C.p.x + Math.sin(C.yaw) * 11, C.p.y + 4.6, C.p.z + Math.cos(C.yaw) * 11);
  c.lookAt(C.p.x, C.p.y + 1, C.p.z); c.fov = 55; c.aspect = innerWidth / innerHeight; if (innerWidth > 700) c.setViewOffset(innerWidth, innerHeight, -innerWidth * .18, 0, innerWidth, innerHeight); else c.clearViewOffset(); c.updateProjectionMatrix();
}
function draw(dt) {
  const w = innerWidth, h = innerHeight, n = mode === 'race' ? humans.length : 1, side = w > h; R3.setScissorTest(n > 1);
  for (let i = 0; i < n; i++) {
    const C = cams[i], vw = n > 1 && side ? w / 2 : w, vh = n > 1 && !side ? h / 2 : h; if (mode === 'race') { C.c.clearViewOffset(); chase(C, humans[i], dt, vw / vh); } else tour(dt);
    const f = mode === 'race' ? humans[i] : race.order ? race.order[2] : race.karts[2], d = track.def.sunDir, L = Math.hypot(...d), fx = f.x + Math.sin(f.mv) * 22, fz = f.z + Math.cos(f.mv) * 22;
    sun.target.position.set(fx, f.y, fz); sun.position.set(fx + d[0] / L * 130, f.y + d[1] / L * 130, fz + d[2] / L * 130);
    const x = side ? i * vw : 0, y = side ? 0 : h - (i + 1) * vh; if (n > 1) R3.setScissor(x, y, vw, vh); R3.setViewport(x, n > 1 ? y : 0, vw, vh); pMat.uniforms.h.value = vh * ratio / (2 * Math.tan(C.c.fov * Math.PI / 360)); track.view(C.c, race.t); C.c.updateMatrixWorld(); R3.render(scene, C.c);
  }
}

/* ---------- main loop ---------- */
let acc = 0, prevT = 0, slowF = 0, frames = 0;
const STEP = 1 / 60;
function sim(dt) {
  if (mode === 'race') readInput(); race.step(dt); now += dt;
  if (rec && race.state === 'run' && race.clock * 10 >= rec.length) { const k = humans[0]; rec.push([+k.x.toFixed(2), +k.y.toFixed(2), +k.z.toFixed(2), +k.yaw.toFixed(3)]); }
  if (mode === 'race' && humans.every(k => k.fin)) { endT += dt; if (endT > 3.2 && !openId) results(); }
  if (mode === 'attract' && race.done > 5) attract();
}
function frame(t) {
  requestAnimationFrame(frame); if (window.__hold) return; const dt = Math.min(.1, (t - prevT) / 1000 || 0); prevT = t; menuPad();
  if (!race || paused) return; acc = Math.min(acc + dt, .1); while (acc >= STEP) { sim(STEP); acc -= STEP; }
  visuals(dt); draw(dt); if (mode === 'race') { hud(); drawMap(); audioTick(); }
  // drop resolution, then shadows, if this device can't keep up
  frames++; slowF = slowF * .97 + dt * .03; if (frames > 150 && slowF > .024) { frames = 0; if (ratio > 1) { ratio = Math.max(.8, ratio - .35); size(); } else if (sun.castShadow) sun.castShadow = false; else if (ratio > .7) { ratio = .65; size(); } }
}
function audioTick() { let sk = 0; humans.forEach((k, i) => { Sound.engine(i, Math.abs(k.v), k.boost > 0 ? 1 : 0, !paused && !k.fin); if (k.drift && !k.air) sk = 1; }); Sound.skidding(sk); }
const hush = () => { Sound.engine(0, 0, 0, false); Sound.engine(1, 0, 0, false); Sound.skidding(0); };

/* ---------- menus ---------- */
let openId = 'title', who = 0;
function show(id) { openId = id; for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; if (id) { const s = $(id), f = s.querySelector('[aria-pressed=true].card') || s.querySelector('.btn:not([data-back]),.tcard,button'); f && f.focus({ preventScroll: true }); } else document.activeElement && document.activeElement.blur(); }
function focusMove(d) { const l = [...$(openId).querySelectorAll('button')].filter(b => b.offsetParent), i = l.indexOf(document.activeElement); l[(i + d + l.length) % l.length].focus(); }
function back() { if (openId === 'pick' && who) { who = 0; pickScreen(); } else if (openId === 'tracks') { who = 0; pickScreen(); } else if (openId === 'result') menu(); else if (openId !== 'title') show('title'); }
function menu() { paused = false; cup = null; hush(); $('map').hidden = $('b-pause').hidden = $('touch').hidden = true; attract(); show('title'); }
function pause(v) { if (v && (mode !== 'race' || openId)) return; paused = v; release(); if (v) { hush(); Sound.mus && Sound.mus.gain.setTargetAtTime(.05, Sound.ctx.currentTime, .1); } else Sound.setMusic(cfg.music); show(v ? 'pause' : null); }
const seg = (id, names, get, set) => { const e = $(id); e.innerHTML = names.map((n, i) => `<button id="${id}-${i}" aria-pressed="${get() === i}">${n}</button>`).join(''); [...e.children].forEach((b, i) => b.onclick = () => { set(i); save(); Sound.play('click'); [...e.children].forEach((x, j) => x.setAttribute('aria-pressed', j === i)); }); };
function cfgMenu() {
  seg('players', ['1 player', '2 players'], () => cfg.players - 1, i => { cfg.players = i + 1; }); seg('speed', CLASSES.map(c => c.name), () => cfg.speed, i => { cfg.speed = i; });
  for (const p of ['b', 'p']) { $(p + '-snd').textContent = 'Sound ' + (cfg.sound ? 'on' : 'off'); $(p + '-mus').textContent = 'Music ' + (cfg.music ? 'on' : 'off'); } Sound.setOn(cfg.sound); if (!paused) Sound.setMusic(cfg.music);
}
for (const p of ['b', 'p']) { $(p + '-snd').onclick = () => { cfg.sound = !cfg.sound; save(); cfgMenu(); }; $(p + '-mus').onclick = () => { cfg.music = !cfg.music; save(); cfgMenu(); }; }
function pickScreen() {
  const two = cfg.mode !== 'tt' && cfg.players > 1; if (two && who && cfg.d[1] === cfg.d[0]) cfg.d[1] = (cfg.d[0] + 1) % 8;
  $('pick-h').textContent = two ? `Player ${who + 1}, choose your racer` : 'Choose your racer';
  $('cards').innerHTML = DRIVERS.map((D, i) => `<button class="card" id="d-${i}" data-taken="${who > 0 && cfg.d[0] === i}" ${who > 0 && cfg.d[0] === i ? 'disabled' : ''} aria-pressed="${cfg.d[who] === i}"><img alt="" src="${shots[i + '-' + cfg.b[who]]}">${D.name}</button>`).join('');
  [...$('cards').children].forEach((c, i) => c.onclick = () => { cfg.d[who] = i; save(); Sound.play('click'); pickScreen(); });
  seg('bodies', BODIES.map(b => b.name), () => cfg.b[who], i => { cfg.b[who] = i; setTimeout(() => { pickScreen(); $('bodies-' + i).focus(); }); }); $('body-note').textContent = BODIES[cfg.b[who]].note;
  const s = statsOf(cfg.d[who], cfg.b[who]); $('stats').innerHTML = [['Top speed', s.top], ['Pick-up', s.acc], ['Turning', s.turn], ['Weight', s.wt]].map(([n, v]) => `<span>${n}</span><i><b style="width:${clamp(v / 6 * 100, 4, 100)}%"></b></i>`).join('');
  show('pick');
}
const go = m => () => { Sound.init(); cfg.mode = m; who = 0; cup = null; pickScreen(); };
$('m-cup').onclick = go('cup'); $('m-single').onclick = go('single'); $('m-tt').onclick = go('tt'); $('b-how').onclick = () => show('how');
for (const b of document.querySelectorAll('[data-back]')) b.onclick = back;
$('pick-go').onclick = () => { Sound.play('got'); if (cfg.mode !== 'tt' && cfg.players > 1 && !who) { who = 1; return pickScreen(); } if (cfg.mode === 'cup') { cup = { round: 0, pts: {} }; startRace(0); } else trackScreen(); };
function trackScreen() {
  $('tlist').innerHTML = TRACKS.map((D, i) => {
    const T = new Track(D), xs = T.p.map(p => -p.x), zs = T.p.map(p => -p.z), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, b = store.get('best-' + D.id + '-' + cfg.speed, 0), pts = xs.map((x, j) => (x - x0).toFixed(0) + ',' + (zs[j] - z0).toFixed(0)).join(' ');
    return `<button class="tcard" id="t-${i}" style="background:${['#d9601a', '#a03f22', '#2f6db3', '#5a2478'][i]}"><svg viewBox="-24 -24 ${w + 48} ${h + 48}" aria-hidden="true"><polygon points="${pts}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="30" stroke-linejoin="round"/><polygon points="${pts}" fill="none" stroke="#fff" stroke-width="17" stroke-linejoin="round"/></svg><b>${D.name}</b><span>${D.note}</span>${cfg.mode === 'tt' ? `<span>${b ? 'Your best: ' + fmt(b) : 'No time set yet'}</span>` : ''}</button>`;
  }).join(''); [...$('tlist').children].forEach((c, i) => c.onclick = () => startRace(i)); show('tracks');
}
function results() {
  hush(); const tt = race.opt.tt, T = track.len, row = (n, k, a, b) => `<div class="r ${k.human >= 0 ? 'me' : ''}"><span>${n}</span><img alt="" src="${shots[k.d + '-' + k.b]}"><span>${DRIVERS[k.d].name}${k.human >= 0 && humans.length > 1 ? ` (P${k.human + 1})` : ''}</span><span>${a}</span><span>${b}</span></div>`;
  if (tt) { const k = humans[0]; store.b = undefined; $('res-h').textContent = k.record ? 'New best!' : 'Time trial'; $('res-p').textContent = `${fmt(k.fin)} on ${track.def.name}.` + (k.old ? ` ${k.record ? 'Previous best' : 'Best'}: ${fmt(k.old)}.` : ' Your ghost will be waiting next time.'); $('table').innerHTML = k.laps.slice(1).map((l, i) => row(i + 1, k, 'Lap ' + (i + 1), fmt(l).replace(/^0:/, ''))).join(''); $('r-next').textContent = 'Go again'; $('r-next').onclick = () => startRace(last); return show('result'); }
  // rivals still on the road get an estimated time from their pace so far
  const o = race.order.map(k => ({ ...k, tm: k.fin || race.clock + Math.max(.3, (race.laps * T - race.prog(k)) / (BASE * race.cls.m * .92)) })).sort((a, b) => a.tm - b.tm);
  if (cup) o.forEach((k, i) => cup.pts[k.d] = (cup.pts[k.d] || 0) + POINTS[i]);
  $('res-h').textContent = track.def.name; $('res-p').textContent = cup ? `Race ${cup.round + 1} of 4` : `${CLASSES[cfg.speed].name} speed`;
  $('table').innerHTML = o.map((k, i) => row(i + 1, k, fmt(k.tm), cup ? '+' + POINTS[i] : '')).join('');
  if (cup) { $('r-next').textContent = 'Standings'; $('r-next').onclick = () => standings(o, row); } else { $('r-next').textContent = 'Race again'; $('r-next').onclick = () => startRace(last); } show('result');
}
function standings(o, row) {
  const l = [...o].sort((a, b) => cup.pts[b.d] - cup.pts[a.d]), end = cup.round === 3, me = l.findIndex(k => k.human >= 0), m = l[me], who = humans.length > 1 ? `Player ${m.human + 1}` : 'You';
  $('res-h').textContent = end ? (me === 0 ? `${who} won the cup!` : 'Final standings') : 'Standings'; $('res-p').textContent = end ? `${who} finished ${me + 1}${ORD[me + 1]} with ${cup.pts[m.d]} points at ${CLASSES[cfg.speed].name} speed.` : `Next up: ${TRACKS[cup.round + 1].name}. ${TRACKS[cup.round + 1].note}`;
  $('table').innerHTML = l.map((k, i) => row(i + 1, k, '', cup.pts[k.d])).join(''); if (end) Sound.play(me < 3 ? 'win' : 'lose');
  $('r-next').textContent = end ? 'New cup' : 'Next race'; $('r-next').onclick = () => { if (end) { cup = { round: 0, pts: {} }; startRace(0); } else { cup.round++; startRace(cup.round); } }; $('r-next').focus();
}
$('b-pause').onclick = () => pause(true); $('p-go').onclick = () => pause(false); $('p-out').onclick = menu; $('p-re').onclick = () => { paused = false; Sound.setMusic(cfg.music); startRace(last); }; $('r-out').onclick = menu;
$('itemlist').innerHTML = Object.entries(ITEMS).map(([k, v]) => `<div class="it">${icon(k)}<div>${v.name}<span>${v.tip}</span></div></div>`).join('');
addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 350));

/* ---------- phones ---------- */
let lock = null;
async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch { } }   // keep the screen on while racing
const root = document.documentElement, installed = matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches || navigator.standalone;
if (root.requestFullscreen && !installed) { $('b-full').hidden = false; $('b-full').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); }; document.addEventListener('fullscreenchange', () => { $('b-full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; size(); }); }
const phoneTip = () => { $('tip').hidden = !(touchy && innerHeight > innerWidth); }; phoneTip(); addEventListener('resize', phoneTip);
// split screen needs a keyboard or gamepad, so phones only offer it when a gamepad is connected
const twoOk = () => !matchMedia('(pointer:coarse)').matches || matchMedia('(any-pointer:fine)').matches || pads().length > 0;
const checkTwo = () => { const ok = twoOk(); $('players').hidden = !ok; if (!ok) cfg.players = 1; }; checkTwo(); addEventListener('gamepadconnected', checkTwo);
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });

window.__game = { get race() { return race; }, get humans() { return humans; }, sim, visuals, draw, hud, drawMap, startRace, cfg, results };   // handy for testing from the console
const boot = () => { portraits(); size(); attract(); $('loading').hidden = true; $('menu').hidden = false; show('title'); requestAnimationFrame(frame); };
Promise.race([document.fonts ? document.fonts.load('78px Shrikhand') : 0, new Promise(r => setTimeout(r, 1800))]).catch(() => { }).then(() => setTimeout(boot, 30));
}
