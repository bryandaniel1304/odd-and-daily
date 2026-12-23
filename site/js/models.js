// Product models, in metres, standing on y = 0 with their front towards +z.
// The colour 'V' means "whatever colour the customer picked".
import { Kit, box, lathe, vessel, curve, cyl, sphere, tube, ringGeo, surf, extrude, shape, roundRect, hole, card, disk, rng } from './kit.js';

const { sin, cos, PI, abs, pow, max, min, sqrt } = Math;
const STEEL = '#b9b6b0', BRASS = '#c49a52', DARK = '#211e1c', WALNUT = '#7a5238', CLAY = '#b4664a', LEATHER = '#8a5a38';
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const disc = (r, h, o) => cyl(r, r, h, o);
const pow2 = (x, p) => Math.sign(x) * pow(abs(x), p);

// ---------- clothing helpers ----------
// A garment body hanging from the shoulders. Everything is measured from the hem at y = 0.
function torso({ w, d, h, neck, slope, hemW = 0, nu = 64, nv = 26, fold = .010, seed = 1, neckDrop = .02 }) {
  return surf(nu, nv, (u, v) => {
    const a = u * 2 * PI, s = v < .86 ? v / .86 * .8 : .8 + (v - .86) / .14 * .2;
    const half = mix(w / 2 + hemW, w / 2, smooth(0, .8, s)) , t = smooth(.78, 1, s);
    const x = pow2(sin(a), .72) * half * mix(1, .84, smooth(.6, .97, s));
    const ripple = fold * (1 - s * .85) * (sin(a * 5 + seed) + .6 * sin(a * 9 + seed * 2.3));
    const z = pow2(cos(a), .8) * (d / 2 * sqrt(max(0, 1 - t * t)) + .006) + ripple * (1 - t);
    const shoulder = h - max(0, abs(x) - neck) * slope - (cos(a) > 0 ? neckDrop : 0) * smooth(neck * 1.25, neck * .5, abs(x)) * 1;
    return [x, s * shoulder, z];
  }, { wrap: true, wu: 2 * w, wv: h });
}
const sleeve = (side, { w, h, neck, slope, len, r0, r1, out = .1, z = 0 }) => {
  const e = w / 2 * .84, x0 = e - r0 * .8, y0 = h - (x0 - neck) * slope - r0 * .74, sx = e + r0 * .2, sy = h - (e - neck) * slope - r0 * 1.0;
  return tube([[side * x0, y0, 0], [side * sx, sy, 0], [side * (sx + out * .5), sy - len * .3, z * .2 + .004], [side * (sx + out * .82), sy - len * .66, z * .7 + .012], [side * (sx + out), sy - len, z + .016]],
    (t) => mix(r0, r1, pow(t, .8)) * mix(.78, 1, smooth(0, .2, t)) * (1 + .04 * sin(t * 26) * smooth(.15, .5, t)), { n: 20, seg: 30, flat: .66 });
};
function hanger(k, y, w) {
  k.add(tube([[-w / 2, y - .045, 0], [-w / 4, y - .012, 0], [0, y + .004, 0], [w / 4, y - .012, 0], [w / 2, y - .045, 0]], .0085, { n: 10, seg: 24 }), 'oak', '#e8d2ae');
  k.add(tube([[0, y, 0], [0, y + .05, 0], [.004, y + .068, 0], [.026, y + .084, 0], [.03, y + .11, 0], [.006, y + .128, 0], [-.018, y + .112, 0]], .0022, { n: 6, seg: 28 }), 'metal', STEEL);
}
// ---------- plant helpers ----------
const pot = (k, r, h, fin, c, x = 0, z = 0, soil = true) => {
  k.add(vessel([[r * .72, 0], [r * .76, .004], [r * .94, h * .78], [r * .95, h * .8], [r * 1.04, h * .81], [r * 1.06, h]], r * .07, { n: 32 }), fin, c, { x, z });
  if (soil) k.add(disc(r * .95, .01, { n: 24 }), 'soil', '#2c211a', { x, y: h * .86, z });
};
function monsteraLeaf(L, seed) { // one split leaf, tip towards +y, lightly cupped
  const R = rng(seed), pts = [], N = 6, half = (s) => { const out = [[0, .02 * L]];
    for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + .72) / N, e = (t) => pow(sin(pow(clamp(t * .93 + .05), .62) * PI), .85) * L * .47, y = (t) => mix(-.12, 1, t) * L;
      out.push([s * e(t0 + .03), y(t0 + .02)], [s * e((t0 + t1) / 2) * 1.02, y((t0 + t1) / 2)], [s * e(t1), y(t1)]);
      if (i < N - 1) out.push([s * e(t1) * mix(.28, .5, R()), y(t1) - .015 * L]); }
    return out; };
  pts.push(...half(1), [0, L], ...half(-1).reverse());
  const g = extrude(shape(pts), .0012, { b: 0, seg: 1 }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) - (x * x) / L * .55 - (y * y) / L * .28 + abs(x) * .12); }
  g.computeVertexNormals(); return g;
}

export const MODELS = {
  // ================= Kitchen =================
  mug(k) {
    k.add(vessel([[.034, .012], [.041, .018], [.0425, .03], [.0425, .086], [.042, .091]], .0038, { n: 40 }), 'ceramic', 'V');
    k.add(lathe([[0, 0], [.031, 0], [.033, .002], [.0405, .0185], [0, .0185]], { n: 40 }), 'clay', '#b79a7c');
    k.add(tube([[.039, .074, 0], [.058, .077, 0], [.069, .066, 0], [.069, .046, 0], [.058, .033, 0], [.039, .031, 0]], .0052, { n: 12, seg: 26, flat: 1.45 }), 'ceramic', 'V');
  },
  kettle(k) {
    k.add(lathe([[0, 0], [.074, 0], [.078, .004], [.078, .012], ...curve([[.077, .013], [.07, .06], [.057, .108], [.053, .118]], 8), [.05, .121], [0, .121]], { n: 48 }), 'paint', 'V');
    k.add(lathe([[.0785, .003], [.0792, .005], [.0792, .010], [.0785, .012]], { n: 48 }), 'metal', STEEL);
    k.add(lathe([[0, .12], [.047, .12], [.048, .124], ...curve([[.046, .127], [.03, .133], [.01, .135]], 5), [0, .135]], { n: 40 }), 'paint', 'V');
    k.add(lathe([[0, .134], [.005, .134], [.005, .142], ...curve([[.007, .143], [.014, .15], [.011, .16], [0, .163]], 7)], { n: 20 }), 'oak', WALNUT);
    k.add(tube([[-.068, .03, 0], [-.105, .036, 0], [-.12, .066, 0], [-.114, .104, 0], [-.122, .138, 0], [-.15, .152, 0], [-.166, .146, 0]], (t) => mix(.0105, .0052, pow(t, .7)), { n: 14, seg: 40 }), 'paint', 'V');
    k.add(tube([[.056, .112, 0], [.085, .125, 0], [.118, .118, 0], [.128, .096, 0]], .0045, { n: 8, seg: 18, flat: 1.7 }), 'metal', STEEL);
    k.add(tube([[.128, .102, 0], [.13, .078, 0], [.121, .044, 0], [.114, .024, 0]], (t) => .0095 + .003 * sin(t * PI), { n: 14, seg: 20 }), 'oak', WALNUT);
  },
  plates(k) {
    for (let i = 0; i < 4; i++) k.add(vessel([[.062, 0], [.066, .002], ...curve([[.068, .003], [.105, .006], [.124, .012], [.131, .024]], 6)], .004, { n: 40 }), 'ceramic', 'V', { y: i * .0085, ry: i * 1.3, x: sin(i * 4) * .001 });
  },
  carafe(k) {
    k.add(vessel(curve([[.05, 0], [.056, .006], [.057, .05], [.049, .1], [.033, .15], [.029, .175], [.034, .2], [.041, .218]], 26), .0028, { n: 44 }), 'glass', 'V');
    k.add(lathe([[0, .186], [.0265, .186], [.029, .196], [.0325, .21], [.0335, .236], [.0315, .24], [0, .24]], { n: 28 }), 'soil', '#b98d62');
  },
  bowl(k) { k.add(vessel(curve([[.05, 0], [.056, .003], [.1, .026], [.13, .062], [.141, .1]], 18), .0085, { n: 56 }), 'oak', 'V'); k.add(lathe([[0, 0], [.049, 0], [.052, .004], [0, .004]], { n: 40 }), 'oak', 'V.8'); },
  mill(k) {
    k.add(lathe([[0, 0], [.027, 0], [.029, .003], ...curve([[.029, .006], [.027, .02], [.019, .055], [.0165, .09], [.02, .118], [.023, .13]], 16), [.021, .134], [0, .134]], { n: 32 }), 'gloss', 'V');
    k.add(lathe([[.0205, .133], [.0212, .1335], [.0212, .1375], [.0205, .138]], { n: 32 }), 'metal', BRASS);
    k.add(lathe([[0, .137], [.02, .137], ...curve([[.023, .141], [.027, .162], [.022, .186], [.012, .196], [.007, .198]], 12), [0, .198]], { n: 32 }), 'gloss', 'V');
    k.add(sphere(.0068, { n: 16, m: 8 }), 'metal', BRASS, { y: .2035 });
  },
  casserole(k) {
    k.add(lathe([[0, 0], [.098, 0], ...curve([[.102, .002], [.114, .016], [.119, .05], [.12, .098]], 10), [.121, .1], [.121, .104], [0, .104]], { n: 56 }), 'gloss', 'V');
    k.add(lathe([[.1195, .1025], [.1222, .104], [.1222, .108], [.1195, .1095]], { n: 56 }), 'metal', '#8b8580');
    k.add(lathe([[0, .107], [.1215, .107], [.123, .11], [.122, .114], ...curve([[.118, .118], [.098, .132], [.055, .141], [.012, .144]], 10), [0, .144]], { n: 56 }), 'gloss', 'V');
    k.add(lathe([[0, .143], [.008, .143], [.0075, .155], ...curve([[.009, .156], [.021, .161], [.022, .169], [.012, .174]], 8), [0, .175]], { n: 26 }), 'metal', BRASS);
    for (const s of [1, -1]) k.add(tube([[s * .115, .082, -.044], [s * .137, .084, -.04], [s * .149, .085, -.018], [s * .149, .085, .018], [s * .137, .084, .04], [s * .115, .082, .044]], .0072, { n: 12, seg: 24, flat: .8 }), 'gloss', 'V');
  },
  board(k) { // stands on its short end, face forward
    const s = roundRect(.18, .46, .05, [hole(0, .185, .014)]); k.add(extrude(s, .02, { b: .0045, seg: 12 }), 'oak', 'V', { y: .23, rz: 0 });
    const o = k.parts[k.parts.length - 1].geo.attributes.uv; for (let i = 0; i < o.count; i++) o.setXY(i, o.getY(i), o.getX(i));
  },

  // ================= Living =================
  lamp(k) {
    k.add(lathe([[0, 0], [.082, 0], [.086, .004], ...curve([[.086, .012], [.07, .024], [.036, .04], [.022, .075], [.02, .15], [.026, .205]], 18), [0, .205]], { n: 44 }), 'gloss', 'V');
    k.add(lathe([[.0265, .203], [.0285, .205], [.0285, .214], [.0265, .216]], { n: 32 }), 'metal', BRASS);
    k.add(lathe([[.02, .21], [.09, .206], [.142, .212], ...curve([[.15, .217], [.15, .236], [.133, .278], [.094, .314], [.045, .333], [.008, .337]], 16), [0, .337]], { n: 52 }), 'glowsoft', '#ffd9a6');
  },
  vase(k) {
    const pr = curve([[.044, 0], [.052, .006], [.073, .07], [.078, .12], [.062, .185], [.036, .225], [.034, .245], [.045, .268]], 30);
    k.add(vessel(pr, .0045, { n: 84, ripple: (th, y, r) => r * (1 + .055 * smooth(.004, .05, y) * smooth(.275, .235, y) * (1 - pow(abs(cos(th * 12 + y * 9)), .7) * 1.35)) }), 'matte', 'V');
  },
  candle(k) {
    k.add(lathe([[0, 0], [.035, 0], [.039, .004], [.039, .087], [.0375, .09], [.036, .087], [.036, .07], [0, .07]], { n: 40 }), 'gloss', '#6e3414');
    k.add(disc(.0355, .012, { n: 36 }), 'matte', '#f1e4cb', { y: .06 }); k.add(cyl(.0011, .0009, .012, { n: 6, b: 0 }), 'soil', '#2a2522', { y: .072 });
    k.add(bent(.066, .046, .0396, 'candle'), 'print', '#ffffff', { y: .043 });
  },
  clock(k) { // hangs flat: back at z = 0
    k.add(lathe([[0, 0], [.146, 0], [.15, .004], [.15, .034], [.147, .038], [.141, .038], [.139, .034], [.139, .024], [0, .024]], { n: 64 }), 'gloss', 'V', { y: .15, rx: PI / 2 });
    k.add(disk(.1385, 'clock'), 'print', '#ffffff', { y: .15, z: .0255 });
    k.add(box(.009, .083, .0024), 'paint', DARK, { rz: -PI / 3.27, x: sin(PI / 3.27) * .034, y: .15 + cos(PI / 3.27) * .034, z: .0285 });
    k.add(box(.006, .118, .002), 'paint', DARK, { rz: PI / 3, x: -sin(PI / 3) * .049, y: .15 + cos(PI / 3) * .049, z: .031 });
    k.add(box(.0022, .135, .001), 'paint', '#b3261e', { rz: -PI * .83, x: sin(PI * .83) * .046, y: .15 + cos(PI * .83) * .046, z: .0328 });
    k.add(disc(.007, .012, { n: 18 }), 'metal', BRASS, { y: .15, z: .024, rx: PI / 2 });
  },
  cushion(k) { pillow(k, .48, .48, .15, 'fabric', 'V', { y: .235 }); },
  throw(k) {
    for (let i = 0; i < 4; i++) k.add(slab(.38 - i * .004, .028, .27 - i * .003, i * 7 + 2), 'knit', 'V', { y: .014 + i * .0265, z: i % 2 ? .002 : 0, ry: (i - 1.5) * .012 });
    const R = rng(5); for (let i = 0; i < 30; i++) { const x = -.18 + i * .0124, l = .045 + R() * .014; k.add(tube([[x, .096, .128], [x + .001, .09, .143], [x + (R() - .5) * .008, .096 - l, .146]], .0024, { n: 5, seg: 5 }), 'matte', 'V.92'); }
  },
  floorlamp(k) {
    k.add(cyl(.14, .138, .018, { n: 48, b: .004 }), 'paint', 'V'); k.add(cyl(.0085, .0085, 1.2, { n: 14, hs: 8 }), 'paint', 'V', { y: .015 });
    k.add(tube([[0, 1.2, 0], [0, 1.33, 0], [.03, 1.43, 0], [.12, 1.47, 0], [.22, 1.44, 0], [.262, 1.375, 0]], .0085, { n: 12, seg: 34 }), 'paint', 'V');
    k.add(cyl(.013, .013, .03, { n: 20 }), 'metal', BRASS, { y: 1.19 });
    k.at({ x: .268, y: 1.36, rz: -.32 }, () => { k.add(cyl(.018, .024, .05, { n: 24 }), 'metal', BRASS, { y: -.045 });
      k.add(vessel([[.115, -.17], [.113, -.164], [.07, -.085], [.03, -.045], [.024, -.036]].map(([r, y]) => [r, y]), .003, { n: 44 }), 'paint', 'V');
      k.add(sphere(.036, { n: 20, m: 10 }), 'glow', '#ffcf94', { y: -.125 }); });
  },
  chair(k) {
    const O = '#f3dfbf'; for (const s of [1, -1]) {
      k.add(tube([[s * .35, 0, .33], [s * .335, .2, .315], [s * .33, .42, .3], [s * .33, .545, .24]], (t) => .014 + .007 * sin(t * PI * .8), { n: 12, seg: 20 }), 'oak', O);
      k.add(tube([[s * .35, 0, -.36], [s * .335, .22, -.3], [s * .33, .47, -.27], [s * .32, .72, -.37]], (t) => .015 + .006 * sin(t * PI), { n: 12, seg: 24 }), 'oak', O);
      k.add(tube([[s * .33, .515, -.32], [s * .334, .545, -.12], [s * .334, .56, .1], [s * .33, .545, .27]], .021, { n: 12, seg: 20, flat: 1.5 }), 'oak', O);
      k.add(box(.03, .045, .56, { b: .008 }), 'oak', O, { x: s * .32, y: .265, z: 0, rx: .07 }); }
    k.add(box(.62, .045, .03, { b: .008 }), 'oak', O, { y: .285, z: .285 }); k.add(box(.62, .04, .03, { b: .008 }), 'oak', O, { y: .25, z: -.28 }); k.add(box(.64, .04, .024, { b: .008 }), 'oak', O, { y: .69, z: -.36, rx: -.2 });
    k.add(slab(.6, .14, .6, 3, .055), 'fabric', 'V', { y: .365, z: .02, rx: .07 });
    k.at({ y: .565, z: -.235, rx: -.3 }, () => k.add(slab(.59, .5, .13, 9, .055), 'fabric', 'V'));
  },
  sidetable(k) {
    k.add(lathe([[0, .455], [.2, .455], [.209, .458], [.21, .478], [.207, .48], [.204, .478], [.203, .466], [0, .466]], { n: 56 }), 'paint', 'V'); k.add(disc(.2005, .004, { n: 56 }), 'oak', '#ffffff', { y: .4655 });
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + .5; k.add(tube([[sin(a) * .15, .458, cos(a) * .15], [sin(a) * .168, .25, cos(a) * .168], [sin(a) * .19, .002, cos(a) * .19]], .0095, { n: 12, seg: 8 }), 'paint', 'V'); }
    k.add(ringGeo(.166, .005, { n: 44, m: 8 }), 'paint', 'V', { y: .22, rx: PI / 2 });
  },

  // ================= Sound and desk =================
  headphones(k) {
    const arc = (r, y, z = 0) => { const p = []; for (let i = 0; i <= 12; i++) { const a = mix(-1.42, 1.42, i / 12); p.push([sin(a) * r, y + cos(a) * r * 1.12, z]); } return p; };
    k.add(tube(arc(.083, .095), .005, { n: 12, seg: 44, flat: 2.7 }), 'metal', '#a7a29a'); k.add(tube(arc(.079, .096).slice(2, 11), .0062, { n: 12, seg: 36, flat: 2.6 }), 'leather', LEATHER);
    for (const s of [1, -1]) k.at({ x: s * .082, y: .062, rz: s * .09 }, () => {
      k.add(box(.007, .062, .012, { b: .003 }), 'metal', '#a7a29a', { x: s * .003, y: .042 });
      k.at({ rz: -s * PI / 2 }, () => { k.add(lathe([[0, .002], [.036, .002], [.04, .006], [.04, .014], ...curve([[.039, .017], [.033, .024], [.018, .0275], [0, .028]], 7)], { n: 40 }), 'paint', 'V'); k.add(lathe([[.0225, .0258], [.024, .0272], [.0255, .0252]], { n: 36 }), 'metal', BRASS); });
      k.add(ringGeo(.0275, .0125, { n: 34, m: 12, sq: .85 }), 'leather', '#2b2421', { x: -s * .008, ry: PI / 2 }); k.add(disc(.022, .003, { n: 24 }), 'fabric', '#2b2421', { x: s * -.003, rz: PI / 2 }); });
  },
  speaker(k) {
    k.add(box(.18, .29, .2, { b: .004 }), 'oak', WALNUT, { y: .155 }); k.add(box(.168, .278, .006, { b: .002 }), 'matte', '#1d1a19', { y: .155, z: .1 });
    const drv = (y, r) => k.at({ y, z: .103, rx: PI / 2 }, () => { k.add(lathe([[r * .84, 0], [r, 0], [r * 1.02, .003], [r * .97, .005], [r * .86, .004]], { n: 44 }), 'metal', '#8d8984');
      k.add(lathe([[r * .87, .003], ...curve([[r * .84, .0055], [r * .79, .0075], [r * .73, .005]], 5), [r * .7, .002]], { n: 40 }), 'rubber', '#191716'); k.add(lathe([[r * .3, -.012], [r * .72, .003]].reverse().map((p) => p), { n: 40 }), 'matte', '#3b3532'); k.add(sphere(r * .3, { n: 24, m: 6, to: PI / 2, sy: .55 }), 'matte', '#2a2523', { y: -.0125 }); });
    drv(.107, .064); drv(.232, .03); k.add(disc(.012, .003, { n: 20 }), 'metal', BRASS, { x: .066, y: .275, z: .1025, rx: PI / 2 });
    for (const x of [-.07, .07]) for (const z of [-.08, .08]) k.add(cyl(.009, .009, .012, { n: 14 }), 'rubber', DARK, { x, z });
  },
  turntable(k) {
    k.add(box(.43, .055, .33, { b: .005 }), 'oak', WALNUT, { y: .0475 }); k.add(box(.415, .004, .315, { b: .0015 }), 'paint', '#1f1c1b', { y: .076 });
    for (const x of [-.18, .18]) for (const z of [-.13, .13]) k.add(cyl(.02, .023, .021, { n: 22 }), 'metal', '#7d7974', { x, z });
    k.add(cyl(.146, .148, .016, { n: 64 }), 'metal', '#c8c4bd', { x: -.05, y: .079 });
    const g = [[0, 0]]; for (let i = 0; i <= 26; i++) g.push([.054 + i * .0034, i % 2 ? .0009 : 0]); k.add(lathe([[.143, 0], ...g.slice(1).reverse().map(([r, y]) => [r, y + .0022]), [0, .0022]], { n: 64 }), 'gloss', '#17151a', { x: -.05, y: .095 });
    k.add(disk(.05, 'record'), 'print', '#ffffff', { x: -.05, y: .0982, rx: -PI / 2 }); k.add(cyl(.0032, .0028, .012, { n: 10 }), 'chrome', '#dddddd', { x: -.05, y: .097 });
    k.add(cyl(.027, .025, .022, { n: 30 }), 'metal', '#8f8b85', { x: .158, y: .078, z: -.095 }); k.add(cyl(.011, .011, .03, { n: 20 }), 'chrome', '#d6d2cb', { x: .158, y: .098, z: -.095 });
    k.add(tube([[.158, .121, -.15], [.158, .121, -.095], [.154, .12, .0], [.128, .116, .062], [.098, .108, .082]], .0042, { n: 10, seg: 30 }), 'chrome', '#d6d2cb'); k.add(cyl(.014, .014, .034, { n: 20 }), 'metal', '#3a3634', { x: .158, y: .121, z: -.165, rx: PI / 2 });
    k.add(box(.017, .009, .03, { b: .003 }), 'paint', '#1a1817', { x: .09, y: .105, z: .087, ry: -.9 }); k.add(cyl(.015, .014, .011, { n: 26 }), 'metal', '#bdb8b0', { x: .17, y: .078, z: .12 }); k.add(cyl(.008, .008, .007, { n: 18 }), 'metal', BRASS, { x: .13, y: .078, z: .128 });
  },
  radio(k) {
    k.add(extrude(roundRect(.24, .135, .032), .075, { b: .009, seg: 10 }), 'paint', 'V', { y: .073 }); k.add(extrude(roundRect(.128, .1, .018), .006, { b: .0015, seg: 8 }), 'fabric', '#cdbb9c', { x: -.04, y: .073, z: .037 });
    k.at({ x: .072, y: .092, z: .037, rx: PI / 2 }, () => { k.add(lathe([[0, 0], [.029, 0], [.03, .002], [.03, .005], [0, .005]], { n: 36 }), 'paint', '#efe6d6'); k.add(cyl(.017, .0155, .013, { n: 30 }), 'metal', BRASS, { y: .004 }); k.add(box(.0018, .001, .012), 'paint', '#8b1a1a', { y: .0174, z: -.008 }); });
    for (const x of [.058, .086]) k.add(cyl(.0085, .008, .01, { n: 22 }), 'metal', STEEL, { x, y: .038, z: .037, rx: PI / 2 });
    k.add(tube([[-.1, .13, 0], [-.094, .158, 0], [-.05, .17, 0], [.05, .17, 0], [.094, .158, 0], [.1, .13, 0]], .0045, { n: 10, seg: 34, flat: 2.4 }), 'leather', LEATHER);
    for (const x of [-.1, .1]) k.add(cyl(.007, .007, .012, { n: 16 }), 'metal', BRASS, { x, y: .131, z: 0 }); k.add(tube([[.108, .12, -.03], [.112, .26, -.034]], .0018, { n: 8, seg: 2 }), 'chrome', '#dddddd'); k.add(sphere(.0034, { n: 10, m: 6 }), 'chrome', '#dddddd', { x: .112, y: .261, z: -.034 });
    for (const x of [-.07, .07]) k.add(box(.03, .008, .05, { b: .002 }), 'rubber', DARK, { x, y: .004 });
  },
  camera(k) {
    k.add(extrude(roundRect(.12, .098, .022), .058, { b: .008, seg: 10 }), 'paint', 'V', { y: .052 }); k.add(extrude(roundRect(.123, .03, .012), .064, { b: .006, seg: 8 }), 'matte', '#2a2624', { y: .018 });
    k.add(box(.09, .004, .002), 'soil', '#0c0b0b', { y: .012, z: .0322 });
    k.at({ x: -.004, y: .056, z: .028, rx: PI / 2 }, () => { k.add(lathe([[0, 0], [.031, 0], [.032, .002], [.032, .013], [.029, .016], [.0235, .016], [.021, .01], [0, .01]], { n: 44 }), 'paint', '#2a2624'); k.add(lathe([[.0235, .015], [.0255, .018], [.0275, .0155]], { n: 40 }), 'metal', BRASS); k.add(sphere(.022, { n: 28, m: 8, to: PI / 2, sy: .3 }), 'gloss', '#121726', { y: .0095 }); });
    k.add(box(.024, .017, .006, { b: .003 }), 'gloss', '#10131c', { x: .038, y: .083, z: .027 }); k.add(box(.026, .014, .005, { b: .0025 }), 'chrome', '#f3efe8', { x: -.036, y: .085, z: .0275 });
    k.add(cyl(.0075, .0075, .007, { n: 20 }), 'gloss', '#b3261e', { x: -.043, y: .1 }); ['#b3261e', '#d8892b', '#e6c55a'].forEach((c, i) => k.add(box(.0045, .032, .0012, { b: .0003 }), 'paint', c, { x: .043 + i * .0055 - .003, y: .053, z: .0292 }));
    for (const s of [1, -1]) k.add(ringGeo(.005, .0013, { n: 16, m: 6 }), 'chrome', '#dddddd', { x: s * .062, y: .083, ry: PI / 2 });
  },
  notebooks(k) {
    [['#7d2527', 0], ['#e3cfa8', .05], ['#39444f', -.04]].forEach(([c, r], i) => k.at({ y: i * .0185, ry: r }, () => { k.add(box(.142, .0024, .205, { b: .001 }), 'leather', c, { y: .0012 }); k.add(box(.142, .0024, .205, { b: .001 }), 'leather', c, { y: .0168 }); k.add(box(.137, .0134, .199, { b: .0006 }), 'paper', '#f2ead9', { x: .001, y: .009 }); k.add(tube([[-.0705, .0012, -.101], [-.0705, .0012, .101]], .0025, { n: 6, seg: 2 }), 'leather', c); k.add(box(.0046, .0187, .2062, { b: .0008 }), 'fabric', i ? '#7d2527' : '#e3cfa8', { x: .055, y: .009 }); }));
    k.add(card(.062, .04, 'notebook'), 'print', '#ffffff', { y: .0564, x: -.008, z: -.03, rx: -PI / 2, rz: -.04 }); k.add(tube([[-.05, .061, .07], [.052, .061, .082]], (t) => t > .94 ? .0042 * (1 - t) / .06 + .0006 : .0042, { n: 6, seg: 30 }), 'gloss', '#c98a1c');
  },
  desklamp(k) {
    k.add(cyl(.078, .076, .02, { n: 44, b: .004 }), 'paint', 'V'); k.add(cyl(.012, .012, .024, { n: 20 }), 'metal', BRASS, { y: .019 });
    const A = [0, .045, 0], B = [-.09, .25, 0], C = [.075, .405, 0]; const joint = (p) => k.add(cyl(.0115, .0115, .03, { n: 20 }), 'metal', BRASS, { x: p[0], y: p[1], z: -.015, rx: PI / 2 });
    for (const z of [-.008, .008]) { k.add(tube([[A[0], A[1], z], [B[0], B[1], z]], .0036, { n: 8, seg: 2 }), 'paint', 'V'); k.add(tube([[B[0], B[1], z], [C[0], C[1], z]], .0036, { n: 8, seg: 2 }), 'paint', 'V'); } [A, B, C].forEach(joint);
    k.at({ x: C[0] + .012, y: C[1] - .004, rz: .62 }, () => { k.add(cyl(.019, .022, .038, { n: 28 }), 'paint', 'V', { y: -.036 }); k.add(vessel([[.068, -.128], [.0675, -.124], ...curve([[.063, -.098], [.045, -.062], [.024, -.036]], 7)], .0025, { n: 40 }), 'paint', 'V'); k.add(sphere(.026, { n: 18, m: 9 }), 'glow', '#ffd29b', { y: -.092 }); });
  },

  // ================= Wear =================
  jacket(k) {
    const g = { w: .56, d: .14, h: .74, neck: .085, slope: .36 };
    k.add(torso({ ...g, hemW: .012, fold: .007 }), 'fabric', 'V');
    for (const s of [1, -1]) { k.add(sleeve(s, { ...g, len: .57, r0: .086, r1: .055, out: .1, z: .02 }), 'fabric', 'V.95'); }
    const front = (x, y) => .0705 - pow(abs(x) / .28, 3) * .05 + .002;
    k.add(box(.034, .62, .006, { b: .002 }), 'fabric', 'V.88', { y: .34, z: .0735 }); for (let i = 0; i < 5; i++) k.add(disc(.0085, .004, { n: 16 }), 'metal', BRASS, { y: .1 + i * .125, z: .076, rx: PI / 2 });
    for (const [x, y, w, h] of [[-.145, .17, .15, .17], [.145, .17, .15, .17], [.135, .47, .11, .12]]) { k.add(patch(w, h, x, y, front, .006), 'fabric', 'V.93'); k.add(patch(w + .002, .022, x, y + h / 2 - .011, front, .0095), 'fabric', 'V.86'); }
    for (const s of [1, -1]) k.add(surf(10, 6, (u, v) => { const a = u * 1.5; return [s * (sin(a) * .088 + v * .042 * sin(a * .9 + .3) + .004), .735 + .012 * (1 - u) - v * .062 * (.35 + u * .2) - (1 - cos(a)) * -.012 - (u < .2 ? 0 : 0), mix(.052, -.045, u) + v * .02 * (1 - u) + .012]; }, { flip: s < 0, wu: .15, wv: .06 }), 'fabric', 'V.84');
    k.add(card(.05, .03, 'neck'), 'print', '#ffffff', { y: .712, z: -.018 }); hanger(k, .735, .4);
  },
  tee(k) {
    const g = { w: .5, d: .1, h: .68, neck: .082, slope: .3, neckDrop: .05 };
    k.add(torso({ ...g, fold: .009, seed: 3 }), 'cotton', 'V'); for (const s of [1, -1]) k.add(sleeve(s, { ...g, len: .17, r0: .083, r1: .078, out: .075 }), 'cotton', 'V.97');
    k.add(tube([[-.084, .682, 0], [-.066, .652, .03], [0, .628, .042], [.066, .652, .03], [.084, .682, 0]], .0055, { n: 8, seg: 26, flat: 1.6 }), 'knit', 'V'); k.add(card(.036, .022, 'neck'), 'print', '#ffffff', { y: .652, z: -.01 }); hanger(k, .685, .38);
  },
  sweater(k) { // folded
    k.add(slab(.33, .052, .27, 4, .022), 'knit', 'V', { y: .026 }); k.add(slab(.322, .034, .262, 11, .016), 'knit', 'V', { y: .066 });
    { const P = []; for (let i = 0; i <= 14; i++) { const a = PI * i / 14; P.push([cos(a) * .083, .0845, -.128 + sin(a) * .072]); } k.add(tube(P, .0125, { n: 10, seg: 30, flat: .5 }), 'knit', 'V.86'); }
    k.add(surf(16, 4, (u, v) => { const a = PI * u; return [cos(a) * .078 * v, .0842 + .0003, -.128 + sin(a) * .066 * v]; }, { flip: true, wu: .1, wv: .05 }), 'knit', 'V.55'); k.add(card(.034, .02, 'neck'), 'print', '#ffffff', { y: .0865, z: -.098, rx: -PI / 2 });
  },
  tote(k) {
    k.add(surf(48, 16, (u, v) => { const a = u * 2 * PI, x = pow2(sin(a), .55) * .19 * (1 - .02 * v), z = pow2(cos(a), .7) * mix(.042, .012, pow(v, .8)) * (1 + .12 * sin(a * 3 + v * 5)); return [x, v * .4 - (1 - v) * .004 * cos(a * 4), z]; }, { wrap: true, wu: .8, wv: .4 }), 'fabric', 'V');
    k.add(box(.36, .004, .06, { b: .0015 }), 'fabric', 'V.8', { y: .003 }); for (const z of [.013, -.013]) k.add(tube([[-.085, .33, z], [-.083, .42, z], [-.062, .6, z * .5], [0, .662, z * .2], [.062, .6, z * .5], [.083, .42, z], [.085, .33, z]], .0032, { n: 8, seg: 44, flat: 3.4 }), 'fabric', 'V.92');
    k.add(card(.2, .16, 'tote', { seg: 6 }), 'print', '#ffffff', { y: .19, z: .0405, rx: -.045 });
  },
  cap(k) {
    k.add(lathe([[.093, .012], ...curve([[.0945, .016], [.0935, .055], [.077, .095], [.04, .117], [0, .121]], 14)], { n: 60, ripple: (th, y, r) => r * (1 - .012 * pow(abs(cos(th * 3)), 24)) }), 'fabric', 'V', { sz: 1.12 }); k.add(sphere(.0075, { n: 14, m: 6, sy: .5 }), 'fabric', 'V.8', { y: .121 });
    k.add(surf(26, 8, (u, v) => { const a = mix(-1.18, 1.18, u), r0 = .0945, x = sin(a) * r0, z = cos(a) * r0 * 1.12, k2 = v * .076 * pow(max(0, cos(a * 1.31)), .6) - (1 - v) * .004; return [x * (1 + v * .06), .0195 - pow(abs(x) / .09, 2) * .012 * v - v * .009, z + k2]; }, { wu: .2, wv: .07 }), 'fabric', 'V.9');
    k.add(surf(26, 8, (u, v) => { const a = mix(-1.18, 1.18, u), r0 = .0945, x = sin(a) * r0, z = cos(a) * r0 * 1.12, k2 = v * .076 * pow(max(0, cos(a * 1.31)), .6) - (1 - v) * .004; return [x * (1 + v * .06), .0165 - pow(abs(x) / .09, 2) * .012 * v - v * .009, z + k2]; }, { flip: true, wu: .2, wv: .07 }), 'fabric', 'V.6');
    k.add(card(.034, .022, 'capmark'), 'print', '#ffffff', { y: .062, z: .1065, rx: -.2 });
  },
  sneakers(k) { for (const s of [1, -1]) k.at({ x: s * .058, z: s * .006, ry: -s * .05 }, () => shoe(k, s)); },
  beanie(k) {
    const rib = (th, y, r) => r * (1 + .02 * cos(th * 30)); k.add(lathe(curve([[.092, .02], [.096, .07], [.09, .125], [.066, .17], [.028, .196], [.004, .2]], 16), { n: 120, ripple: rib }), 'knit', 'V');
    k.add(lathe([...curve([[.094, .004], [.101, .001], [.1045, .008], [.1045, .058], [.101, .066], [.095, .064]], 14)], { n: 120, ripple: rib }), 'knit', 'V.94'); k.add(card(.034, .022, 'capmark'), 'print', '#ffffff', { y: .034, z: .108 });
  },
  backpack(k) {
    k.add(slab(.29, .38, .13, 8, .05), 'fabric', 'V', { y: .195 }); k.add(slab(.225, .17, .05, 12, .022), 'fabric', 'V.94', { y: .125, z: .078 }); k.add(slab(.3, .1, .16, 5, .044), 'fabric', 'V.9', { y: .37, z: .006 });
    k.add(box(.23, .035, .056, { b: .008 }), 'fabric', 'V.85', { y: .2, z: .079 }); k.add(box(.292, .05, .134, { b: .018 }), 'leather', LEATHER, { y: .027 });
    for (const x of [-.075, .075]) { k.add(box(.022, .22, .005, { b: .0015 }), 'leather', LEATHER, { x, y: .295, z: .089, rx: -.02 }); k.add(box(.03, .022, .007, { b: .002 }), 'metal', BRASS, { x, y: .235, z: .1085 }); k.add(box(.022, .06, .004, { b: .0015 }), 'leather', LEATHER, { x, y: .205, z: .1085 }); }
    k.add(tube([[-.035, .41, -.02], [-.03, .445, -.02], [.03, .445, -.02], [.035, .41, -.02]], .0055, { n: 8, seg: 18, flat: 1.8 }), 'leather', LEATHER);
    for (const s of [1, -1]) k.add(tube([[s * .07, .37, -.066], [s * .09, .33, -.105], [s * .11, .2, -.115], [s * .115, .07, -.075]], .007, { n: 8, seg: 22, flat: 3 }), 'fabric', 'V.85');
  },

  // ================= Plants =================
  monstera(k) {
    pot(k, .115, .2, 'clay', CLAY); const R = rng(21);
    for (let i = 0; i < 11; i++) { const a = i * 2.399 + .4, tall = mix(.24, .52, R()), out = mix(.1, .25, R()) * (1.15 - tall * .5), L = mix(.17, .25, R()), x = sin(a) * out, z = cos(a) * out, y = .17 + tall;
      k.add(tube([[sin(a) * .02, .165, cos(a) * .02], [x * .35, .17 + tall * .55, z * .35], [x, y, z]], (t) => mix(.0055, .003, t), { n: 7, seg: 12 }), 'leaf', '#5d7a35');
      k.at({ x, y, z, ry: a, order: 'YXZ', rx: 1.15 + R() * .35 }, () => k.add(monsteraLeaf(L, i + 3), 'leaf', ['#2f5a2a', '#3a6a2f', '#29502a', '#4a7d38'][i % 4], { y: .02 })); }
  },
  snake(k) {
    pot(k, .1, .16, 'gloss', 'V'); const R = rng(4);
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = sqrt(i / 12) * .058, H = mix(.24, .43, R()), lean = .05 + r * 1.4, W = mix(.02, .028, R()), tw = R() * 1.4 - .7;
      const f = (e) => surf(6, 14, (u, v) => { const w = W * pow(sin(PI * min(.97, v * .82 + .17)), .7) * (v > .97 ? .2 : 1) * e, q = tw * v * .8, x = (u - .5) * 2 * w; return [x * cos(q), v * H, x * sin(q) + abs(u - .5) * w * .7 - (e < 1 ? -.0012 : 0) + lean * v * v * .6]; });
      k.at({ x: sin(a) * r, y: .13, z: cos(a) * r, ry: a, rx: lean * .6, order: 'YXZ' }, () => { k.add(f(1), 'leaf', '#c3bd63'); k.add(f(.8), 'leaf', i % 3 ? '#33543a' : '#456c4a'); k.add(f(.8), 'leaf', '#33543a', { z: -.0026 }); }); }
  },
  cactus(k) {
    const rib = (n, a) => (th, y, r) => r * (1 + a * cos(th * n)); pot(k, .043, .062, 'clay', CLAY, -.075, .012); pot(k, .05, .066, 'clay', '#c57a58', .035, -.03); pot(k, .036, .052, 'clay', CLAY, .07, .062);
    k.add(lathe(curve([[.012, .05], [.03, .066], [.036, .1], [.026, .13], [.004, .14]], 12), { n: 66, ripple: rib(11, .13) }), 'leaf', '#4d7a4a', { x: -.075, z: .012 });
    k.add(lathe(curve([[.022, .05], [.026, .08], [.027, .14], [.02, .172], [.003, .182]], 12), { n: 54, ripple: rib(9, .12) }), 'leaf', '#3c6a49', { x: .035, z: -.03 }); k.add(tube([[.055, .1, -.03], [.078, .105, -.03], [.083, .135, -.03], [.083, .15, -.03]], (t) => .0115 * (t > .9 ? .8 : 1), { n: 10, seg: 14 }), 'leaf', '#3c6a49');
    k.add(sphere(.026, { n: 26, m: 12, sy: .85 }), 'leaf', '#6d9455', { x: .07, y: .064, z: .062 }); for (let i = 0; i < 8; i++) k.add(sphere(.006, { n: 8, m: 5, sy: .35, sz: 1.7 }), 'leaf', i % 2 ? '#e58aa0' : '#d9607f', { x: .07 + sin(i * PI / 4) * .008, y: .087, z: .062 + cos(i * PI / 4) * .008, ry: i * PI / 4, rx: -.5, order: 'YXZ' });
    const R = rng(3); for (let i = 0; i < 90; i++) { const j = i % 3, a = R() * 6.28, y = R(), [cx, cz, r, y0, y1] = [[-.075, .012, .037, .07, .125], [.035, -.03, .028, .07, .17], [.07, .062, .0255, .056, .076]][j]; k.add(tube([[sin(a) * r * .9, 0, cos(a) * r * .9], [sin(a) * (r + .007), .002, cos(a) * (r + .007)]], .0005, { n: 3, seg: 1 }), 'leaf', '#efe6c8', { x: cx, y: mix(y0, y1, y), z: cz }); }
  },
  olive(k) {
    pot(k, .15, .25, 'clay', '#a9765a'); const R = rng(12), B = '#75604c', leaves = [];
    const grow = (p, d, L, r, n) => { const q = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L], m = [(p[0] + q[0]) / 2 + (R() - .5) * L * .2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + (R() - .5) * L * .2]; k.add(tube([p, m, q], (t) => mix(r, r * .66, t), { n: n > 2 ? 9 : 5, seg: 6 }), 'clay', B);
      if (n <= 2) for (let i = 0; i < (n ? 12 : 30); i++) { const t = R(); leaves.push([mix(m[0], q[0], t), mix(m[1], q[1], t), mix(m[2], q[2], t)]); }
      if (n) for (let i = 0; i < (n === 4 ? 4 : 3); i++) { const a = i * 2.2 + R() * 2, s = mix(.45, .95, R()), e = [d[0] * .55 + sin(a) * s, d[1] * .7 + .32, d[2] * .55 + cos(a) * s], l = Math.hypot(...e); grow(q, e.map((v) => v / l), L * mix(.55, .72, R()), r * .62, n - 1); } };
    grow([0, .2, 0], [.03, 1, .02], .44, .015, 4 - 1);
    const leaf = surf(2, 2, (u, v) => { const w = .0072 * sin(PI * clamp(v * .94 + .04)); return [(u - .5) * 2 * w, v * .058, -v * v * .012 + abs(u - .5) * .003]; });
    leaves.forEach((p, i) => { for (let j = 0; j < 2; j++) k.add(leaf, 'leaf', ['#73835a', '#8c9a72', '#5f7049', '#a3ae8c'][(i + j) % 4], { x: p[0], y: p[1], z: p[2], ry: R() * 6.28, rx: .3 + R() * 1.7, order: 'YXZ', s: mix(.8, 1.35, R()) }); });
  },
  can(k) {
    k.add(lathe([[0, 0], [.066, 0], [.068, .002], [.068, .108], [.066, .112], [.05, .117], [.0485, .114], [.0485, .105], [0, .105]], { n: 44 }), 'paint', 'V');
    k.add(tube([[-.06, .025, 0], [-.11, .045, 0], [-.17, .13, 0], [-.23, .205, 0], [-.268, .222, 0]], (t) => mix(.011, .0045, pow(t, .7)), { n: 14, seg: 36 }), 'paint', 'V');
    k.add(tube([[.046, .112, 0], [.05, .165, 0], [.095, .185, 0], [.128, .15, 0], [.115, .08, 0], [.066, .035, 0]], .0052, { n: 10, seg: 44, flat: 1.5 }), 'paint', 'V'); k.add(cyl(.0068, .0072, .018, { n: 16 }), 'metal', BRASS, { x: -.268, y: .222, rz: 1.25 }); k.add(tube([[-.05, .1, 0], [-.142, .104, 0]], .0024, { n: 8, seg: 2 }), 'metal', BRASS);
  },
};

// ---------- shared soft shapes ----------
function bent(w, h, r, key) { const g = card(w, h, key, { seg: 14 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r; p.setXYZ(i, sin(a) * r, p.getY(i), cos(a) * r); } g.computeVertexNormals(); return g; }
function pillow(k, w, h, d, fin, c, t) {
  const f = (s) => surf(26, 26, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1, e = pow(max(0, 1 - pow(abs(x), 3.2)), .5) * pow(max(0, 1 - pow(abs(y), 3.2)), .5), pinch = 1 - .07 * (1 - x * x) * abs(y) * 1 , pin2 = 1 - .07 * (1 - y * y) * abs(x); return [x * w / 2 * pin2, y * h / 2 * pinch, s * d / 2 * e * (1 + .03 * sin(x * 7 + y * 3) * (1 - e))]; }, { flip: s < 0, wu: w, wv: h });
  k.add(f(1), fin, c, t); k.add(f(-1), fin, c, t); const P = []; for (let i = 0; i < 40; i++) { const q = i / 40 * 4, s = q | 0, a = (q - s) * 2 - 1, [x, y] = [[a, -1], [1, a], [-a, 1], [-1, -a]][s]; P.push([x * w / 2 * (1 - .07 * (1 - y * y) * abs(x)), y * h / 2 * (1 - .07 * (1 - x * x) * abs(y)), 0]); }
  k.add(tube(P, .0042, { n: 6, seg: 90, closed: true }), 'matte', 'V.8', t);
}
// Soft rectangular block (folded cloth, seat cushions).
function slab(w, h, d, seed = 1, r = .013) {
  r = min(r, w / 2.05, h / 2.05, d / 2.05); const g = box(w, h, d, { b: r, seg: max(.02, min(w, d) / 9), grain: 'x', off: seed * .1 }), p = g.attributes.position, n = g.attributes.normal, q = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, y = p.getY(i) / h * 2, z = p.getZ(i) / d * 2, puff = (abs(n.getY(i)) > .5 ? h : abs(n.getZ(i)) > .5 ? d : w) * .045 * (1 - x * x * (abs(n.getX(i)) > .5 ? 0 : 1)) * (1 - z * z * (abs(n.getZ(i)) > .5 ? 0 : 1)) * (1 - y * y * (abs(n.getY(i)) > .5 ? 0 : 1)), wob = .0016 * sin(x * 6 + seed) * cos(z * 5 + seed * 2 + y * 4); const e = puff + wob, c = pow(abs(x * z), 5) * min(w, d) * .05; p.setXYZ(i, p.getX(i) + n.getX(i) * e - Math.sign(x) * c, p.getY(i) + n.getY(i) * e, p.getZ(i) + n.getZ(i) * e - Math.sign(z) * c); }
  void q; return g;
}
function patch(w, h, cx, cy, zf, t) { // pocket that follows the front of a garment
  return surf(10, 8, (u, v) => { const e = min(1, min(u, 1 - u, v * (h / w), (1 - v) * (h / w)) * 14), x = cx + (u - .5) * w; return [x, cy + (v - .5) * h, zf(x, cy) - .004 + t * pow(max(0, e), .5) + .004 * (cy < .3 ? 1 : 0)]; }, { wu: w, wv: h });
}
function shoe(k, s) { // heel at -z, toe at +z, 27 cm long
  const L = .27, round = (t) => t < .17 ? sqrt(max(0, 1 - pow((.17 - t) / .17, 2))) : t > .74 ? sqrt(max(0, 1 - pow((t - .74) / .26, 2.3))) : 1;
  const outline = (t) => [.5 * mix(.066, .098, smooth(.2, .68, t)) * round(t), s * -.009 * smooth(.35, 1, t)], ease = (i, n) => .5 - .5 * cos(PI * i / n);
  const ring = (y, grow) => { const a = [], b = []; for (let i = 0; i <= 34; i++) { const t = ease(i, 34), [w, o] = outline(t), z = (t - .5) * (L + grow * 2), g = grow * min(1, round(t) * 2); a.push([o + w + g, z]); if (i && i < 34) b.unshift([o - w - g, z]); } return [...a, ...b]; };
  const sole = (y0, y1, g, c) => { const e = extrude(shape(ring(0, g).map(([x, z]) => [x, -z])), y1 - y0, { b: .003, seg: 2 }); k.add(e, 'rubber', c, { y: (y0 + y1) / 2, rx: -PI / 2 }); };
  sole(0, .007, .002, '#b7774a'); sole(.0065, .029, .0035, '#efe8da');
  const top = (t) => mix(.088, .046, smooth(.3, .8, t)) * (t > .74 ? pow(max(0, 1 - pow((t - .74) / .26, 2.6)), .42) : t < .05 ? mix(.8, 1, t / .05) : 1) - .012 * sin(clamp(t / .42) * PI);
  k.add(surf(28, 34, (u, v) => { const t = clamp(ease(v, 1), .004, .996), [w, o] = outline(t), a = PI * u, H = top(t), open = smooth(.05, .1, t) * smooth(.45, .38, t); const x = cos(a), y = sin(a), n = .62, X = pow2(x, n) * w * (1 - .26 * pow(y, 2) * smooth(.75, .3, t)), Y = pow(max(0, y), .75) * H; return [o + X, .024 + Y - open * smooth(.86, 1, y) * .03, (t - .5) * L]; }, { wu: .2, wv: .27 }), 'leather', 'V');
  k.add(ellipse(.0235, .047, .0065, 40), 'leather', 'V.8', { y: .106, z: -.0665, rx: .1 }); k.add(sphere(.022, { n: 22, m: 8, sz: 2.05, sy: .2 }), 'fabric', '#6d5a49', { y: .102, z: -.0665, rx: .1 });
  k.add(surf(8, 12, (u, v) => [(u - .5) * .037 * (1 - .1 * v), mix(.074, .124, v) + .005 * (1 - pow(u * 2 - 1, 2)), mix(.052, -.02, v)], { flip: false, wu: .04, wv: .08 }), 'leather', 'V.92'); k.add(surf(8, 12, (u, v) => [(u - .5) * .037 * (1 - .1 * v), mix(.074, .124, v) - .004 + .005 * (1 - pow(u * 2 - 1, 2)), mix(.052, -.02, v) - .002], { flip: true, wu: .04, wv: .08 }), 'leather', 'V.8');
  for (let i = 0; i < 5; i++) { const t = i / 4, y = mix(.079, .112, t), z = mix(.045, -.012, t); k.add(tube([[-.022, y - .007, z], [-.01, y + .0035, z - .002], [.01, y + .0035, z + .002], [.022, y - .007, z]], .0019, { n: 6, seg: 10, flat: 2 }), 'matte', '#f4efe4'); }
  k.add(box(.022, .034, .004, { b: .0015 }), 'leather', 'V.7', { y: .089, z: -.1335, rx: .06 });
}
function ellipse(a, b, r, n) { const P = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * PI; P.push([cos(t) * a, 0, sin(t) * b]); } return tube(P, r, { n: 8, seg: n + 8, closed: true }); }

export function buildModel(id) { const k = new Kit(); MODELS[id](k); return k.parts; }
