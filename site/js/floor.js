// The 3D side of the shop: the visitor's eyes, feet and hands. Knows nothing about panels;
// it reports what happened through `on` and the interface tells it what to do.
import * as THREE from 'three';
import { View } from './view.js';
import { buildWorld, liveProduct } from './world.js';
import { Walker, EYE } from './walk.js';
import { Hands, build } from './hands.js';
import { Kit, card, box, extrude } from './kit.js';
import { byId } from './catalog.js';
import { shop } from './shop.js';
import { sound } from './sound.js';

// Where to stand for each part of the shop, and what to look at from there.
export const SPOTS = {
  kitchen: { at: [-3.2, -3.4], look: [-6.4, 1.3, -4.9] }, living: { at: [-2.2, -10.4], look: [-5.4, 1.2, -12.7] },
  sound: { at: [.7, -6.9], look: [0, .95, -9.1] }, wear: { at: [2.6, -3.2], look: [6, 1.35, -5.6] },
  plants: { at: [2.6, -12.3], look: [6, 1.2, -13.6] }, till: { at: [0, -12.6], look: [0, 1.0, -14.5] }, door: { at: [0, -1.7], look: [0, 1.4, -9] },
};
const STREET = { z: 8.6, pitch: .1 }, smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, vec = (a) => new THREE.Vector3(...a);
const TILL = { y: 1.043, z: -14.24, x0: -.8, x1: .46, pay: [.62, 1.12, -14.3], bag: [1.45, 1.2, -14.4] };

export class Floor {
  constructor(canvas, calm, area) {
    this.canvas = canvas; this.calm = calm; this.area = area; this.on = {}; this.mode = 'street'; this.inside = false; this.ready = false; this.tweens = new Set(); this.sh = { x: 0, y: 0 }; this.main = true; this.comp = true; this.token = 0; this.taken = []; this.hearts = new Map(); this.door = 0; this.mouse = { x: 0, y: 0 }; this.slow = { n: 0, t: 0, level: 0 }; this.fill = '';
    this.view = new View(canvas); this.cam = new THREE.PerspectiveCamera(56, 1, .05, 90);
  }

  async load(progress) {
    const w = this.world = await buildWorld(this.view.r, progress);
    // real lights, for live things standing in the shop; everything baked ignores them
    const a = new THREE.DirectionalLight('#ffe6c4', 2.2), b = new THREE.DirectionalLight('#ffd2a0', .7); a.position.set(-1, 3, 2); b.position.set(2, 1.5, -1); w.scene.add(a, b, a.target, b.target);
    this.extra = new THREE.Group(); w.scene.add(this.extra);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.15, .19, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.3, 1.05), transparent: true, depthWrite: false })); this.ring.visible = false; this.ring.renderOrder = 8; w.scene.add(this.ring);
    this.walker = new Walker(w.store.solid, this.calm); this.hands = new Hands(w.live, this.calm); this.resize(); this.walker.p.z = STREET.z; this.walker.pitch = STREET.pitch; this.walker.apply(this.cam);
    this.view.r.setRenderTarget(this.view.main); await Promise.race([this.view.r.compileAsync(w.scene, this.cam).catch(() => {}), new Promise((r) => setTimeout(r, 6000))]); progress(.1); await new Promise((r) => setTimeout(r));
    w.captureLight(); progress(.1); this.sync(); this.input(); this.ready = true; this.last = performance.now(); this.draw(0); this.loop = (t) => { requestAnimationFrame(this.loop); const dt = Math.min(.25, Math.max(0, (t - this.last) / 1000)); this.last = t; this.step(dt); }; requestAnimationFrame(this.loop);
  }

  // ---------- size and framing
  resize() {
    const w = innerWidth, h = innerHeight, touch = matchMedia('(pointer:coarse)').matches; let d = Math.min(devicePixelRatio || 1, 2); d = Math.min(d, Math.sqrt(3.2e6 / (w * h))); this.W = w; this.H = h;
    this.view.scale = [1, .8, .64, .5][this.slow.level] * (touch ? .86 : 1); this.view.mirror = this.slow.level < 3; this.view.size(w, h, d); this.cam.aspect = w / h; this.cam.fov = w > h ? 56 : Math.min(76, 2 * Math.atan(Math.tan(.43) / (w / h)) * 180 / Math.PI);
    this.hands?.size(w, h, this.cam); this.sh = this.shift(); this.frame(); this.main = true;
  }
  shift() { if (this.mode === 'street') return { x: 0, y: this.H * (this.W > this.H ? .09 : .15) }; const a = this.area(); return { x: (this.W - a.w) / 2 - a.x, y: a.h < this.H * .8 ? (this.H - a.h) / 2 - a.y : 0 }; }
  frame() { const s = this.sh; this.cam.setViewOffset(this.W, this.H, s.x, s.y, this.W, this.H);
    if (!this.hands) return; const a = this.area(), small = this.W <= 860, tight = small && a.h < this.H * .8; this.hands.setArea(this.hold(a));
    if (this.mode === 'basket') { const k = Math.min(a.w * .66, a.h * .8, 470); this.hands.layout(a.x + a.w / 2, a.y + a.h * .56, k); } else if (small) this.hands.layout(a.x + a.w - (tight ? 50 : 74), a.y + a.h - (tight ? 34 : 46), tight ? 82 : 118); else this.hands.layout(a.x + a.w - 132, a.y + a.h - 62, 200); }
  hold(a) { return this.W <= 860 && a.h < this.H * .8 ? { ...a, w: a.w - 40, y: a.y + 4, h: a.h } : a; }
  tween(ms, fn, main = true) { if (this.calm || ms <= 0) { fn(1); this.main = true; return Promise.resolve(); } const o = { t: 0, ms, fn, main }; this.tweens.add(o); return new Promise((ok) => { o.ok = ok; }); }
  focus(on) { const u = this.view.u, b = u.blur.value, d = u.dim.value, B = on ? .92 : 0, D = on ? .5 : 1; if (this.ft) this.tweens.delete(this.ft); this.tween(on ? 480 : 380, (t) => { u.blur.value = mix(b, B, smooth(t)); u.dim.value = mix(d, D, smooth(t)); }, false); this.ft = [...this.tweens].pop(); this.comp = true; }

  // ---------- each frame
  step(dt) {
    let main = this.main, comp = this.comp; const w = this.walker, y0 = w.yaw, d0 = w.dist, z0 = w.p.z;
    for (const o of [...this.tweens]) { o.t = o.skip ? 1 : Math.min(1, o.t + dt * 1000 / o.ms); o.fn(o.t); if (o.main) main = true; else comp = true; if (o.t >= 1) { this.tweens.delete(o); o.ok(); } }
    if (this.mode === 'street') { if (!this.coming) { const ty = -this.mouse.x * .07, tp = STREET.pitch - this.mouse.y * .025, k = 1 - Math.exp(-dt * 4); if (!this.calm && Math.abs(ty - w.yaw) + Math.abs(tp - w.pitch) > .0006) { w.yaw += (ty - w.yaw) * k; w.pitch += (tp - w.pitch) * k; main = true; } } else main = true; }
    else for (let left = dt; left > 0; left -= .05) if (w.update(Math.min(left, .05))) main = true;
    const go = (w.dist - d0) || Math.abs(w.p.z - z0), vel = dt ? go / dt : 0; this.pace = (this.pace || 0) + go; if (this.pace > .74) { this.pace = 0; if (vel > .4) sound.step(); }
    const near = this.coming ? w.p.z < 5.6 && w.p.z > -1.3 : this.inside && Math.abs(w.p.x) < 2 && w.p.z > -1.5 && w.p.z < 3.2, dt0 = this.door; if (near && !this.near) sound.door(); this.near = near; this.door = Math.max(0, Math.min(1, this.door + (near ? 1 : -1) * dt / .9)); if (this.calm) this.door = near ? 1 : 0; if (this.door !== dt0) { this.world.setDoor(smooth(this.door)); main = true; }
    const s = this.shift(), k = this.calm ? 1 : 1 - Math.exp(-dt * 8), dx = s.x - this.sh.x, dy = s.y - this.sh.y; if (!this.coming && Math.abs(dx) + Math.abs(dy) > .3) { this.sh.x += dx * k; this.sh.y += dy * k; this.frame(); main = true; }
    this.view.u.ex.value = mix(1.5, 1.7, Math.max(0, Math.min(1, (w.p.z + 1) / 4))); const live = this.hands.update(dt, vel, dt ? (w.yaw - y0) / dt * .12 : 0);
    if (main || comp || live || this.seen !== this.hands.visible) { this.draw(main ? 0 : 1); this.adapt(main ? dt : 0); } else this.adapt(0);
    if (main && this.inside) { this.where(); this.on.moved?.(w.p.x, w.p.z, w.yaw); if (this.keyed && this.mode === 'walk') this.aim(); else if (this.hot) this.point(this.hot); }
  }
  draw(held) { this.main = this.comp = false; this.walker.apply(this.cam); this.view.hold = !!held; this.view.render(this.world, this.cam, this.hands); this.seen = this.hands.visible; this.frames = (this.frames || 0) + 1; }
  adapt(dt) { const s = this.slow; if (this.fixed || !dt || dt > .24) { s.n = s.t = 0; return; } if (++s.n < 6) return; s.t += dt; if (s.n > 34) { const avg = s.t / 29; s.n = s.t = 0; if (avg > .027 && s.level < 3) { s.level++; this.resize(); } } }
  where() { const { x, z } = this.walker.p, d = z > -.5 ? null : z < -11 && Math.abs(x) < 2 ? 'till' : z < -9.9 && x > 2 ? 'plants' : z < -8.7 && x < -1.8 ? 'living' : x < -2 ? 'kitchen' : x > 2 ? 'wear' : z < -6.4 ? 'sound' : null; if (d !== this.here) { this.here = d; this.on.here?.(d); } }

  // ---------- coming in and getting around
  async enter(fast) {
    if (this.inside) return; if (this.coming) { for (const o of this.tweens) o.skip = true; return this.coming; } const w = this.walker, y = w.yaw, p = w.pitch; let rung = false;
    const arrive = (t) => { const e = smooth(t), z = mix(STREET.z, -1.7, e); w.dist += Math.abs(w.p.z - z); w.p.z = z; w.v.set(0, -1.7); w.yaw = mix(y, 0, Math.min(1, t * 2)); w.pitch = mix(p, .0, e); this.sh.y = mix(this.H * (this.W > this.H ? .09 : .15), 0, Math.min(1, t * 1.6)); this.frame(); if (!rung && z < .9) { rung = true; sound.chime(); } };
    this.coming = this.tween(fast ? 0 : 5200, arrive); await this.coming; this.coming = null; this.inside = true; this.mode = 'walk'; w.p.y = EYE; w.enabled = true; w.v.set(0, 0); this.hands.want = 1; this.frame(); this.main = true; this.where(); this.on.entered?.();
  }
  async go(id) { const s = SPOTS[id]; await this.enter(true); if (this.mode !== 'walk') return false; ++this.token; const w = this.walker, d = Math.hypot(w.p.x - s.at[0], w.p.z - s.at[1]); return w.goTo(...s.at, vec(s.look), Math.max(2.5, Math.min(4.6, d / 1.9))); }
  target(ndc) { // where a click on the floor means to go: stop short of furniture
    this.cam.updateMatrixWorld(); const g = this.world.ground(ndc, this.cam), o = this.cam.position, d = new THREE.Vector3(ndc.x, ndc.y, .5).unproject(this.cam).sub(o).normalize(), far = g ? Math.min(12, g.distanceTo(o)) : 5, p = new THREE.Vector3();
    for (let t = .3; t < far; t += .08) { p.copy(d).multiplyScalar(t).add(o); if (p.y < 1.1 && this.walker.solid.some((s) => p.x > s[0] && p.x < s[1] && p.z > s[2] && p.z < s[3])) break; if (Math.abs(p.x) > 6.7 || p.z < -16.7) break; } const x = Math.max(-6.6, Math.min(6.6, p.x)), z = Math.max(-16.6, Math.min(6.8, p.z)); return this.walker.reach(x, z) ? [x, z] : this.walker.nearest(x, z); }
  walkTo(ndc) { const t = this.target(ndc); if (!t) return; ++this.token; this.walker.goTo(...t); const r = this.ring; r.visible = true; r.position.set(t[0], .006, t[1]); const m = r.material; this.tween(900, (k) => { r.scale.setScalar(.7 + k * .6); m.opacity = 1 - k * k; r.visible = k < 1; }); this.on.walked?.(); }

  // ---------- picking things up
  find(pid, v) { const near = this.inside ? this.walker.p : vec([0, 1.6, -2]); let all = this.world.instances.filter((i) => i.pid === pid && !i.hidden); if (!all.length) { const t = this.taken.findIndex((i) => i.pid === pid); const i = t >= 0 ? this.taken.splice(t, 1)[0] : this.world.instances.find((q) => q.pid === pid); this.world.show(i); this.main = true; all = [i]; } const same = all.filter((i) => i.v === v), set = same.length ? same : all, card = vec([0, 0, 0]).setFromMatrixPosition(this.world.tags[pid]); return set.filter((i) => i.center.z < -1.6).concat(set).sort((a, b) => (a.center.z >= -1.6) - (b.center.z >= -1.6) || a.center.distanceTo(card) + a.center.distanceTo(near) * .1 - b.center.distanceTo(card) - b.center.distanceTo(near) * .1)[0]; }
  async take(inst, v = inst.v) {
    await this.enter(true); if (this.mode === 'hold') { if (this.held?.inst === inst) return true; await this.putBack(); } if (this.mode !== 'walk') return false; const tok = ++this.token, w = this.walker, c = inst.center, e = inst.m.elements, dist = Math.hypot(c.x - w.p.x, c.z - w.p.z), reach = dist < 2.35 && (w.p.z < -.3) === (c.z < -.3);
    if (!reach) { const front = { x: e[8], z: e[10] }, st = w.stance(c, front), far = Math.hypot(st[0] - w.p.x, st[1] - w.p.z); if (!await w.goTo(...st, c, Math.max(2.5, Math.min(4.6, far / 1.9))) || tok !== this.token) return false; } else { w.cancel(); w.face(c, this.calm); }
    if (inst.hidden) return false; w.keys = {}; w.enabled = false; this.mode = 'hold'; this.held = { inst, v }; this.hover(null); this.on.took?.(inst.pid, v); this.hands.sh = { ...this.sh }; this.walker.apply(this.cam); const p = this.hands.hold(inst.pid, v, inst.m, this.hold(this.area())); this.world.hide(inst); this.main = true; sound.pick(); this.focus(true); this.frame(); await p; return true;
  }
  color(v) { if (this.held) { this.held.v = v; this.hands.color(v); } }
  async putBack() { const h = this.held; if (!h) return; this.held = null; this.mode = 'busy'; this.focus(false); this.hands.sh = this.shift(); this.frame(); await this.hands.putBack(h.inst.m); this.world.show(h.inst); this.main = true; if (this.mode === 'busy') this.mode = 'walk'; this.walker.enabled = true; }
  // Call before changing the basket, so the thing falls in rather than appearing there.
  async drop() { const h = this.held; if (!h) return; this.held = null; this.falling = true; this.taken.push(h.inst); this.mode = 'busy'; this.focus(false); this.frame(); await this.hands.toBasket(); this.falling = false; sound.drop(); this.sync(); if (this.mode === 'busy') this.mode = 'walk'; this.walker.enabled = true; }
  look(on) { if (on === (this.mode === 'basket') || (on && this.mode !== 'walk')) return; ++this.token; this.walker.cancel(); this.walker.keys = {}; this.walker.enabled = !on; this.mode = on ? 'basket' : 'walk'; this.focus(on); this.frame(); this.comp = true; }

  // ---------- keeping the shelves, basket and price cards honest
  sync(what, d) {
    if (!this.world) return; const s = shop.state;
    if (!this.falling) { const f = s.cart.map((l) => l.key + l.qty).join(); if (f !== this.fill) { this.fill = f; this.hands.fill(s.cart); this.comp = true; if (what === 'cart' && d?.added && this.inside) { this.hands.jig = 1; sound.drop(); } } }
    if (what === 'cart' || !what) { for (const i of [...this.taken]) if (this.taken.filter((q) => q.pid === i.pid).length > shop.inCart(i.pid)) { this.taken.splice(this.taken.indexOf(i), 1); this.world.show(i); this.main = true; } }
    for (const [pid, g] of this.hearts) if (!s.likes.includes(pid)) { this.extra.remove(g); this.hearts.delete(pid); this.main = true; }
    for (const pid of s.likes) if (!this.hearts.has(pid)) { const h = heart(this.world.live), g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(this.world.tags[pid]); h.position.set(.047, .03, .003); g.add(h); this.extra.add(g); this.hearts.set(pid, g); this.main = true; if (what === 'likes') this.tween(420, (t) => h.scale.setScalar(1 + Math.sin(t * Math.PI) * .7)); }
  }
  restock() { // someone from the back room refills a shelf once you are not looking at it
    if (!this.inside || this.held) return; const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
    for (const i of [...this.taken]) { if (this.world.instances.some((q) => q.pid === i.pid && !q.hidden)) continue; if (f.containsPoint(i.center) && i.center.distanceTo(this.cam.position) < 7) continue; this.taken.splice(this.taken.indexOf(i), 1); this.world.show(i); this.main = true; } }

  // ---------- paying
  async toTill() {
    await this.enter(true); if (this.mode === 'hold') await this.putBack(); if (this.mode === 'basket') this.look(false); if (this.mode === 'busy') this.mode = 'walk'; if (this.mode !== 'walk') return false; const ok = await this.go('till'); if (!ok) return false; this.mode = 'till'; this.walker.enabled = false; this.hands.want = 0; this.frame(); this.unpack(); return true; }
  unpack() { // your things go on the counter, one beep each
    this.belt = new THREE.Group(); this.extra.add(this.belt); let x = TILL.x0, row = 0, n = 0; const tok = this.token;
    for (const l of shop.state.cart) for (let q = 0; q < l.qty && n < 12; q++) { const big = byId[l.pid].big, g = new THREE.Group(); let w = .16, s = 1; if (big) { const k = new Kit(); k.add(card(.15, .094, 'tag:' + l.pid), 'print', '#ffffff', { y: .05, z: .02, rx: -.3 }); k.add(box(.05, .02, .03), 'metal', '#b08a4e', { y: .01, z: .01 }); g.add(build(k, this.world.live)); } else { const o = liveProduct(l.pid, l.v, this.world.live), b = new THREE.Box3().setFromObject(o), z = b.getSize(vec([0, 0, 0])), c = b.getCenter(vec([0, 0, 0])); s = Math.min(1, .3 / Math.max(z.x, z.y * .75, z.z)); w = z.x * s; o.position.set(-c.x, -b.min.y, -c.z); g.add(o); g.userData.dispose = o.userData.dispose; }
      if (x + w > TILL.x1) { if (row++) return; x = TILL.x0; } const X = x + w / 2, Z = TILL.z - row * .32; x += w + .05; const i = n++; g.visible = false; this.belt.add(g);
      this.tween(300 + i * 170, (t) => { const k = Math.max(0, Math.min(1, (t * (300 + i * 170) - i * 170) / 300)); if (k > 0 && !g.visible) { g.visible = true; if (tok === this.token) sound.beep(); } g.position.set(X, TILL.y + (1 - smooth(k)) * .16, Z); g.scale.setScalar(s * (.6 + .4 * smooth(k))); }); } }
  async pay() { const k = new Kit(); k.add(box(.0856, .054, .0012, { b: .0005 }), 'gloss', '#7a2024'); k.add(box(.012, .009, .0004), 'metal', '#c9a45c', { x: -.025, y: .004, z: .0008 }); const c = build(k, this.world.live), a = vec([.5, 1.18, -13.4]), b = vec(TILL.pay); this.extra.add(c); await this.tween(1000, (t) => { const e = smooth(Math.min(1, t * 1.25)); c.position.lerpVectors(a, b, e); c.rotation.set(-.5 - e * .5, .2, .1); }); sound.pay(); await this.tween(450, () => {}); this.extra.remove(c);
    const bag = vec(TILL.bag), all = [...(this.belt?.children || [])]; await Promise.all(all.map((g, i) => { const p = g.position.clone(), s = g.scale.x; return this.tween(420 + i * 80, (t) => { const q = Math.max(0, (t * (420 + i * 80) - i * 80) / 420), e = smooth(q); g.position.lerpVectors(p, bag, e); g.position.y += Math.sin(e * Math.PI) * .2; g.scale.setScalar(s * (1 - e * .8)); if (q >= 1) g.visible = false; }); })); this.clear(); sound.print(); }
  clear() { if (this.belt) { for (const g of this.belt.children) g.userData.dispose?.(); this.extra.remove(this.belt); this.belt = null; this.main = true; } }
  leaveTill() { if (this.mode !== 'till') return; this.clear(); this.mode = 'walk'; this.walker.enabled = true; this.hands.want = 1; this.frame(); this.comp = true; }

  // ---------- pointer and keys
  ndc(x, y) { return new THREE.Vector2(x / this.W * 2 - 1, 1 - y / this.H * 2); }
  onBasket(x, y) { const s = this.hands.spot; return this.inside && this.mode === 'walk' && s && Math.abs(x - s.px) < s.width * .55 && Math.abs(y - s.py) < s.width * .42; }
  pickAt(x, y, slack) { this.cam.updateMatrixWorld(); const f = 9; let h = this.world.pick(this.ndc(x, y), this.cam, f); if (!h && slack) for (const [a, b] of [[14, 0], [-14, 0], [0, 14], [0, -14]]) if ((h = this.world.pick(this.ndc(x + a, y + b), this.cam, f))) break; return h?.inst || null; }
  hover(i) { if (i === this.hot) return; this.hot = i; if (i) this.point(i); else this.on.hover?.(null); }
  point(i) { const p = i.center.clone(); p.y += i.size.y / 2 + .03; p.project(this.cam); this.on.hover?.(i.pid, (p.x + 1) / 2 * this.W, (1 - p.y) / 2 * this.H); }
  input() {
    const c = this.canvas, ptr = new Map(); let start = null, moved = 0, gap = 0; const rad = () => this.cam.fov * Math.PI / 180 / this.H;
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) { start = [e.clientX, e.clientY]; moved = 0; } else { moved = 99; const [a, b] = [...ptr.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } if (this.hands.held) { this.hands.held.drag = true; this.hands.held.vy = 0; } });
    c.addEventListener('pointermove', (e) => { this.mouse = { x: e.clientX / this.W * 2 - 1, y: e.clientY / this.H * 2 - 1 }; const p = ptr.get(e.pointerId);
      if (!p) { this.keyed = false; if (e.pointerType !== 'touch' && this.mode === 'walk') { const b = this.onBasket(e.clientX, e.clientY), i = b ? null : this.pickAt(e.clientX, e.clientY); this.hover(i); c.classList.toggle('point', !!(i || b)); } else c.classList.toggle('point', this.mode === 'street'); return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (ptr.size > 1) { const [a, b] = [...ptr.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.hands.zoom(g / gap); gap = g; return; } if (moved < 7) return; c.classList.add('drag');
      if (this.mode === 'hold') this.hands.rotate(dx * .011, dy * .011); else if (this.mode === 'walk') { this.hover(null); this.walker.turn(dx * rad() * 1.15, dy * rad() * 1.15); this.on.turned?.(); } });
    const up = (e) => { if (!ptr.delete(e.pointerId)) return; if (this.hands.held) this.hands.held.drag = false; if (ptr.size) return; c.classList.remove('drag'); if (e.type === 'pointerup' && start && moved < 7) this.tap(e.clientX, e.clientY, e.pointerType === 'touch'); start = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (!ptr.size) this.hover(null); });
    c.addEventListener('wheel', (e) => { e.preventDefault(); const d = Math.sign(e.deltaY) * Math.min(60, Math.abs(e.deltaY)); if (this.mode === 'hold') this.hands.zoom(Math.exp(-d * .004)); else if (this.mode === 'walk') { const w = this.walker; if (w.path) w.cancel(); const v = -d * .045; w.v.x -= Math.sin(w.yaw) * v; w.v.y -= Math.cos(w.yaw) * v; const l = w.v.length(); if (l > 4) w.v.multiplyScalar(4 / l); } }, { passive: false });
    setInterval(() => this.restock(), 1500);
  }
  tap(x, y, touch) {
    if (this.mode === 'street') return this.on.door?.(); if (this.mode === 'basket') return this.on.away?.(); if (this.mode !== 'walk') return; if (this.onBasket(x, y)) return this.on.basket?.(); const i = this.pickAt(x, y, touch); if (i) return void this.take(i); const n = this.ndc(x, y), t = this.target(n);
    const w = this.walker.p; if (t && t[1] < -12.6 && t[1] > -14.3 && Math.abs(t[0]) < 1.9 && w.z > -14 && this.lookingAtTill(n)) return this.on.till?.(); this.walkTo(n); }
  lookingAtTill(n) { const o = this.cam.position, d = new THREE.Vector3(n.x, n.y, .5).unproject(this.cam).sub(o).normalize(), t = (-13.95 - o.z) / d.z; if (t < 0 || t > 6) return false; const p = d.multiplyScalar(t).add(o); return Math.abs(p.x) < 1.85 && p.y > 0 && p.y < 1.5; }
  key(e, down) { const k = e.key.toLowerCase(), w = this.walker; if (!w) return false; if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { if (this.mode === 'hold') { if (down) this.hands.rotate(k === 'arrowleft' || k === 'a' ? -.16 : k === 'arrowright' || k === 'd' ? .16 : 0, k === 'arrowup' || k === 'w' ? -.12 : k === 'arrowdown' || k === 's' ? .12 : 0); return true; } w.keys[k] = down; if (down && this.mode === 'walk') { this.keyed = true; } return this.mode === 'walk'; }
    if (down && (k === 'enter' || k === ' ') && this.mode === 'walk') { const i = this.hot || this.aim(); if (i) this.take(i); return true; } if (down && (k === 'enter' || k === ' ') && this.mode === 'street') { this.on.door?.(); return true; } return false; }
  aim() { if (this.mode !== 'walk') return null; let best = null, bs = .6; for (const i of this.world.instances) { if (i.hidden) continue; const p = i.center.clone(), d = p.distanceTo(this.cam.position); if (d > 3.4) continue; p.project(this.cam); if (p.z > 1 || Math.abs(p.y) > .95) continue; const s = Math.abs(p.x) * this.cam.aspect + Math.abs(p.y) * .22 + d * .05; if (s < bs) { bs = s; best = i; } } this.hover(best); return best; }
}

let hg; function heart(mats) { if (!hg) { const s = new THREE.Shape(); s.moveTo(0, -.012); s.bezierCurveTo(-.022, .002, -.013, .017, 0, .007); s.bezierCurveTo(.013, .017, .022, .002, 0, -.012); hg = extrude(s, .004, { b: .0015, seg: 12 }); } const k = new Kit(); k.add(hg.clone(), 'gloss', '#c81e2b'); return build(k, mats); }
