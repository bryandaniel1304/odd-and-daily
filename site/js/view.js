// Drawing: shop into an HDR image, floor reflection, glow, focus blur, things in your hand on top.
import * as THREE from 'three';
import { shared } from './materials.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: false });
    r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = true; this.max = r.capabilities.maxSamples;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.down = pass('uniform sampler2D t; uniform vec2 p; void main(){ vec3 c = texture2D(t,u).rgb*.25; c += (texture2D(t,u+p*vec2(1.,1.)).rgb+texture2D(t,u+p*vec2(-1.,1.)).rgb+texture2D(t,u+p*vec2(1.,-1.)).rgb+texture2D(t,u+p*vec2(-1.,-1.)).rgb)*.125; c += (texture2D(t,u+p*vec2(1.6,0.)).rgb+texture2D(t,u+p*vec2(-1.6,0.)).rgb+texture2D(t,u+p*vec2(0.,1.6)).rgb+texture2D(t,u+p*vec2(0.,-1.6)).rgb)*.0625; gl_FragColor = vec4(min(c,vec3(24.)),1.); }', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.up = pass('uniform sampler2D t, d; uniform vec2 p; uniform float k; void main(){ vec3 c = texture2D(t,u).rgb*.25; c += (texture2D(t,u+p*vec2(1.,0.)).rgb+texture2D(t,u+p*vec2(-1.,0.)).rgb+texture2D(t,u+p*vec2(0.,1.)).rgb+texture2D(t,u+p*vec2(0.,-1.)).rgb)*.125; c += (texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+p*vec2(1.,-1.)).rgb+texture2D(t,u+p*vec2(-1.,1.)).rgb)*.0625; gl_FragColor = vec4(mix(texture2D(d,u).rgb,c,k),1.); }', { t: { value: null }, d: { value: null }, p: { value: new THREE.Vector2() }, k: { value: .62 } });
    this.final = pass(`uniform sampler2D m, b, h; uniform float blur, glow, ex, hand, fade, dim; uniform vec2 res;
      vec3 rrt(vec3 v){ vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081; return a/b; }
      vec3 aces(vec3 c){ const mat3 A = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(B*rrt(A*c),0.,1.); }
      float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 g = texture2D(b,u).rgb; vec3 c = mix(texture2D(m,u).rgb, g, blur); c += g*glow; vec2 q = u-.5; c *= 1.-dot(q,q)*.42; c *= dim;
        if (hand > .5) { vec4 a = texture2D(h,u); c = c*(1.-a.a)+a.rgb; } c *= ex; c = mix(vec3(dot(c,vec3(.2126,.7152,.0722))), c, .86); c = aces(c/.6)*fade;
        c = mix(c*12.92, 1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055, step(vec3(.0031308),c)); c += (hash(gl_FragCoord.xy)-.5)/200.; gl_FragColor = vec4(c,1.); }`,
      { m: { value: null }, b: { value: null }, h: { value: null }, blur: { value: 0 }, glow: { value: .07 }, ex: { value: 1 }, hand: { value: 0 }, fade: { value: 1 }, dim: { value: 1 }, res: { value: new THREE.Vector2() } });
    this.mcam = new THREE.PerspectiveCamera(); this.scale = 1; this.mirror = true; this.levels = []; this.u = this.final.uniforms;
  }
  size(w, h, dpr) { // css pixels
    this.w = w; this.h = h; this.dpr = dpr; const r = this.r; r.setPixelRatio(1); r.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.alloc(); }
  alloc() {
    const W = Math.max(2, Math.round(this.w * this.dpr * this.scale)), H = Math.max(2, Math.round(this.h * this.dpr * this.scale)); if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    for (const t of [this.main, this.hand, this.refl, ...this.levels.flat()]) t?.dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: 4 }); this.hand = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: 4 });
    this.refl = new THREE.WebGLRenderTarget(Math.max(2, W >> 1), Math.max(2, H >> 1), { ...o, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); shared.tMirror.value = this.refl.texture;
    this.levels = []; let a = W, b = H; for (let i = 0; i < 6 && Math.min(a, b) > 16; i++) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); this.levels.push([new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(a, b, o)]); }
  }
  blit(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  reflect(world, cam) { // mirror the camera under the floor (y = 0)
    const m = this.mcam; m.fov = cam.fov; m.aspect = cam.aspect; m.near = cam.near; m.far = cam.far; m.projectionMatrix.copy(cam.projectionMatrix); m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    const e = cam.matrixWorld.elements, p = new THREE.Vector3(e[12], -e[13], e[14]), t = new THREE.Vector3(e[12] - e[8], -(e[13] - e[9]), e[14] - e[10]); m.up.set(e[4], -e[5], e[6]).multiplyScalar(-1); m.position.copy(p); m.up.set(0, 1, 0); m.lookAt(t); m.updateMatrixWorld();
    shared.mirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    for (const x of world.mirrors) x.visible = false; this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(world.scene, m); for (const x of world.mirrors) x.visible = true; }
  render(world, cam, hands) {
    const r = this.r, u = this.u; if (!this.hold) { if (this.mirror) { shared.mirrorOn.value = 0; this.reflect(world, cam); } shared.mirrorOn.value = this.mirror ? 1 : 0;
      r.setRenderTarget(this.main); r.clear(); r.render(world.scene, cam);
      let src = this.main.texture, a = this.W, b = this.H; for (const [d] of this.levels) { this.down.uniforms.t.value = src; this.down.uniforms.p.value.set(1 / a, 1 / b); this.blit(this.down, d); src = d.texture; a = d.width; b = d.height; }
      for (let i = this.levels.length - 2; i >= 0; i--) { const [d, t] = this.levels[i], s = i === this.levels.length - 2 ? this.levels[i + 1][0] : this.levels[i + 1][1]; this.up.uniforms.t.value = s.texture; this.up.uniforms.d.value = d.texture; this.up.uniforms.p.value.set(1 / s.width, 1 / s.height); this.blit(this.up, t); } }
    u.hand.value = hands?.visible ? 1 : 0; if (hands?.visible) { r.setRenderTarget(this.hand); r.setClearColor(0, 0); r.clear(); r.render(hands.scene, hands.camera); r.setClearColor(0, 1); }
    u.m.value = this.main.texture; u.b.value = this.levels[0][1].texture; u.h.value = this.hand.texture; this.blit(this.final, null);
  }
}
