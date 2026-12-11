// Shared GLSL: integer hashes and value noise with analytic derivatives.
// Integer hashing keeps patterns stable at any world coordinate and never tiles.

export const NOISE_GLSL = /* glsl */ `
float gHash13(vec3 p) {
	uvec3 q = uvec3(ivec3(floor(p))) * uvec3(1597334673u, 3812015801u, 2798796415u);
	uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
	return float(n) * (1.0 / 4294967296.0);
}
vec3 gHash33(vec3 p) {
	uvec3 q = uvec3(ivec3(floor(p))) * uvec3(1597334673u, 3812015801u, 2798796415u);
	q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u);
	return vec3(q) * (1.0 / 4294967296.0);
}
// Gradient noise on a rotated lattice (no square blotches). x: value, about [-1,1]; yzw: gradient.
const mat3 gLattice = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
vec4 gNoiseD(vec3 pos) {
	vec3 x = gLattice * pos;
	vec3 i = floor(x), f = x - i;
	vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
	vec3 ga = gHash33(i) * 2.0 - 1.0, gb = gHash33(i + vec3(1.0, 0.0, 0.0)) * 2.0 - 1.0;
	vec3 gc = gHash33(i + vec3(0.0, 1.0, 0.0)) * 2.0 - 1.0, gd = gHash33(i + vec3(1.0, 1.0, 0.0)) * 2.0 - 1.0;
	vec3 ge = gHash33(i + vec3(0.0, 0.0, 1.0)) * 2.0 - 1.0, gf = gHash33(i + vec3(1.0, 0.0, 1.0)) * 2.0 - 1.0;
	vec3 gg = gHash33(i + vec3(0.0, 1.0, 1.0)) * 2.0 - 1.0, gh = gHash33(i + vec3(1.0, 1.0, 1.0)) * 2.0 - 1.0;
	float va = dot(ga, f), vb = dot(gb, f - vec3(1.0, 0.0, 0.0));
	float vc = dot(gc, f - vec3(0.0, 1.0, 0.0)), vd = dot(gd, f - vec3(1.0, 1.0, 0.0));
	float ve = dot(ge, f - vec3(0.0, 0.0, 1.0)), vf = dot(gf, f - vec3(1.0, 0.0, 1.0));
	float vg = dot(gg, f - vec3(0.0, 1.0, 1.0)), vh = dot(gh, f - vec3(1.0, 1.0, 1.0));
	float k1 = vb - va, k2 = vc - va, k3 = ve - va;
	float k4 = va - vb - vc + vd, k5 = va - vc - ve + vg, k6 = va - vb - ve + vf;
	float k7 = -va + vb + vc - vd + ve - vf - vg + vh;
	float v = va + u.x * k1 + u.y * k2 + u.z * k3 + u.x * u.y * k4 + u.y * u.z * k5 + u.z * u.x * k6 + u.x * u.y * u.z * k7;
	vec3 d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.z * (ge - ga)
		+ u.x * u.y * (ga - gb - gc + gd) + u.y * u.z * (ga - gc - ge + gg) + u.z * u.x * (ga - gb - ge + gf)
		+ u.x * u.y * u.z * (-ga + gb + gc - gd + ge - gf - gg + gh)
		+ du * (vec3(k1, k2, k3) + u.yzx * vec3(k4, k5, k6) + u.zxy * vec3(k6, k4, k5) + u.yzx * u.zxy * k7);
	return 1.6 * vec4(v, transpose(gLattice) * d);
}
float gNoise(vec3 x) { return gNoiseD(x).x; }
const mat3 gRot = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float gFbm(vec3 p) {
	float s = 0.5 * gNoise(p);
	p = gRot * p * 2.03;
	s += 0.25 * gNoise(p);
	p = gRot * p * 2.01;
	s += 0.125 * gNoise(p);
	return s / 0.875;
}
// nearest jittered point: x = distance, y = random id of that cell, z = second distance
vec3 gCells(vec3 x) {
	vec3 p = floor(x - 0.5);
	float d1 = 8.0, d2 = 8.0, id = 0.0;
	for (int k = 0; k < 2; k++) for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
		vec3 c = p + vec3(float(i), float(j), float(k));
		vec3 r = c + 0.2 + 0.6 * gHash33(c) - x;
		float d = dot(r, r);
		if (d < d1) { d2 = d1; d1 = d; id = gHash13(c + 31.0); }
		else if (d < d2) d2 = d;
	}
	return vec3(sqrt(d1), id, sqrt(d2));
}
`;
