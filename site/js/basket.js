// The shopping basket: used for the stack by the door and for the one in your hand.
import { box, tube } from './kit.js';
export const BASKET = { w: .42, d: .28, h: .21 };
export function basket(k, c = '#7d1f22', handles = 'up') {
  const { w, d, h } = BASKET, T = .86, at = (y) => T + (1 - T) * y / h;
  const wall = (len, other, ry) => { const n = Math.round(len / .034), tilt = Math.atan(other * (1 - T) / 2 / h);
    k.at({ ry }, () => { for (let i = 0; i <= n; i++) { const x = (i / n - .5) * len * .985; k.add(tube([[x * at(0), .004, other / 2 * at(0)], [x, h, other / 2]], .0042, { n: 5, seg: 1 }), 'enamel', c); }
      for (const [y, t] of [[.012, .02], [.075, .012], [.135, .012], [h - .008, .024]]) k.add(box(len * at(y) + .006, t, .007, { b: .002 }), 'enamel', c, { y, z: other / 2 * at(y), rx: tilt }); }); };
  wall(w, d, 0); wall(w, d, Math.PI); wall(d, w, Math.PI / 2); wall(d, w, -Math.PI / 2);
  k.add(box(w * T, .006, d * T, { b: .002 }), 'enamel', c, { y: .004 });
  if (handles) for (const s of [1, -1]) { const L = handles === 'up' ? s * .012 : s * (d / 2 + .004), y = handles === 'up' ? h + .13 : h + .014;
    k.add(tube([[-w * .36, h - .01, s * d / 2], [-w * .34, h * .75 + y * .25, s * d / 2 * .75 + L * .25], [-w * .27, y, L], [w * .27, y, L], [w * .34, h * .75 + y * .25, s * d / 2 * .75 + L * .25], [w * .36, h - .01, s * d / 2]], .0035, { n: 8, seg: 40 }), 'metal', '#c9c4bc');
    k.add(box(.13, .017, .017, { b: .006 }), 'rubber', '#2a2322', { y, z: L }); }
}
