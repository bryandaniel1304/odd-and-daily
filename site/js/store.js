// The building: shopfront, room, furniture, lamps and where every product stands.
// x runs left to right, z = 0 is the shopfront, the room goes back to z = -17, y is up.
import * as THREE from 'three';
import { Kit, box, cyl, lathe, vessel, curve, sphere, tube, extrude, card, plane, rng, xf, shape } from './kit.js';
import { SIGN, SIGN_WIDTH } from './sign.js';
import { basket } from './basket.js';

export const ROOM = { x: 7, z: -17, h: 3.8 };
const OX = '#7a2024', OXD = '#5e171b', CREAM = '#f3e2c4', BLACK = '#1d1a19', BRASS = '#c49a52', OAKW = '#ffffff', WALL = '#efe6d8', BLUSH = '#dfb49b';
const { PI, sin, cos } = Math, H = PI / 2;

// Large flat surfaces: these get a light map each. o = corner, u/v = edges, px = light map size.
export const SHELLS = [
  { id: 'floor',   o: [-7, 0, 0],      u: [14, 0, 0],  v: [0, 0, -17],  tex: 'terrazzo', tile: 1.9, rough: .16, mirror: true, px: [560, 680], avg: [.672, .608, .533] },
  { id: 'ceiling', o: [-7, 3.8, -17],  u: [14, 0, 0],  v: [0, 0, 17],   tex: 'plaster', tile: 2.6, color: '#e9e2d6', rough: .95, px: [140, 170], avg: [.9, .9, .9] },
  { id: 'left',    o: [-7, 0, 0],      u: [0, 0, -17], v: [0, 3.8, 0],  tex: 'plaster', tile: 2.6, color: WALL, rough: .92, px: [408, 92], avg: [.9, .9, .9] },
  { id: 'right',   o: [7, 0, -17],     u: [0, 0, 17],  v: [0, 3.8, 0],  tex: 'plaster', tile: 2.6, color: BLUSH, rough: .92, px: [408, 92], avg: [.9, .9, .9] },
  { id: 'back',    o: [-7, 0, -17],    u: [14, 0, 0],  v: [0, 3.8, 0],  tex: 'plaster', tile: 2.6, color: WALL, rough: .92, px: [336, 92], avg: [.9, .9, .9] },
  { id: 'pave',    o: [-16, 0, 5.4],   u: [32, 0, 0],  v: [0, 0, -5.4], tex: 'paving', tile: 2.4, rough: 1, roughMap: 'paving_r', mirror: true, out: true, px: [768, 130], avg: [.085, .083, .085] },
  { id: 'road',    o: [-16, 0, 16],    u: [32, 0, 0],  v: [0, 0, -10.6], tex: 'paving', tile: 1.3, color: '#8b8f9c', rough: .8, roughMap: 'paving_r', mirror: true, out: true, px: [384, 128], avg: [.085, .083, .085] },
];

export function buildStore() {
  const inn = new Kit(), out = new Kit(), doorL = new Kit(), doorR = new Kit(), items = [], tags = {}, lights = [], solid = [], signs = [];
  let k = inn; const B = (w, h, d, o) => box(w, h, d, { seg: .14, b: .004, ...o });
  const block = (x0, x1, z0, z1) => solid.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1)]);
  const world = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(k.m).toArray(), dirw = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(k.m).toArray();
  const put = (pid, x, y, z, ry = 0, v = 0, t = {}) => items.push({ pid, v, m: k.m.clone().multiply(xf({ x, y, z, ry, order: 'YXZ', ...t })) });
  // Price card. On a shelf it clips to the front edge; on a table it leans on a little block.
  const tag = (pid, x, y, z, ry = 0, stand = false) => { const t = stand ? { x, y: y + .034, z, ry, rx: -.38, order: 'YXZ' } : { x, y, z, ry }; k.add(card(.09, .0563, 'tag:' + pid), 'print', '#ffffff', t); if (stand) k.add(box(.05, .014, .022, { b: .002 }), 'metal', BRASS, { x: x - .0055 * Math.sin(ry), y: y + .007, z: z - .0055 * Math.cos(ry), ry }); tags[pid] = k.m.clone().multiply(xf(t)); };
  const spot = (p, to, I, { c = [1, .80, .58], inner = 14, outer = 30, r = .035, head = true } = {}) => { const a = new THREE.Vector3(...p), d = new THREE.Vector3(...to).sub(a).normalize(); lights.push({ type: 'spot', p: a.toArray(), d: d.toArray(), i: c.map((v) => v * I), inner, outer, r });
    if (head) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d), e = new THREE.Euler().setFromQuaternion(q); const old = k.m; k.m = new THREE.Matrix4(); k.at({ x: p[0], y: p[1], z: p[2], rx: e.x, ry: e.y, rz: e.z }, () => { k.add(cyl(.038, .038, .13, { n: 18 }), 'paint', BLACK, { y: .012 }); k.add(cyl(.03, .03, .006, { n: 16, b: 0 }), 'glow', '#ffd7a8', { y: .008 }); }); k.add(cyl(.008, .008, ROOM.h - p[1], { n: 8 }), 'paint', BLACK, { x: p[0], y: p[1] + .06, z: p[2] }); k.m = old; } };
  const bulb = (p, I, c = [1, .74, .46], r = .05) => lights.push({ type: 'sphere', p, i: c.map((v) => v * I), r });
  const strip = (x, y, z, w, R, down = -1) => lights.push({ type: 'rect', p: world(x, y, z), u: dirw(1, 0, 0).map((v) => v * w / 2), v: dirw(0, 0, 1).map((v) => v * .009), n: dirw(0, down, .0), i: [1, .79, .55].map((v) => v * R) });
  const pendant = (x, y, z, r, c, I) => { const pr = [[r, 0], [r * .985, r * .16], [r * .8, r * .5], [r * .42, r * .74], [r * .13, r * .84]]; k.add(vessel([[r * .13 + .0001, r * .84]].concat([]).length ? pr : pr, .004, { n: 40 }), 'paint', c, { x, y, z }); void curve;
    k.add(cyl(r * .14, r * .1, .05, { n: 16 }), 'metal', BRASS, { x, y: y + r * .82, z }); k.add(cyl(.0035, .0035, ROOM.h - y - r * .86, { n: 6 }), 'paint', BLACK, { x, y: y + r * .86, z }); k.add(sphere(r * .22, { n: 18, m: 9 }), 'glow', '#ffcf94', { x, y: y + r * .3, z });
    lights.push({ type: 'spot', p: [x, y + r * .3, z], d: [0, -1, 0], i: [1, .76, .5].map((v) => v * I), inner: 40, outer: 74, r: r * .22 }); };
  const table = (x, z, w, d, h, { ry = 0, legs = 'post', c = OAKW } = {}) => k.at({ x, z, ry }, () => { k.add(B(w, .045, d, { b: .008, grain: 'x' }), 'oak', c, { y: h - .0225 }); k.add(B(w - .16, .07, .022), 'oak', c, { y: h - .08, z: d / 2 - .09 }); k.add(B(w - .16, .07, .022), 'oak', c, { y: h - .08, z: -d / 2 + .09 });
    for (const sx of [1, -1]) for (const sz of [1, -1]) k.add(cyl(.02, .032, h - .045, { n: 18, hs: 6 }), 'oak', c, { x: sx * (w / 2 - .09), z: sz * (d / 2 - .09) }); void legs; });
  const sign = (key, x, y, z, ry, w, h) => k.at({ x, y, z, ry }, () => { k.add(B(w + .05, h + .05, .03, { b: .006 }), 'oak', OAKW, { z: -.017 }); k.add(card(w, h, key, { seg: 5 }), 'print'); signs.push(key); });

  // ============ Shopfront (outside) ============
  k = out;
  for (const s of [1, -1]) {
    k.add(B(.5, 3.42, .36, { b: .01 }), 'enamel', OX, { x: s * 7.0, y: 1.71, z: .02 }); k.add(B(.34, 2.7, .02, { b: .008 }), 'enamel', OXD, { x: s * 7.0, y: 1.85, z: .2 }); k.add(B(.6, .3, .44, { b: .012 }), 'enamel', OXD, { x: s * 7.0, y: .15, z: .03 }); k.add(B(.62, .16, .46, { b: .02 }), 'enamel', OX, { x: s * 7.0, y: 3.36, z: .04 });
    k.add(B(.26, 3.42, .34, { b: .01 }), 'enamel', OX, { x: s * 1.36, y: 1.71, z: .01 }); k.add(B(.34, .26, .4, { b: .012 }), 'enamel', OXD, { x: s * 1.36, y: .13, z: .02 });
    // stall riser with raised panels, sill, frame and glazing bars
    const x0 = 1.49, x1 = 6.75, cx = s * (x0 + x1) / 2, w = x1 - x0;
    k.add(B(w, .52, .2), 'enamel', OX, { x: cx, y: .26, z: -.02 }); k.add(B(w + .06, .055, .34, { b: .012 }), 'enamel', OXD, { x: cx, y: .55, z: .02 });
    for (let i = 0; i < 4; i++) { const px = s * (x0 + w * (i + .5) / 4); k.add(B(w / 4 - .16, .3, .025, { b: .01 }), 'enamel', OXD, { x: px, y: .27, z: .085 }); k.add(B(w / 4 - .3, .17, .02, { b: .009 }), 'enamel', OX, { x: px, y: .27, z: .1 }); }
    for (let i = 1; i < 3; i++) k.add(B(.05, 2.5, .09, { b: .01 }), 'enamel', OX, { x: s * (x0 + w * i / 3), y: 1.8, z: -.03 });
    k.add(B(w, .055, .1, { b: .01 }), 'enamel', OX, { x: cx, y: 2.52, z: -.03 }); k.add(B(w, .1, .12, { b: .01 }), 'enamel', OX, { x: cx, y: 3.02, z: -.03 });
    k.add(plane(w, 2.45, 3), 'glass', '#f7fbfa', { x: cx, y: 1.8, z: -.03 });
    k.add(card(.3, .3, 'hours'), 'print', '#ffffff', { x: s > 0 ? 1.8 : -9e3, y: 1.45, z: -.022 });
    // wall lamps on the inner pilasters
    k.at({ x: s * 1.36, y: 2.35, z: .19 }, () => { k.add(cyl(.05, .05, .02, { n: 24 }), 'metal', BRASS, { rx: H }); k.add(tube([[0, 0, .01], [0, .03, .08], [0, .1, .12]], .009, { n: 8, seg: 12 }), 'metal', BRASS); k.add(cyl(.032, .036, .03, { n: 20 }), 'metal', BRASS, { y: .09, z: .12 }); k.add(sphere(.075, { n: 24, m: 14 }), 'glow', '#ffcb8c', { y: .185, z: .12 }); }); bulb([s * 1.36, 2.535, .31], 1.5, undefined, .075);
    // neighbours
    const nx = s * 11.6; k.add(B(8.7, 9.5, .5, { seg: .7 }), s > 0 ? 'plaster' : 'brick', s > 0 ? '#8d8f95' : '#c9b8b0', { x: nx, y: 4.75, z: -.3 }); k.add(B(5.4, 2.5, .1, { seg: .5 }), 'paint', '#1b2233', { x: nx, y: 1.55, z: 0 }); k.add(B(5.7, .5, .16, { seg: .5 }), 'paint', s > 0 ? '#22384a' : '#2c2b30', { x: nx, y: 3.15, z: .04 });
    for (let i = -1; i < 3; i++) k.add(B(.09, 2.5, .14, { seg: .5 }), 'paint', s > 0 ? '#2b4558' : '#37353b', { x: nx - 1.4 + i * 1.8, y: 1.55, z: .02 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const lit = (i + j * 2 + (s > 0)) % 4 === 0; k.add(B(1.1, 1.5, .06, { seg: .6 }), lit ? 'glowsoft' : 'gloss', lit ? '#c98a4e' : '#10182a', { x: nx - 2.4 + i * 2.4, y: 5 + j * 2.4, z: -.02 }); k.add(B(1.3, .09, .2, { seg: .6 }), 'paint', '#a9a39b', { x: nx - 2.4 + i * 2.4, y: 4.2 + j * 2.4, z: 0 }); k.add(B(.05, 1.5, .08, { seg: .6 }), 'paint', '#d9d4ca', { x: nx - 2.4 + i * 2.4, y: 5 + j * 2.4, z: 0 }); }
  }
  // door frame, fascia, cornice, letters
  k.add(B(2.5, .1, .2, { b: .01 }), 'enamel', OX, { y: 2.66, z: -.02 }); k.add(B(2.5, .1, .12, { b: .01 }), 'enamel', OX, { y: 3.05, z: -.03 }); k.add(plane(2.46, .32, 2), 'glass', '#f7fbfa', { y: 2.86, z: -.03 }); k.add(B(2.46, .022, .5, { b: .004 }), 'metal', '#8b8680', { y: .006, z: -.05 });
  k.add(B(14.5, .34, .24, { seg: .22 }), 'enamel', OX, { y: 3.24, z: .02 }); k.add(B(14.5, .92, .16, { seg: .13, b: .012 }), 'enamel', OX, { y: 3.87, z: .1 }); k.add(B(14.62, .06, .24, { seg: .2, b: .014 }), 'enamel', OXD, { y: 3.42, z: .12 });
  k.add(B(14.7, .1, .4, { seg: .2, b: .02 }), 'enamel', OXD, { y: 4.38, z: .2 }); k.add(B(14.8, .08, .56, { seg: .2, b: .02 }), 'enamel', OX, { y: 4.47, z: .26 }); for (let i = 0; i < 48; i++) k.add(box(.12, .08, .12, { b: .008 }), 'enamel', OX, { x: -7.05 + i * .3, y: 4.29, z: .22 });
  { const sp = new THREE.ShapePath(); for (const c of SIGN) c[0] === 'M' ? sp.moveTo(c[1], c[2]) : c[0] === 'L' ? sp.lineTo(c[1], c[2]) : c[0] === 'Q' ? sp.quadraticCurveTo(c[1], c[2], c[3], c[4]) : c[0] === 'C' ? sp.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]) : 0;
    const S = 4.7 / SIGN_WIDTH; for (const sh of sp.toShapes(true)) { const f = (p) => p.getPoints(7).map((q) => new THREE.Vector2(q.x * S, q.y * S)); const n = new THREE.Shape(f(sh)); n.holes = sh.holes.map((q) => new THREE.Path(f(q))); k.add(extrude(n, .055, { b: .006 }), 'enamel', CREAM, { y: 3.66, z: .222 }); } }
  for (let i = -2; i <= 2; i++) { const x = i * 1.45; k.add(tube([[x, 4.5, .4], [x, 4.8, .46], [x, 4.98, .74], [x, 4.9, 1.0], [x, 4.8, 1.06]], .012, { n: 8, seg: 24 }), 'paint', BLACK); k.at({ x, y: 4.73, z: 1.07, rx: .62 }, () => { k.add(vessel([[.13, -.06], [.128, -.05], [.09, .02], [.04, .06], [.022, .075]], .003, { n: 28 }), 'paint', BLACK); k.add(sphere(.035, { n: 14, m: 8 }), 'glow', '#ffd19a', { y: -.02 }); }); spot([x, 4.68, 1.04], [x, 3.72, .2], 3.4, { inner: 30, outer: 62, r: .04, head: false }); }
  // brick storey with sash windows
  k.add(B(14.5, 5.2, .3, { seg: .32 }), 'brick', '#ffffff', { y: 7.1, z: -.15 }); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const x = -5.1 + i * 3.4, y = 5.95 + j * 2.55, lit = (i * 3 + j) % 4; k.at({ x, y, z: .02 }, () => { k.add(B(1.2, 1.7, .04, { seg: .4 }), lit < 2 ? 'glowsoft' : 'gloss', ['#e0a060', '#c98549', '#121b30', '#0f1728'][lit]); if (lit < 2) for (const s of [1, -1]) k.add(B(.3, 1.66, .03, { seg: .4 }), 'fabric', '#a2573f', { x: s * .43, z: .03 });
    for (const s of [1, -1]) k.add(B(.09, 1.86, .12, { seg: .4 }), 'paint', '#e9e0d0', { x: s * .62 }); for (const yy of [.9, -.9, 0]) k.add(B(1.3, yy ? .1 : .06, .1, { seg: .4 }), 'paint', '#e9e0d0', { y: yy }); k.add(B(.035, 1.7, .07, { seg: .4 }), 'paint', '#e9e0d0'); k.add(B(1.5, .1, .26, { seg: .4 }), 'plaster', '#cdc3b4', { y: -1.0, z: .06 }); k.add(B(1.6, .22, .12, { seg: .4 }), 'plaster', '#cdc3b4', { y: 1.05, z: .02 }); }); }
  // pavement furniture
  k.add(B(32, .14, .2, { seg: .4 }), 'plaster', '#6d6a68', { y: -.062, z: 5.4 }); k.at({ x: 2.75, z: 1.75, ry: -.42 }, () => { for (const s of [1, -1]) k.at({ rx: s * -.17, z: s * .155 }, () => { k.add(B(.6, .94, .024, { b: .005, seg: .2 }), 'oak', OAKW, { y: .5 }); if (s > 0) k.add(card(.52, .766, 'aboard', { seg: 4 }), 'print', '#ffffff', { y: .53, z: .0135 }); }); });
  put('olive', -2.05, 0, .62, .4); put('olive', 2.05, 0, .62, 2.2); block(-2.4, -1.7, .2, 1); block(1.7, 2.4, .2, 1); block(2.35, 3.15, 1.3, 2.2);
  for (const x of [-7.6, 9.4]) { k.at({ x, z: 4.7 }, () => { k.add(lathe([[0, 0], [.13, 0], [.13, .1], [.09, .16], [.07, .6], [.045, .7], [.036, 3.3], [.06, 3.36], [.06, 3.42], [0, 3.42]], { n: 18 }), 'paint', BLACK); k.add(sphere(.2, { n: 24, m: 14 }), 'glow', '#ffd29c', { y: 3.62 }); k.add(cyl(.12, .03, .1, { n: 18 }), 'paint', BLACK, { y: 3.8 }); }); bulb([x, 3.62, 4.7], 15, [1, .72, .44], .2); }
  k.add(new THREE.PlaneGeometry(64, 13), 'street', '#ffffff', { y: 6.2, z: 19, ry: PI });
  // sliding doors: each leaf slides 1.1 m
  for (const [kk, s] of [[doorL, -1], [doorR, 1]]) { k = kk; for (const x of [.04, 1.12]) k.add(B(.08, 2.56, .05, { b: .006, seg: .5 }), 'enamel', OX, { x: s * x + s * .03, y: 1.3, z: -.09 }); k.add(B(1.16, .1, .05, { b: .006, seg: .5 }), 'enamel', OX, { x: s * .6, y: 2.56, z: -.09 }); k.add(B(1.16, .2, .05, { b: .006, seg: .5 }), 'enamel', OX, { x: s * .6, y: .12, z: -.09 }); k.add(plane(1.02, 2.3, 2), 'glass', '#f7fbfa', { x: s * .6, y: 1.36, z: -.09 }); k.add(tube([[s * .15, .95, -.06], [s * .15, .98, -.02], [s * .15, 1.4, -.02], [s * .15, 1.43, -.06]], .011, { n: 10, seg: 24 }), 'metal', BRASS); }

  // ============ Room ============
  k = inn;
  for (const s of [1, -1]) { k.add(B(5.7, .56, .1, { seg: .2 }), 'plaster', WALL, { x: s * 4.2, y: .28, z: -.2 }); k.add(B(.26, 3.8, .16, { seg: .2 }), 'plaster', WALL, { x: s * 1.38, y: 1.9, z: -.22 }); k.add(B(.3, 3.8, .16, { seg: .2 }), 'plaster', WALL, { x: s * 6.86, y: 1.9, z: -.22 }); }
  k.add(B(14, .74, .1, { seg: .2 }), 'plaster', WALL, { y: 3.44, z: -.2 });
  for (const s of [1, -1]) { k.add(B(.02, .12, 17, { seg: .25 }), 'paint', '#e4d9c8', { x: s * 6.99, y: .06, z: -8.5 }); } k.add(B(14, .12, .02, { seg: .25 }), 'paint', '#e4d9c8', { y: .06, z: -16.99 });
  for (const x of [-4.6, 0, 4.6]) k.add(box(.035, .03, 15.6, { b: .003 }), 'paint', BLACK, { x, y: 3.785, z: -8.4 });
  k.add(plane(2.3, 1.4), 'fabric', '#4a3f3b', { y: .006, z: -.95, rx: -H });

  for (let i = 0; i < 8; i++) k.add(B(14, .2, .11, { seg: .3, b: .006 }), 'oak', '#c9a27c', { y: 3.7, z: -1.3 - i * 2.05 });

  // window displays
  for (const s of [1, -1]) { k.add(B(4.9, .42, 1.15, { b: .006 }), 'oak', OAKW, { x: s * 4.25, y: .21, z: -.86 }); block(s * 1.8, s * 6.75, -.2, -1.45); }
  put('chair', -4.4, .42, -.85, .35, 0); put('floorlamp', -5.6, .42, -.95, -.2, 1); put('sidetable', -3.35, .42, -.75, 0, 2); put('vase', -3.35, .9, -.75, 1, 1); put('monstera', -2.35, .42, -.95, 1.2);
  k.add(B(.6, .42, .6), 'enamel', OX, { x: 2.75, y: .63, z: -.8 }); k.add(B(.6, .22, .6), 'enamel', OX, { x: 3.75, y: .53, z: -.8 }); k.add(B(.6, .56, .6), 'enamel', OX, { x: 4.75, y: .7, z: -.8 });
  put('lamp', 2.75, .84, -.8, 0, 1); put('radio', 3.75, .64, -.78, .3, 0); put('turntable', 4.75, .98, -.8, .25); put('backpack', 5.75, .42, -.8, .3, 2); put('casserole', 3.75, .42, -.4, 0, 1);

  // kitchen: oak shelving along the left wall
  const bay = (w, d, ys, top, c = OAKW) => { for (const s of [1, -1]) k.add(B(.03, top, d, { grain: 'y' }), 'oak', c, { x: s * w / 2, y: top / 2, z: d / 2 }); k.add(B(w, top - .1, .016, { grain: 'x' }), 'oak', c, { y: top / 2 + .05, z: .008 });
    k.add(B(w, .09, d - .05), 'oak', c, { y: .045, z: d / 2 - .02 }); for (const y of [...ys, top]) { k.add(B(w - .03, .028, d - .01, { seg: .075 }), 'oak', c, { y: y - .014, z: d / 2 }); if (y > .5) { k.add(box(w - .12, .008, .014, { b: .001 }), 'glowsoft', '#ffd7a4', { y: y - .033, z: d - .035 }); strip(0, y - .039, d - .035, w - .12, 13); } } };
  const Y = [.42, .9, 1.36, 1.8];
  k.at({ x: -7, z: -5.25, ry: H }, () => { for (const [i, x] of [1.95, 0, -1.95].entries()) k.at({ x }, () => { bay(1.95, .38, Y, 2.24); const f = .385;
      if (i === 0) { // nearest the door
        for (let j = 0; j < 16; j++) put('mug', -.77 + (j % 8) * .22 + (j > 7 ? .06 : 0), Y[2], j > 7 ? .12 : .27, .5 - (j * 7 % 5) * .25, (j * 5 + (j >> 2)) % 3); tag('mug', -.04, Y[2] - .012, f);
        for (let j = 0; j < 4; j++) put('kettle', -.62 + j * .42, Y[1], .2, .5, [0, 2, 1, 0][j]); tag('kettle', 0, Y[1] - .012, f);
        for (let j = 0; j < 4; j++) put('casserole', -.63 + j * .42, Y[0], .2, 0, [0, 1, 2, 0][j]); tag('casserole', 0, Y[0] - .012, f); for (let j = 0; j < 5; j++) put('vase', -.68 + j * .34, Y[3], j % 2 ? .24 : .16, j, [0, 2, 1, 0, 2][j]); }
      if (i === 1) { for (let j = 0; j < 9; j++) put('carafe', -.74 + j * .185, Y[2], j % 2 ? .13 : .25, 0, [0, 1, 0, 2, 0, 1, 0, 0, 2][j]); tag('carafe', 0, Y[2] - .012, f); for (const [x, n, v] of [[-.64, 3, 0], [-.22, 2, 2], [.2, 3, 1], [.62, 2, 0]]) for (let j = 0; j < n; j++) put('plates', x, Y[1] + j * .0345, .2, j, v); tag('plates', 0, Y[1] - .012, f);
        for (const [x, n, v] of [[-.6, 3, 0], [0, 2, 1], [.6, 3, 0]]) for (let j = 0; j < n; j++) put('bowl', x, Y[0] + j * .03, .2, j, v); tag('bowl', 0, Y[0] - .012, f); for (let j = 0; j < 12; j++) put('mill', -.75 + (j % 6) * .28 + (j > 5 ? .12 : 0), Y[3], j > 5 ? .13 : .25, 0, (j + (j > 5)) % 3); tag('mill', 0, Y[3] - .012, f); }
      if (i === 2) { for (let j = 0; j < 22; j++) put('candle', -.76 + (j % 11) * .15, Y[2], j > 10 ? .13 : .26, -.1 + (j % 5) * .06, 0); tag('candle', 0, Y[2] - .012, f); for (let j = 0; j < 8; j++) put('board', -.72 + j * .205, Y[1] - .003, .12, 0, (j >> 1) % 2, { rx: -.17, z: .14 + (j % 2) * .06 }); tag('board', 0, Y[1] - .012, f); for (let j = 0; j < 3; j++) k.at({ x: -.55 + j * .55, y: Y[0], z: .19 }, () => { k.add(vessel([[.13, 0], [.15, .02], [.17, .2]], .01, { n: 30 }), 'wicker', '#d6b98d'); }); put('can', -.45, Y[3], .19, .2, 2); put('can', .15, Y[3], .19, .2, 0); put('can', .75, Y[3], .19, .2, 1); } }); });
  block(-7, -6.55, -2.2, -8.25); k.add(B(.03, .3, 5.9), 'oak', OAKW, { x: -6.63, y: 2.4, z: -5.25 }); sign('dept:kitchen', -6.6, 2.4, -5.25, H, 1.1, .258);
  // laid table
  k.at({ x: -3.75, z: -5.4 }, () => { k.add(lathe([[0, .72], [.66, .72], [.69, .735], [.69, .75], [.68, .76], ...[.55, .4, .25, .1].map((r) => [r, .76]), [0, .76]], { n: 72 }), 'oak', OAKW); k.add(lathe([[0, 0], [.3, 0], [.31, .015], [.29, .03], ...curve([[.12, .05], [.06, .2], [.055, .45], [.12, .72]], 12), [0, .72]], { n: 40 }), 'enamel', OXD);
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + .5; put('plates', sin(a) * .42, .76, cos(a) * .42, 0, 1); put('mug', sin(a + .55) * .53, .76, cos(a + .55) * .53, a, i % 3); } put('carafe', .06, .76, -.05, 0, 1); put('bowl', -.16, .76, .1, 0, 1); }); pendant(-3.75, 1.75, -5.4, .3, OX, 9); block(-4.45, -3.05, -4.7, -6.1);

  // just in: oval table inside the door
  k.at({ z: -4.3 }, () => { table(0, 0, 2.5, 1.15, .84); put('lamp', -.72, .84, -.08, 0, 0); tag('lamp', -.72, .84, .4, 0, true); put('lamp', -1.02, .84, -.3, 0, 2); put('vase', -.12, .84, -.1, 0, 0); put('vase', .1, .84, -.3, 1, 1); tag('vase', -.1, .84, .4, 0, true); put('camera', .48, .84, .1, -.2, 0); put('camera', .72, .84, -.12, .3, 1); tag('camera', .5, .84, .4, 0, true); put('throw', .95, .84, -.3, 0, 1); put('candle', -.42, .84, .22, .2, 0); });
  block(-1.3, 1.3, -3.68, -4.92); k.at({ x: 0, y: 2.62, z: -4.3 }, () => { for (const s of [1, -1]) k.add(cyl(.003, .003, 1.0, { n: 6 }), 'paint', BLACK, { x: s * .5, y: .17 }); }); sign('new', 0, 2.62, -4.27, 0, 1.2, .33);

  // sound and desk: long island
  k.at({ z: -9.1 }, () => { table(0, 0, 3.5, 1.3, .82); k.add(B(3.1, .16, .32), 'oak', OAKW, { y: .9, z: 0 }); const F = .32, top = .98; const stand = (x, y, z, ry) => k.at({ x, y, z, ry }, () => { k.add(cyl(.055, .053, .014, { n: 28 }), 'oak', '#7a5238'); k.add(cyl(.007, .007, .2, { n: 12 }), 'metal', BRASS, { y: .01 }); k.add(tube([[-.034, .2, 0], [0, .2095, 0], [.034, .2, 0]], .009, { n: 10, seg: 8 }), 'oak', '#7a5238'); });
    put('turntable', -1.2, .82, F + .02, .08); tag('turntable', -1.2, .82, .58, 0, true); for (const [x, v] of [[-.62, 0], [-.34, 1], [-.06, 2]]) { stand(x, .82, F, .25); put('headphones', x, .848, F, .25, v); } tag('headphones', -.34, .82, .58, 0, true);
    put('radio', .42, .82, F, -.1, 0); put('radio', .76, .82, F, -.1, 2); tag('radio', .58, .82, .58, 0, true); put('notebooks', 1.18, .82, F + .02, .12); put('notebooks', 1.44, .82, F, -.1); tag('notebooks', 1.3, .82, .58, 0, true);
    put('speaker', -1.36, top, 0, .15); put('speaker', -.5, top, 0, -.1); tag('speaker', -.95, top, .1, 0, true); put('desklamp', .3, top, -.02, .1, 0); put('desklamp', 1.02, top, -.02, .1, 1); tag('desklamp', .68, top, .1, 0, true); put('monstera', 1.42, top, 0, .5);
    k.at({ ry: PI }, () => { put('camera', -1.2, .82, F, .2, 2); put('camera', -.9, .82, F, -.2, 0); put('turntable', -.2, .82, F, 0); put('radio', .5, .82, F, .1, 1); stand(.95, .82, F, .1); put('headphones', .95, .848, F, .1, 1); stand(1.25, .82, F, -.1); put('headphones', 1.25, .848, F, -.1, 0); }); });
  block(-1.8, 1.8, -8.4, -9.8); for (const x of [-1.1, 0, 1.1]) pendant(x, 2.15, -9.1, .19, BLACK, 7);
  k.at({ y: 2.75, z: -9.1 }, () => { for (const s of [1, -1]) k.add(cyl(.003, .003, .92, { n: 6 }), 'paint', BLACK, { x: s * .55, y: .12 }); }); sign('dept:sound', 0, 2.75, -9.07, 0, 1.3, .305);

  // living: a corner to sit in
  k.at({ x: -4.55, z: -12.3 }, () => { k.add(new THREE.PlaneGeometry(3.1, 2.13, 24, 16), 'rug', '#ffffff', { y: .008, rx: -H }); put('chair', -.85, 0, -.3, .55, 0); tag('chair', -.4, .34, .62, .3); k.add(box(.012, .34, .012, { b: .002 }), 'metal', BRASS, { x: -.4, y: .17, z: .612 }); put('chair', .95, 0, -.35, -.55, 1); put('sidetable', .05, 0, -.42, 0, 0); put('candle', .1, .48, -.38, 0, 0); put('mug', -.05, .48, -.46, 1, 2); tag('sidetable', -.02, .465, -.2); put('floorlamp', -1.55, 0, -.62, -.5, 0); tag('floorlamp', -1.55, .34, .1, .4); k.add(box(.012, .34, .012, { b: .002 }), 'metal', BRASS, { x: -1.55, y: .17, z: .092, ry: .4 }); put('cushion', .95, .43, -.37, -.55, 2, { rx: -.32 }); });
  block(-5.95, -4.95, -12.1, -13.1); block(-4.0, -3.05, -12.1, -13.15); block(-4.75, -4.25, -12.45, -13.0); block(-6.3, -5.95, -12.7, -13.2);
  k.at({ x: -7, z: -10.4, ry: H }, () => { k.add(B(2.3, .5, .42, { b: .006 }), 'oak', OAKW, { y: .42, z: .24 }); for (const x of [-1, 1]) for (const z of [.08, .4]) k.add(cyl(.012, .018, .17, { n: 12 }), 'paint', BLACK, { x, z }); for (let i = 1; i < 4; i++) k.add(box(.004, .44, .004, { b: .0005 }), 'soil', '#5a4630', { x: -1.15 + i * .575, y: .42, z: .4515 });
    put('throw', -.8, .67, .24, 0, 0); put('throw', -.8, .776, .24, .04, 2); tag('throw', -.8, .67, .42, 0, true); put('lamp', -.2, .67, .22, 0, 1); put('vase', .15, .67, .24, 0, 2); put('cushion', .55, .665, .16, .1, 0, { rx: -.16 }); put('cushion', .85, .665, .2, -.1, 1, { rx: -.2 }); tag('cushion', .7, .67, .42, 0, true);
    put('clock', -.62, 1.55, 0, 0, 0); put('clock', -.2, 1.72, 0, 0, 1); put('clock', .22, 1.55, 0, 0, 2); tag('clock', -.2, 1.42, .004); for (const [x, key] of [[.78, 'poster1']]) { k.add(B(.5, .65, .02), 'oak', '#7a5238', { x, y: 1.75, z: .012 }); k.add(card(.45, .6, key, { seg: 4 }), 'print', '#ffffff', { x, y: 1.75, z: .0235 }); } }); block(-7, -6.5, -9.2, -11.6); sign('dept:living', -6.96, 2.75, -11.6, H, 1.3, .305);
  k.at({ x: -7, z: -14.6, ry: H }, () => { k.add(B(1.5, .06, .46), 'oak', OAKW, { y: .43, z: .27 }); for (const x of [-.65, .65]) k.add(B(.05, .4, .42), 'oak', OAKW, { x, y: .2, z: .27 }); put('cushion', -.45, .455, .2, .15, 2, { rx: -.25 }); put('cushion', 0, .455, .2, -.1, 0, { rx: -.25 }); put('throw', .48, .46, .27, 0, 1); k.add(B(.5, .65, .02), 'oak', '#7a5238', { y: 1.7, z: .012 }); k.add(card(.45, .6, 'poster2', { seg: 4 }), 'print', '#ffffff', { y: 1.7, z: .0235 }); }); block(-7, -6.45, -13.8, -15.4);
  put('olive', -6.3, 0, -16.2, 1);

  // wear: rails, shelves and pegs along the right wall
  const rail = (w, pid, vs) => { for (const s of [1, -1]) k.add(tube([[s * w / 2, 0, .34], [s * w / 2, 1.72, .34]], .013, { n: 12, seg: 12 }), 'paint', BLACK); for (const s of [1, -1]) k.add(box(.05, .014, .46, { b: .004 }), 'paint', BLACK, { x: s * w / 2, y: .007, z: .34 }); k.add(tube([[-w / 2 - .02, 1.72, .34], [w / 2 + .02, 1.72, .34]], .013, { n: 12, seg: 20 }), 'paint', BLACK); vs.forEach((v, i) => put(pid, -w / 2 + .16 + i * .125, 1.72 - (pid === 'jacket' ? .863 : .813), .34, H + sin(i * 7) * .07, v)); };
  k.at({ x: 7, z: -3.3, ry: -H }, () => { k.add(B(2.3, 2.3, .025, { grain: 'y' }), 'oak', OAKW, { y: 1.2, z: .014 }); rail(1.15, 'jacket', [0, 0, 1, 1, 2, 2, 0]); k.at({ x: .82 }, () => { k.add(tube([[0, 1.83, .02], [0, 1.83, .16], [0, 1.84, .24]], .008, { n: 8, seg: 8 }), 'metal', BRASS); put('jacket', 0, .965, .17, 0, 1); tag('jacket', 0, .88, .032); }); }); block(7, 6.35, -2.1, -4.5);
  k.at({ x: 7, z: -5.65, ry: -H }, () => { bay(1.95, .4, Y, 2.24); const f = .405; for (let c = 0; c < 4; c++) for (let j = 0; j < 2 + (c % 2); j++) put('sweater', -.66 + c * .44, Y[1] + j * .0935, .2, (c + j) % 2 * .04, [0, 1, 2, 0][c]); tag('sweater', -.0, Y[1] - .012, f); for (let j = 0; j < 4; j++) put('beanie', -.76 + j * .24, Y[2], .2, 0, [0, 1, 2, 0][j]); tag('beanie', -.3, Y[2] - .012, f); put('cap', .34, Y[2] + .02, .17, -.15, 0); put('cap', .64, Y[2] + .02, .17, .1, 1); tag('cap', .5, Y[2] - .012, f); for (let j = 0; j < 4; j++) put('sneakers', -.6 + j * .4, Y[0], .2, .25, [0, 1, 2, 0][j]); tag('sneakers', 0, Y[0] - .012, f); put('cap', -.6, Y[3] + .02, .17, .2, 2); put('cap', -.25, Y[3] + .02, .17, -.2, 0); put('backpack', .5, Y[3], .2, -.2, 1, { s: .82 }); }); block(7, 6.55, -4.6, -6.7);
  k.at({ x: 7, z: -7.95, ry: -H }, () => { k.add(B(2.3, 2.3, .025, { grain: 'y' }), 'oak', OAKW, { y: 1.2, z: .014 }); k.at({ x: -.2 }, () => rail(1.15, 'tee', [0, 0, 1, 1, 2, 2, 0])); k.at({ x: .78 }, () => { k.add(tube([[0, 1.78, .02], [0, 1.78, .14], [0, 1.79, .2]], .008, { n: 8, seg: 8 }), 'metal', BRASS); put('tee', 0, .965, .14, 0, 1); tag('tee', 0, .9, .032); }); }); block(7, 6.35, -6.8, -9.1);
  k.at({ x: 7, z: -10.15, ry: -H }, () => { k.add(B(1.7, .14, .03), 'oak', OAKW, { y: 1.72, z: .02 }); for (const x of [-.62, -.2, .28, .68]) k.add(cyl(.014, .017, .09, { n: 14 }), 'oak', '#7a5238', { x, y: 1.72, z: .03, rx: H }); put('tote', -.62, 1.065, .085, 0, 0); put('tote', -.2, 1.065, .085, 0, 1); tag('tote', -.41, 1.0, .012); put('backpack', .28, 1.29, .15, 0, 0); put('backpack', .68, 1.29, .15, 0, 1); tag('backpack', .48, 1.2, .012); k.add(B(1.7, .4, .4, { b: .006 }), 'oak', OAKW, { y: .2, z: .22 }); put('sneakers', -.5, .4, .24, .4, 1); put('sneakers', 0, .4, .24, .2, 2); put('beanie', .5, .4, .22, 0, 1); }); block(7, 6.55, -9.25, -11.05);
  sign('dept:wear', 6.96, 2.75, -5.65, -H, 1.3, .305);
  // shoe plinth in the aisle
  k.at({ x: 4.05, z: -5.7 }, () => { k.add(B(1.0, .34, 1.9, { b: .006 }), 'enamel', OX, { y: .17 }); k.add(B(.6, .3, 1.2, { b: .006 }), 'enamel', OX, { y: .49 }); for (const [x, y, z, r, v] of [[0, .64, .38, .5, 0], [0, .64, 0, .5, 1], [.02, .64, -.38, .5, 2], [-.38, .34, .55, .7, 2], [-.38, .34, -.1, .7, 0], [.38, .34, .3, .3, 1]]) put('sneakers', x, y, z, r, v); put('backpack', 0, .34, .78, .1, 0); }); block(3.5, 4.6, -4.7, -6.7);

  // plants: stepped stand under slats
  k.at({ x: 7, z: -13.9, ry: -H }, () => { for (let i = 0; i < 22; i++) k.add(B(.045, 2.6, .03, { grain: 'y' }), 'oak', OAKW, { x: -2.0 + i * .19, y: 1.3, z: .03 }); [[.3, 1.35], [.62, .9], [.94, .45]].forEach(([y, d]) => { k.add(B(3.2, .035, .46, { b: .005 }), 'oak', OAKW, { x: -.3, y, z: d - .2 }); for (const x of [-1.75, 1.15]) k.add(B(.04, y, .4), 'oak', OAKW, { x, y: y / 2, z: d - .2 }); }); const a = .318, b = .638, c = .958;
    put('monstera', -1.45, c, .25, 0); put('snake', -.75, c, .25, 0, 1); put('monstera', -.05, c, .25, 2); put('snake', .75, c, .25, 1, 0); put('cactus', -1.3, b, .72, .2); put('can', -.65, b, .7, .3, 0); tag('can', -.65, b - .012, .935); put('snake', .1, b, .7, 0, 0); tag('snake', .1, b - .012, .935); put('monstera', .85, b, .7, 1); put('cactus', -1.35, a, 1.17, 0); tag('cactus', -1.35, a - .012, 1.385); put('snake', -.75, a, 1.15, 2, 2); put('cactus', -.2, a, 1.17, .4); put('monstera', .55, a, 1.17, .7); tag('monstera', .55, a - .012, 1.385); put('can', 1.0, a, 1.17, .3, 1); put('olive', 1.75, 0, .6, 1); tag('olive', 1.55, .24, .82, .2); k.add(box(.012, .24, .012, { b: .002 }), 'metal', BRASS, { x: 1.55, y: .12, z: .813 }); }); block(7, 5.55, -12.0, -16.2); sign('dept:plants', 6.9, 2.95, -13.6, -H, 1.3, .305);

  // checkout
  k.at({ z: -14.5 }, () => { k.add(B(3.4, .96, .72, { b: .006, seg: .1 }), 'tile', '#8f2a2d', { y: .52 }); k.add(B(3.4, .06, .66), 'paint', BLACK, { y: .03 }); k.add(B(3.56, .045, .84, { b: .01, seg: .1 }), 'oak', OAKW, { y: 1.02 }); const top = 1.043;
    k.at({ x: .62, y: top, z: .2, rx: -.0 }, () => { k.add(box(.085, .022, .16, { b: .008 }), 'paint', BLACK, { y: .03, rx: .22 }); k.add(box(.066, .003, .05, { b: .001 }), 'glowsoft', '#8fb7a4', { y: .049, z: -.036, rx: .22 }); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) k.add(box(.015, .004, .009, { b: .001 }), 'paint', '#d8d2c8', { x: (c - 1) * .021, y: .041 - r * .0031, z: .008 + r * .0145, rx: .22 }); });
    k.at({ x: 1.12, y: top, z: -.05, ry: PI - .3 }, () => { k.add(cyl(.09, .09, .012, { n: 30 }), 'metal', '#b9b6b0'); k.add(box(.022, .14, .022, { b: .004 }), 'metal', '#b9b6b0', { y: .07 }); k.add(box(.29, .2, .014, { b: .006 }), 'paint', BLACK, { y: .2, z: .02, rx: -.25 }); k.add(box(.265, .175, .002, { b: .0005 }), 'glowsoft', '#efe0c8', { y: .2, z: .0285, rx: -.25 }); });
    k.add(card(.24, .16, 'thanks', { seg: 3 }), 'print', '#ffffff', { x: 1.1, y: top + .2, z: -.018, rx: .12, ry: -.02 }); k.at({ x: 1.52, y: top, z: .16 }, () => { for (let i = 0; i < 9; i++) k.add(box(.24, .004, .32, { b: .001 }), 'paper', i % 2 ? '#c79a66' : '#cfa572', { y: .003 + i * .0052, ry: sin(i * 3) * .03 }); }); put('snake', -1.5, top, -.1, 0, 0, { s: .8 }); put('candle', -1.2, top, .22, .2); put('candle', -1.09, top, .26, -.1); });
  block(-1.85, 1.85, -13.95, -17); k.add(B(5.2, 2.75, .03, { seg: .16, b: .004 }), 'tile', '#8f2a2d', { y: 1.375, z: -16.98 }); for (const y of [1.25, 1.75]) { k.add(B(3.2, .035, .26), 'oak', OAKW, { y, z: -16.83 }); strip(0, y - .03, -16.75, 3.0, 9); }
  { const R = rng(9); for (let i = 0; i < 9; i++) { const w = .16 + R() * .1, h = .2 + R() * .14; k.add(B(w, h, .12, { b: .002 }), 'paper', ['#c79a66', '#e9dfcd', '#8d2a2d'][i % 3], { x: -1.35 + i * .33, y: 1.768 + h / 2, z: -16.84, ry: (R() - .5) * .2 }); } for (let i = 0; i < 4; i++) put(['vase', 'mug', 'speaker', 'camera'][i], -1.2 + i * .75, 1.268, -16.84, 0, i % 3); }
  k.add(B(2.0, .55, .06, { b: .008 }), 'enamel', OXD, { y: 2.5, z: -16.9 }); k.add(card(1.9, .5225, 'pay', { seg: 8 }), 'print', '#ffffff', { y: 2.5, z: -16.865 }); for (const x of [-1.25, 1.25]) pendant(x, 2.0, -14.5, .19, OX, 8);

  // baskets by the door
  for (let i = 0; i < 6; i++) k.at({ x: 2.15, y: i * .052, z: -1.95, ry: .1 + sin(i * 5) * .03 }, () => basket(k, '#8c2428', i === 5 ? 'down' : null)); block(1.9, 2.45, -1.75, -2.15);

  // ============ Light plan ============
  for (const z of [-2.9, -4.1, -5.3, -6.5, -7.7]) spot([-4.6, 3.55, z], [-6.85, 1.35, z], 24, { inner: 16, outer: 36 });
  for (const z of [-2.7, -4.0, -5.4, -6.9, -8.3, -10.0]) spot([4.6, 3.55, z], [6.8, 1.2, z], 24, { inner: 16, outer: 36 });
  for (const [x, z] of [[-.7, -4.3], [.7, -4.3]]) spot([x * .3, 3.55, z + 1.2], [x, .9, z], 24, { inner: 14, outer: 30 });
  spot([4.6, 3.55, -6.2], [4.05, .5, -5.7], 22, { inner: 14, outer: 30 }); spot([-4.6, 3.55, -10.6], [-6.7, 1.2, -10.4], 22, { inner: 18, outer: 36 }); spot([-4.6, 3.55, -11.6], [-4.4, .4, -12.4], 26, { inner: 18, outer: 38 }); spot([-4.6, 3.55, -14.2], [-6.6, .9, -14.6], 20, { inner: 18, outer: 36 });
  for (const z of [-12.6, -13.8, -15.0]) spot([4.6, 3.55, z], [6.2, .9, z], 25, { c: [1, .87, .7], inner: 18, outer: 38 }); for (const x of [-1.6, 0, 1.6]) spot([x, 3.55, -15.2], [x, 1.6, -16.98], 13, { inner: 16, outer: 38 }); spot([0, 3.55, -12.6], [0, .2, -13.2], 16, { inner: 18, outer: 40 });
  for (const [x, z] of [[-1.9, -6.6], [1.9, -6.6], [-5.6, -8.9], [5.4, -11.2], [0, -11.3], [2.4, -11.4], [0, -2.1], [3.2, -2.8], [-3.2, -2.8], [-2.2, -13.4], [3, -8.4]]) spot([x, 3.62, z], [x, 0, z], 17, { inner: 20, outer: 44 });
  for (const x of [-1.2, 0, 1.2]) { spot([x, 3.55, -7.5], [x, .9, -8.85], 25, { inner: 15, outer: 32 }); spot([x, 3.55, -10.8], [x, .9, -9.35], 20, { inner: 15, outer: 32 }); }
  for (const s of [1, -1]) for (const x of [2.7, 4.25, 5.8]) spot([s * x, 3.0, -.45], [s * x, .5, -.95], 11, { inner: 20, outer: 42, c: [1, .82, .6] });
  const BULBS = { lamp: [0, .27, 0, .55, .1], floorlamp: [.229, 1.241, 0, 1.6, .036], desklamp: [.1405, .326, 0, .7, .026] };
  for (const it of items) { const b = BULBS[it.pid]; if (b) bulb(new THREE.Vector3(b[0], b[1], b[2]).applyMatrix4(it.m).toArray(), b[3], undefined, b[4]); }
  return { inn, out, doorL, doorR, items, tags, lights, solid };
}
