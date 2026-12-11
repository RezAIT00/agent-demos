// Procedural physically based material library. Patterns are computed in the shader from 3D
// position (no UVs, no tiling, no textures), plus UVs where a direction matters (wires,
// windows, awnings). World unit = 1 citizen metre.
//
//   ctx.materials.get(name, variant?, overrides?)   -> shared THREE material
//   ctx.materials.animate(meshOrMaterial, spec)     -> vertex animation + matching shadow
//   ctx.materials.instanceColors(mesh, palette, rng, jitter)
//   ctx.materials.palette
//
// See tools/README.md for names, variants and UV conventions.
import { NOISE_GLSL } from './glsl.js';

const HOUSE = {
  coral: '#e8705a', teal: '#22979a', saffron: '#efae25', lilac: '#a37fd0', mint: '#80d2aa', rose: '#df7f9b',
  sky: '#5f9fda', cream: '#f0dfba', terracotta: '#c35b33', indigo: '#4754a6', butter: '#f4d46a', sage: '#8fab6c',
};

export const palette = {
  houses: Object.values(HOUSE),
  awnings: [['#c22b2b', '#f2e6cc'], ['#12807e', '#f4ecd8'], ['#e89a14', '#a3142e'], ['#2457a8', '#eef0f2'], ['#6e2c8c', '#e0a52a'], ['#23713f', '#f3e9c6'], ['#d9496f', '#fbe3b0']],
  lanterns: ['#ffa62e', '#ff4a1f', '#ff5c8a', '#2fd6c4', '#ffc93c', '#ffe3b0', '#6fe070', '#a77bff'],
  clothing: ['#b52a2f', '#1f5fa8', '#e0a020', '#2f7d4a', '#6a3a8c', '#d96b2b', '#127f86', '#c94f7c', '#e8ddc4', '#27324d', '#7a1f3d', '#4d6b2a', '#8a5a34', '#394048'],
  skin: ['#f1c9a8', '#e0ac84', '#c68b62', '#a5694a', '#7d4a30', '#58321f'],
  hair: ['#1a120d', '#33210f', '#59371a', '#8c5a26', '#c9a15c', '#6d2a12', '#8d8a86'],
  felt: { white: '#e9e2d2', red: '#a50f1c', green: '#1f6b45', blue: '#274a8f', teal: '#14706c', saffron: '#d59213' },
};

// ---------------------------------------------------------------- shared GLSL
const VARYINGS = /* glsl */ `
varying vec3 vGP;
varying vec3 vGN;
varying vec2 vGUv;
varying float vGSeed;
`;

// a position snippet may override these: wire uv (length, around) and where patterns are anchored
const VERTEX_DECL = 'vec2 grandUv; vec3 grandAnchor;';
const VERTEX_START = 'void main() {\n\tgrandUv = uv; grandAnchor = position;';

const VERTEX_MAIN = /* glsl */ `
	{
		mat3 gM = mat3(modelMatrix);
		float gSeed = 0.0;
		#ifdef USE_INSTANCING
			gM = gM * mat3(instanceMatrix);
			gSeed = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
		#endif
		vGP = gM * grandAnchor;
		#ifdef USE_INSTANCING
			vGP += gSeed * vec3(113.0, 57.0, 91.0);
		#endif
		vGN = normalize(gM * objectNormal);
		vGUv = grandUv;
		vGSeed = gSeed;
	}
`;

const helpers = (live) => /* glsl */ `
float gFootprint = 0.0;
float gFade(float freq) { return clamp(1.6 - freq * gFootprint * ${live ? '2.4' : '1.3'}, 0.0, 1.0); }
// grad is the height gradient in world axes
void gBumpN(inout vec3 n, vec3 grad) {
	vec3 g = mat3(viewMatrix) * grad;
	g -= n * dot(g, n);
	n = normalize(n - g);
}
// bump from a height value (units), by screen derivatives
void gBumpH(inout vec3 n, float h) {
	vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
	vec3 r1 = cross(dp2, n), r2 = cross(n, dp1);
	float det = dot(dp1, r1);
	vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
	n = normalize(abs(det) * n - g);
}
// view-space surface direction of increasing uv.x
vec3 gUvTangent(vec3 n) {
	vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
	float du1 = dFdx(vGUv.x), du2 = dFdy(vGUv.x);
	vec3 r1 = cross(dp2, n), r2 = cross(n, dp1);
	vec3 g = (r1 * du1 + r2 * du2) * sign(dot(dp1, r1));
	float l = length(g);
	return l > 1e-12 ? g / l : vec3(0.0);
}
`;

const SIGNATURE = 'void grandSurface(inout vec3 alb, inout float rough, inout float metal, inout vec3 n, inout vec3 emi)';

// ---------------------------------------------------------------- the kinds
const KINDS = {
  gilt: {
    params: { color: [1.0, 0.60, 0.16], metalness: 0.96, roughness: 0.27 },
    uniforms: { uDust: 0.55 },
    variants: { plate: {}, bright: { roughness: 0.18, uDust: 0.3 }, bolt: { color: [0.95, 0.56, 0.15], roughness: 0.34 }, bronze: { color: [0.62, 0.34, 0.11], roughness: 0.4 } },
    pars: 'uniform float uDust;',
    surface: /* glsl */ `
	vec3 p = vGP;
	vec4 a = gNoiseD(p * 2.3), b = gNoiseD(p * 0.57 + 11.0), c = gNoiseD(p * 0.085 + 3.0);
	vec3 grad = a.yzw * (2.3 * 0.016 * gFade(2.3)) + b.yzw * (0.57 * 0.055 * gFade(0.57)) + c.yzw * (0.085 * 0.22);
	vec3 cell = gCells(p * 1.1);
	float pit = smoothstep(0.32, 0.12, cell.x) * step(0.80, cell.y) * gFade(1.1);
	float tarnish = smoothstep(0.08, 0.80, gFbm(p * 0.019 + 7.0) + 0.16 * c.x + 0.10 * b.x);
	float brush = gNoise(vec3(p.x * 0.9, p.y * 0.9, p.z * 0.07)) * gFade(0.9);
	alb *= mix(vec3(1.0), vec3(0.78, 0.64, 0.52), tarnish * 0.6);
	alb *= (1.0 - 0.45 * pit) * (1.0 + 0.08 * b.x + 0.06 * brush);
	rough += 0.12 * tarnish + 0.06 * a.x * gFade(2.3) + 0.05 * brush + 0.2 * pit;
	float dust = smoothstep(0.90, 0.998, vGN.y) * smoothstep(0.10, 0.65, gFbm(p * 0.13 + 23.0)) * uDust;
	alb = mix(alb, vec3(0.28, 0.23, 0.17), dust * 0.4);
	metal = mix(metal, 0.15, dust * 0.6);
	rough = mix(rough, 0.85, dust * 0.6);
	gBumpN(n, grad);`,
  },

  steel: {
    params: { color: [0.58, 0.57, 0.56], metalness: 1.0, roughness: 0.21 },
    variants: { wire: {}, nickel: { color: [0.66, 0.61, 0.53], roughness: 0.17 }, dark: { color: [0.22, 0.22, 0.23], roughness: 0.4 }, worn: { roughness: 0.34, color: [0.45, 0.43, 0.41] } },
    surface: /* glsl */ `
	vec3 p = vGP;
	float around = clamp(1.6 - fwidth(vGUv.y) * 70.0, 0.0, 1.0);
	float streak = gNoise(vec3(vGUv.x * 0.07, vGUv.y * 38.0, vGSeed * 17.0 + 1.0)) * around;
	float fine = gNoise(p * 3.3) * gFade(3.3);
	float blot = gFbm(p * 0.045);
	rough += 0.09 * streak + 0.05 * fine + 0.07 * blot;
	alb *= 1.0 + 0.09 * streak - 0.12 * smoothstep(0.15, 0.7, blot);
	gBumpN(n, gNoiseD(p * 1.7).yzw * (1.7 * 0.004 * gFade(1.7)));`,
  },

  copperWinding: {
    params: { color: [0.93, 0.52, 0.32], metalness: 1.0, roughness: 0.28 },
    uniforms: { uPitch: 1.2, uDepth: 0.42 },
    variants: { bright: { color: [0.97, 0.60, 0.40], roughness: 0.22 }, aged: { color: [0.70, 0.36, 0.20], roughness: 0.36 } },
    pars: 'uniform float uPitch; uniform float uDepth;',
    surface: /* glsl */ `
	vec3 p = vGP;
	float s = vGUv.x / uPitch + vGUv.y;
	float fade = clamp(1.8 - fwidth(s) * ${'3.2'}, 0.0, 1.0);
	float x = fract(s) * 2.0 - 1.0;
	float prof = sqrt(max(1.0 - x * x, 0.05));
	float slope = clamp(-x / prof * 2.0 * uDepth / uPitch, -3.0, 3.0);
	n = normalize(n - gUvTangent(n) * slope * fade);
	float groove = smoothstep(0.55, 0.98, abs(x));
	float turn = gHash13(vec3(floor(s), 3.0, floor(vGSeed * 91.0)));
	float oxide = smoothstep(0.0, 0.6, gFbm(p * 0.037 + 5.0) + 0.3 * gNoise(p * 0.6) * gFade(0.6));
	alb *= mix(0.86, (1.0 - 0.55 * groove) * (0.90 + 0.2 * turn), fade);
	alb *= mix(vec3(1.0), vec3(0.55, 0.40, 0.34), oxide * 0.75);
	rough += mix(0.1, 0.3 * groove, fade) + 0.16 * oxide;`,
  },

  brass: {
    params: { color: [0.90, 0.68, 0.34], metalness: 1.0, roughness: 0.24 },
    uniforms: { uVerdigris: 0.35 },
    variants: { polished: { roughness: 0.14, uVerdigris: 0.0 }, old: { color: [0.70, 0.50, 0.24], roughness: 0.38, uVerdigris: 0.9 } },
    pars: 'uniform float uVerdigris;',
    surface: /* glsl */ `
	vec3 p = vGP;
	float t = smoothstep(0.0, 0.7, gFbm(p * 0.095) + 0.35 * gNoise(p * 0.52) * gFade(0.52));
	alb *= mix(vec3(1.0), vec3(0.52, 0.44, 0.30), t * 0.8);
	rough += 0.22 * t + 0.06 * gNoise(vec3(p.x * 5.0, p.y * 0.4, p.z * 5.0)) * gFade(5.0);
	float v = smoothstep(0.35, 0.7, gFbm(p * 0.24 + 41.0)) * uVerdigris;
	alb = mix(alb, vec3(0.08, 0.26, 0.20), v);
	metal = mix(metal, 0.1, v);
	rough = mix(rough, 0.8, v);
	gBumpN(n, gNoiseD(p * 1.4).yzw * (1.4 * 0.012 * gFade(1.4)));`,
  },

  spruce: {
    physical: true,
    params: { color: [0.66, 0.48, 0.24], metalness: 0, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.2 },
    // grain direction in world XZ, ring spacing and board width in units
    uniforms: { uGrain: [0.62, -0.78], uSpacing: 1.7, uBoard: 97.0 },
    variants: { soundboard: {}, rib: { color: [0.52, 0.33, 0.15], uSpacing: 1.2, uBoard: 1e5, clearcoat: 0.15 } },
    pars: 'uniform vec2 uGrain; uniform float uSpacing; uniform float uBoard;',
    surface: /* glsl */ `
	vec3 p = vGP;
	vec2 g = normalize(uGrain);
	float along = dot(p.xz, g), across = dot(p.xz, vec2(-g.y, g.x)) + p.y * 0.3;
	float wob = gNoise(vec3(along * 0.012, across * 0.045, 1.0)) * 1.7 + gNoise(vec3(along * 0.09, across * 0.31, 2.0)) * 0.28;
	float ring = (across + wob) / uSpacing;
	float id = floor(ring), fr = ring - id;
	float h = gHash13(vec3(id, 5.0, 1.0));
	float rf = gFade(1.0 / uSpacing);
	float late = smoothstep(0.50 + 0.26 * h, 0.90, fr) * (1.0 - smoothstep(0.93, 1.0, fr));
	late = mix(0.18, late, rf);
	alb *= mix(vec3(1.0), mix(vec3(0.72, 0.58, 0.44), vec3(0.50, 0.35, 0.24), h), late);
	alb *= 1.0 + (gHash13(vec3(id, 2.0, 9.0)) - 0.5) * 0.14 * rf;
	float b = across / uBoard;
	float bid = floor(b);
	float bh = gHash13(vec3(bid, 4.0, 4.0));
	alb *= mix(vec3(0.89, 0.88, 0.86), vec3(1.10, 1.08, 1.04), bh);
	float joint = 1.0 - smoothstep(0.0, max(fwidth(b) * 1.2, 0.004), abs(fract(b + 0.5) - 0.5));
	alb *= 1.0 - 0.25 * joint;
	float fl = gNoise(vec3(along * 1.9, across * 0.27, bid * 7.0 + 0.5));
	float fleck = smoothstep(0.40, 0.72, fl) * gFade(1.9);
	alb *= 1.0 + 0.18 * fleck;
	rough += 0.09 * late - 0.11 * fleck;
	alb *= 1.0 + 0.18 * gFbm(vec3(p.x * 0.0065, p.z * 0.0065, 3.0));
	vec3 sp = gCells(p * 0.4);
	alb *= 1.0 - 0.45 * smoothstep(0.10, 0.04, sp.x) * step(0.72, sp.y) * gFade(1.2);
	gBumpN(n, gNoiseD(p * 0.8).yzw * (0.8 * 0.012 * gFade(0.8)));`,
  },

  hardwood: {
    physical: true,
    params: { color: [0.30, 0.125, 0.045], metalness: 0, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.12 },
    // uPlank: width of separate boards across uAxis (0 = one solid piece)
    uniforms: { uAxis: [1, 0, 0], uDark: [0.085, 0.030, 0.012], uPlank: 0.0 },
    variants: {
      maple: { color: [0.62, 0.40, 0.19], uDark: [0.40, 0.22, 0.09] },
      beech: { color: [0.48, 0.25, 0.11], uDark: [0.25, 0.12, 0.05] },
      walnut: { color: [0.14, 0.065, 0.030], uDark: [0.035, 0.016, 0.008] },
      mahogany: { color: [0.28, 0.065, 0.028], uDark: [0.095, 0.018, 0.009] },
      rosewood: { color: [0.14, 0.035, 0.020], uDark: [0.030, 0.008, 0.006] },
      bare: { clearcoat: 0.0, roughness: 0.62, color: [0.52, 0.30, 0.14], uDark: [0.28, 0.14, 0.06] },
      stage: { color: [0.16, 0.075, 0.028], uDark: [0.055, 0.024, 0.010], uPlank: 130.0, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.22 },
    },
    pars: 'uniform vec3 uAxis; uniform vec3 uDark; uniform float uPlank;',
    surface: /* glsl */ `
	vec3 p = vGP;
	vec3 ax = normalize(uAxis);
	float al = dot(p, ax);
	vec3 rad = p - ax * al;
	float warp = gFbm(rad * 0.16 + ax * al * 0.025) * 2.6;
	float r = (rad.x * 0.8 + rad.z * 0.7 + rad.y * 0.5) * 0.6 + warp + vGSeed * 10.0;
	float line = pow(0.5 + 0.5 * sin(r * 6.2831), 4.0);
	line = mix(0.3, line, gFade(0.8));
	float fibre = gNoise(rad * 3.3 + ax * al * 0.14) * gFade(3.3);
	alb = mix(alb, uDark, clamp(0.62 * line + 0.28 * fibre + 0.10 * warp, 0.0, 1.0));
	rough += 0.1 * fibre;
	if (uPlank > 0.0) {
		float across = dot(p, normalize(cross(ax, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0, 1e-4))) / uPlank;
		float row = floor(across);
		float run = al / (uPlank * 9.0) + gHash13(vec3(row, 3.0, 8.0));
		float tone = gHash13(vec3(row, floor(run), 5.0));
		alb *= 0.65 + 0.8 * tone;
		rough += 0.12 * (gHash13(vec3(row, floor(run), 9.0)) - 0.5) + 0.10 * gFbm(p * 0.004);
		float seam = 1.0 - smoothstep(0.0, max(fwidth(across) * 1.2, 0.012), abs(fract(across + 0.5) - 0.5));
		seam = max(seam, 1.0 - smoothstep(0.0, max(fwidth(run) * 1.2, 0.0015), abs(fract(run + 0.5) - 0.5)));
		alb *= 1.0 - 0.6 * seam;
	}
	gBumpN(n, gNoiseD(rad * 2.1 + ax * al * 0.1).yzw * (2.1 * 0.008 * gFade(2.1)));`,
  },

  felt: {
    physical: true,
    params: { color: '#e9e2d2', metalness: 0, roughness: 0.97, sheen: 0.8, sheenRoughness: 0.42 },
    // uNeedle: share of cells with a technician's needle hole
    uniforms: { uNeedle: 0.0 },
    variants: {
      ...Object.fromEntries(Object.entries(palette.felt).map(([k, v]) => [k, { color: v }])),
      hammer: { color: '#ece5d4', uNeedle: 0.8 },
      instanced: { color: '#ffffff' },
    },
    pars: 'uniform float uNeedle;',
    surface: /* glsl */ `
	vec3 p = vGP;
	vec4 f1 = gNoiseD(p * 3.1), f2 = gNoiseD(p * 8.7 + 5.0);
	// matted wool fibres: thin ridges of stretched noise, two crossing directions
	float fa = 1.0 - abs(gNoise(vec3(p.x * 9.0 + p.y * 2.0, p.y * 2.2, p.z * 9.0)));
	float fb = 1.0 - abs(gNoise(vec3(p.x * 2.4, p.y * 9.0 + p.z * 3.0, p.z * 2.4) + 31.0));
	float fibre = (pow(fa, 3.0) + pow(fb, 3.0) - 0.9) * gFade(9.0);
	vec3 grad = f1.yzw * (3.1 * 0.040 * gFade(3.1)) + f2.yzw * (8.7 * 0.018 * gFade(8.7)) + gNoiseD(p * 0.45).yzw * (0.45 * 0.09 * gFade(0.45));
	float mott = gFbm(p * 0.19);
	alb *= 1.0 + 0.07 * mott + 0.16 * fibre + 0.07 * f2.x * gFade(8.7);
	if (uNeedle > 0.0) {
		// rows of small holes where the voicing needles went in
		vec3 q = p * vec3(0.85, 1.35, 0.85);
		vec3 c = gCells(q);
		float cluster = smoothstep(-0.25, 0.15, gNoise(p * 0.09 + 4.0));
		float hole = smoothstep(0.24, 0.09, c.x) * step(1.0 - uNeedle, c.y) * cluster * gFade(1.35);
		alb *= 1.0 - 0.55 * hole;
	}
	gBumpN(n, grad);
	// fibres standing off the surface catch light at grazing angles
	float rim = pow(1.0 - clamp(abs(dot(n, normalize(vViewPosition))), 0.0, 1.0), 3.0);
	alb *= 1.0 + 0.5 * rim * (0.6 + 0.8 * max(fibre, 0.0));`,
  },

  redCloth: {
    physical: true,
    params: { color: '#9c0c18', metalness: 0, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.5 },
    surface: /* glsl */ `
	vec4 f = gNoiseD(vGP * 6.0);
	alb *= 1.0 + 0.16 * f.x * gFade(6.0) + 0.1 * gFbm(vGP * 0.3);
	gBumpN(n, f.yzw * (6.0 * 0.016 * gFade(6.0)));`,
  },

  lacquer: {
    physical: true,
    params: { color: [0.0035, 0.0032, 0.0038], metalness: 0, roughness: 0.09, clearcoat: 1.0, clearcoatRoughness: 0.025 },
    variants: { satin: { roughness: 0.28, clearcoatRoughness: 0.18 } },
    ccFollow: true,
    surface: /* glsl */ `
	vec3 p = vGP;
	vec4 peel = gNoiseD(p * 0.23);
	float scratch = gNoise(vec3(p.x * 4.0, p.y * 4.0, p.z * 0.16)) * gFade(4.0);
	rough += 0.04 * max(scratch, 0.0);
	vec3 sp = gCells(p * 0.7);
	float speck = smoothstep(0.07, 0.03, sp.x) * step(0.9, sp.y) * gFade(1.6);
	alb = mix(alb, vec3(0.15), speck);
	rough = mix(rough, 0.6, speck);
	gBumpN(n, peel.yzw * (0.23 * 0.010));`,
  },

  plaster: {
    params: { color: HOUSE.cream, metalness: 0, roughness: 0.9 },
    variants: { ...Object.fromEntries(Object.entries(HOUSE).map(([k, v]) => [k, { color: v }])), instanced: { color: '#ffffff' } },
    surface: /* glsl */ `
	vec3 p = vGP;
	vec4 a = gNoiseD(p * 2.7);
	float m = gFbm(p * 0.46 + vGSeed * 13.0);
	alb *= 1.0 + 0.14 * m + 0.06 * a.x * gFade(2.7);
	float repair = smoothstep(0.26, 0.33, gFbm(p * 0.19 + 9.0));
	alb = mix(alb, alb * 1.14 + 0.012, repair * 0.55);
	float streak = smoothstep(0.05, 0.75, gNoise(vec3(p.x * 1.5, p.y * 0.09, p.z * 1.5)));
	alb *= 1.0 - 0.22 * streak * (1.0 - abs(vGN.y));
	// trowel marks and grit; flaked patches show the coarse render underneath
	float grit = gNoise(p * 11.0) * gFade(11.0);
	float trowel = gNoise(vec3(p.x * 0.9, p.y * 4.5, p.z * 0.9)) * gFade(4.5);
	float flake = smoothstep(0.50, 0.56, gFbm(p * 0.62 + 41.0) + 0.10 * a.x);
	alb *= 1.0 + 0.09 * grit + 0.05 * trowel;
	alb = mix(alb, vec3(0.36, 0.27, 0.19), flake * 0.8);
	rough += 0.05 * a.x;
	gBumpN(n, a.yzw * (2.7 * 0.014 * gFade(2.7)) + gNoiseD(p * 0.8).yzw * (0.8 * 0.026 * gFade(0.8)) + gNoiseD(p * 9.0).yzw * (9.0 * 0.003 * gFade(9.0)));`,
  },

  paint: {
    physical: true,
    params: { color: '#2f6f73', metalness: 0, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.2 },
    variants: { ...Object.fromEntries(Object.entries(HOUSE).map(([k, v]) => [k, { color: v }])), instanced: { color: '#ffffff' }, black: { color: '#121013' } },
    surface: /* glsl */ `
	vec3 p = vGP;
	float m = gFbm(p * 0.9 + vGSeed * 7.0);
	alb *= 1.0 + 0.12 * m;
	rough += 0.12 * m;
	float chip = smoothstep(0.46, 0.52, gFbm(p * 1.9 + 71.0)) * gFade(2.0);
	alb = mix(alb, vec3(0.22, 0.13, 0.07), chip);
	gBumpN(n, gNoiseD(p * 3.0).yzw * (3.0 * 0.006 * gFade(3.0)));`,
  },

  roofTile: {
    params: { color: '#b4492b', metalness: 0, roughness: 0.66 },
    uniforms: { uTile: [0.30, 0.42], uMoss: 0.6 },
    variants: {
      terracotta: {}, slate: { color: '#475468', roughness: 0.45 }, green: { color: '#247a5a', roughness: 0.32 },
      blue: { color: '#245c90', roughness: 0.3 }, ochre: { color: '#c2861c' }, plum: { color: '#6b2d55' }, instanced: { color: '#ffffff' },
    },
    pars: 'uniform vec2 uTile; uniform float uMoss;',
    surface: /* glsl */ `
	vec3 p = vGP;
	vec3 wn = normalize(vGN);
	vec3 T = cross(vec3(0.0, 1.0, 0.0), wn);
	float tl = length(T);
	T = tl > 0.05 ? T / tl : vec3(1.0, 0.0, 0.0);
	vec3 B = cross(wn, T);
	float u = dot(p, T), v = dot(p, B);
	float row = floor(v / uTile.y);
	u += mod(row, 2.0) * uTile.x * 0.5;
	float col = floor(u / uTile.x);
	float fu = u / uTile.x - col, fv = v / uTile.y - row;
	float h = gHash13(vec3(col, row, 3.0));
	float fade = gFade(1.0 / uTile.x);
	alb *= mix(1.0, 0.66 + 0.7 * h, fade);
	alb *= mix(vec3(1.0), vec3(1.18, 0.88, 0.76), step(0.8, gHash13(vec3(col, row, 8.0))) * fade);
	float lap = 1.0 - smoothstep(0.0, 0.2, fv);
	float gap = 1.0 - smoothstep(0.0, 0.08, min(fu, 1.0 - fu));
	alb *= 1.0 - fade * (0.5 * lap + 0.4 * gap);
	float du = cos(fu * 3.14159) * 3.14159 / uTile.x * 0.06;
	float dv = -0.06 / uTile.y;
	gBumpN(n, (T * du + B * dv) * fade + gNoiseD(p * 3.0).yzw * (3.0 * 0.008 * gFade(3.0)));
	float moss = smoothstep(0.2, 0.55, gFbm(p * 0.43 + 31.0));
	alb = mix(alb, vec3(0.045, 0.085, 0.022), moss * 0.45 * uMoss);
	rough += 0.14 * (h - 0.5) + 0.2 * moss * uMoss;`,
  },

  windowGlass: {
    // color is the frame paint; glass and room light come from the shader. Needs uv 0..1 per pane.
    params: { color: '#d9cdb4', metalness: 0, roughness: 0.5 },
    uniforms: { uLit: 0.78, uGlow: 3.2 },
    variants: { dim: { uLit: 0.45, uGlow: 2.0 }, bright: { uLit: 0.95, uGlow: 4.5 }, dark: { uLit: 0.0 } },
    pars: 'uniform float uLit; uniform float uGlow;',
    surface: /* glsl */ `
	vec2 q = vGUv;
	vec3 room = floor((vGP + vec3(0.23)) * 0.55);
	float h1 = gHash13(room + 3.0), h2 = gHash13(room + 17.0), h3 = gHash13(room + 29.0);
	float aa = max(fwidth(q.x), fwidth(q.y));
	float edge = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y));
	float bars = min(abs(q.x - 0.5), abs(q.y - 0.58));
	float frame = max(1.0 - smoothstep(0.07 - aa, 0.07 + aa, edge), 1.0 - smoothstep(0.026 - aa, 0.026 + aa, bars));
	float lit = step(h1, uLit);
	vec3 warm = mix(vec3(1.0, 0.40, 0.09), vec3(1.0, 0.68, 0.30), h2);
	if (h3 > 0.90) warm = vec3(0.32, 0.66, 1.0);
	else if (h3 > 0.84) warm = vec3(1.0, 0.30, 0.34);
	// a room seen from outside: a lamp, falloff into the corners, curtains, things on the sill
	float lamp = exp(-4.2 * length((q - vec2(0.2 + 0.6 * h2, 0.34 + 0.4 * h3)) * vec2(1.0, 0.85)));
	float ceiling = 0.55 + 0.45 * smoothstep(0.1, 0.9, q.y);
	float side = min(q.x, 1.0 - q.x);
	float folds = 0.62 + 0.38 * sin(q.x * 58.0 + 3.0 * gNoise(vec3(q.x * 5.0, q.y * 2.0, h1 * 9.0)));
	float drape = smoothstep(0.30, 0.12, side - 0.06 * sin(q.y * 7.0 + h2 * 9.0)) * step(0.25, h3);
	float shelf = step(abs(q.y - (0.30 + 0.35 * h2)), 0.012) * step(0.45, h1 + h3 * 0.4);
	float sill = smoothstep(0.31, 0.20, q.y + 0.07 * gNoise(vec3(q.x * 6.0, h1 * 40.0, 0.5)) - 0.05 * h2);
	float shade = 0.75 + 0.5 * gNoise(vec3(q * 3.0, h2 * 31.0));
	vec3 glow = warm * (0.10 + 0.30 * ceiling * shade + 2.6 * lamp);
	glow = mix(glow, warm * vec3(1.0, 0.55, 0.40) * 0.34 * folds, drape);
	glow *= (1.0 - 0.65 * sill) * (1.0 - 0.5 * shelf) * (0.45 + 0.75 * h2);
	emi += glow * lit * uGlow * (1.0 - frame);
	alb = mix(vec3(0.012, 0.016, 0.022), alb, frame);
	rough = mix(0.05, rough, frame);
	metal = 0.0;`,
  },

  lantern: {
    params: { color: '#ffa62e', metalness: 0, roughness: 0.6 },
    uniforms: { uGlow: 7.0 },
    variants: {
      amber: {}, red: { color: '#ff4a1f' }, pink: { color: '#ff5c8a' }, teal: { color: '#2fd6c4' }, gold: { color: '#ffc93c' },
      white: { color: '#ffe3b0' }, green: { color: '#6fe070' }, violet: { color: '#a77bff' }, instanced: { color: '#ffffff' },
    },
    pars: 'uniform float uGlow;',
    surface: /* glsl */ `
	float facing = clamp(abs(dot(n, normalize(vViewPosition))), 0.0, 1.0);
	float rib = smoothstep(0.30, 0.5, abs(fract(vGUv.y * 8.0) - 0.5)) * gFade(2.5);
	emi += alb * uGlow * (0.30 + 0.95 * facing * facing) * (1.0 - 0.35 * rib) * (0.9 + 0.22 * gNoise(vGP * 3.0));
	alb *= 0.2;`,
  },

  awning: {
    // stripes run along uv.x
    params: { color: '#c22b2b', metalness: 0, roughness: 0.85, side: 'double' },
    uniforms: { uColor2: '#f2e6cc', uStripes: 8.0 },
    variants: Object.fromEntries(palette.awnings.map(([a, b], i) => [`a${i}`, { color: a, uColor2: b }])),
    pars: 'uniform vec3 uColor2; uniform float uStripes;',
    surface: /* glsl */ `
	float s = vGUv.x * uStripes;
	float w = clamp(fwidth(s) * 1.5, 0.001, 0.5);
	float st = smoothstep(0.5 - w, 0.5 + w, abs(fract(s * 0.5) - 0.5) * 2.0);
	alb = mix(alb, uColor2, st);
	float weave = gNoise(vGP * 7.0) * gFade(7.0);
	alb *= 1.0 + 0.12 * weave + 0.12 * gFbm(vGP * 0.5);
	gBumpN(n, gNoiseD(vGP * 1.1).yzw * (1.1 * 0.05 * gFade(1.1)));
	emi += alb * 0.035;`,
  },

  cloth: {
    physical: true,
    params: { color: '#1f5fa8', metalness: 0, roughness: 0.86, sheen: 0.35, sheenRoughness: 0.5 },
    variants: { instanced: { color: '#ffffff' } },
    surface: /* glsl */ `
	float w = gNoise(vGP * 15.0) * gFade(15.0);
	alb *= 1.0 + 0.14 * w + 0.16 * gFbm(vGP * 2.1 + vGSeed * 9.0);
	gBumpN(n, gNoiseD(vGP * 3.3 + vGSeed * 31.0).yzw * (3.3 * 0.024 * gFade(3.3)));`,
  },

  skin: {
    physical: true,
    params: { color: '#d79e7a', metalness: 0, roughness: 0.52, sheen: 0.2, sheenRoughness: 0.4 },
    variants: { instanced: { color: '#ffffff' } },
    surface: /* glsl */ `
	float m = gFbm(vGP * 7.5 + vGSeed * 50.0);
	alb *= 1.0 + 0.10 * m * gFade(7.5);
	alb.r *= 1.0 + 0.06 * gNoise(vGP * 3.0);
	rough += 0.1 * gNoise(vGP * 11.0) * gFade(11.0);
	emi += alb * vec3(0.022, 0.008, 0.005);`,
  },

  hair: {
    params: { color: '#33210f', metalness: 0, roughness: 0.5 },
    variants: { instanced: { color: '#ffffff' } },
    surface: /* glsl */ `
	float s = gNoise(vec3(vGP.x * 28.0, vGP.y * 3.0, vGP.z * 28.0)) * gFade(28.0);
	alb *= 1.0 + 0.6 * s + 0.2 * gNoise(vGP * 4.0);
	rough += 0.14 * s;
	gBumpN(n, gNoiseD(vGP * vec3(13.0, 2.5, 13.0)).yzw * (13.0 * 0.006 * gFade(13.0)));`,
  },

  graphite: {
    params: { color: [0.055, 0.053, 0.058], metalness: 0.75, roughness: 0.36 },
    surface: /* glsl */ `
	vec3 p = vGP;
	float s = gNoise(vec3(p.x * 0.5, p.y * 3.5, p.z * 3.5)) * gFade(3.5);
	alb *= 1.0 + 0.35 * gFbm(p * 0.6) + 0.25 * s;
	rough += 0.12 * gFbm(p * 0.23) + 0.08 * s;
	gBumpN(n, gNoiseD(p * 1.6).yzw * (1.6 * 0.012 * gFade(1.6)));`,
  },

  ivory: {
    physical: true,
    params: { color: [0.78, 0.74, 0.64], metalness: 0, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.12 },
    variants: { ebony: { color: [0.010, 0.008, 0.007], roughness: 0.32 } },
    surface: /* glsl */ `
	vec3 p = vGP;
	float g = gNoise(vec3(p.x * 2.5, p.y * 2.5, p.z * 0.1)) * gFade(2.5);
	alb *= 1.0 + 0.05 * g + 0.05 * gFbm(p * 0.12);
	rough += 0.05 * g;`,
  },

  stone: {
    params: { color: [0.30, 0.23, 0.16], metalness: 0, roughness: 0.82 },
    variants: { rose: { color: [0.34, 0.18, 0.15] }, blue: { color: [0.14, 0.17, 0.23] }, dust: { color: [0.36, 0.31, 0.24], roughness: 0.95 } },
    surface: /* glsl */ `
	vec3 p = vGP;
	vec3 q = vec3(p.x, p.y * 0.4, p.z) * 2.1 + 0.22 * gNoise(p * 1.7);
	vec3 c = gCells(q);
	float gap = c.z - c.x;
	float fade = gFade(2.1);
	float joint = (1.0 - smoothstep(0.02, 0.16, gap)) * fade;
	alb *= mix(1.0, 0.62 + 0.76 * c.y, fade);
	alb *= mix(vec3(1.0), vec3(1.12, 0.94, 0.86), step(0.7, fract(c.y * 7.0)) * fade);
	alb = mix(alb, vec3(0.055, 0.045, 0.030), joint * 0.85);
	alb *= 1.0 + 0.22 * gFbm(p * 0.21) + 0.10 * gNoise(p * 9.0) * gFade(9.0);
	rough += 0.2 * (c.y - 0.5) + 0.1 * joint;
	// domed stones sunk in sandy joints
	gBumpH(n, (smoothstep(0.0, 0.45, gap) * 0.085 + (c.y - 0.5) * 0.03) * fade);
	gBumpN(n, gNoiseD(p * 5.0).yzw * (5.0 * 0.008 * gFade(5.0)));`,
  },

  foliage: {
    params: { color: '#3d7d34', metalness: 0, roughness: 0.74, side: 'double' },
    variants: { dark: { color: '#1f5230' }, flower: { color: '#d8417a' }, flowerGold: { color: '#e9b41d' }, instanced: { color: '#ffffff' } },
    surface: /* glsl */ `
	// overlapping leaves: each cell its own tilt and shade, dark gaps between
	vec3 q = vGP * 4.2 + vGSeed * 23.0;
	vec3 c = gCells(q);
	float fade = gFade(4.2);
	vec3 tilt = gHash33(floor(q - c.x * 0.5) + 5.0) - 0.5;
	alb *= mix(1.0, 0.45 + 1.1 * c.y, fade);
	alb *= mix(vec3(1.0), vec3(1.45, 1.12, 0.45), smoothstep(0.2, 0.7, gNoise(vGP * 0.9)));
	alb *= 1.0 - 0.6 * smoothstep(0.34, 0.60, c.x) * fade;
	gBumpN(n, gNoiseD(vGP * 3.0).yzw * (3.0 * 0.12 * gFade(3.0)) + tilt * 1.1 * fade);
	emi += alb * 0.04;`,
  },
};

// ---------------------------------------------------------------- factory
export function createMaterials(THREE, { quality = 'film' } = {}) {
  const live = quality === 'live';
  const cache = new Map();
  const meta = new WeakMap(); // material -> { kind, uniforms }

  const toColor = (v) => (Array.isArray(v) ? new THREE.Color().setRGB(v[0], v[1], v[2], THREE.LinearSRGBColorSpace) : new THREE.Color(v));
  const toUniform = (v) => {
    if (typeof v === 'string') return toColor(v);
    if (Array.isArray(v)) return v.length === 2 ? new THREE.Vector2(...v) : new THREE.Vector3(...v);
    return v;
  };

  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(36);
  }

  /** Wire a material's shader: library surface (if any) plus vertex animation (if any). */
  function patch(material, anim) {
    const info = meta.get(material);
    const kind = info ? KINDS[info.kind] : null;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_DECL}`)
        .replace('void main() {', VERTEX_START);
      if (anim) {
        Object.assign(shader.uniforms, anim.uniforms || {});
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${anim.pars || ''}`);
        if (anim.normal) shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n{\n${anim.normal}\n}`);
        if (anim.position) shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n{\n${anim.position}\n}`);
        if (anim.fragmentPars) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${anim.fragmentPars}`);
        if (anim.fragment) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `{\n${anim.fragment}\n}\n#include <lights_physical_fragment>`);
      }
      if (!kind) return;
      Object.assign(shader.uniforms, info.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VARYINGS}`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>\n${VERTEX_MAIN}`);
      const follow = kind.ccFollow ? '\n#ifdef USE_CLEARCOAT\nclearcoatNormal = normal;\n#endif' : '';
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${VARYINGS}`)
        .replace('void main() {', `${NOISE_GLSL}\n${helpers(live)}\n${kind.pars || ''}\n${SIGNATURE} {${kind.surface}\n}\nvoid main() {`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	gFootprint = max(length(dFdx(vGP)), length(dFdy(vGP)));
	grandSurface(diffuseColor.rgb, roughnessFactor, metalnessFactor, normal, totalEmissiveRadiance);
	roughnessFactor = clamp(roughnessFactor, 0.04, 1.0);${follow}`);
    };
    const animKey = anim ? anim.key || hash(`${anim.pars}|${anim.position}|${anim.normal}|${anim.fragment}|${anim.fragmentPars}`) : '';
    material.customProgramCacheKey = () => `grand|${info ? info.kind : 'user'}|${animKey}|${quality}`;
    material.needsUpdate = true;
  }

  function get(name, variant, overrides) {
    const kind = KINDS[name];
    if (!kind) throw new Error(`materials: unknown kind "${name}" (have ${Object.keys(KINDS).join(', ')})`);
    let preset = {};
    if (typeof variant === 'string') {
      if (kind.variants && variant in kind.variants) preset = kind.variants[variant];
      else if (variant.startsWith('#')) preset = { color: variant };
      else if (variant !== 'default' && Object.keys(kind.variants || {})[0] !== variant) {
        console.warn(`materials: "${name}" has no variant "${variant}"`);
      }
    } else if (typeof variant === 'number') preset = { color: `#${variant.toString(16).padStart(6, '0')}` };
    else if (variant) preset = variant;
    const p = { ...kind.params, ...(kind.uniforms || {}), ...preset, ...(overrides || {}) };
    const key = `${name}:${JSON.stringify(p)}`;
    if (cache.has(key)) return cache.get(key);

    const uniforms = {};
    for (const u of Object.keys(kind.uniforms || {})) uniforms[u] = { value: toUniform(p[u]) };
    const opts = { color: toColor(p.color), metalness: p.metalness, roughness: p.roughness };
    if (p.side === 'double') opts.side = THREE.DoubleSide;
    const physical = kind.physical || p.clearcoat !== undefined || p.sheen !== undefined;
    if (physical) {
      for (const k of ['clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness']) if (p[k] !== undefined) opts[k] = p[k];
      if (p.sheen) opts.sheenColor = toColor(p.color).lerp(new THREE.Color(1, 1, 1), 0.35);
    }
    if (p.envMapIntensity !== undefined) opts.envMapIntensity = p.envMapIntensity;
    const material = physical ? new THREE.MeshPhysicalMaterial(opts) : new THREE.MeshStandardMaterial(opts);
    material.name = key.slice(0, 60);
    meta.set(material, { kind: name, uniforms });
    patch(material, null);
    cache.set(key, material);
    return material;
  }

  /**
   * Vertex animation that also moves the shadow.
   * spec: { key, uniforms, pars, position, normal, fragmentPars, fragment }
   *   position: GLSL that edits `transformed` (object space). `position`, `uv`, instanceMatrix usable.
   *   normal:   GLSL that edits `objectNormal` (runs before position; main pass only).
   * Returns { material, depthMaterial }. Given a mesh, assigns both to it.
   */
  function animate(target, spec) {
    const mesh = target.isMaterial ? null : target;
    const base = mesh ? mesh.material : target;
    const material = base.clone();
    const info = meta.get(base);
    if (info) meta.set(material, { kind: info.kind, uniforms: info.uniforms });
    patch(material, spec);
    const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: material.side });
    depthMaterial.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, spec.uniforms || {});
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_DECL}\n${spec.pars || ''}`)
        .replace('void main() {', VERTEX_START);
      if (spec.position) shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n{\n${spec.position}\n}`);
    };
    const k = spec.key || hash(`${spec.pars}|${spec.position}`);
    depthMaterial.customProgramCacheKey = () => `grand-depth|${k}`;
    if (mesh) {
      mesh.material = material;
      mesh.customDepthMaterial = depthMaterial;
    }
    return { material, depthMaterial };
  }

  /** Give every instance its own colour from a palette (use a white 'instanced' variant). */
  function instanceColors(mesh, colors, rng, jitter = 0.08) {
    const c = new THREE.Color();
    for (let i = 0; i < mesh.instanceMatrix.count; i++) {
      c.set(colors[Math.min(colors.length - 1, Math.floor(rng() * colors.length))]);
      c.offsetHSL((rng() - 0.5) * jitter * 0.4, (rng() - 0.5) * jitter, (rng() - 0.5) * jitter);
      mesh.setColorAt(i, c);
    }
    mesh.instanceColor.needsUpdate = true;
    return mesh;
  }

  return { get, animate, instanceColors, palette, kinds: Object.keys(KINDS) };
}
