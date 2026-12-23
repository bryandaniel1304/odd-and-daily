// What you carry: the thing you are looking at, and the basket on your arm.
// Drawn over the shop with its own camera so nothing ever pokes through a shelf.
import * as THREE from 'three';
import { Kit, merge, card, box } from './kit.js';
import { rect } from './labels.js';
import { basket } from './basket.js';
import { liveProduct } from './world.js';
import { byId } from './catalog.js';
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, mix = (a, b, t) => a + (b - a) * t;
export function build(kit, mats) { const g = new THREE.Group(); for (const [f, { geo }] of Object.entries(merge(kit.parts, rect))) g.add(new THREE.Mesh(geo, mats[f])); return g; }

export class Hands {
  constructor(mats, calm) {
    this.mats = mats; this.calm = calm; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(32, 1, .05, 40); this.anims = new Set(); this.held = null; this.carry = 0; this.want = 0; this.items = []; this.w = this.h = 1; this.sway = new THREE.Vector2(); this.jig = 0;
    const key = new THREE.DirectionalLight('#fff1dc', 2.1); key.position.set(-1.2, 2.2, 1.8); const rim = new THREE.DirectionalLight('#ffd9b0', .8); rim.position.set(2, 1, -1.5); this.scene.add(key, rim);
    this.arm = new THREE.Group(); const k = new Kit(); basket(k, '#8c2428', 'down'); this.basket = build(k, mats); this.pile = new THREE.Group(); this.basket.add(this.pile); this.arm.add(this.basket); this.scene.add(this.arm);
  }
  get visible() { return !!this.held || this.carry > .002 || this.anims.size > 0; }
  size(w, h, main) { this.w = w; this.h = h; this.main = main; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  // a point on the glass (css pixels) at a distance, in this scene's space
  at(px, py, d) { const t = Math.tan(this.camera.fov * Math.PI / 360) * d; return new THREE.Vector3((px / this.w * 2 - 1) * t * this.camera.aspect, (1 - py / this.h * 2) * t, -d); }
  px(d) { return 2 * d * Math.tan(this.camera.fov * Math.PI / 360) / this.h; }
  // where a thing in the shop appears from here
  fromWorld(m) { const k = Math.tan(this.main.fov * Math.PI / 360) / Math.tan(this.camera.fov * Math.PI / 360), v = this.main.matrixWorldInverse.clone().multiply(m), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); v.decompose(p, q, s); p.z *= k; if (this.sh) { const u = this.px(-p.z); p.x -= this.sh.x * u; p.y += this.sh.y * u; } return { p, q, s: s.x }; }
  anim(ms, fn, end) { if (this.calm) ms = 1; const a = { t: 0, ms, fn, end }; this.anims.add(a); return new Promise((ok) => { a.ok = ok; }); }
  // ---------- holding
  hold(pid, v, worldM, area) {
    const o = liveProduct(pid, v, this.mats), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getBoundingSphere(new THREE.Sphere()).radius, spin = new THREE.Group(), root = new THREE.Group(); o.position.copy(c).negate(); spin.add(o); root.add(spin); this.scene.add(root);
    this.held = { pid, o, root, spin, r: s, c, area, zoom: 1, yaw: 0, pitch: 0, vy: 0, vx: 0, size: b.getSize(new THREE.Vector3()), t: 0 }; const H = this.held, f = this.fromWorld(worldM.clone().multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z))); H.from = f; this.place(0);
    return this.anim(620, (t) => { H.t = ease(t); this.place(H.t); });
  }
  target() { const H = this.held, a = H.area, d = 1.6, fit = Math.min(a.w * .8, a.h * .74) * this.px(d) / 2 / H.r; return { p: this.at(a.x + a.w / 2, a.y + a.h / 2, d), s: fit * H.zoom }; }
  place(t) { const H = this.held; if (!H) return; const T = this.target(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.2 + H.pitch, -.45 + H.yaw, 0, 'XYZ')); H.root.position.lerpVectors(H.from.p, T.p, t); H.root.position.y += Math.sin(t * Math.PI) * .06; H.root.scale.setScalar(mix(H.from.s, T.s, t)); H.root.quaternion.slerpQuaternions(H.from.q, q, t); }
  rotate(dx, dy) { const H = this.held; if (!H) return; H.yaw += dx; H.pitch = Math.max(-1.2, Math.min(1.2, H.pitch + dy)); H.vy = dx; H.vx = dy; H.live = true; }
  zoom(f) { const H = this.held; if (H) { H.zoom = Math.max(.7, Math.min(2.6, H.zoom * f)); H.live = true; } }
  setArea(a) { if (this.held) { this.held.area = a; this.held.live = true; } }
  color(v) { const H = this.held; if (!H) return; H.o.userData.setColor(v); if (this.calm) { H.live = true; return; } let was = 0; this.anim(560, (t) => { const a = Math.sin(ease(t) * Math.PI) * .5; H.yaw += a - was; was = a; }); }
  release() { const H = this.held; if (!H) return; this.scene.remove(H.root); H.o.userData.dispose(); this.held = null; }
  putBack(worldM) { const H = this.held; if (!H) return Promise.resolve(); H.from = this.fromWorld(worldM.clone().multiply(new THREE.Matrix4().makeTranslation(H.c.x, H.c.y, H.c.z))); H.busy = true; return this.anim(460, (t) => this.place(1 - ease(t)), () => this.release()); }
  toBasket() { const H = this.held; if (!H) return Promise.resolve(); H.busy = true; const p0 = H.root.position.clone(), s0 = H.root.scale.x, big = byId[H.pid].big, s1 = this.arm.scale.x * Math.min(1, .17 / Math.max(H.size.x, H.size.y, H.size.z)) * (big ? .5 : 1);
    return this.anim(560, (t) => { const e = ease(t), to = this.arm.localToWorld(new THREE.Vector3(0, .16, 0)); H.root.position.lerpVectors(p0, to, e); H.root.position.y += Math.sin(e * Math.PI) * .2; H.root.scale.setScalar(mix(s0, s1, e)); H.root.rotation.y += .05; }, () => { this.release(); this.jig = 1; }); }
  // ---------- basket
  fill(cart) { // rebuild the pile when the basket changes
    for (const g of [...this.pile.children]) { this.pile.remove(g); g.userData.dispose?.(); } let n = 0; const total = cart.reduce((a, l) => a + l.qty, 0);
    for (const l of cart) for (let q = 0; q < l.qty && n < 14; q++, n++) { let g; const big = byId[l.pid].big, i = n, lay = (i / 6) | 0, sl = i % 6, seed = (i * 73 + 17) % 100 / 100;
      if (big) { const k = new Kit(); k.add(card(.15, .094, 'tag:' + l.pid), 'print', '#ffffff', { z: .0022 }); k.add(box(.156, .1, .004, { b: .001 }), 'paper', '#c9a06c'); g = build(k, this.mats); g.rotation.set(-.35, (seed - .5) * .8, (seed - .5) * .3); }
      else { g = new THREE.Group(); const o = liveProduct(l.pid, l.v, this.mats), b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), m = Math.max(s.x, s.y, s.z), c = b.getCenter(new THREE.Vector3()), f = Math.min(1, (total > 6 ? .15 : .185) / m); o.position.set(-c.x, -b.min.y, -c.z); g.add(o); g.scale.setScalar(f); g.userData.dispose = o.userData.dispose; g.rotation.set((seed - .5) * .35, seed * 6, (seed - .5) * .4); }
      g.position.set(-.115 + (sl % 3) * .115 + (lay % 2) * .03, big ? .12 + lay * .03 : .015 + lay * .075, (sl > 2 ? .055 : -.055) + (seed - .5) * .02); this.pile.add(g); }
  }
  layout(px, py, width) { this.spot = { px, py, width }; }
  update(dt, vel, turn) { let live = false;
    for (const a of [...this.anims]) { a.t += dt * 1000 / a.ms; const t = Math.min(1, a.t); a.fn(t); live = true; if (t >= 1) { this.anims.delete(a); a.end?.(); a.ok(); } }
    const H = this.held; if (H && H.t >= 1 && !H.busy) { if (!H.drag && (Math.abs(H.vy) > 1e-4 || Math.abs(H.vx) > 1e-4)) { H.yaw += H.vy; H.vy *= Math.exp(-dt * 4); H.vx = 0; H.live = true; } if (H.live || this.anims.size) { this.place(1); H.live = false; live = true; } }
    const c0 = this.carry; this.carry += (this.want - this.carry) * (1 - Math.exp(-dt * 8)); if (Math.abs(this.want - this.carry) < .002) this.carry = this.want; this.arm.visible = this.carry > .002;
    if (this.spot && this.arm.visible) { const s = this.spot, d = 1.5, c = this.cur ||= { ...s }, e = 1 - Math.exp(-dt * 9); let mv = 0; for (const k of ['px', 'py', 'width']) { mv += Math.abs(s[k] - c[k]); c[k] += (s[k] - c[k]) * e; } if (mv > .4) live = true; this.sway.x += (turn * .5 - this.sway.x) * (1 - Math.exp(-dt * 6)); this.sway.y += dt * vel * 4.4; this.jig = Math.max(0, this.jig - dt * 2.4); if (vel > .02 || this.jig > 0 || Math.abs(this.sway.x) > .001 || this.carry !== c0) live = true;
      const p = this.at(c.px, c.py + (1 - this.carry) * this.h * .5, d), sc = c.width * this.px(d) / .42, b = this.calm ? 0 : Math.min(1, vel / 2); this.arm.position.set(p.x, p.y + Math.sin(this.sway.y) * .008 * b, p.z); this.arm.scale.setScalar(sc * (1 + Math.sin(this.jig * Math.PI) * .07)); this.arm.rotation.set(.62 + Math.sin(this.jig * 9) * .06 * this.jig, -.42 + this.sway.x * .5, Math.sin(this.sway.y * .5) * .03 * b + Math.sin(this.jig * 14) * .06 * this.jig); this.arm.updateMatrixWorld(true); }
    return live || this.carry !== c0; }
}
