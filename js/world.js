/* World: shape helpers, track definitions, track geometry, scenery */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

/* ---------- shape helpers: a prop is many coloured primitives merged into one geometry ---------- */
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const S = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.max(6, n * .7 | 0));
const C = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
const K = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n);
const T = (r, t, n = 18, arc = TAU) => new THREE.TorusGeometry(r, t, 8, n, arc);
const L = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);

// part: [geometry, colour, x, y, z, rx, ry, rz, sx, sy, sz]
function merge(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [g0, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m);
    c.set(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length; i += 3) col.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const matMatte = new THREE.MeshLambertMaterial({ vertexColors: true });
const matGloss = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x555555 });
const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });

function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- the four tracks. pts are [x, z, height]; positions along the lap are 0..1 ---------- */
const TRACKS = [
  {
    id: 'coast', name: 'Marmalade Coast', note: 'Wide seaside sweepers. A kind first lap.',
    pts: [[0, 0, 2], [0, 70, 2], [14, 140, 3], [72, 184, 8], [140, 156, 12], [152, 86, 9], [112, 28, 5], [132, -40, 3], [192, -84, 2], [186, -164, 2], [104, -196, 5], [24, -166, 4], [0, -80, 2]],
    half: 9, shoulder: 8,
    sky: ['#2f9fe0', '#ffe7b0'], fog: '#ffe3b4', fogR: [150, 520], sun: '#fff0cf', sunI: 2.5, amb: ['#d6f0ff', '#e0a565', 1.5], sunDir: [60, 90, -40],
    road: '#7a6f86', line: '#fff6dd', kerb: ['#f4572e', '#fff6dd'], ground: '#f5c878', rail: ['#ffffff', '#1a9aa8'],
    pads: [[.11, 0], [.455, -4], [.82, 3]], ramps: [[.62, 0]], boxes: [.17, .42, .72], cogs: [[.05, -4], [.27, 5], [.52, 0], [.9, -3]], movers: [[.35], [.77]], ice: [],
    song: { bpm: 132, root: 55, prog: [0, 5, 3, 4], minor: 0, seed: 11 }
  },
  {
    id: 'canyon', name: 'Clockwork Canyon', note: 'Two ramps, big climbs, loose gears.',
    pts: [[0, 0, 0], [0, 60, 2], [-28, 126, 8], [-106, 156, 17], [-182, 110, 21], [-184, 32, 15], [-122, -14, 8], [-88, -76, 3], [-146, -132, 1], [-150, -206, 6], [-66, -240, 11], [0, -188, 6], [0, -80, 0]],
    half: 8.5, shoulder: 7,
    sky: ['#e8743c', '#ffdf9a'], fog: '#f8b878', fogR: [130, 480], sun: '#ffdba0', sunI: 2.6, amb: ['#ffd9b0', '#a04a2c', 1.35], sunDir: [-70, 70, 50],
    road: '#5c4a4e', line: '#ffd257', kerb: ['#c9922e', '#3c2c30'], ground: '#cf6a3a', rail: ['#c9922e', '#6b4a30'],
    pads: [[.1, 3], [.47, 0], [.9, -3]], ramps: [[.29, 0], [.8, 0]], boxes: [.14, .4, .7], cogs: [[.05, 4], [.2, -4], [.44, 0], [.75, 4]], movers: [[.36], [.65], [.93]], ice: [],
    song: { bpm: 126, root: 50, prog: [0, 3, 5, 4], minor: 1, seed: 29 }
  },
  {
    id: 'snow', name: 'Snowglobe Pass', note: 'Ice patches on the bends. Drift early.',
    pts: [[0, 0, 1], [0, 62, 4], [36, 130, 12], [116, 146, 21], [166, 92, 26], [122, 34, 23], [92, -26, 18], [146, -62, 14], [214, -22, 13], [276, -66, 9], [252, -148, 5], [140, -166, 3], [36, -148, 1], [0, -76, 1]],
    half: 8.5, shoulder: 7,
    sky: ['#5a8fd0', '#eaf4ff'], fog: '#dcebfa', fogR: [90, 400], sun: '#fff6ea', sunI: 2, amb: ['#e8f3ff', '#8fa8cc', 1.8], sunDir: [50, 80, 60],
    road: '#8b9bb8', line: '#ffffff', kerb: ['#d93a4e', '#ffffff'], ground: '#f3f8ff', rail: ['#d93a4e', '#ffffff'],
    pads: [[.09, 0], [.6, 3], [.87, 0]], ramps: [[.67, 0]], boxes: [.13, .45, .74], cogs: [[.04, 0], [.24, -4], [.55, 4], [.83, 0]], movers: [[.3], [.79]], ice: [[.2, 26], [.385, 24], [.5, 26], [.71, 22]],
    song: { bpm: 138, root: 53, prog: [0, 4, 5, 3], minor: 0, seed: 47 }
  },
  {
    id: 'market', name: 'Lantern Market', note: 'Tight, bright and crowded after dark.',
    pts: [[0, 0, 0], [-4, 54, 0], [-52, 96, 2], [-122, 78, 6], [-182, 118, 10], [-164, 188, 13], [-84, 204, 11], [6, 184, 7], [78, 150, 4], [106, 84, 2], [84, 18, 1], [122, -46, 0], [116, -128, 0], [44, -160, 0], [0, -90, 0]],
    half: 8, shoulder: 6,
    sky: ['#120a35', '#7a2f6e'], fog: '#3c1c52', fogR: [100, 400], sun: '#b9b4ff', sunI: 1.3, amb: ['#a99cff', '#6a3560', 1.9], sunDir: [-50, 90, -30],
    road: '#453d63', line: '#ffc94d', kerb: ['#ff4f7b', '#ffd98a'], ground: '#4a2f5e', rail: ['#ff4f7b', '#38205c'],
    pads: [[.08, 0], [.43, 0], [.63, -3], [.94, 3]], ramps: [[.53, 0]], boxes: [.12, .38, .69], cogs: [[.04, 3], [.3, 0], [.48, -3], [.85, 4]], movers: [[.34], [.6], [.88]], ice: [],
    song: { bpm: 144, root: 57, prog: [0, 5, 2, 4], minor: 1, seed: 83 }
  }
];

class Track {
  constructor(def) {
    this.def = def; this.half = def.half; this.edge = def.half + def.shoulder;
    const cv = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal');
    cv.arcLengthDivisions = 1500;
    const len = cv.getLength(), N = this.N = Math.round(len / 2);
    const p = cv.getSpacedPoints(N);
    this.ds = len / N; this.len = len;
    this.p = []; this.t = []; this.k = [];
    for (let i = 0; i < N; i++) this.p.push(p[i]);
    for (let i = 0; i < N; i++) {
      const a = this.p[(i + N - 1) % N], b = this.p[(i + 1) % N], h = Math.hypot(b.x - a.x, b.z - a.z);
      this.t.push([(b.x - a.x) / h, (b.z - a.z) / h]);
    }
    for (let i = 0; i < N; i++) {   // signed curvature, positive = bends right
      const a = this.t[(i + N - 3) % N], b = this.t[(i + 3) % N];
      this.k.push(-angDiff(Math.atan2(b[0], b[1]) - Math.atan2(a[0], a[1])) / (6 * this.ds));
    }
    this.ramps = def.ramps.map(([f, d]) => ({ s: f * len, d, w: 5, l: 11, h: 2.5 }));
    this.pads = def.pads.map(([f, d]) => ({ s: f * len, d, w: 2.4, l: 7 }));
    this.ice = def.ice.map(([f, l]) => ({ s: f * len, l }));
  }
  wrap(s) { s %= this.len; return s < 0 ? s + this.len : s; }
  ahead(from, to) { let d = this.wrap(to - from); return d > this.len / 2 ? d - this.len : d; }
  at(s, d = 0, h = 0) {
    s = this.wrap(s) / this.ds; const i = Math.floor(s) % this.N, j = (i + 1) % this.N, f = s - Math.floor(s);
    const a = this.p[i], b = this.p[j], tx = lerp(this.t[i][0], this.t[j][0], f), tz = lerp(this.t[i][1], this.t[j][1], f), n = Math.hypot(tx, tz);
    return { x: lerp(a.x, b.x, f) - tz / n * d, y: lerp(a.y, b.y, f) + h, z: lerp(a.z, b.z, f) + tx / n * d, yaw: Math.atan2(tx, tz), slope: (b.y - a.y) / this.ds };
  }
  curv(s) { return this.k[Math.floor(this.wrap(s) / this.ds) % this.N]; }
  locate(x, z, hint = -1) {
    let best = 1e9, bi = 0;
    const test = i => { const p = this.p[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } };
    if (hint < 0) for (let i = 0; i < this.N; i++) test(i);
    else for (let o = -10; o <= 10; o++) test((hint + o + this.N) % this.N);
    const p = this.p[bi], t = this.t[bi], dx = x - p.x, dz = z - p.z, along = clamp(dx * t[0] + dz * t[1], -this.ds, this.ds);
    const s = this.wrap(bi * this.ds + along), a = this.at(s);
    const rx = -Math.cos(a.yaw), rz = Math.sin(a.yaw);
    return { i: bi, s, d: (x - a.x) * rx + (z - a.z) * rz, y: a.y, yaw: a.yaw, rx, rz, slope: a.slope };
  }
  rampAt(s, d) {
    for (const r of this.ramps) { const a = this.ahead(r.s, s); if (a >= 0 && a <= r.l && Math.abs(d - r.d) < r.w) return r.h * a / r.l; }
    return 0;
  }
  near(x, z) { let b = 1e9, y = 0; for (const p of this.p) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; y = p.y; } } return [Math.sqrt(b), y]; }

  /* strip of road between two sideways offsets */
  ribbon(d0, h0, d1, h1, mat, vStep = 8, s0 = 0, s1 = this.len) {
    const pos = [], uv = [], idx = [], n = Math.max(1, Math.round((s1 - s0) / this.ds));
    for (let i = 0; i <= n; i++) {
      const s = lerp(s0, s1, i / n), a = this.at(s, d0, h0), b = this.at(s, d1, h1);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z); uv.push(0, (s - s0) / vStep, 1, (s - s0) / vStep);
      if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }

  build(scene) {
    const D = this.def, R = rng(D.song.seed * 97), g = this.group = new THREE.Group(), h = this.half, e = this.edge, len = this.len;
    this.spin = []; this.bob = [];
    scene.add(g);
    const lam = o => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o });
    const fit = n => len / Math.round(len / n);
    const roadTex = canvasTex(256, 256, (c, w, q) => {
      c.fillStyle = D.road; c.fillRect(0, 0, w, q);
      for (let i = 0; i < 1500; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.06)'; c.fillRect(R() * w, R() * q, 3, 3); }
      c.fillStyle = D.line; c.globalAlpha = .85; c.fillRect(w / 2 - 3, 0, 6, q * .5); c.fillRect(9, 0, 5, q); c.fillRect(w - 14, 0, 5, q);
    });
    g.add(this.ribbon(-h, 0, h, 0, lam({ map: roadTex }), fit(12)));
    const kerb = canvasTex(8, 64, (c) => { c.fillStyle = D.kerb[0]; c.fillRect(0, 0, 8, 32); c.fillStyle = D.kerb[1]; c.fillRect(0, 32, 8, 32); });
    const km = lam({ map: kerb });
    g.add(this.ribbon(-h - 1, .02, -h, .07, km, fit(5)), this.ribbon(h, .07, h + 1, .02, km, fit(5)));
    const base = new THREE.Color(D.ground), dark = '#' + base.clone().offsetHSL(0, 0, -.045).getHexString();
    const sh = canvasTex(64, 128, (c) => { c.fillStyle = D.ground; c.fillRect(0, 0, 64, 128); c.fillStyle = dark; c.fillRect(0, 0, 64, 64); });
    const sm = lam({ map: sh });
    g.add(this.ribbon(-e, -.05, -h - 1, .02, sm, fit(18)), this.ribbon(h + 1, .02, e, -.05, sm, fit(18)));
    const skirt = lam({ color: dark });
    g.add(this.ribbon(-e - 5, -6, -e, -.05, skirt), this.ribbon(e, -.05, e + 5, -6, skirt));
    // guard rail
    const rail = canvasTex(64, 16, (c) => { c.fillStyle = D.rail[0]; c.fillRect(0, 0, 64, 16); c.fillStyle = D.rail[1]; c.fillRect(0, 0, 32, 16); });
    rail.rotation = Math.PI / 2; const rm = lam({ map: rail });
    for (const s of [-1, 1]) { const a = this.ribbon(s * e, .45, s * e, 1.15, rm, fit(8)); a.castShadow = true; g.add(a); }
    const post = merge([[C(.13, .13, 1.3, 6), D.rail[1], 0, .5, 0], [S(.2, 8), D.rail[0], 0, 1.25, 0]]), posts = [];
    for (let s = 0; s < len; s += 8) for (const q of [-1, 1]) posts.push(this.at(s, q * (e + .1)));
    this.scatter(post, matMatte, posts);

    // start line, arch
    const chk = canvasTex(128, 32, (c) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#fff' : '#1d1b26'; c.fillRect(x * 8, y * 8, 8, 8); } });
    const st = this.ribbon(-h, .04, h, .04, lam({ map: chk }), 4, 0, 4); g.add(st);
    const a0 = this.at(1), banner = canvasTex(1024, 128, (c, w, q) => {
      c.fillStyle = '#e2442f'; c.fillRect(0, 0, w, q); c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, 10); c.fillRect(0, q - 10, w, 10);
      c.fillStyle = '#fff'; c.font = '78px Shrikhand, Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Windup Rally', w / 2, q / 2 + 4);
    });
    const arch = new THREE.Group(); arch.position.set(a0.x, a0.y, a0.z); arch.rotation.y = a0.yaw;
    const bm = new THREE.MeshLambertMaterial({ map: banner }), sideM = new THREE.MeshLambertMaterial({ color: '#b52f20' });
    const bn = new THREE.Mesh(B(h * 2 + 5, 2.4, .7), [sideM, sideM, sideM, sideM, bm, bm]); bn.position.y = 8.2; bn.castShadow = true;
    const gearParts = r => [[C(r, r, .5, 20), '#d9a02f', 0, 0, 0, Math.PI / 2], [C(r * .45, r * .45, .7, 14), '#8d5d1c', 0, 0, 0, Math.PI / 2], ...Array.from({ length: 10 }, (_, i) => [B(r * .32, r * .4, .5), '#d9a02f', Math.sin(i / 10 * TAU) * r * 1.1, Math.cos(i / 10 * TAU) * r * 1.1, 0, 0, 0, -i / 10 * TAU])];
    arch.add(bn, new THREE.Mesh(merge([-1, 1].flatMap(q => [[C(.55, .7, 9.4), '#ffd23f', q * (h + 2), 4.5, 0], [S(.95), '#e2442f', q * (h + 2), 10, 0], [C(1.2, 1.3, .8), '#12666b', q * (h + 2), .2, 0]])), matGloss));
    for (const q of [-1, 1]) { const w = new THREE.Mesh(merge(gearParts(1.5)), matGloss); w.position.set(q * (h + 2), 8.2, -.7); arch.add(w); this.spin.push([w, 'z', q]); }
    g.add(arch);

    // boost pads
    this.padTex = canvasTex(64, 64, (c) => { c.fillStyle = '#ff5b2e'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#ffe45c'; c.lineWidth = 13; c.beginPath(); c.moveTo(6, 22); c.lineTo(32, 48); c.lineTo(58, 22); c.stroke(); });
    const pm = new THREE.MeshBasicMaterial({ map: this.padTex, side: THREE.DoubleSide });
    for (const p of this.pads) g.add(this.ribbon(p.d - p.w, .07, p.d + p.w, .07, pm, 3.5, p.s, p.s + p.l));
    // ramps
    const rt = lam({ map: canvasTex(64, 64, (c) => { c.fillStyle = '#ffd23f'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#e2442f'; for (let i = 0; i < 4; i++) c.fillRect(i * 16, 0, 8, 64); }) });
    for (const r of this.ramps) {
      const P = [], put = (s, d, y) => { const a = this.at(s, d, y); P.push(a.x, a.y, a.z); }, q = [], U = [];
      const quad = (a, b, c, d) => { for (const v of [a, b, c, a, c, d]) { put(...v); U.push((v[1] - r.d) / 5, v[0] / 5); } };
      const s0 = r.s, s1 = r.s + r.l, l = r.d - r.w, m = r.d + r.w;
      quad([s0, l, .05], [s0, m, .05], [s1, m, r.h], [s1, l, r.h]); quad([s1, l, 0], [s1, m, 0], [s1, m, r.h], [s1, l, r.h]);
      quad([s0, l, 0], [s1, l, 0], [s1, l, r.h], [s0, l, .05]); quad([s0, m, 0], [s1, m, 0], [s1, m, r.h], [s0, m, .05]);
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.computeVertexNormals();
      const M = new THREE.Mesh(G, rt); M.castShadow = M.receiveShadow = true; g.add(M);
    }
    const im = new THREE.MeshPhongMaterial({ color: '#a9e4ff', transparent: true, opacity: .8, shininess: 140, specular: '#ffffff', side: THREE.DoubleSide });
    for (const p of this.ice) g.add(this.ribbon(-h + .8, .05, h - .8, .05, im, 8, p.s, p.s + p.l));

    this.terrain(g, R); this.scenery(g, R, gearParts); this.sky(g, R);
  }

  scatter(geo, mat, list, shadow) {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.yaw || 0, 0); o.scale.setScalar(p.k || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = !!shadow; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m;
  }

  heightFn() {
    const id = this.def.id, e = this.edge;
    const n = (x, z) => Math.sin(x * .031 + 1.3) * Math.cos(z * .027) + .5 * Math.sin(x * .07 - z * .05);
    return (x, z) => {
      const [d, y] = this.near(x, z), o = clamp((d - e - 8) / 45, 0, 1), base = y - 1.7;
      if (id === 'coast') return lerp(base, -7, o * o * (3 - 2 * o)) + n(x, z) * o * 1.2;
      if (id === 'canyon') { const q = Math.floor((n(x, z) + 1.2) * 2.4) * 9; return base + (d > e + 20 ? Math.max(0, q) * clamp((d - e - 20) / 12, 0, 1) : 0); }
      if (id === 'snow') return base + o * (10 + n(x, z) * 11) + clamp((d - 90) / 90, 0, 1) * (28 + 20 * n(z * 1.6, x));
      return base + o * n(x, z) * 2;
    };
  }
  terrain(g, R) {
    const D = this.def, H = this.H = this.heightFn();
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of this.p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const pad = 170; x0 -= pad; x1 += pad; z0 -= pad; z1 += pad; this.box = [x0, x1, z0, z1];
    const n = 100, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, n, n); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const P = geo.attributes.position, col = [], c = new THREE.Color(), b = new THREE.Color(D.ground);
    for (let i = 0; i < P.count; i++) {
      const y = H(P.getX(i), P.getZ(i)); P.setY(i, y); c.copy(b);
      if (D.id === 'coast') { if (y > 4) c.lerp(new THREE.Color('#86b84a'), clamp((y - 4) / 3, 0, .9)); }
      if (D.id === 'canyon') c.offsetHSL((Math.floor(y / 4.5) % 2) * .02, 0, (Math.floor(y / 4.5) % 2) * .09 - .03);
      c.offsetHSL(0, 0, (R() - .5) * .035); col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: D.id !== 'coast' })); m.receiveShadow = true; g.add(m);
    if (D.id === 'coast') {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshPhongMaterial({ color: '#17a7b8', shininess: 90, specular: '#ffffff', transparent: true, opacity: .9 }));
      w.rotation.x = -Math.PI / 2; w.position.y = -1.6; g.add(w); this.water = w;
    }
  }
  // random free spots beside the road
  spots(R, n, lo, hi, minH = -99, kLo = .8, kHi = 1.3) {
    const out = [];
    for (let i = 0; i < n * 5 && out.length < n; i++) {
      const s = R() * this.len, d = (R() < .5 ? -1 : 1) * (this.edge + lo + R() * (hi - lo)), a = this.at(s, d);
      if (this.near(a.x, a.z)[0] < this.edge + lo - .5) continue;
      const y = this.H(a.x, a.z); if (y < minH) continue;
      out.push({ x: a.x, y: y - .15, z: a.z, yaw: a.yaw + (d > 0 ? Math.PI / 2 : -Math.PI / 2), k: lerp(kLo, kHi, R()) });
    }
    return out;
  }
  scenery(g, R, gearParts) {
    const id = this.def.id, spin = l => l.map(p => ({ ...p, yaw: R() * TAU }));
    if (id === 'coast') {
      const fruit = Array.from({ length: 9 }, (_, i) => [S(.36, 8), '#ff8a1f', Math.cos(i * 2.4) * 2, 4.6 + (i % 4) * .7 - 1, Math.sin(i * 2.4) * 2]);
      this.scatter(merge([[C(.3, .45, 3.4, 8), '#8d5a33', 0, 1.6, 0], [S(2.2, 10), '#3f9a4a', 0, 4.7, 0], [S(1.5, 9), '#58b352', 1, 5.8, .4], ...fruit]), matMatte, spin(this.spots(R, 130, 4, 34, -.6)), 1);
      this.scatter(merge([[C(.1, .1, 3.6, 6), '#ffffff', 0, 1.8, 0], ...Array.from({ length: 8 }, (_, i) => [new THREE.ConeGeometry(2.1, 1, 3, 1, false, i / 8 * TAU, TAU / 8), i % 2 ? '#ff6b57' : '#fff6e4', 0, 3.6, 0]), [B(1.1, .15, 2.5), '#1a9aa8', 2.3, .5, 0]]), matMatte, spin(this.spots(R, 45, 3, 14, -1)), 1);
      this.scatter(merge([[S(1.2, 10), '#fff', 0, 0, 0, 0, 0, 0, .8, .5, 2], [C(.09, .09, 6, 6), '#8d5a33', 0, 3, 0], [new THREE.ConeGeometry(1.9, 4.6, 3), '#ff6b57', 0, 3.6, -.9, 0, Math.PI / 2, 0, 1, 1, .08]]), matMatte, this.floaters(R, 22, 60, 170, -1.5, 1.3));
      // jam-jar lighthouse on the inner lagoon
      const jar = new THREE.Mesh(merge([[C(7, 7.6, 3, 24), '#d8b98a', 0, 0, 0], [C(5, 5.6, 17, 24), '#ff7a1c', 0, 10, 0], [C(5.15, 5.15, 6, 24), '#fff6e4', 0, 10, 0], [S(1.6), '#ff7a1c', 0, 10.4, 4.3, 0, 0, 0, 1, 1, .6], [C(5.6, 5.6, 2.2, 24), '#e2442f', 0, 19.5, 0], [C(2.2, 2.2, 3.4), '#ffe98a', 0, 22, 0], [K(3, 2.4), '#e2442f', 0, 24.8, 0]]), matGloss);
      jar.position.set(66, -1.4, 60); jar.castShadow = true; g.add(jar);
    } else if (id === 'canyon') {
      this.scatter(merge([[C(.55, .6, 4, 9), '#4f8f57', 0, 2, 0], [S(.55, 9), '#4f8f57', 0, 4, 0], [C(.35, .35, 1.4, 8), '#4f8f57', 1, 2, 0, 0, 0, Math.PI / 2], [C(.35, .35, 1.7, 8), '#4f8f57', 1.6, 2.8, 0], [C(.3, .3, 1.2, 8), '#4f8f57', -.9, 2.7, 0, 0, 0, Math.PI / 2], [C(.3, .3, 1.2, 8), '#4f8f57', -1.4, 3.2, 0], [S(.3, 7), '#ff5f8a', 0, 4.6, 0]]), matMatte, spin(this.spots(R, 80, 3, 24)), 1);
      this.scatter(merge([[new THREE.DodecahedronGeometry(1.7), '#b4532f', 0, .8, 0, .4, .3, 0, 1.2, .9, 1], [new THREE.DodecahedronGeometry(.9), '#d97b48', 1.7, .4, .6]]), matMatte, spin(this.spots(R, 90, 2.5, 26)), 1);
      this.spots(R, 16, 9, 22, -99, 1, 1).forEach((p, i) => { const r = 4 + R() * 5, m = new THREE.Mesh(merge(gearParts(r)), matGloss); m.position.set(p.x, p.y + r * .55, p.z); m.rotation.y = p.yaw + (R() - .5); m.scale.z = 2; m.castShadow = true; g.add(m); this.spin.push([m, 'z', (i % 2 ? 1 : -1) * .5]); });
      this.scatter(merge([[C(.25, .3, 8, 8), '#8d5d1c', 0, 4, 0], [C(1.8, 1.8, .4, 24), '#fff3d0', 0, 8, 0, Math.PI / 2], [T(1.8, .22, 24), '#d9a02f', 0, 8, 0], [B(.14, 1.3, .1), '#3c2c30', 0, 8.5, .25], [B(.9, .14, .1), '#3c2c30', .4, 8, .25]]), matGloss, this.spots(R, 18, 2, 5), 1);
    } else if (id === 'snow') {
      this.scatter(merge([[C(.35, .45, 1.6, 7), '#6d4b3a', 0, .7, 0], [K(2.4, 3.2, 9), '#2c6f64', 0, 2.8, 0], [K(1.9, 2.8, 9), '#357e70', 0, 4.4, 0], [K(1.3, 2.4, 9), '#ffffff', 0, 6, 0], [T(2.05, .22, 12), '#ffffff', 0, 1.6, 0, Math.PI / 2], [T(1.6, .2, 12), '#ffffff', 0, 3.4, 0, Math.PI / 2]]), matMatte, spin(this.spots(R, 210, 3, 50)), 1);
      this.scatter(merge([[S(1.3), '#fff', 0, 1, 0], [S(.95), '#fff', 0, 2.7, 0], [S(.68), '#fff', 0, 3.95, 0], [K(.13, .8, 7), '#ff8a1f', 0, 3.95, .95, Math.PI / 2], [S(.1, 6), '#222', .25, 4.15, .6], [S(.1, 6), '#222', -.25, 4.15, .6], [T(.68, .2, 14), '#d93a4e', 0, 3.4, 0, Math.PI / 2], [K(.6, 1.1, 10), '#3565c9', 0, 4.9, 0]]), matMatte, this.spots(R, 34, 2, 10).map(p => ({ ...p, yaw: p.yaw + Math.PI })), 1);
      this.scatter(merge([[B(6, 3.6, 5), '#a5643e', 0, 1.6, 0], [B(5.2, .5, 7), '#fff', -1.6, 4.6, 0, 0, 0, .72], [B(5.2, .5, 7), '#fff', 1.6, 4.6, 0, 0, 0, -.72], [B(1, 2, .8), '#7d3f33', 1.8, 5.6, -1], [B(1.1, 1.1, .2), '#ffd76a', -1.5, 2, 2.55], [B(1.1, 1.1, .2), '#ffd76a', 1.5, 2, 2.55], [B(1.1, 2, .2), '#d93a4e', 0, 1.1, 2.55]]), matMatte, this.spots(R, 16, 9, 20).map(p => ({ ...p, yaw: p.yaw + Math.PI })), 1);
      const n = 1400, P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = (R() - .5) * 90;
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3));
      this.flakes = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: .32, transparent: true, opacity: .85, fog: false })); this.flakes.frustumCulled = false; g.add(this.flakes);
    } else {
      const awn = c => Array.from({ length: 6 }, (_, i) => [B(.8, .2, 2.8), i % 2 ? '#fff0d2' : c, -2 + i * .8, 3.6, .4, .32]);
      ['#ff4f7b', '#26b5a8', '#ff9a2e'].forEach(c => this.scatter(merge([[B(4.6, 1.2, 2), '#7a4a3c', 0, .8, 0], ...[-2.2, 2.2].map(x => [C(.1, .1, 3.8, 6), '#ffd98a', x, 1.9, 1]), [B(4.8, 3.6, .2), '#5b2f63', 0, 2, -1.1], ...awn(c), ...Array.from({ length: 7 }, (_, i) => [S(.32, 8), ['#ff9a2e', '#ffd23f', '#ff5b6e', '#7ddc6a'][i % 4], -1.8 + i * .6, 1.6, .3])]), matMatte, this.spots(R, 26, 1.6, 4, -99, 1, 1.15).map(p => ({ ...p, yaw: p.yaw + Math.PI })), 1));
      ['#4b3a86', '#6a3576', '#33498f'].forEach(c => {
        const list = this.spots(R, 38, 15, 70, -99, .8, 1.5), win = [];
        for (let f = 0; f < 4; f++) for (let i = 0; i < 3; i++) if (R() < .75) for (const q of [-1, 1]) win.push([B(1.5, 1.7, .2), ['#ffd57a', '#ffb04d', '#ff8fa8'][(R() * 3) | 0], -2.8 + i * 2.8, 2.6 + f * 3.3, q * 4.02]);
        this.scatter(merge([[B(9.5, 15, 8), c, 0, 7, 0], [B(10.6, .8, 9), '#ff4f7b', 0, 14.8, 0], [K(7, 4, 4), '#2a1c55', 0, 17, 0, 0, Math.PI / 4]]), matMatte, list); this.scatter(merge(win), matGlow, list);
      });
      // lantern strings over the road
      const lan = ['#ffb43d', '#ff5f7e', '#7be0cf'], sets = [[], [], []], poles = [], wire = [];
      for (let s = 14; s < this.len - 8; s += 17) {
        const w = this.edge + .8; for (const q of [-1, 1]) poles.push(this.at(s, q * w));
        for (let i = 0; i <= 8; i++) { const u = i / 8 * 2 - 1, p = this.at(s, u * w, 7.6 + u * u * 2.2); wire.push({ ...p }); if (i && i < 8 && i % 2) sets[(i + (s / 17 | 0)) % 3].push({ ...p, y: p.y - .7 }); }
      }
      this.scatter(merge([[C(.13, .18, 10, 7), '#d9a02f', 0, 4.8, 0], [S(.35, 8), '#ff4f7b', 0, 9.9, 0]]), matMatte, poles);
      sets.forEach((l, i) => this.scatter(merge([[S(.62, 10), lan[i], 0, 0, 0, 0, 0, 0, 1, 1.15, 1], [C(.3, .3, .2, 8), '#8d2f46', 0, .72, 0], [C(.3, .3, .2, 8), '#8d2f46', 0, -.72, 0]]), matGlow, l));
      const wp = []; for (let i = 0; i < wire.length; i++) if (i % 9 < 8) { const a = wire[i], b = wire[i + 1]; wp.push(a.x, a.y, a.z, b.x, b.y, b.z); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#d9a02f' })));
    }
    // toy balloons drifting overhead everywhere
    for (let i = 0; i < 7; i++) {
      const s = R() * this.len, p = this.at(s, (R() < .5 ? -1 : 1) * (45 + R() * 50)), c = ['#e2442f', '#ffd23f', '#12808a'][i % 3];
      const m = new THREE.Mesh(merge([...Array.from({ length: 8 }, (_, k) => [new THREE.SphereGeometry(5, 4, 12, k / 8 * TAU, TAU / 8), k % 2 ? c : '#fff6e4', 0, 7, 0, 0, 0, 0, 1, 1.15, 1]), [B(1.8, 1.4, 1.8), '#8d5a33', 0, -.8, 0], [C(.04, .04, 2.4, 4), '#5a3a22', .7, .8, .7], [C(.04, .04, 2.4, 4), '#5a3a22', -.7, .8, -.7]]), matMatte);
      m.position.set(p.x, p.y + 30 + R() * 22, p.z); g.add(m); this.bob.push([m, m.position.y, R() * 6]);
    }
  }
  floaters(R, n, lo, hi, y, k) { const o = []; for (let i = 0; i < n * 6 && o.length < n; i++) { const p = this.at(R() * this.len, (R() < .5 ? -1 : 1) * (lo + R() * (hi - lo))); if (this.near(p.x, p.z)[0] > 55) o.push({ x: p.x, y, z: p.z, yaw: R() * TAU, k }); } return o; }
  sky(g, R) {
    const D = this.def, c = canvasTex(8, 256, (x) => { const G = x.createLinearGradient(0, 0, 0, 256); G.addColorStop(0, D.sky[0]); G.addColorStop(.3, D.sky[0]); G.addColorStop(.49, D.sky[1]); G.addColorStop(1, D.fog); x.fillStyle = G; x.fillRect(0, 0, 8, 256); });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: c, side: THREE.BackSide, fog: false, depthWrite: false })); this.dome.renderOrder = -5; g.add(this.dome);
    if (D.id === 'market') {
      const P = []; for (let i = 0; i < 500; i++) { const a = R() * TAU, e = .12 + R() * 1.3; P.push(Math.cos(a) * Math.cos(e) * 850, Math.sin(e) * 850, Math.sin(a) * Math.cos(e) * 850); }
      const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      this.dome.add(new THREE.Points(s, new THREE.PointsMaterial({ color: '#ffeecb', size: 2.4, sizeAttenuation: false, fog: false })));
      const moon = new THREE.Mesh(S(60, 28), new THREE.MeshBasicMaterial({ color: '#ffe6b0', fog: false })); moon.position.set(300, 330, 660); this.dome.add(moon);
    } else {
      const cm = new THREE.MeshBasicMaterial({ color: D.id === 'canyon' ? '#fff0d0' : '#ffffff', fog: false, transparent: true, opacity: .92 });
      const cg = merge([[S(20, 10), '#fff', 0, 0, 0], [S(15, 10), '#fff', 20, -3, 0], [S(13, 10), '#fff', -20, -4, 2], [S(9, 10), '#fff', 34, -7, 0]]);
      for (let i = 0; i < 14; i++) { const a = R() * TAU, m = new THREE.Mesh(cg, cm); m.position.set(Math.cos(a) * 640, 130 + R() * 190, Math.sin(a) * 640); m.lookAt(0, 60, 0); m.scale.set(1.5 + R(), .7 + R() * .4, 1); this.dome.add(m); }
    }
  }
  animate(t, dt, cam) {
    for (const [m, ax, v] of this.spin) m.rotation[ax] += v * dt;
    for (const [m, y, o] of this.bob) { m.position.y = y + Math.sin(t * .5 + o) * 2; m.rotation.y += dt * .1; }
    this.padTex.offset.y = -(t * 1.6 % 1);
    if (this.water) this.water.position.y = -1.6 + Math.sin(t * .8) * .18;
  }
  view(cam, t) {   // things that follow each camera
    this.dome.position.copy(cam.position);
    if (this.flakes) {
      const P = this.flakes.geometry.attributes.position, src = this.flakeSrc || (this.flakeSrc = P.array.slice()), c = cam.position;
      const w = (v, o) => { v = (v - o) % 90; return o + (v < 0 ? v + 90 : v) - 45; };
      for (let i = 0; i < src.length; i += 3) { P.array[i] = w(src[i] + t * 3 + 45, c.x); P.array[i + 1] = w(src[i + 1] - t * 8 + 45, c.y); P.array[i + 2] = w(src[i + 2] + 45, c.z); }
      P.needsUpdate = true;
    }
  }
  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse(o => { o.geometry && o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (m !== matMatte && m !== matGloss && m !== matGlow) { m.map && m.map.dispose(); m.dispose(); } o.isInstancedMesh && o.dispose(); });
  }
}
