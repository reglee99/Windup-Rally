/* Drivers and karts: everything is wound-up tin, built from primitives */
const DRIVERS = [
  { id: 'fennel', name: 'Fennel', kind: 'fox', main: '#e8702a', alt: '#fff1dc', kart: '#1a8f95', top: 3, acc: 3, turn: 4, wt: 2 },
  { id: 'tock', name: 'Tock', kind: 'owl', main: '#7a5aa8', alt: '#f3dfb8', kart: '#ffd23f', top: 4, acc: 2, turn: 4, wt: 2 },
  { id: 'juniper', name: 'Juniper', kind: 'rabbit', main: '#d8dbe8', alt: '#ff9db0', kart: '#ff6b8a', top: 2, acc: 5, turn: 4, wt: 1 },
  { id: 'rivet', name: 'Rivet', kind: 'robot', main: '#9fb4bf', alt: '#ffb03b', kart: '#46566b', top: 5, acc: 2, turn: 2, wt: 4 },
  { id: 'marzi', name: 'Marzi', kind: 'pig', main: '#f7a6b4', alt: '#e87b90', kart: '#8fd14f', top: 3, acc: 4, turn: 3, wt: 3 },
  { id: 'bruno', name: 'Bruno', kind: 'bear', main: '#7b4d30', alt: '#d9a876', kart: '#e2442f', top: 5, acc: 1, turn: 2, wt: 5 },
  { id: 'lola', name: 'Lola', kind: 'axolotl', main: '#ffc3d4', alt: '#f0457f', kart: '#7f6bff', top: 2, acc: 4, turn: 5, wt: 1 },
  { id: 'pesto', name: 'Pesto', kind: 'frog', main: '#5fae3f', alt: '#e6f2a8', kart: '#ff9a2e', top: 3, acc: 4, turn: 3, wt: 2 }
];
const BODIES = [
  { id: 'roadster', name: 'Tin Roadster', note: 'Balanced', top: 0, acc: 0, turn: 0 },
  { id: 'tub', name: 'Bubble Tub', note: 'Turns tighter, lower top speed', top: -1, acc: 0, turn: 1 },
  { id: 'loco', name: 'Little Loco', note: 'Faster, slower to get going', top: 1, acc: -1, turn: 0 }
];
const statsOf = (d, b) => { const D = DRIVERS[d], K = BODIES[b]; return { top: D.top + K.top, acc: D.acc + K.acc, turn: D.turn + K.turn, wt: D.wt }; };

function eyes(x, y, z, r = .13) { return [-1, 1].flatMap(q => [[S(r, 10), '#ffffff', q * x, y, z], [S(r * .58, 8), '#1d1b26', q * x, y, z + r * .62]]); }
function driverParts(d) {
  const { kind, main: m, alt: a } = d, y = 1.95, two = f => [-1, 1].flatMap(f);
  const p = [[S(.46), m, 0, 1.12, -.25, 0, 0, 0, 1, 1.15, .85], [S(.3), a, 0, 1.12, .02, 0, 0, 0, .9, 1.2, .5]];
  p.push(...two(q => [[C(.12, .12, .75, 8), m, q * .44, 1.22, .1, 1.25, 0, q * -.25], [S(.16, 8), a, q * .34, 1.12, .46]]));
  if (kind === 'fox') p.push([S(.52), m, 0, y, -.2], [K(.28, .6), a, 0, y - .12, .42, Math.PI / 2], [S(.1, 8), '#1d1b26', 0, y - .1, .72], ...two(q => [[K(.22, .6, 8), m, q * .33, y + .55, -.25, 0, 0, q * -.25], [K(.12, .4, 8), '#3a2430', q * .33, y + .53, -.17, 0, 0, q * -.25]]), ...eyes(.22, y + .1, .24), [S(.3), m, 0, 1.2, -1, .5, 0, 0, .9, .9, 1.7], [S(.2), a, 0, 1.5, -1.42]);
  if (kind === 'owl') p.push([S(.56), m, 0, y, -.2], ...two(q => [[C(.27, .27, .1, 16), a, q * .24, y + .06, .26, Math.PI / 2], [K(.13, .45, 6), m, q * .36, y + .55, -.2, 0, 0, q * -.4], [S(.3), m, q * .5, 1.15, -.35, 0, 0, 0, .4, 1.2, .9]]), ...eyes(.24, y + .06, .33, .15), [K(.1, .28, 6), '#ff9a2e', 0, y - .12, .42, 2.2]);
  if (kind === 'rabbit') p.push([S(.5), m, 0, y, -.2], ...two(q => [[S(.17), m, q * .2, y + .85, -.32, -.2, 0, q * -.12, 1, 3.3, .7], [S(.1), a, q * .2, y + .87, -.22, -.2, 0, q * -.12, 1, 3.6, .7], [S(.15), '#fff', q * .11, y - .16, .28]]), ...eyes(.21, y + .08, .22), [S(.08, 8), a, 0, y - .03, .33], [S(.24), '#fff', 0, 1.0, -.85]);
  if (kind === 'robot') p.push([B(.95, .75, .8), m, 0, y, -.2], [B(.8, .34, .1), '#263341', 0, y + .06, .2], ...two(q => [[S(.11, 8), a, q * .2, y + .06, .26], [C(.14, .14, .16, 10), a, q * .54, y, -.2, 0, 0, Math.PI / 2]]), [C(.04, .04, .45, 6), '#46566b', 0, y + .55, -.2], [S(.13, 8), '#e2442f', 0, y + .82, -.2], [B(.4, .06, .1), a, 0, y - .24, .21]);
  if (kind === 'pig') p.push([S(.54), m, 0, y, -.2], [C(.21, .23, .22, 14), a, 0, y - .08, .36, Math.PI / 2], ...two(q => [[S(.05, 6), '#7d2f45', q * .08, y - .07, .48], [K(.2, .36, 8), a, q * .36, y + .46, -.12, .5, 0, q * -.5]]), ...eyes(.23, y + .13, .24, .12), [T(.13, .05, 10), a, 0, 1.15, -.78]);
  if (kind === 'bear') p.push([S(.6), m, 0, y, -.22], [S(.28), a, 0, y - .13, .28, 0, 0, 0, 1, .8, .8], [S(.11, 8), '#1d1b26', 0, y - .02, .5], ...two(q => [[S(.2), m, q * .44, y + .46, -.25], [S(.12), a, q * .44, y + .46, -.1]]), ...eyes(.23, y + .14, .3, .11), [S(.32), m, 0, 1.12, -.25, 0, 0, 0, 1.75, 1.3, 1.3]);
  if (kind === 'axolotl') p.push([S(.55), m, 0, y, -.2, 0, 0, 0, 1.12, .88, .95], ...two(q => [-1, 0, 1].map(i => [S(.13, 8), a, q * .72, y + .12 + i * .25, -.32, 0, 0, q * i * .5, 2.4, .55, .55])), ...eyes(.33, y + .08, .22, .1), [S(.09, 8), a, 0, y - .13, .3, 0, 0, 0, 2.2, .5, .5], [S(.2), m, 0, 1, -.95, 0, 0, 0, .5, 1.2, 2]);
  if (kind === 'frog') p.push([S(.56), m, 0, y - .06, -.2, 0, 0, 0, 1.1, .8, 1], [S(.45), a, 0, y - .22, .0, 0, 0, 0, 1.05, .5, 1], ...two(q => [[S(.23), m, q * .3, y + .4, -.05]]), ...eyes(.3, y + .43, .1, .15), [B(.5, .05, .1), '#2f5a22', 0, y - .12, .3]);
  return p;
}
function bodyParts(b, c) {
  const id = BODIES[b].id, dk = '#' + new THREE.Color(c).offsetHSL(0, 0, -.13).getHexString(), two = f => [-1, 1].flatMap(f), gold = '#e0a93b', p = [];
  p.push([C(.09, .09, 2.3, 8), '#4a4f5c', 0, .42, 1.05, 0, 0, Math.PI / 2], [C(.09, .09, 2.3, 8), '#4a4f5c', 0, .45, -.95, 0, 0, Math.PI / 2]);
  if (id === 'roadster') p.push([S(1), c, 0, .55, .1, 0, 0, 0, .82, .42, 1.75], [B(1.3, .3, 2.2), dk, 0, .42, -.1], [S(.5), c, 0, .85, -1.05, 0, 0, 0, 1.3, .8, .7], [C(.32, .4, .25, 14), gold, 0, .58, 1.72, Math.PI / 2], ...two(q => [[S(.18, 10), '#fff3b8', q * .45, .72, 1.45], [T(.5, .1, 14, Math.PI), c, q * 1.02, .5, 1.05, 0, Math.PI / 2], [C(.09, .12, .8, 8), gold, q * .4, .6, -1.7, Math.PI / 2 - .15]]), [B(.12, .06, 2), '#fff6e4', 0, .98, .62, .14]);
  if (id === 'tub') p.push([L([[.1, 0], [.65, .02], [.85, .3], [.95, .75], [1.05, .82], [.95, .86], [.82, .72], [.7, .35], [.1, .3]], 22), c, 0, .3, 0, 0, 0, 0, .95, .95, 1.6], ...two(q => [[S(.17, 8), gold, q * .55, .3, .9], [S(.17, 8), gold, q * .55, .3, -.9], [C(.1, .1, .1, 8), '#fff', q * .28, 1.3, 1.42]]), [C(.09, .09, .6, 8), gold, 0, 1.25, 1.45], [C(.09, .09, .42, 8), gold, 0, 1.52, 1.27, Math.PI / 2], ...[[.55, 1, .5], [-.5, 1, .7], [.6, 1, -.9], [-.6, 1.02, -.7], [.15, 1, -1.1], [-.2, .98, .95]].map(q => [S(.24, 8), '#ffffff', ...q]));
  if (id === 'loco') p.push([C(.55, .55, 1.7, 18), c, 0, .85, .85, Math.PI / 2], [C(.6, .6, .16, 18), gold, 0, .85, 1.7, Math.PI / 2], [C(.6, .6, .1, 18), gold, 0, .85, .55, Math.PI / 2], [S(.2, 10), '#fff3b8', 0, .95, 1.8], [C(.18, .15, .6, 10), '#46566b', 0, 1.6, 1.25], [C(.3, .2, .22, 10), gold, 0, 1.92, 1.25], [B(1.5, .5, 1.9), dk, 0, .55, -.6], ...two(q => [[B(.12, .5, 1.5), c, q * .72, 1, -.65]]), [B(1.5, .6, .12), c, 0, 1.05, -1.45], [K(.65, .5, 4), '#e2442f', 0, .35, 1.95, Math.PI / 2, Math.PI / 4, 0, 1.2, 1, .5]);
  p.push([T(.26, .05, 14), '#2a2c36', 0, 1.18, .55, -.9]);
  return p;
}
const wheelGeo = {}, keyGeo = {};
function buildKart(d, b) {
  const D = DRIVERS[d], g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const body = new THREE.Mesh(merge([...bodyParts(b, D.kart)]), matGloss), drv = new THREE.Mesh(merge(driverParts(D)), matGloss);
  body.castShadow = drv.castShadow = true; inner.add(body, drv);
  wheelGeo.g = wheelGeo.g || merge([[C(.45, .45, .4, 18), '#26262f', 0, 0, 0, 0, 0, Math.PI / 2], [C(.27, .27, .44, 12), '#fff6e4', 0, 0, 0, 0, 0, Math.PI / 2], [C(.12, .12, .48, 8), '#e2442f', 0, 0, 0, 0, 0, Math.PI / 2], [B(.45, .1, .46), '#e0a93b', 0, 0, 0]]);
  const wheels = [[1.08, 1.05], [-1.08, 1.05], [1.12, -.95], [-1.12, -.95]].map(([x, z], i) => { const h = new THREE.Group(), w = new THREE.Mesh(wheelGeo.g, matGloss); h.position.set(x, .45, z); if (i > 1) w.scale.setScalar(1.1); h.add(w); g.add(h); w.castShadow = true; return [h, w]; });
  keyGeo.g = keyGeo.g || merge([[C(.08, .08, .6, 8), '#e0a93b', 0, 0, .2, Math.PI / 2], [T(.27, .09, 14), '#ffcf4d', .33, 0, -.12], [T(.27, .09, 14), '#ffcf4d', -.33, 0, -.12]]);
  const key = new THREE.Mesh(keyGeo.g, matGloss); key.position.set(0, 1.35, -1.55); key.castShadow = true; inner.add(key);
  const bubble = new THREE.Mesh(S(2.15, 24), new THREE.MeshPhongMaterial({ color: '#bff4ff', transparent: true, opacity: .3, shininess: 160, specular: '#ffffff', depthWrite: false })); bubble.position.y = 1.2; bubble.visible = false; g.add(bubble);
  return { g, inner, drv, wheels, key, bubble };
}
