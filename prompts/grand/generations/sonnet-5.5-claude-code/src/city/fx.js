// The crescendo made visible. Every loud strike sends a shock across the city: citizens turn and
// brace as it reaches them, lanterns kick on their cords, dust bursts off the struck strings and
// up from the streets. One list of blasts drives all of it, in the shaders and on the CPU, so
// everything answers the same wave. In explore mode the visitor's own hard strikes make them.
// Also here: the soft glow that stands in for a lantern too far off to be seen as a lantern.

export const WAVE_SPEED = 750; // city units per second: the whole near city answers within a second
export const BLASTS = 8;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const reachOf = (power) => 260 + 1500 * power * power;

/**
 * GLSL: needs `uTau` and `uniform vec4 uBlast[8]` (x, z, tau, power).
 * blastHit(here) returns vec4(envelope, seconds since the wave arrived, source x, source z)
 * for the strongest wave now passing `here`.
 */
export const BLAST_GLSL = /* glsl */ `
uniform vec4 uBlast[${BLASTS}];
vec4 blastHit(vec2 here) {
	vec4 best = vec4(0.0, -1.0, here);
	for (int i = 0; i < ${BLASTS}; i++) {
		vec4 b = uBlast[i];
		if (b.w <= 0.0) continue;
		float dist = distance(here, b.xy);
		float d = uTau - b.z - dist / ${WAVE_SPEED.toFixed(1)};
		if (d <= 0.0) continue;
		float R = 260.0 + 1500.0 * b.w * b.w;
		float env = b.w * smoothstep(0.0, 0.25, d) * (1.0 - smoothstep(1.7, 3.2, d)) * (1.0 - smoothstep(0.7 * R, R, dist));
		if (env > best.x) best = vec4(env, d, b.xy);
	}
	return best;
}
`;

export function createFx(ctx, shared) {
  const { THREE, layout, score } = ctx;
  const live = ctx.quality === 'live';
  const rand = ctx.rng('city-fx');

  // ---- the film's blasts: the crescendo bar and the fortissimo chord
  const film = [];
  {
    const groups = new Map();
    for (const n of score.notes) {
      if (n.encore || n.tau < score.tauChord - 2.2 || n.tau > score.tauChord + 0.1) continue;
      const chord = n.tau > score.tauChord - 0.1;
      const key = chord ? (n.note <= 28 ? 'chord-bass' : 'chord-treble') : `${n.hand}${Math.round(n.tau * 10)}`;
      if (!groups.has(key)) groups.set(key, { x: 0, z: 0, tau: n.tau, n: 0, chord, notes: [] });
      const g = groups.get(key);
      const p = layout.notes[n.note - 1].strike;
      g.x += p[0];
      g.z += p[2];
      g.n++;
      g.tau = Math.min(g.tau, n.tau);
      g.notes.push(n.note);
    }
    const list = [...groups.values()].sort((a, b) => a.tau - b.tau);
    let swell = 0;
    for (const g of list) film.push({ x: g.x / g.n, z: g.z / g.n, tau: g.tau, power: g.chord ? 1 : Math.min(0.7, 0.34 + 0.11 * swell++), notes: g.notes });
    film.splice(0, Math.max(0, film.length - BLASTS));
  }

  const uniform = { value: Array.from({ length: BLASTS }, () => new THREE.Vector4(0, 0, 0, 0)) };
  const uFree = { value: 0 };
  let current = film;
  function load(list) {
    current = list;
    for (let i = 0; i < BLASTS; i++) {
      const b = list[i];
      if (b) uniform.value[i].set(b.x, b.z, b.tau, b.power);
      else uniform.value[i].set(0, 0, 0, 0);
    }
  }
  load(film);

  /** The same wave on the CPU, 0..1, for the people placed there. */
  function braceAt(x, z, tau) {
    let best = 0;
    for (const b of current) {
      const dist = Math.hypot(x - b.x, z - b.z);
      const d = tau - b.tau - dist / WAVE_SPEED;
      if (d <= 0 || d > 3.2) continue;
      const R = reachOf(b.power);
      const env = b.power * smooth(0, 0.25, d) * (1 - smooth(1.7, 3.2, d)) * (1 - smooth(0.7 * R, R, dist));
      if (env > best) best = env;
    }
    return Math.min(1, best * 1.25);
  }

  function update(state) {
    uFree.value = state.freeplay ? 1 : 0;
    if (state.freeplay) {
      const hard = (state.strikes || []).filter((n) => n.vel >= 2.8 && n.tau <= state.tau + 0.02 && state.tau - n.tau < 7).slice(-BLASTS);
      load(hard.map((n) => {
        const p = layout.notes[n.note - 1].strike;
        return { x: p[0], z: p[2], tau: n.tau, power: clamp((n.vel - 2.4) / 2.6, 0.2, 1) };
      }));
    } else if (current !== film) load(film);
  }

  // ---------------------------------------------------------------- dust
  /**
   * Particles: `at` is an offset from their blast (ring dust) or a place (string dust), `go` a
   * velocity, `life` (delay after the blast, seconds alive, size, kind 0 puff / 1 grains).
   */
  function dust() {
    const A = { at: [], go: [], life: [], slot: [] };
    const push = (slot, at, go, delay, alive, size, kind, absolute) => {
      A.at.push(...at, absolute ? 1 : 0);
      A.go.push(...go);
      A.life.push(delay, alive, size, kind);
      A.slot.push(slot);
    };
    const thin = live ? 0.25 : 1;
    // the streets: puffs lifting in a spreading ring round each struck place
    for (let slot = 0; slot < BLASTS; slot++) {
      const b = film[slot];
      const power = b?.power ?? 0.6;
      const big = power >= 1;
      const count = Math.round((big ? 2300 : 420) * thin);
      for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2;
        const r = 14 + Math.pow(rand(), 0.75) * (big ? 760 : 260);
        // taller and broader far out, so the front still reads from high above
        const wide = big ? 1 + r / 420 : 1;
        push(slot, [Math.cos(a) * r, 4 + rand() * 9, Math.sin(a) * r], [Math.cos(a) * (3 + rand() * 6), (11 + rand() * 20) * wide, Math.sin(a) * (3 + rand() * 6)],
          r / WAVE_SPEED + rand() * 0.07, 1.3 + rand() * 1.5, (2.2 + rand() * 3.6) * wide, rand() < 0.7 ? 0 : 1, false);
      }
    }
    // the struck strings shake their own dust off: all along the long bass span, and above the felt
    film.forEach((b, slot) => {
      for (const note of b.notes) {
        const nt = layout.notes[note - 1];
        const chord = b.power >= 1;
        for (const id of nt.stringIds) {
          const st = layout.strings[id];
          const bass = note <= 28;
          const count = Math.round((chord ? (bass ? 620 : 150) : bass ? 150 : 55) * thin);
          for (let i = 0; i < count; i++) {
            // dense near the hammer, thinning along the span
            const s = rand() < 0.45 ? st.strikeS + (rand() - 0.5) * 0.12 : rand() * 0.96 + 0.02;
            const near = Math.abs(s - st.strikeS);
            const p = [st.agraffe[0] + (st.bridge[0] - st.agraffe[0]) * s, st.agraffe[1] + (st.bridge[1] - st.agraffe[1]) * s + st.radius * 0.6, st.agraffe[2] + (st.bridge[2] - st.agraffe[2]) * s];
            const side = rand() < 0.5 ? -1 : 1;
            const up = (chord ? 3 + rand() * 9 : 2 + rand() * 4) * (near < 0.08 ? 1.5 : 1);
            const grain = rand() < 0.9;
            push(slot, p, [side * (0.6 + rand() * 3.2), up, (rand() - 0.5) * 2], near * (bass ? 0.5 : 0.15) + rand() * 0.12,
              1.8 + rand() * 2.4, grain ? 0.4 + rand() * 0.8 : 0.6 + rand() * 0.8, grain ? 1 : 0, true);
          }
        }
      }
    });
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(A.at), 4));
    geometry.setAttribute('aGo', new THREE.InstancedBufferAttribute(new Float32Array(A.go), 3));
    geometry.setAttribute('aLife', new THREE.InstancedBufferAttribute(new Float32Array(A.life), 4));
    geometry.setAttribute('aSlot', new THREE.InstancedBufferAttribute(new Float32Array(A.slot), 1));
    geometry.instanceCount = A.slot.length;
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      fog: true,
      transparent: true,
      depthWrite: false,
      clipping: true,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>
attribute vec4 aAt;
attribute vec3 aGo;
attribute vec4 aLife;
attribute float aSlot;
uniform vec4 uBlast[${BLASTS}];
uniform float uTau;
uniform float uFree;
uniform float uPixelAngle;
varying vec2 vUv;
varying float vFade;
varying float vKind;
varying float vSeed;
varying float vBurst;
void main() {
	vec4 b = uBlast[int(aSlot + 0.5)];
	float age = uTau - b.z - aLife.x;
	float alive = aLife.y;
	vUv = position.xy;
	vKind = aLife.w;
	// bright and dense as it leaves the ground, so that the front of the wave reads from far off
	vBurst = exp(-3.2 * max(age, 0.0));
	vSeed = fract(sin(dot(aGo.xz, vec2(12.9898, 78.233))) * 43758.5453);
	bool absolute = aAt.w > 0.5;
	if (b.w <= 0.0 || age <= 0.0 || age >= alive || (absolute && uFree > 0.5)) {
		gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
		vFade = 0.0;
		return;
	}
	// ground dust starts on the soundboard around the struck place
	vec3 from = absolute ? aAt.xyz : vec3(b.x + aAt.x, aAt.y, b.y + aAt.z);
	float strength = 0.45 + 0.55 * b.w;
	vec3 p = from + aGo * strength * (1.0 - exp(-1.6 * age)) / 1.6;
	p.y -= 0.55 * age * age;
	p.x += 0.7 * sin(age * 2.0 + vSeed * 20.0);
	float grow = 0.35 + 0.65 * smoothstep(0.0, 0.5, age) + 0.35 * age;
	float size = aLife.z * (vKind > 0.5 ? 1.0 : grow) * strength;
	vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
	// never smaller than a couple of pixels: thinner instead, so it does not sparkle
	float least = -mvPosition.z * uPixelAngle * 2.0;
	float thin = min(1.0, size / max(least, 1e-4));
	size = max(size, least);
	mvPosition.xy += position.xy * size;
	gl_Position = projectionMatrix * mvPosition;
	// a puff right under the lens would be a fog bank: it thins away as it fills the view
	vFade = smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.45 * alive, alive, age)) * thin * min(1.0, b.w * 1.3)
		* smoothstep(size * 5.0 + 2.0, size * 16.0 + 6.0, -mvPosition.z) * (absolute ? 0.65 : 1.0);
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
      fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vUv;
varying float vFade;
varying float vKind;
varying float vSeed;
varying float vBurst;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y);
}
void main() {
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	float r = length(vUv);
	if (r > 1.0) discard;
	float a;
	vec3 col;
	float lum = 0.75 + 0.5 * vSeed;
	if (vKind > 0.5) {
		// a spray of grains, bright where the lamps catch them
		vec2 q = vUv * 5.0 + vSeed * 40.0;
		float g = smoothstep(0.66, 0.9, n(q) * 0.7 + n(q * 2.3) * 0.3);
		a = g * (1.0 - r * r) * 0.95;
		col = vec3(1.05, 0.78, 0.46) * lum;
	} else {
		// a rolling puff
		float c = n(vUv * 2.2 + vSeed * 30.0) * 0.6 + n(vUv * 5.0 + vSeed * 11.0) * 0.4;
		a = smoothstep(1.0, 0.1, r + 0.55 * (c - 0.5)) * (0.25 + 0.5 * c) * 0.62;
		col = mix(vec3(0.55, 0.36, 0.22), vec3(1.12, 0.84, 0.52), 0.5 + 0.5 * vUv.y) * lum;
	}
	gl_FragColor = vec4(col * (1.0 + 1.3 * vBurst), min(1.0, a * vFade * (1.0 + 0.9 * vBurst)));
	if (gl_FragColor.a < 0.004) discard;
	#include <fog_fragment>
}`,
    });
    material.uniforms.uBlast = uniform;
    material.uniforms.uTau = ctx.uniforms.uTau;
    material.uniforms.uFree = uFree;
    material.uniforms.uPixelAngle = ctx.uniforms.uPixelAngle;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'dust';
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.userData.castShadow = false;
    mesh.userData.receiveShadow = false;
    return mesh;
  }

  // ---------------------------------------------------------------- far lanterns
  /**
   * A quad that turns to the lens and draws one lantern as a soft glow, never smaller than a few
   * pixels and the dimmer for it, so that a thousand far lanterns shine instead of sparkling.
   * Use with instanced matrices and instance colours.
   */
  function glow(power) {
    const geometry = new THREE.PlaneGeometry(2, 2);
    const waves = { uBlast: uniform, uTau: ctx.uniforms.uTau };
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uPower: { value: power } }]),
      fog: true,
      transparent: true,
      depthWrite: false,
      clipping: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>
uniform float uPixelAngle;
uniform float uPower;
uniform float uTau;
varying vec2 vUv;
varying vec3 vCol;
${BLAST_GLSL}
void main() {
	vUv = position.xy;
	vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, -0.45, 0.0, 1.0);
	vec4 hit = blastHit(instanceMatrix[3].xz);
	float flare = hit.y >= 0.0 ? hit.x * (1.0 - smoothstep(0.1, 0.7, hit.y)) : 0.0;
	float body = 0.36 * length(instanceMatrix[0].xyz);
	float radius = max(body * 1.7, -mvPosition.z * uPixelAngle * 3.2) * (1.0 + 0.8 * flare);
	mvPosition.xy += position.xy * radius;
	gl_Position = projectionMatrix * mvPosition;
	// the light of one lantern, spread over however large it is drawn; from far off the paper
	// colours run together into lamplight
	vec3 hue = mix(instanceColor, vec3(1.0, 0.46, 0.12) * dot(instanceColor, vec3(0.5, 0.8, 0.3)), 0.7 * smoothstep(150.0, 700.0, -mvPosition.z));
	vCol = hue * uPower * pow(min(1.0, body * 1.7 / radius), 1.5) * (1.0 + 3.5 * flare);
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
      fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vUv;
varying vec3 vCol;
void main() {
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	float r2 = dot(vUv, vUv);
	if (r2 > 1.0) discard;
	float a = (exp(-r2 * 11.0) * 1.5 + exp(-r2 * 3.0) * 0.35) * (1.0 - r2);
	vec3 col = vCol * a;
	#ifdef USE_FOG
		col *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
	#endif
	gl_FragColor = vec4(col, 1.0);
}`,
    });
    material.uniforms.uPixelAngle = ctx.uniforms.uPixelAngle;
    Object.assign(material.uniforms, waves);
    return { geometry, material };
  }

  return { uniform, film, braceAt, update, dust, glow };
}
