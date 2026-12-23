// Assembles the shop: merges static geometry, attaches baked light, captures reflections,
// and lets single products be taken off the shelf and put back.
import * as THREE from 'three';
import { FINISH, merge, lin, paintVariant } from './kit.js';
import { buildModel } from './models.js';
import { buildStore, SHELLS, ROOM } from './store.js';
import { rect } from './labels.js';
import { byId, PRODUCTS } from './catalog.js';
import { TEX, loadTextures, makeSet, bakePatch, BAKE_MAX, shared } from './materials.js';

export const templates = {}; // pid -> merged geometry per finish
export function template(pid) { return templates[pid] ||= merge(buildModel(pid), rect); }
const sectorOf = (x, z, out) => out ? 'out' : `${x < 0 ? 'l' : 'r'}${z > -6.4 ? 0 : z > -11.4 ? 1 : 2}`;
// Baked light is stored as a lossless picture: one pixel per vertex.
async function readPixels(url) { const im = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }
const pause = () => new Promise((r) => setTimeout(r));

export async function buildWorld(renderer, progress) {
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  const dummy = new THREE.Scene(); dummy.background = new THREE.Color(.25, .2, .15); const env0 = pm.fromScene(dummy, 0, .1, 10, { size: 256 }).texture;
  let index = null, bytes = null, maps = {};
  const TL = new THREE.TextureLoader();
  await Promise.all([
    loadTextures(() => progress(.035), Math.min(8, renderer.capabilities.getMaxAnisotropy())),
    fetch('bake/light.json').then((r) => r.ok ? r.json() : null).then((j) => { index = j; }).catch(() => {}),
    readPixels('bake/light.webp').then((b) => { bytes = b; progress(.12); }).catch(() => {}),
    ...SHELLS.map((s) => TL.loadAsync(`bake/${s.id}.webp`).then((t) => { t.channel = 1; maps[s.id] = t; progress(.01); }).catch(() => {})),
  ]);
  const store = buildStore(); progress(.06); await pause();
  const matIn = makeSet(env0), matOut = makeSet(env0, { inside: false }), live = makeSet(env0, { baked: false });

  // ---- collect everything that stands still into sector/finish buckets
  const buckets = {}, instances = [], doors = {};
  const push = (sec, fin, src) => ((buckets[sec] ||= {})[fin] ||= []).push(src);
  const lit = (f) => !FINISH[f].glass && !FINISH[f].glow, count = (g) => g.attributes.position.count, ID = new THREE.Matrix4();
  const warned = new Set(), chunk = (key, n) => { const c = index?.chunks[key]; if (c && c[1] === n && bytes) return c[0]; if (!warned.size) console.warn('Light bake is out of date for', key, '- run tools/bake.mjs'); warned.add(key); return -1; };
  for (const key of ['inn', 'out', 'doorL', 'doorR']) {
    const list = store[key].parts.map((p) => Object.entries(merge([p], rect))[0]); let off = chunk(key, list.reduce((s, [f, { geo }]) => s + (lit(f) ? count(geo) : 0), 0));
    for (const [fin, { geo }] of list) { geo.computeBoundingSphere(); const c = geo.boundingSphere.center; push(key.startsWith('door') ? key : sectorOf(c.x, c.z, key === 'out'), fin, { geo, m: ID, off: lit(fin) ? off : -1 }); if (off >= 0 && lit(fin)) off += count(geo); }
  }
  const nth = {}; let done = 0;
  for (const it of store.items) {
    const t = template(it.pid), n = nth[it.pid] = (nth[it.pid] ?? -1) + 1, key = `${it.pid}#${n}`, cols = byId[it.pid].colors, rgb = cols ? lin(cols[it.v % cols.length][1]) : null;
    const inst = { id: instances.length, pid: it.pid, v: cols ? it.v % cols.length : 0, m: it.m, parts: [], hidden: false }; const px = it.m.elements[12], pz = it.m.elements[14], sec = sectorOf(px, pz, pz > .1);
    let off = chunk(key, Object.entries(t).reduce((s, [f, { geo }]) => s + (lit(f) ? count(geo) : 0), 0));
    for (const [fin, { geo, vars }] of Object.entries(t)) { push(sec, fin, { geo, m: it.m, off: lit(fin) ? off : -1, rgb, vars, inst }); if (off >= 0 && lit(fin)) off += count(geo); }
    instances.push(inst); if (++done % 40 === 0) { progress(.02); await pause(); }
  }
  // ---- bake buckets into meshes
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), group = new THREE.Group(); scene.add(group);
  for (const [sec, fins] of Object.entries(buckets)) {
    const parent = sec.startsWith('door') ? (doors[sec] = new THREE.Group()) : group; if (parent !== group) scene.add(parent);
    for (const [fin, list] of Object.entries(fins)) {
      let nv = 0, ni = 0; for (const s of list) { nv += count(s.geo); ni += s.geo.index.count; }
      const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), bk = lit(fin) ? new Uint8Array(nv * 4) : null, idx = new Uint32Array(ni); let o = 0, io = 0;
      const g = new THREE.BufferGeometry(), mesh = new THREE.Mesh(g, (sec === 'out' || sec.startsWith('door') ? matOut : matIn)[fin]); mesh.name = sec + ':' + fin;
      for (const s of list) {
        const P = s.geo.attributes.position.array, N = s.geo.attributes.normal.array, U = s.geo.attributes.uv.array, C = s.geo.attributes.color.array, n = P.length / 3, e = s.m.elements, plain = s.m === ID; nm.getNormalMatrix(s.m);
        if (plain) pos.set(P, o * 3); else for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], q = (o + i) * 3; pos[q] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[q + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[q + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
        for (let i = 0; i < n; i++) { v.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (!plain) v.applyMatrix3(nm).normalize(); const q = (o + i) * 4; nor[q] = v.x * 127; nor[q + 1] = v.y * 127; nor[q + 2] = v.z * 127; }
        uv.set(U, o * 2); col.set(C, o * 3); if (s.rgb) for (const [a, c, k] of s.vars) for (let i = o + a; i < o + a + c; i++) { col[i * 3] = s.rgb[0] * k; col[i * 3 + 1] = s.rgb[1] * k; col[i * 3 + 2] = s.rgb[2] * k; }
        if (bk) for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) bk[(o + i) * 4 + k] = s.off >= 0 ? bytes[(s.off + i) * 4 + k] : 76;
        const I = s.geo.index.array; for (let i = 0; i < I.length; i++) idx[io + i] = I[i] + o;
        if (s.inst) s.inst.parts.push([mesh, o, n]); o += n; io += I.length;
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (bk) g.setAttribute('bake', new THREE.BufferAttribute(bk, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
      if (fin === 'glass') mesh.renderOrder = 5; mesh.matrixAutoUpdate = false; parent.add(mesh);
    }
    progress(.03); await pause();
  }
  // ---- floor, walls, pavement
  const mirrors = [], shellMats = [];
  for (const s of SHELLS) {
    const o = new THREE.Vector3(...s.o), u = new THREE.Vector3(...s.u), w = new THREE.Vector3(...s.v), n = u.clone().cross(w).normalize(), W = u.length() / s.tile, H = w.length() / s.tile, q = [o, o.clone().add(u), o.clone().add(u).add(w), o.clone().add(w)];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap((p) => p.toArray()), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.flatMap(() => n.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, W, 0, W, H, 0, H], 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.MeshStandardMaterial({ map: TEX[s.tex], color: s.color || '#ffffff', roughness: s.rough, roughnessMap: s.roughMap ? TEX[s.roughMap] : null, envMap: env0, lightMap: maps[s.id] || flat(), dithering: true }); bakePatch(m, { inside: !s.out, bakemap: true, mirror: !!s.mirror });
    const mesh = new THREE.Mesh(g, m); mesh.name = 'shell:' + s.id; scene.add(mesh); m.userData.out = s.out; shellMats.push(m); if (s.mirror) mirrors.push(mesh);
  }
  // dusk sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ float t = pow(max(normalize(d).y,0.),.5); vec3 c = mix(vec3(.62,.33,.25), vec3(.16,.17,.32), smoothstep(0.,.42,t)); c = mix(c, vec3(.03,.05,.14), smoothstep(.35,1.,t)); gl_FragColor = vec4(c,1.); }' })); sky.position.set(0, -2, 0); scene.add(sky);

  // ---- picking proxies
  const proxies = instances.map((i) => { const b = new THREE.Box3(); for (const { geo } of Object.values(template(i.pid))) { geo.computeBoundingBox(); b.union(geo.boundingBox); } const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); i.size = s; i.center = c.clone().applyMatrix4(i.m); const p = new THREE.Mesh(BOX); p.matrixWorld.copy(i.m).multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)).scale(new THREE.Vector3(Math.max(s.x, .06), Math.max(s.y, .06), Math.max(s.z, .06))); p.userData.inst = i; return p; });
  const caster = new THREE.Raycaster(); const solids = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const world = { scene, store, instances, doors, mirrors, live, tags: store.tags,
    pick(ndc, cam, far = 8) { caster.setFromCamera(ndc, cam); caster.far = far; const h = caster.intersectObjects(proxies.filter((p) => !p.userData.inst.hidden), false)[0]; return h ? { inst: h.object.userData.inst, dist: h.distance, point: h.point } : null; },
    ground(ndc, cam) { caster.setFromCamera(ndc, cam); return caster.ray.intersectPlane(solids, new THREE.Vector3()); },
    hide(i) { if (i.hidden) return; i.hidden = true; for (const p of i.parts) { const a = p[0].geometry.attributes.position; p[3] = a.array.slice(p[1] * 3, (p[1] + p[2]) * 3); a.array.fill(-50, p[1] * 3, (p[1] + p[2]) * 3); a.addUpdateRange(p[1] * 3, p[2] * 3); a.needsUpdate = true; } },
    show(i) { if (!i.hidden) return; i.hidden = false; for (const p of i.parts) { const a = p[0].geometry.attributes.position; a.array.set(p[3], p[1] * 3); a.addUpdateRange(p[1] * 3, p[2] * 3); a.needsUpdate = true; } },
    // the display piece that belongs to the price card, or the nearest one still on the shelf
    primary(pid, near) { const at = near || new THREE.Vector3().setFromMatrixPosition(store.tags[pid]); return instances.filter((i) => i.pid === pid && !i.hidden).sort((a, b) => a.center.distanceTo(at) - b.center.distanceTo(at))[0]; },
    captureLight() { // photograph the finished room for reflections
      const shoot = (p, mats) => { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), c = new THREE.CubeCamera(.1, 80, rt); c.position.set(...p); c.updateMatrixWorld(); const on = shared.mirrorOn.value; shared.mirrorOn.value = 0; c.update(renderer, scene); shared.mirrorOn.value = on; const t = pm.fromCubemap(rt.texture).texture; rt.dispose(); for (const m of mats) if (m.envMap) m.envMap = t; return t; };
      const all = (s) => Object.values(s); shoot([0, 1.8, 4.6], [...all(matOut), ...shellMats.filter((m) => m.userData.out)]); world.env = shoot(shared.boxPos.value.toArray(), [...all(matIn), ...all(live), ...shellMats.filter((m) => !m.userData.out)]); } };
  scene.updateMatrixWorld(true); world.setDoor = (t) => { doors.doorL.position.x = -1.08 * t; doors.doorR.position.x = 1.08 * t; doors.doorL.updateMatrixWorld(true); doors.doorR.updateMatrixWorld(true); }; for (const d of Object.values(doors)) d.children.forEach((c) => { c.matrixAutoUpdate = true; });
  void PRODUCTS; void ROOM; void paintVariant; return world;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const flat = () => { const t = new THREE.DataTexture(new Uint8Array([90, 84, 76, 255]), 1, 1); t.channel = 1; t.needsUpdate = true; void BAKE_MAX; return t; };

// A single product as its own object, lit by real lights (for your hand, the basket, the counter).
export function liveProduct(pid, v, mats) {
  const t = template(pid), g = new THREE.Group(), cols = byId[pid].colors, copy = {};
  for (const [f, { geo, vars }] of Object.entries(t)) { const q = geo.clone(); copy[f] = { geo: q, vars }; const m = new THREE.Mesh(q, mats[f]); if (f === 'glass') m.renderOrder = 5; g.add(m); }
  g.userData = { pid, setColor(i) { if (cols) paintVariant(copy, lin(cols[i % cols.length][1])); }, dispose() { for (const { geo } of Object.values(copy)) geo.dispose(); } }; g.userData.setColor(v); return g;
}
