// Geometry kit. Everything in the shop is modelled in metres with these helpers.
// No DOM in here: tools/bake.mjs runs the same code in Node to bake the lighting.
import * as THREE from 'three';

// Surface finishes. `tile` = metres covered by one repeat of the texture, `avg` = its mean
// linear albedo (used by the light baker), `two` = visible from both sides.
export const FINISH = {
  paint:   { rough: .5 },
  enamel:  { rough: .24 },
  matte:   { rough: .88, map: 'plaster', tile: .6, avg: [.9, .9, .9] },
  gloss:   { rough: .14 },
  ceramic: { rough: .3, map: 'speckle', tile: .16, avg: [.94, .93, .925] },
  metal:   { rough: .3, metal: 1 },
  chrome:  { rough: .09, metal: 1 },
  oak:     { rough: .46, map: 'oak', tile: .95, avg: [.606, .401, .203], bump: .0004 },
  fabric:  { rough: .95, map: 'weave', tile: .085, avg: [.73, .73, .73], bump: .0012 },
  cotton:  { rough: .95, map: 'weave', tile: .045, avg: [.73, .73, .73], bump: .0004 },
  knit:    { rough: .97, map: 'knit', tile: .075, avg: [.534, .534, .534], bump: .0045 },
  wicker:  { rough: .75, map: 'wicker', tile: .11, avg: [.58, .58, .58], bump: .005 },
  leather: { rough: .5, map: 'plaster', tile: .2, avg: [.9, .9, .9], bump: .003 },
  rubber:  { rough: .75 },
  leaf:    { rough: .42, two: true },
  paper:   { rough: .85, two: true },
  soil:    { rough: 1 },
  clay:    { rough: .86, map: 'plaster', tile: .25, avg: [.9, .9, .9], bump: .004 },
  plaster: { rough: .92, map: 'plaster', tile: 2.6, avg: [.9, .9, .9] },
  tile:    { rough: .1, map: 'tile', tile: .6, avg: [.547, .547, .547], bump: .0014 },
  brick:   { rough: .9, map: 'brick', tile: 1.0, avg: [.21, .081, .061], bump: .006 },
  rug:     { rough: 1, map: 'rug', avg: [.495, .396, .326], two: true },
  print:   { rough: .6, print: true, two: true, avg: [.8, .8, .8] },
  glow:    { glow: 5 },
  glowsoft:{ glow: 1.9 },
  street:  { glow: 1.1, map: 'street', avg: [.126, .075, .045] },
  glass:   { rough: .03, glass: true, two: true },
};

export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// Small deterministic random generator: the bake relies on identical geometry every time.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function xf(t = {}) {
  const s = t.s ?? 1;
  _e.set(t.rx || 0, t.ry || 0, t.rz || 0, t.order || 'XYZ');
  return new THREE.Matrix4().compose(_p.set(t.x || 0, t.y || 0, t.z || 0), _q.setFromEuler(_e),
    _s.set(t.sx ?? s, t.sy ?? s, t.sz ?? s));
}

export class Kit {
  constructor() { this.parts = []; this.m = new THREE.Matrix4(); }
  // colour: '#rrggbb', or 'V' for "takes the chosen product colour"; 'V.7' darkens it.
  add(geo, finish, colour = '#ffffff', t) {
    const m = this.m.clone(); if (t) m.multiply(xf(t));
    const v = colour[0] === 'V' ? (colour.length > 1 ? parseFloat(colour.slice(1)) : 1) : 0;
    this.parts.push({ geo, finish, color: v ? null : lin(colour), v, m });
    return this;
  }
  at(t, fn) { const old = this.m; this.m = old.clone().multiply(xf(t)); fn(this); this.m = old; return this; }
}

function make(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); return g;
}

// Box with a small rounded edge. seg = max distance between vertices (needed where light is baked).
let boxSeed = 0;
export function box(w, h, d, { b = .003, seg = 0, grain, off } = {}) {
  const half = [w / 2, h / 2, d / 2], size = [w, h, d]; b = Math.min(b, w / 2.01, h / 2.01, d / 2.01);
  const ga = grain ? 'xyz'.indexOf(grain) : size.indexOf(Math.max(...size));
  const o = off ?? ((boxSeed = (boxSeed * 7 + 3) % 101) * .137);
  const line = (a) => { const H = half[a], n = seg ? Math.max(1, Math.round((2 * H - 2 * b) / seg)) : 1, r = [-H]; for (let i = 0; i <= n; i++) r.push(-H + b + (2 * H - 2 * b) * i / n); r.push(H); return r; };
  const pos = [], nor = [], uv = [], idx = [];
  for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, U = line(u), V = line(v), base = pos.length / 3;
    for (const vv of V) for (const uu of U) {
      const p = [0, 0, 0], n = [0, 0, 0], q = [0, 0, 0]; p[ax] = sg * half[ax]; p[u] = uu; p[v] = vv;
      let L = 0; for (let k = 0; k < 3; k++) { q[k] = Math.max(-half[k] + b, Math.min(half[k] - b, p[k])); n[k] = p[k] - q[k]; L += n[k] * n[k]; }
      L = Math.sqrt(L) || 1; for (let k = 0; k < 3; k++) { n[k] /= L; p[k] = q[k] + n[k] * b; }
      pos.push(...p); nor.push(...n);
      const along = ax === ga ? u : ga, across = 3 - ax - along; uv.push(p[along] + o * 1.7, p[across] + o + ax * .31);
    }
    const W = U.length;
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < W - 1; i++) {
      const a = base + j * W + i, c = a + W;
      sg > 0 ? idx.push(a, a + 1, c, a + 1, c + 1, c) : idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  return make(pos, nor, uv, idx);
}

// Smooth curve through 2D or 3D points.
export function curve(pts, n = 16) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0)), false, 'centripetal');
  return c.getPoints(n).map((p) => [Math.max(0, p.x), p.y]);
}

// Turned shape: profile is [[radius, y], ...] from bottom to top along the outside.
// ripple(theta, y, r) may return a new radius. Edges sharper than 32 degrees stay crisp.
export function lathe(profile, { n = 36, ripple, arc = Math.PI * 2, start = 0 } = {}) {
  const P = profile.filter((p, i) => !i || Math.hypot(p[0] - profile[i - 1][0], p[1] - profile[i - 1][1]) > 1e-6);
  const dir = []; for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy); dir.push([dy / l, -dx / l]); }
  const rings = []; let len = 0;
  P.forEach((p, i) => {
    if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
    const a = dir[i - 1], c = dir[i];
    if (a && c && a[0] * c[0] + a[1] * c[1] > .848) { const x = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(x, y); rings.push([p, [x / l, y / l], len, 1]); }
    else { if (a) rings.push([p, a, len, 1]); if (c) rings.push([p, c, len, a ? 0 : 1]); }
  });
  const rAvg = P.reduce((s, p) => s + p[0], 0) / P.length || .01;
  const pos = [], nor = [], uv = [], idx = [];
  for (const [p, nn, l] of rings) for (let i = 0; i <= n; i++) {
    const th = start + arc * i / n, r = ripple && p[0] > 1e-5 ? ripple(th, p[1], p[0]) : p[0];
    pos.push(Math.sin(th) * r, p[1], Math.cos(th) * r); nor.push(Math.sin(th) * nn[0], nn[1], Math.cos(th) * nn[0]); uv.push(th * rAvg, l);
  }
  for (let j = 0; j < rings.length - 1; j++) {
    if (!rings[j + 1][3]) continue;
    for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  const g = make(pos, nor, uv, idx); if (ripple) { g.computeVertexNormals(); weldSeam(g, rings.length, n); } return g;
}
function weldSeam(g, rows, n) {
  const N = g.attributes.normal;
  for (let j = 0; j < rows; j++) { const a = j * (n + 1), b = a + n; const v = [0, 1, 2].map((k) => N.array[a * 3 + k] + N.array[b * 3 + k]); const l = Math.hypot(...v) || 1; for (let k = 0; k < 3; k++) N.array[a * 3 + k] = N.array[b * 3 + k] = v[k] / l; }
}
// Hollow vessel from its outside profile: adds a rim and an inner wall.
export function vessel(outer, t = .004, opt) {
  const last = outer[outer.length - 1], inner = [], y0 = outer[0][1];
  for (let i = outer.length - 1; i > 0; i--) { const [r, y] = outer[i]; if (r > t * 1.5 && y > y0 + t) inner.push([r - t, y - (i === outer.length - 1 ? 0 : t * .3)]); }
  const lo = inner[inner.length - 1];
  return lathe([[0, y0], ...(outer[0][0] > 0 ? outer : outer.slice(1)), [last[0] - t * .5, last[1] + t * .35], ...inner, [Math.max(0, lo[0] - t), y0 + t * 1.6], [0, y0 + t * 1.6]], opt);
}
export const cyl = (r0, r1, h, { b = .002, n = 32, hs = 1 } = {}) => {
  const side = []; for (let i = 1; i < hs; i++) side.push([r0 + (r1 - r0) * i / hs, h * i / hs]);
  return lathe([[0, 0], [Math.max(0, r0 - b), 0], [r0, b], ...side, [r1, h - b], [Math.max(0, r1 - b), h], [0, h]], { n });
};
export function sphere(r, { n = 24, m = 14, sx = 1, sy = 1, sz = 1, from = 0, to = Math.PI } = {}) {
  const pr = []; for (let i = 0; i <= m; i++) { const a = to - (to - from) * i / m; pr.push([Math.sin(a) * r, Math.cos(a) * r]); }
  const g = lathe(pr, { n }); if (sx !== 1 || sy !== 1 || sz !== 1) { g.scale(sx, sy, sz); g.computeVertexNormals(); weldSeam(g, m + 1, n); } return g;
}

// Tube along 3D points. r may be a number or a function of 0..1. flat squashes it across.
export function tube(pts, r, { n = 10, seg = 24, closed = false, straight = false, flat = 1 } = {}) {
  const V = pts.map((p) => new THREE.Vector3(...p));
  const c = straight ? new THREE.CurvePath() : new THREE.CatmullRomCurve3(V, closed, 'centripetal');
  if (straight) { for (let i = 0; i < V.length - 1; i++) c.add(new THREE.LineCurve3(V[i], V[i + 1])); }
  const F = c.computeFrenetFrames ? c.computeFrenetFrames(seg, closed) : THREE.Curve.prototype.computeFrenetFrames.call(c, seg, closed), len = c.getLength();
  const pos = [], nor = [], uv = [], idx = [], P = new THREE.Vector3(); let row = 0;
  const ring = (t, i, rr, cap) => { c.getPointAt(t, P); const N = F.normals[i], B = F.binormals[i], T = F.tangents[i];
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a) * flat;
      const nx = cap ? T.x * cap : N.x * x + B.x * y / (flat * flat), ny = cap ? T.y * cap : N.y * x + B.y * y / (flat * flat), nz = cap ? T.z * cap : N.z * x + B.z * y / (flat * flat), l = Math.hypot(nx, ny, nz) || 1;
      pos.push(P.x + (N.x * x + B.x * y) * rr, P.y + (N.y * x + B.y * y) * rr, P.z + (N.z * x + B.z * y) * rr); nor.push(nx / l, ny / l, nz / l); uv.push(t * len, k / n * 2 * Math.PI * rr); } row++; };
  const R = (t) => typeof r === 'function' ? r(t) : r, joins = [];
  if (!closed) { ring(0, 0, 0, -1); ring(0, 0, R(0), -1); joins.push(0); }
  const s0 = row; for (let i = 0; i <= seg; i++) ring(i / seg, i, R(i / seg), 0); for (let i = 0; i < seg; i++) joins.push(s0 + i);
  if (!closed) { ring(1, seg, R(1), 1); ring(1, seg, 0, 1); joins.push(row - 2); }
  for (const j of joins) for (let k = 0; k < n; k++) { const a = j * (n + 1) + k, d = a + n + 1; idx.push(a, a + 1, d, a + 1, d + 1, d); }
  return make(pos, nor, uv, idx);
}
export const ringGeo = (R, r, { n = 36, m = 10, arc = Math.PI * 2, sq = 1 } = {}) => { const g = new THREE.TorusGeometry(R, r, m, n, arc); if (sq !== 1) { g.scale(1, 1, sq); g.computeVertexNormals(); } scaleUV(g, arc * R, 2 * Math.PI * r); return g; };
export function scaleUV(g, u, v) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; }

// Free surface: fn(u, v) -> [x, y, z]. wrap closes it around u.
export function surf(nu, nv, fn, { wrap = false, flip = false, wu = 1, wv = 1 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu * wu, j / nv * wv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; flip ? idx.push(a, c, a + 1, a + 1, c, c + 1) : idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = make(pos, new Array(pos.length).fill(0), uv, idx); g.computeVertexNormals(); if (wrap) weldSeam(g, nv + 1, nu); return g;
}

export function shape(pts) { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; }
export function roundRect(w, h, r, holes = []) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); s.holes = holes; return s;
}
export const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
// Extruded outline, centred on z, with a small bevel and smooth curved sides.
export function extrude(sh, depth, { b = .003, seg = 10 } = {}) {
  let g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.0004, depth - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: seg });
  g.translate(0, 0, -depth / 2 + b); return creased(g, .6);
}
// Smooth normals except across edges sharper than `ang`.
function creased(g, ang) {
  const p = g.attributes.position, n = p.count, F = [], map = new Map(), cos = Math.cos(ang);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); const f = B.clone().cross(C); F.push(f); }
  const key = (i) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < n; i++) { const k = key(i); (map.get(k) || map.set(k, []).get(k)).push((i / 3) | 0); }
  const N = new Float32Array(n * 3), U = F.map((f) => f.clone().normalize()), S = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const f = (i / 3) | 0; S.set(0, 0, 0); for (const o of map.get(key(i))) if (U[o].dot(U[f]) > cos) S.add(F[o]); S.normalize(); N.set([S.x, S.y, S.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return weld(g);
}

function weld(g) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, n = P.length / 3, seen = new Map(), pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 2e4) + ':' + Math.round(N[i * 3 + j] * 50)).join() + Math.round(U[i * 2] * 1e3) + ':' + Math.round(U[i * 2 + 1] * 1e3); let v = seen.get(k); if (v === undefined) { v = pos.length / 3; seen.set(k, v); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]); } idx.push(v); }
  return make(pos, nor, uv, idx);
}
// Flat card facing +z. key names a drawing in labels.js.
export function card(w, h, key, { seg = 1 } = {}) { const g = new THREE.PlaneGeometry(w, h, seg, seg); g.userData.print = key; return g; }
export function disk(r, key) { const g = lathe([.995, .97, .85, .6, .35, .12, 0].map((k) => [r * k, 0]), { n: 48 }), p = g.attributes.position, u = g.attributes.uv; g.rotateX(Math.PI / 2); for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / r / 2 + .5, p.getY(i) / r / 2 + .5); g.userData.print = key; return g; }
export function plane(w, h, seg = .15) { const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.round(w / seg)), Math.max(1, Math.round(h / seg))); return scaleUV(g, w, h); }

// Merge parts into one geometry per finish. Returns {finish: {geo, varRanges}}.
export function merge(parts, printRect) {
  const by = {}; for (const p of parts) (by[p.finish] ||= []).push(p);
  const out = {}, v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [fin, list] of Object.entries(by)) {
    const F = FINISH[fin]; if (!F) throw new Error('No finish ' + fin);
    let nv = 0, ni = 0; for (const p of list) { nv += p.geo.attributes.position.count; ni += p.geo.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), idx = new Uint32Array(ni), vars = [];
    let o = 0, io = 0;
    for (const p of list) {
      const P = p.geo.attributes.position, N = p.geo.attributes.normal, U = p.geo.attributes.uv, n = P.count, c = p.color || [1, 1, 1], k = F.tile ? 1 / F.tile : 1;
      nm.getNormalMatrix(p.m); const flip = p.m.determinant() < 0, rect = F.print && printRect ? printRect(p.geo.userData.print) : null;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(p.m); pos.set([v.x, v.y, v.z], (o + i) * 3);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (o + i) * 3);
        const a = U.getX(i), b = U.getY(i); uv.set(rect ? [rect[0] + a * rect[2], rect[1] + b * rect[3]] : [a * k, b * k], (o + i) * 2);
        col.set(c, (o + i) * 3);
      }
      const I = p.geo.index.array; for (let i = 0; i < I.length; i += 3) { idx[io + i] = I[i] + o; idx[io + i + 1] = I[i + (flip ? 2 : 1)] + o; idx[io + i + 2] = I[i + (flip ? 1 : 2)] + o; }
      if (p.v) vars.push([o, n, p.v]); o += n; io += I.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    out[fin] = { geo: g, vars };
  }
  return out;
}
export function paintVariant(merged, rgb) {
  for (const { geo, vars } of Object.values(merged)) { const c = geo.attributes.color; for (const [o, n, k] of vars) for (let i = o; i < o + n; i++) c.setXYZ(i, rgb[0] * k, rgb[1] * k, rgb[2] * k); if (vars.length) c.needsUpdate = true; }
}
