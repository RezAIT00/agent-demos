// D2 star renderer. Camera-facing HDR billboard: limb-darkened granulated disk + corona + rays + optical halo.
// ALSO the authority for engine.sunDirUniv / engine.sunColor (set in update() right after the camera rig, and again in sync()).
import * as THREE from 'three';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { hash32 } from '../core/rng.js';
import { NOISE_GLSL } from './glsl.js';
import { skyInfo, starFalloff, blackbody, viewToUniv, toView } from './state.js';

const VS = /* glsl */ `
varying vec2 vUv;
uniform vec3 uCenterView;
uniform float uHalf;
void main() {
  vUv = position.xy;
  vec3 p = uCenterView + vec3(position.xy * uHalf, 0.0);
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uS, uDisk, uTime, uFlare, uAng, uSeed, uHalo;
uniform vec3 uColor;
uniform mat3 uV2U;
${NOISE_GLSL}
void main() {
  vec2 p = vUv * uS;                 // position in star radii
  float r = length(p);
  float px = max(fwidth(r), 1e-5);
  vec3 col = vec3(0.0);

  // ---- photosphere -------------------------------------------------------------------------------------
  float cov = clamp((1.0 - r) / px + 0.5, 0.0, 1.0);
  if (cov > 0.0) {
    float mu = sqrt(max(1.0 - r * r, 0.0));
    vec3 n = uV2U * vec3(p, mu);
    float t = uTime * 0.025;
    float g1 = sk_cell(n * 42.0 + vec3(t, -t * 0.7, t * 0.4));
    float g2 = sk_cell(n * 11.0 + vec3(0.0, t * 0.5, 3.0));
    float mott = sk_fbm(n * 4.5 + vec3(uSeed * 13.0) + t, 4);
    float gran = 1.0 + 0.20 * (0.55 - g1) + 0.12 * (0.5 - g2) + 0.40 * (mott - 0.5);
    float sp = smoothstep(0.64, 0.74, sk_fbm(n * 2.3 + uSeed * 7.0, 3)) * smoothstep(0.05, 0.5, mu);
    float ld = 1.0 - 0.60 * (1.0 - mu) - 0.10 * (1.0 - mu) * (1.0 - mu);
    vec3 limb = mix(vec3(1.0, 0.58, 0.30), vec3(1.0), pow(mu, 0.30));
    float fac = 1.0 + 0.25 * smoothstep(0.55, 0.0, mu) * smoothstep(0.6, 0.75, sk_fbm(n * 6.0 - uSeed, 3));
    col = uColor * limb * (uDisk * ld * gran * fac * (1.0 - 0.72 * sp));
  }
  col *= cov;

  // ---- corona & rays -----------------------------------------------------------------------------------
  float rr = max(r, 1.0);
  float ang = atan(p.y, p.x);
  float rayN = sk_noise(vec3(cos(ang) * 2.2 + 5.0, sin(ang) * 2.2 + uSeed * 9.0, rr * 0.07 + uTime * 0.01));
  float rayN2 = sk_noise(vec3(cos(ang) * 6.5, sin(ang) * 6.5 + 3.0, rr * 0.2 - uTime * 0.02 + uSeed));
  float rays = 0.55 + 0.9 * rayN + 0.5 * rayN2 * smoothstep(1.5, 4.0, rr);
  float body = uDisk * (0.014 * exp(-(rr - 1.0) * 2.8) + 0.0055 * pow(rr, -2.4) * mix(1.0, rays, smoothstep(1.0, 3.0, rr)) + 0.00009 / rr * rays);
  float edge = 1.0 - smoothstep(0.30 * uS, 0.95 * uS, r);
  // flare hook: bright arcs / boosted corona near the limb
  float arc = sk_noise(vec3(cos(ang) * 3.0 + uSeed, sin(ang) * 3.0, uTime * 0.05));
  body += uFlare * uDisk * 0.05 * smoothstep(0.55, 0.9, arc) * exp(-(rr - 1.0) * 1.6);
  vec3 gcol = uColor * mix(vec3(1.0), vec3(0.85, 0.92, 1.18), smoothstep(2.0, 18.0, rr));
  col += gcol * body * edge * (1.0 + 1.5 * uFlare);

  // ---- optical halo: constant in ANGULAR size so a distant sun still reads as a brilliant star --------------
  float a = r * uAng;
  float a1 = a / 0.0020, a2 = a / 0.016, a3 = a / 0.07;
  float halo = 7.0 / pow(1.0 + a1 * a1, 1.15) + 0.45 / (1.0 + a2 * a2) + 0.05 / (1.0 + a3);
  // thin anamorphic streak (horizontal) and 4-point diffraction cross
  float ax = abs(p.x) * uAng, ay = abs(p.y) * uAng;
  float streak = exp(-ay / 0.0016) / (1.0 + ax / 0.020) * 0.9 + exp(-ax / 0.0016) / (1.0 + ay / 0.020) * 0.35;
  col += uColor * (halo + streak * 1.2) * uHalo * (1.0 - smoothstep(0.55 * uS, uS, r));

  gl_FragColor = vec4(col, 1.0);
}`;

let _quad = null;
function quad() { return _quad || (_quad = new THREE.PlaneGeometry(2, 2)); }

export class StarSystem {
  constructor(engine, body) {
    this.engine = engine; this.body = body;
    this.order = 46;
    const d = body && body.desc ? body.desc : (body || {});
    const sd = d.star ? d.star : d;                       // accept Body{desc:StarDesc}, a bare StarDesc, or a SystemDesc
    this.desc = sd;
    this.radius = sd.radius || (body && body.radius) || 1e8;
    const col = sd.color && sd.color.length === 3 ? sd.color : blackbody(sd.temperature || 5800);
    const cm = Math.max(col[0], col[1], col[2], 1e-3);
    this.color = new THREE.Vector3(col[0] / cm, col[1] / cm, col[2] / cm);
    this.power = sd.power != null ? sd.power : 3.0;
    this.refDist = sd.refDist || 1.5e10;
    const lum = sd.luminosity != null ? Math.min(Math.max(sd.luminosity, 0.05), 400) : 1;
    this.diskRadiance = 5200 * (0.75 + 0.25 * Math.pow(lum, 0.25));
    this.haloK = 1.0;
    this.seed = ((sd.seed != null ? sd.seed : hash32(Math.round(this.radius), String(sd.cls || 'G'))) % 997) / 997;
    this.flare = 0;

    const si = skyInfo(engine);
    this.si = si;
    this._centerView = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this._v2u = new THREE.Matrix3();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS,
      uniforms: {
        uCenterView: { value: new THREE.Vector3(0, 0, -1e10) }, uHalf: { value: 1e9 }, uS: { value: 40 }, uDisk: { value: this.diskRadiance },
        uTime: engine.shared.uTime, uFlare: { value: 0 }, uAng: { value: 0.01 }, uSeed: { value: this.seed }, uHalo: { value: this.haloK },
        uColor: { value: this.color }, uV2U: { value: this._v2u },
      },
      transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(quad(), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(LAYER_FAR_ONLY);
    this.mesh.renderOrder = 50;
    engine.scene.add(this.mesh);
    this._register(engine);
  }

  _register(engine) {
    const si = this.si;
    si.hasStar = true; si.radius = this.radius; si.power = this.power; si.refDist = this.refDist;
    si.starColor.copy(this.color);
    if (this.body && this.body.centerUniv) si.starPos.copy(this.body.centerUniv);
    si.flare = this.flare;
  }

  /** set the lighting for everyone: engine.sunDirUniv (unit, camera -> star) and engine.sunColor (irradiance at the camera) */
  _light(engine) {
    const si = this.si;
    if (this.body && this.body.centerUniv) si.starPos.copy(this.body.centerUniv);
    const t = this._tmp.copy(si.starPos).sub(engine.camPos);
    let d = t.length();
    if (d < 1) { t.set(0, 0, -1); d = 1; } else t.multiplyScalar(1 / d);
    engine.sunDirUniv.copy(t);
    const k = this.power * starFalloff(si, d);
    engine.sunColor.set(this.color.x * k, this.color.y * k, this.color.z * k);
    return d;
  }

  /** flare hook: strength 0..1 (corona burst). Post effects can also read engine.skyInfo.sunScreen. */
  setFlare(v) { this.flare = v; this.si.flare = v; }

  update(dt, engine) { this._register(engine); this._light(engine); }

  sync(engine) {
    const d = this._light(engine);
    const si = this.si;
    // view-space centre (double precision subtraction first, then rotate)
    engine.rel(si.starPos, this._tmp);
    toView(engine, this._tmp, this._centerView);
    const R = this.radius;
    const half = Math.max(R * 42, d * 0.07);
    const u = this.mat.uniforms;
    u.uCenterView.value.copy(this._centerView);
    const theta = R / Math.max(d, R * 0.5);
    // flux limiter: a very close star keeps a bright but bounded disk so exposure/bloom do not collapse (full radiance below ~0.7 deg)
    const k = Math.min(Math.max(Math.pow(0.012 / theta, 1.6), 0.05), 1);
    u.uDisk.value = this.diskRadiance * k;
    u.uHalf.value = half; u.uS.value = half / R; u.uAng.value = theta;
    u.uFlare.value = this.flare; u.uHalo.value = this.haloK;
    viewToUniv(engine, this._v2u);
    // publish NDC position for god-rays / lens flares
    const cv = this._centerView, ss = si.sunScreen;
    if (cv.z < -1) {
      const th = Math.tan(THREE.MathUtils.degToRad(engine.fov) * 0.5), asp = engine.width / engine.height;
      ss.x = cv.x / (-cv.z) / (th * asp); ss.y = cv.y / (-cv.z) / th;
      ss.on = Math.abs(ss.x) < 1.3 && Math.abs(ss.y) < 1.3; ss.vis = ss.on ? 1 : 0;
    } else { ss.on = false; ss.vis = 0; }
  }

  dispose() {
    this.engine.scene.remove(this.mesh);
    this.mat.dispose();
    if (this.si.hasStar) this.si.hasStar = false;
  }
}
