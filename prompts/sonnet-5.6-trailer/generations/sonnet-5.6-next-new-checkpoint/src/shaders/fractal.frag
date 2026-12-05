#version 460
#include "common.glsl"
// Line VII: bugs and half-formed arguments: a folding machine, printed halfway.

float gA, gB, gBuild;

float de(vec3 p, out vec3 trap) {
    trap = vec3(1e3);
    float s = 1.0;
    mat2 r1 = rot(gA), r2 = rot(gB);
    for (int i = 0; i < 5; i++) {
        p = abs(p);
        if (p.x < p.y) p.xy = p.yx;
        if (p.x < p.z) p.xz = p.zx;
        if (p.y < p.z) p.yz = p.zy;
        p.xy = r1 * p.xy;
        p = p * 3.0 - vec3(2.0);
        if (p.z < -1.0) p.z += 2.0;
        p.yz = r2 * p.yz;
        s *= 3.0;
        trap = min(trap, vec3(length(p) * 0.35, abs(p.x), abs(p.y - p.z)));
    }
    vec3 q = abs(p) - vec3(1.0);
    return (length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0)) / s;
}

float solid(vec3 p, out vec3 trap) { return max(de(p, trap), p.y - gBuild); }

vec3 normalAt(vec3 p, float e) {
    vec3 tr; const vec2 k = vec2(1, -1);
    return normalize(k.xyy * solid(p + k.xyy * e, tr) + k.yyx * solid(p + k.yyx * e, tr) +
                     k.yxy * solid(p + k.yxy * e, tr) + k.xxx * solid(p + k.xxx * e, tr));
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    // "stubborn": the machine refuses, snapping between poses on each beat
    float stp = floor(t / 0.6667);
    float f = smoothstep(0.0, 0.22, fract(t / 0.6667));
    float k = stp + f;
    gA = 0.15 * sin(k * 1.9 + 0.4) + 0.012 * t;
    gB = 0.19 * sin(k * 1.3 + 2.0);
    gBuild = mix(-0.55, 1.65, smoothstep(0.1, 3.7, t));

    float ang = 0.62 + t * 0.20 + 0.10 * k;
    float dist = mix(3.7, 2.75, smoothstep(0.0, 4.0, t));
    vec3 ro = vec3(sin(ang) * dist, 1.65 - 0.14 * t, cos(ang) * dist);
    mat3 cam = lookAt(ro, vec3(0.0, -0.08, 0.0), 0.16 * sin(k * 2.1));
    vec3 rd = cam * normalize(vec3(uv, 1.55));

    vec3 trap;
    float tt = 1.0, glow = 0.0, ghost = 0.0, plane = 0.0;
    bool hit = false;
    for (int i = 0; i < 170; i++) {
        vec3 p = ro + rd * tt;
        float dd = de(p, trap);
        float d = max(dd, p.y - gBuild);
        if (d < 0.00045 * tt * max(1.0, 1440.0 / uRes.y)) { hit = true; break; }
        glow += exp(-d * 60.0) * 0.006;
        if (p.y > gBuild) {          // the unbuilt part: a blueprint of itself
            vec3 g = abs(fract(p * 9.0) - 0.5);
            float line = step(0.462, max(min(g.x, g.y), min(max(g.x, g.y), g.z)));
            ghost += line * exp(-max(dd, 0.0) * 90.0) * 0.017;
        }
        plane += exp(-abs(p.y - gBuild) * 90.0) * exp(-max(dd, 0.0) * 28.0) * 0.010;
        float adv = min(d, 0.02 + abs(p.y - gBuild) + max(dd, 0.0) * step(p.y, gBuild));
        adv = p.y > gBuild ? max(min(max(dd * 0.7, 0.008), (p.y - gBuild) + 0.002), 0.002) : d * 0.85;
        tt += adv;
        if (tt > 7.0) break;
    }

    vec3 col = vec3(0.0015, 0.0015, 0.006) + vec3(0.030, 0.002, 0.030) * exp(-dot(uv, uv) * 2.6);
    vec2 gl = abs(fract(vec2(uv.x * 14.0, uv.y * 14.0 - t * 0.8)) - 0.5);
    col += vec3(0.010, 0.030, 0.060) * smoothstep(0.47, 0.5, max(gl.x, gl.y)) * smoothstep(0.1, 0.7, length(uv));
    if (hit) {
        vec3 p = ro + rd * tt;
        vec3 n = normalAt(p, max(0.0006, 0.0007 * tt));
        solid(p, trap);
        vec3 tr0 = trap;
        float ao = 0.0, w = 1.0; vec3 tr;
        for (int i = 1; i <= 5; i++) { float h = 0.02 * float(i); ao += (h - solid(p + n * h, tr)) * w; w *= 0.65; }
        ao = sat(1.0 - 6.0 * ao);
        vec3 L = normalize(vec3(0.6, 0.75, 0.3));
        float dif = sat(dot(n, L));
        float fres = pow(1.0 - sat(dot(-rd, n)), 4.0);
        vec3 base = mix(vec3(0.022, 0.032, 0.062), vec3(0.11, 0.12, 0.17), sat(tr0.x));
        float sh = 1.0, st = 0.02;
        for (int i = 0; i < 28; i++) {
            vec3 tr2;
            float h = solid(p + n * 0.003 + L * st, tr2);
            sh = min(sh, sat(10.0 * h / st));
            st += clamp(h, 0.012, 0.18);
            if (sh <= 0.01 || st > 1.8) break;
        }
        col = base * 0.55 * (dif * sh * vec3(3.2, 2.5, 2.2) + 0.30 * vec3(0.25, 0.4, 1.0)) * ao * ao;
        col += pow(sat(dot(n, normalize(L - rd))), 50.0) * 1.2 * ao * sh;
        col += fres * vec3(0.35, 0.18, 0.85) * ao * 0.35;
        float seam = pow(sat(1.0 - tr0.z * 7.0), 8.0);
        vec3 neon = mix(vec3(1.0, 0.04, 0.36), vec3(0.03, 0.75, 1.0), step(0.55, fract(tr0.x * 2.3 + stp * 0.31)));
        col += neon * seam * (1.2 + 4.0 * uKick) * ao;
        // the printing face: a hot outline where the shell is being laid down
        float face = smoothstep(0.010, 0.0, abs(p.y - gBuild));
        float rimW = smoothstep(0.016, 0.0, abs(de(p, tr)) );
        vec2 gg = abs(fract(p.xz * 14.0) - 0.5);
        float wire = step(0.44, max(gg.x, gg.y));
        col = mix(col, vec3(0.020, 0.010, 0.014) + vec3(1.0, 0.45, 0.08) * (wire * 0.55 + rimW * 0.7), face);
    }
    col += vec3(0.55, 0.06, 0.45) * glow * 0.16;
    col += vec3(0.12, 0.75, 1.0) * ghost * 1.3;
    col += vec3(1.0, 0.45, 0.10) * plane * 0.7;
    fragColor = vec4(col, 1.0);
}
