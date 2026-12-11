// The sky of the film, generated in code: a dark concert hall with an amber stage "sun",
// a cool blue "moon", two softboxes, a warm stage floor and far house lights.
// One radiance function drives the PMREM image-based light and the importance sampling of the
// soft skylight. What the camera sees behind the piano is its own picture (backdrop below): the
// same lamps in the same places, in a blue-black hall, without the softboxes or the broad glows,
// which as a background read as a white card and a brown sky.
import { NOISE_GLSL } from './glsl.js';

const norm = (v) => {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
};

/** Directions point from the scene toward the light. +X = treble side = open side of the lid. */
export const SKY = {
  sunDir: norm([0.80, 0.56, 0.30]),
  moonDir: norm([0.45, 0.50, -0.74]),
  boxes: [
    // warm overhead strip on the audience side
    { dir: norm([0.78, 0.55, -0.30]), w: 0.34, h: 0.13, color: [1.0, 0.84, 0.66], gain: 2.2 },
    // tall cool panel behind the pianist
    { dir: norm([0.25, 0.38, 0.89]), w: 0.13, h: 0.36, color: [0.62, 0.74, 1.0], gain: 1.1 },
  ],
  moonColor: [0.32, 0.53, 1.0],
  moonGain: 4.0,
  moonRadius: 0.19,
};

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function boxMask(d, box) {
  const c = box.dir;
  const t = norm(cross([0, 1, 0], c));
  const b = cross(c, t);
  const z = dot(d, c);
  if (z <= 0) return 0;
  const x = Math.abs(dot(d, t) / z);
  const y = Math.abs(dot(d, b) / z);
  return smooth(box.w, box.w * 0.65, x) * smooth(box.h, box.h * 0.65, y);
}

/** Radiance in direction d without the sun disk (the key light is the sun). */
export function radiance(d, sky = SKY) {
  const y = d[1];
  let col = mix([0.018, 0.014, 0.034], [0.005, 0.010, 0.030], smooth(0, 0.7, y));
  col = mix(col, [0.095, 0.058, 0.030], smooth(0.02, -0.35, y));
  const hd = Math.hypot(d[0], d[2]) || 1;
  const hs = Math.hypot(sky.sunDir[0], sky.sunDir[2]) || 1;
  const side = Math.max((d[0] * sky.sunDir[0] + d[2] * sky.sunDir[2]) / (hd * hs), 0);
  const glow = side ** 3 * Math.exp(-(((y - 0.05) / 0.22) ** 2));
  col = [col[0] + 0.22 * glow, col[1] + 0.095 * glow, col[2] + 0.03 * glow];
  const ms = Math.hypot(sky.moonDir[0], sky.moonDir[2]) || 1;
  const cool = Math.max((d[0] * sky.moonDir[0] + d[2] * sky.moonDir[2]) / (hd * ms), 0) ** 2 * Math.exp(-(((y - 0.12) / 0.3) ** 2));
  col = [col[0] + 0.012 * cool, col[1] + 0.045 * cool, col[2] + 0.16 * cool];
  const cs = Math.max(dot(d, sky.sunDir), 0);
  const halo = 0.55 * cs ** 40;
  col = [col[0] + halo, col[1] + 0.55 * halo, col[2] + 0.22 * halo];
  const cm = dot(d, sky.moonDir);
  const moon = sky.moonGain * smooth(Math.cos(sky.moonRadius * 1.25), Math.cos(sky.moonRadius * 0.8), cm) + 0.2 * Math.max(cm, 0) ** 12;
  col = col.map((v, i) => v + sky.moonColor[i] * moon);
  for (const box of sky.boxes) {
    const m = box.gain * boxMask(d, box);
    col = col.map((v, i) => v + box.color[i] * m);
  }
  return col;
}

const vec = (a) => `vec3(${a.map((v) => Number(v).toFixed(6)).join(', ')})`;
const f = (v) => Number(v).toFixed(6);

export function envGLSL(sky = SKY) {
  return /* glsl */ `
float envBox(vec3 d, vec3 c, float w, float h) {
	vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), c));
	vec3 b = cross(c, t);
	float z = dot(d, c);
	if (z <= 0.0) return 0.0;
	float x = abs(dot(d, t) / z), y = abs(dot(d, b) / z);
	return smoothstep(w, w * 0.65, x) * smoothstep(h, h * 0.65, y);
}
vec3 envRadiance(vec3 d) {
	const vec3 sunDir = ${vec(sky.sunDir)};
	const vec3 moonDir = ${vec(sky.moonDir)};
	float y = d.y;
	vec3 col = mix(vec3(0.018, 0.014, 0.034), vec3(0.005, 0.010, 0.030), smoothstep(0.0, 0.7, y));
	col = mix(col, vec3(0.095, 0.058, 0.030), smoothstep(0.02, -0.35, y));
	float side = max(dot(normalize(d.xz + 1e-6), normalize(sunDir.xz)), 0.0);
	col += vec3(0.22, 0.095, 0.03) * pow(side, 3.0) * exp(-pow((y - 0.05) / 0.22, 2.0));
	float cool = pow(max(dot(normalize(d.xz + 1e-6), normalize(moonDir.xz)), 0.0), 2.0) * exp(-pow((y - 0.12) / 0.3, 2.0));
	col += vec3(0.012, 0.045, 0.16) * cool;
	float cs = max(dot(d, sunDir), 0.0);
	col += vec3(1.0, 0.55, 0.22) * 0.55 * pow(cs, 40.0);
	float cm = dot(d, moonDir);
	col += ${vec(sky.moonColor)} * (${f(sky.moonGain)} * smoothstep(${f(Math.cos(sky.moonRadius * 1.25))}, ${f(Math.cos(sky.moonRadius * 0.8))}, cm) + 0.2 * pow(max(cm, 0.0), 12.0));
${sky.boxes.map((b) => `\tcol += ${vec(b.color)} * ${f(b.gain)} * envBox(d, ${vec(b.dir)}, ${f(b.w)}, ${f(b.h)});`).join('\n')}
	return col;
}
`;
}

/** The visible background: the dark hall, with soft amber and blue stage sources in it. */
function backdropGLSL(sky = SKY) {
  return /* glsl */ `
// a stage lamp far off, out of focus: a bright small core in a soft pool of haze
vec3 lamp(vec3 d, vec3 at, vec3 colour, float core, float soft) {
	float c = max(dot(d, at), 0.0);
	float r = acos(min(c, 1.0));
	return colour * ((1.0 - smoothstep(core * 0.7, core, r)) * 1.6 + exp(-r * r / (soft * soft)) * 0.2 + exp(-r / soft) * 0.045);
}
vec3 backdrop(vec3 d) {
	// blue-black overhead, a deeper navy low in the house
	vec3 col = mix(vec3(0.006, 0.011, 0.030), vec3(0.0022, 0.0042, 0.015), smoothstep(0.05, 0.8, d.y));
	col = mix(col, vec3(0.0035, 0.0045, 0.012), smoothstep(0.0, -0.45, d.y));
	// the haze the two big lamps light up
	vec2 flat_ = normalize(d.xz + 1e-6);
	float warm = pow(max(dot(flat_, normalize(vec2(${f(sky.sunDir[0])}, ${f(sky.sunDir[2])}))), 0.0), 6.0) * exp(-pow((d.y - 0.12) / 0.2, 2.0));
	float cool = pow(max(dot(flat_, normalize(vec2(${f(sky.moonDir[0])}, ${f(sky.moonDir[2])}))), 0.0), 3.0) * exp(-pow((d.y - 0.18) / 0.3, 2.0));
	col += vec3(0.045, 0.016, 0.002) * warm + vec3(0.008, 0.030, 0.12) * cool;
	const vec3 sunDir = ${vec(sky.sunDir)};
	const vec3 moonDir = ${vec(sky.moonDir)};
	float cs = dot(d, sunDir);
	col += vec3(1.0, 0.56, 0.18) * (13.0 * smoothstep(${f(Math.cos(0.034))}, ${f(Math.cos(0.028))}, cs) + 1.4 * pow(max(cs, 0.0), 500.0) + 0.22 * pow(max(cs, 0.0), 60.0));
	float cm = dot(d, moonDir);
	col += vec3(0.30, 0.52, 1.0) * (3.0 * smoothstep(${f(Math.cos(0.040))}, ${f(Math.cos(0.034))}, cm) + 0.5 * pow(max(cm, 0.0), 300.0) + 0.07 * pow(max(cm, 0.0), 30.0));
	// the rig: a few more lamps round the house, amber and blue
	col += lamp(d, normalize(vec3(-0.82, 0.30, -0.49)), vec3(1.0, 0.52, 0.12), 0.022, 0.09);
	col += lamp(d, normalize(vec3(-0.55, 0.42, -0.72)), vec3(0.16, 0.40, 1.0), 0.020, 0.11);
	col += lamp(d, normalize(vec3(-0.93, 0.22, 0.29)), vec3(0.20, 0.45, 1.0), 0.018, 0.08);
	col += lamp(d, normalize(vec3(-0.35, 0.36, 0.87)), vec3(1.0, 0.46, 0.10), 0.020, 0.10);
	col += lamp(d, normalize(vec3(0.20, 0.30, -0.93)), vec3(1.0, 0.60, 0.20), 0.016, 0.07);
	col += lamp(d, normalize(vec3(0.62, 0.20, 0.76)), vec3(0.18, 0.36, 1.0), 0.016, 0.09);
	// soft texture of the far hall: balconies and drapes in the dark
	float n = gFbm(d * vec3(9.0, 22.0, 9.0));
	col *= 1.0 + 0.35 * n;
	// house lights: sparse warm and cool points in a low band
	float az = atan(d.z, d.x), el = asin(clamp(d.y, -1.0, 1.0));
	vec2 g = vec2(az * 38.0, el * 38.0);
	vec2 cell = floor(g);
	vec3 h = gHash33(vec3(cell, 7.0));
	if (h.x > 0.90 && el > -0.12 && el < 0.55) {
		vec2 c = cell + 0.25 + 0.5 * h.yz;
		float r = length((g - c) * vec2(cos(el), 1.0)) / 38.0;
		float k = gHash13(vec3(cell, 19.0));
		vec3 tint = k < 0.6 ? vec3(1.0, 0.62, 0.28) : k < 0.8 ? vec3(0.45, 0.62, 1.0) : k < 0.9 ? vec3(1.0, 0.28, 0.18) : vec3(1.0, 0.92, 0.80);
		float band = exp(-pow((el - 0.06) / 0.16, 2.0)) + 0.25;
		float size = 0.0009 + 0.0030 * pow(gHash13(vec3(cell, 41.0)), 3.0);
		float power = (0.35 + 3.0 * pow(gHash13(vec3(cell, 3.0)), 3.0)) * band;
		col += tint * power * ((1.0 - smoothstep(size * 0.6, size, r)) + 0.05 * exp(-r / (size * 2.5)) * (1.0 - smoothstep(0.003, 0.0065, r)));
	}
	return col;
}
`;
}

export function createEnvironment(THREE, renderer, scene) {
  const makeMaterial = (body, extra) => new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: { uGain: { value: 1 } },
    vertexShader: /* glsl */ `
varying vec3 vDir;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vDir = world.xyz - cameraPosition;
	gl_Position = projectionMatrix * viewMatrix * world;
}`,
    fragmentShader: /* glsl */ `
varying vec3 vDir;
uniform float uGain;
${extra}
void main() {
	gl_FragColor = vec4(uGain * ${body}(normalize(vDir)), 1.0);
}`,
  });

  // Image-based light from the same radiance function.
  const envScene = new THREE.Scene();
  const envBall = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), makeMaterial('envRadiance', envGLSL()));
  envScene.add(envBall);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0, 0.1, 100, { size: 256 });
  pmrem.dispose();
  envBall.geometry.dispose();
  envBall.material.dispose();

  // Visible sky: a sphere that stays centred on whichever camera draws it. Logarithmic depth
  // is irrelevant here because it neither tests nor writes depth and draws first.
  const backdrop = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), makeMaterial('backdrop', `${NOISE_GLSL}\n${backdropGLSL()}`));
  backdrop.name = 'grand-backdrop';
  backdrop.material.vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = position;
	gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0);
}`;
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1000;
  backdrop.userData.noShadow = true;
  scene.add(backdrop);

  scene.environment = target.texture;
  return {
    texture: target.texture,
    backdrop,
    sky: SKY,
    setBackgroundVisible(v) { backdrop.visible = v; },
    setBackgroundGain(v) { backdrop.material.uniforms.uGain.value = v; },
  };
}
