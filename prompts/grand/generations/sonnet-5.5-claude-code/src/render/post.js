// Post: lens glare, stage-light beams in haze, then the camera and print: chromatic aberration,
// vignette, exposure, AgX (or ACES) tone map, grade, seeded film grain, dither.
import { NOISE_GLSL } from './glsl.js';

const FULLSCREEN_VS = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const GRADE_DEFAULTS = {
  tonemap: 'agx',      // 'agx' | 'aces'
  exposure: 1.28,
  saturation: 1.38,
  contrast: 1.16,      // AgX look power
  lift: 0.0,
  warmth: [1.0, 1.0, 1.0],
  bloom: 0.055,
  vignette: 0.22,
  aberration: 0.0016,  // shift at the frame corner, as a share of the frame
  grain: 0.022,
  look: 0,             // 1: the film's stage look (golden brass and spruce, crimson felt, violet shadows)
};

export function createPost(THREE, renderer, { quality = 'film' } = {}) {
  const live = quality === 'live';
  const levels = live ? 5 : 7;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(geometry);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);

  const material = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
  });
  function pass(mat, target) {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }

  // ---- glare pyramid
  const down = material(/* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uFirst;
varying vec2 vUv;
vec3 get(vec2 o) { return min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(120.0)); }
float karis(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * uFirst); }
void main() {
	vec3 a = get(vec2(-2.0, 2.0)), b = get(vec2(0.0, 2.0)), c = get(vec2(2.0, 2.0));
	vec3 d = get(vec2(-2.0, 0.0)), e = get(vec2(0.0, 0.0)), f = get(vec2(2.0, 0.0));
	vec3 g = get(vec2(-2.0, -2.0)), h = get(vec2(0.0, -2.0)), i = get(vec2(2.0, -2.0));
	vec3 j = get(vec2(-1.0, 1.0)), k = get(vec2(1.0, 1.0)), l = get(vec2(-1.0, -1.0)), m = get(vec2(1.0, -1.0));
	vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25;
	vec3 g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
	float w0 = 0.5 * karis(g0), w1 = 0.125 * karis(g1), w2 = 0.125 * karis(g2), w3 = 0.125 * karis(g3), w4 = 0.125 * karis(g4);
	gl_FragColor = vec4((g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4), 1.0);
}`, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });

  const up = material(/* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uWeight;
varying vec2 vUv;
vec3 get(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
	vec3 s = get(0.0, 0.0) * 4.0 + (get(-1.0, 0.0) + get(1.0, 0.0) + get(0.0, -1.0) + get(0.0, 1.0)) * 2.0
		+ get(-1.0, -1.0) + get(1.0, -1.0) + get(-1.0, 1.0) + get(1.0, 1.0);
	gl_FragColor = vec4(s / 16.0 * uWeight, 1.0);
}`, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });

  // ---- beams
  const MAX_BEAMS = 8;
  const beamUniforms = {
    tDepth: { value: null }, uFar: { value: 1 }, uCount: { value: 0 }, uSeed: { value: 0 },
    uInvViewProj: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uForward: { value: new THREE.Vector3() },
    uApex: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector3()) },
    uAxis: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector4()) },
    uColor: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector4()) },
  };
  const beamPass = material(/* glsl */ `
uniform sampler2D tDepth; uniform float uFar; uniform int uCount; uniform float uSeed;
uniform mat4 uInvViewProj; uniform vec3 uEye; uniform vec3 uForward;
uniform vec3 uApex[${MAX_BEAMS}]; uniform vec4 uAxis[${MAX_BEAMS}]; uniform vec4 uColor[${MAX_BEAMS}];
varying vec2 vUv;
${NOISE_GLSL}
void main() {
	vec4 far = uInvViewProj * vec4(vUv * 2.0 - 1.0, 0.5, 1.0);
	vec3 rd = normalize(far.xyz / far.w - uEye);
	float d = texture2D(tDepth, vUv).x;
	float tMax = d >= 1.0 ? 1e6 : (pow(uFar + 1.0, d) - 1.0) / max(dot(rd, uForward), 0.05);
	float dither = fract(gHash13(vec3(gl_FragCoord.xy, uSeed)) + 0.5);
	vec3 sum = vec3(0.0);
	const int STEPS = ${live ? 16 : 40};
	for (int b = 0; b < ${MAX_BEAMS}; b++) {
		if (b >= uCount) break;
		vec3 A = uApex[b];
		float len = uAxis[b].w, cosA = uColor[b].w;
		// equiangular samples about the lamp
		float tc = dot(A - uEye, rd);
		float D = max(length(uEye + rd * tc - A), len * 0.01);
		float a0 = atan(-tc, D), a1 = atan(min(tMax, len * 6.0) - tc, D);
		float acc = 0.0;
		for (int i = 0; i < STEPS; i++) {
			float th = mix(a0, a1, (float(i) + dither) / float(STEPS));
			float t = tc + D * tan(th);
			vec3 x = uEye + rd * t - A;
			float r = length(x);
			float c = dot(x / r, uAxis[b].xyz);
			float cone = smoothstep(cosA, mix(cosA, 1.0, 0.45), c);
			if (cone <= 0.0) continue;
			float haze = 0.8 + 0.4 * gNoise((uEye + rd * t) / (len * 0.05));
			acc += cone * haze * exp(-r / (len * 1.6)) * (D * D + (t - tc) * (t - tc)) / (r * r + len * len * 0.04);
		}
		sum += uColor[b].rgb * acc * (a1 - a0) / float(STEPS) * (len / D) * 0.45;
	}
	gl_FragColor = vec4(min(sum, vec3(8.0)), 1.0);
}`, beamUniforms);

  const composite = material(/* glsl */ `
uniform sampler2D tHdr; uniform sampler2D tBloom; uniform sampler2D tBeams;
uniform float uBeams, uBloom, uExposure, uSaturation, uContrast, uLift, uLook, uVignette, uAberration, uGrain, uSeed, uAces, uAspect;
uniform vec3 uWarmth; uniform vec2 uOutSize;
varying vec2 vUv;
${NOISE_GLSL}
vec3 hdrAt(vec2 uv) { return mix(texture2D(tHdr, uv).rgb, texture2D(tBloom, uv).rgb, uBloom); }

const mat3 TO2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
const mat3 FROM2020 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 AGX_IN = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
const mat3 AGX_OUT = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
vec3 agx(vec3 c) {
	c = AGX_IN * (TO2020 * c);
	c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
	vec3 x2 = c * c, x4 = x2 * x2;
	c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
	// look
	c = pow(max(c, 0.0), vec3(uContrast));
	float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
	c = max(l + uSaturation * (c - l), 0.0);
	c = AGX_OUT * c;
	return clamp(FROM2020 * pow(max(c, 0.0), vec3(2.2)), 0.0, 1.0);
}
vec3 aces(vec3 c) {
	const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
	const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
	c = I * (c / 0.6);
	c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
	c = clamp(O * c, 0.0, 1.0);
	float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
	return clamp(l + (uSaturation - 0.28) * (c - l), 0.0, 1.0);
}
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

// The film's stage look, on the display image. AgX leaves brass, the gold plate and spruce a
// red-brown, so warm hues are turned towards gold and reds towards crimson felt, and the shadows
// take a violet fill. Black lacquer stays black. Hue shift in degrees over hue (always rising).
float hueShift(float h) {
	if (h < 7.0) return mix(-17.0, -9.0, h / 7.0);
	if (h < 13.0) return mix(-9.0, 0.0, (h - 7.0) / 6.0);
	if (h < 20.0) return mix(0.0, 9.0, (h - 13.0) / 7.0);
	if (h < 28.0) return mix(9.0, 11.0, (h - 20.0) / 8.0);
	if (h < 40.0) return mix(11.0, 6.0, (h - 28.0) / 12.0);
	if (h < 55.0) return mix(6.0, 0.0, (h - 40.0) / 15.0);
	if (h < 330.0) return 0.0;
	if (h < 345.0) return mix(0.0, -8.0, (h - 330.0) / 15.0);
	return mix(-8.0, -17.0, (h - 345.0) / 15.0);
}
vec3 stageLook(vec3 c) {
	float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), d = max(mx - mn, 1e-6);
	float h = mx == c.r ? mod((c.g - c.b) / d, 6.0) : mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0;
	h = mod(h * 60.0, 360.0);
	float sat = clamp((mx - mn) / max(mx, 1e-6) * 1.08, 0.0, 1.0);
	h = mod(h + hueShift(h), 360.0);
	vec3 k = mod(vec3(5.0, 3.0, 1.0) + h / 60.0, 6.0);
	c = mx * (1.0 - sat * clamp(min(k, 4.0 - k), 0.0, 1.0));
	const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
	float luma = dot(c, LUMA);
	float x = clamp((0.55 - luma) / 0.47, 0.0, 1.0);
	float y = clamp((luma - 0.04) / 0.14, 0.0, 1.0);
	x = x * x * (3.0 - 2.0 * x) * y * y * (3.0 - 2.0 * y);
	vec3 violet = vec3(0.75, 0.1, 1.0);
	return clamp(c + (violet - dot(violet, LUMA)) * 0.09 * x, 0.0, 1.0);
}

void main() {
	vec2 q = vUv - 0.5;
	vec2 a = q * vec2(uAspect, 1.0);
	float r2 = dot(a, a) / (0.25 * (uAspect * uAspect + 1.0)); // 1 at the corners
	vec2 shift = q * r2 * uAberration * 2.0;
	vec3 col = vec3(hdrAt(vUv - shift).r, hdrAt(vUv).g, hdrAt(vUv + shift).b);
	if (uBeams > 0.5) col += texture2D(tBeams, vUv).rgb;
	col *= uExposure * uWarmth;
	float fall = 1.0 / (1.0 + uVignette * r2);
	col *= fall * fall;
	col = uAces > 0.5 ? aces(col) : agx(col);
	vec3 s = toSrgb(col);
	s = s + uLift * (1.0 - s) * (1.0 - s);
	if (uLook > 0.0) s = mix(s, stageLook(clamp(s, 0.0, 1.0)), uLook);
	// film grain: clumped at about one output pixel, strongest in the midtones, seeded by frame
	vec2 px = vUv * uOutSize;
	float g = gNoise(vec3(px * 0.75, uSeed * 7.31 + 0.5)) * 0.7 + (gHash13(vec3(floor(px), uSeed + 100.0)) - 0.5) * 0.9;
	float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
	s += g * uGrain * (0.35 + 0.65 * (1.0 - abs(2.0 * lum - 1.0)));
	// triangular dither against banding
	vec3 h1 = gHash33(vec3(floor(px), uSeed + 11.0)), h2 = gHash33(vec3(floor(px), uSeed + 53.0));
	s += (h1 + h2 - 1.0) / 255.0;
	gl_FragColor = vec4(clamp(s, 0.0, 1.0), 1.0);
}`, {
    tHdr: { value: null }, tBloom: { value: null }, tBeams: { value: null }, uBeams: { value: 0 },
    uBloom: { value: 0 }, uExposure: { value: 1 }, uSaturation: { value: 1 }, uContrast: { value: 1 }, uLift: { value: 0 }, uLook: { value: 0 },
    uVignette: { value: 0 }, uAberration: { value: 0 }, uGrain: { value: 0 }, uSeed: { value: 0 }, uAces: { value: 0 },
    uAspect: { value: 0.8 }, uWarmth: { value: new THREE.Vector3(1, 1, 1) }, uOutSize: { value: new THREE.Vector2() },
  });

  let mips = [], beamTarget = null, width = 0, height = 0;
  function setSize(w, h) {
    if (w === width && h === height) return;
    width = w;
    height = h;
    for (const m of mips) m.dispose();
    mips = [];
    let mw = w, mh = h;
    for (let i = 0; i < levels && Math.min(mw, mh) > 8; i++) {
      mw = Math.max(1, Math.round(mw / 2));
      mh = Math.max(1, Math.round(mh / 2));
      mips.push(new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false }));
    }
    beamTarget?.dispose();
    beamTarget = new THREE.WebGLRenderTarget(Math.max(1, w >> 1), Math.max(1, h >> 1), { type: THREE.HalfFloatType, depthBuffer: false });
  }

  /**
   * hdr: linear HDR texture. out: render target or null (canvas).
   * view: {camera, depthTexture, beams, origin} for the haze beams.
   */
  function render(hdr, out, grade, frameSeed, view) {
    const prevAuto = renderer.autoClear;
    // glare
    down.uniforms.uFirst.value = 1;
    let src = hdr, sw = width, sh = height;
    for (let i = 0; i < mips.length; i++) {
      down.uniforms.tMap.value = src;
      down.uniforms.uTexel.value.set(1 / sw, 1 / sh);
      pass(down, mips[i]);
      down.uniforms.uFirst.value = 0;
      src = mips[i].texture;
      sw = mips[i].width;
      sh = mips[i].height;
    }
    renderer.autoClear = false;
    for (let i = mips.length - 1; i > 0; i--) {
      up.uniforms.tMap.value = mips[i].texture;
      up.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
      up.uniforms.uWeight.value = 0.85;
      pass(up, mips[i - 1]);
    }
    renderer.autoClear = prevAuto;

    // beams
    const beams = view?.beams?.filter((b) => b.intensity > 0) || [];
    const count = Math.min(MAX_BEAMS, beams.length);
    if (count && view.depthTexture) {
      const cam = view.camera;
      beamUniforms.tDepth.value = view.depthTexture;
      beamUniforms.uFar.value = cam.far;
      beamUniforms.uCount.value = count;
      beamUniforms.uSeed.value = frameSeed;
      beamUniforms.uInvViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
      beamUniforms.uEye.value.setFromMatrixPosition(cam.matrixWorld);
      cam.getWorldDirection(beamUniforms.uForward.value);
      for (let i = 0; i < count; i++) {
        const b = beams[i];
        beamUniforms.uApex.value[i].copy(b.position).sub(view.origin);
        const axis = b.target.clone().sub(b.position);
        const len = axis.length();
        axis.normalize();
        beamUniforms.uAxis.value[i].set(axis.x, axis.y, axis.z, len);
        beamUniforms.uColor.value[i].set(b.color.r * b.intensity, b.color.g * b.intensity, b.color.b * b.intensity, Math.cos(b.angle));
      }
      pass(beamPass, beamTarget);
    }

    const g = { ...GRADE_DEFAULTS, ...grade };
    const u = composite.uniforms;
    u.tHdr.value = hdr;
    u.tBloom.value = mips[0].texture;
    u.tBeams.value = beamTarget.texture;
    u.uBeams.value = count ? 1 : 0;
    // the pyramid sums its levels, so normalise before mixing
    let norm = 0;
    for (let i = 0, w = 1; i < mips.length; i++, w *= 0.85) norm += w;
    u.uBloom.value = g.bloom / norm;
    u.uExposure.value = g.exposure;
    u.uSaturation.value = g.saturation;
    u.uContrast.value = g.contrast;
    u.uLift.value = g.lift;
    u.uLook.value = g.look;
    u.uWarmth.value.set(...g.warmth);
    u.uVignette.value = g.vignette;
    u.uAberration.value = g.aberration;
    u.uGrain.value = g.grain;
    u.uSeed.value = frameSeed;
    u.uAces.value = g.tonemap === 'aces' ? 1 : 0;
    u.uAspect.value = width / height;
    u.uOutSize.value.set(width, height);
    pass(composite, out);
  }

  return { setSize, render, pass, material };
}
