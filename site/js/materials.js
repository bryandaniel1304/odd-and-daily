// Turns the finishes in kit.js into three.js materials.
// Static things are lit by baked light (attribute `bake`), handheld things by real lights.
import * as THREE from 'three';
import { FINISH } from './kit.js';
import { drawAtlas } from './labels.js';

// Bump heights in this project are real metres, so undo three's scale normalisation.
THREE.ShaderChunk.bumpmap_pars_fragment = THREE.ShaderChunk.bumpmap_pars_fragment.replace('normalize( dFdx( surf_pos.xyz ) )', 'dFdx( surf_pos.xyz )').replace('normalize( dFdy( surf_pos.xyz ) )', 'dFdy( surf_pos.xyz )');

export const BAKE_MAX = 6; // must match tools/bake.mjs
export const shared = { tMirror: { value: null }, mirrorM: { value: new THREE.Matrix4() }, mirrorOn: { value: 0 }, boxMin: { value: new THREE.Vector3(-7, 0, -17) }, boxMax: { value: new THREE.Vector3(7, 3.8, 0) }, boxPos: { value: new THREE.Vector3(0, 1.7, -7) } };
export const TEX = {};
const FILES = ['oak', 'terrazzo', 'plaster', 'brick', 'paving', 'paving_r', 'weave', 'knit', 'wicker', 'tile', 'speckle', 'rug', 'street'];

export async function loadTextures(step, aniso = 8) {
  const L = new THREE.TextureLoader();
  await Promise.all(FILES.map(async (f) => {
    const t = await L.loadAsync(`tex/${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (f !== 'paving_r') t.colorSpace = THREE.SRGBColorSpace; TEX[f] = t; step?.();
  }));
  try { await Promise.all([document.fonts.load('40px Caprasimo'), document.fonts.load('600 20px "Instrument Sans"'), document.fonts.load('500 20px "Instrument Sans"')]); } catch { /* fallback fonts are fine */ }
  const a = new THREE.CanvasTexture(drawAtlas()); a.colorSpace = THREE.SRGBColorSpace; a.anisotropy = aniso; TEX.print = a; step?.();
}

const PARS = /* glsl */`
  centroid varying vec3 vBake; varying vec3 vW; uniform vec3 boxMin, boxMax, boxPos;
  #ifdef MIRROR
    uniform sampler2D tMirror; uniform mat4 mirrorM; uniform float mirrorOn;
  #endif
  vec3 envAt( vec3 r, float rough ) {
    #ifdef INSIDE
      vec3 a = ( boxMax - vW ) / r, b = ( boxMin - vW ) / r, m = max( a, b );
      float d = max( min( min( m.x, m.y ), m.z ), 0.0 ); r = vW + r * d - boxPos;
    #endif
    return textureCubeUV( envMap, envMapRotation * r, rough ).rgb * envMapIntensity;
  }`;
const BEGIN = /* glsl */`
  vec3 geometryPosition = - vViewPosition; vec3 geometryNormal = normal; vec3 geometryViewDir = normalize( vViewPosition ); vec3 geometryClearcoatNormal = vec3( 0.0 );
  material.dfg = texture2D( dfgLUT, vec2( material.roughness, saturate( dot( geometryNormal, geometryViewDir ) ) ) ).rg;
  vec3 iblIrradiance = vec3( 0.0 ); vec3 irradiance = vec3( 0.0 ); vec3 radiance = vec3( 0.0 ); vec3 clearcoatRadiance = vec3( 0.0 );`;
const MAPS = /* glsl */`
  vec3 bakeL = vBake;
  #ifdef BAKEMAP
    bakeL = texture2D( lightMap, vLightMapUv ).rgb; bakeL = bakeL * bakeL * ${BAKE_MAX.toFixed(1)};
  #endif
  irradiance += bakeL * PI;
  vec3 rv = reflect( - geometryViewDir, geometryNormal ); rv = normalize( mix( rv, geometryNormal, pow4( material.roughness ) ) );
  rv = normalize( ( vec4( rv, 0.0 ) * viewMatrix ).xyz );
  float occ = smoothstep( 0.0, 0.3, dot( bakeL, vec3( 0.3, 0.55, 0.15 ) ) );
  vec3 rad = envAt( rv, material.roughness ) * mix( 0.12, 1.0, occ );
  #ifdef MIRROR
    vec4 mp = mirrorM * vec4( vW, 1.0 ); vec2 muv = mp.xy / mp.w; float lod = clamp( material.roughness * 9.0, 0.0, 5.0 );
    vec2 px = exp2( lod ) / vec2( textureSize( tMirror, 0 ) ) * 0.75;
    vec3 mr = textureLod( tMirror, muv, lod ).rgb * 0.36 + ( textureLod( tMirror, muv + px * vec2( 1.0, 0.4 ), lod ).rgb + textureLod( tMirror, muv + px * vec2( -0.4, 1.0 ), lod ).rgb + textureLod( tMirror, muv + px * vec2( -1.0, -0.4 ), lod ).rgb + textureLod( tMirror, muv + px * vec2( 0.4, -1.0 ), lod ).rgb ) * 0.16;
    #ifdef INSIDE
      rad = mix( rad, min( mr, vec3( 8.0 ) ) * 1.7, mirrorOn );
    #else
      rad = mix( rad, min( mr, vec3( 8.0 ) ) * 2.2, mirrorOn );
    #endif
  #endif
  radiance += rad;`;

export function bakePatch(m, { inside = true, bakemap = false, mirror = false } = {}) {
  m.defines = { ...(m.defines || {}), ...(inside && { INSIDE: 1 }), ...(bakemap && { BAKEMAP: 1 }), ...(mirror && { MIRROR: 1 }) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 bake; centroid varying vec3 vBake; varying vec3 vW;`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvBake = bake * bake * ${BAKE_MAX.toFixed(1)}; vW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `#include <envmap_physical_pars_fragment>\n${PARS}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = clamp( diffuseColor.rgb, 0.0, 1.2 );')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = clamp( gl_FragColor.rgb, 0.0, 9.0 );') // edges of thin bevels extrapolate under MSAA
      .replace('#include <lights_fragment_begin>', BEGIN).replace('#include <lights_fragment_maps>', MAPS);
  };
  m.customProgramCacheKey = () => 'bake' + inside + bakemap + mirror; return m;
}

// Thin glass: nearly invisible face on, reflective at the edges.
export function glassMaterial(env, inside = true) {
  const m = new THREE.MeshStandardMaterial({ roughness: .03, metalness: 0, vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, premultipliedAlpha: true, envMap: env });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float nv = abs( dot( normal, normalize( vViewPosition ) ) ); float F = 0.05 + 0.95 * pow( 1.0 - nv, 4.0 );
      vec3 rg = reflect( - normalize( vViewPosition ), normal * sign( dot( normal, normalize( vViewPosition ) ) ) ); rg = normalize( ( vec4( rg, 0.0 ) * viewMatrix ).xyz );
      vec3 re = textureCubeUV( envMap, rg, 0.04 ).rgb * envMapIntensity; float body = ( 1.0 - min( vColor.g, 1.0 ) ) * 0.75 + 0.05 + 0.25 * pow( 1.0 - nv, 2.0 );
      gl_FragColor = vec4( min( re, vec3( 6.0 ) ) * F + vColor.rgb * body * 0.55, clamp( body + F * 0.4, 0.0, 0.95 ) );`).replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'glass' + inside; return m;
}

export function makeSet(env, { baked = true, inside = true } = {}) {
  const set = {};
  for (const [name, f] of Object.entries(FINISH)) {
    let m; const map = f.print ? TEX.print : f.map ? TEX[f.map] : null;
    if (f.glow) { m = new THREE.MeshBasicMaterial({ vertexColors: true, map }); m.color.setScalar(f.glow); }
    else if (f.glass) m = glassMaterial(env, inside);
    else {
      m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: f.rough, metalness: f.metal || 0, map, side: f.two ? THREE.DoubleSide : THREE.FrontSide, envMap: env, dithering: true });
      if (f.print) m.alphaTest = .5;
      if (f.bump) { m.bumpMap = map; m.bumpScale = f.bump; }
      if (baked) bakePatch(m, { inside });
    }
    m.name = name; set[name] = m;
  }
  return set;
}
