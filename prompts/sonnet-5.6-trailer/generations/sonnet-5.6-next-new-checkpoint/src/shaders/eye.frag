#version 460
#include "common.glsl"
// Line X: the thing you built is looking back. Eyes inside pupils, forever.

uniform sampler2D uCode;

const float R = 0.305;   // iris radius

float noiseA(float a, float k, float r) { return vnoise(vec3(cos(a) * k, sin(a) * k, r)); }

vec3 iris(vec2 p, float level, float pupil, float px) {
    float r = length(p) / R, a = atan(p.y, p.x);
    float warp = (fbm(vec3(p * 11.0, level * 3.0 + uG * 0.15), 4) - 0.5) * 0.55;
    float f1 = noiseA(a + warp * 0.35, 34.0, r * 3.4 + level * 7.0);
    float f2 = noiseA(a - warp * 0.2, 90.0, r * 7.0 + 2.0);
    float f3 = noiseA(a + warp * 0.6, 12.0, r * 2.0 + 9.0);
    float fib = pow(sat(f1 * 0.9 + f2 * 0.6 - 0.35), 1.7);

    float ph = fract(level * 0.37);
    vec3 outer = mix(vec3(0.010, 0.19, 0.27), vec3(0.17, 0.04, 0.30), smoothstep(0.1, 0.9, ph));
    vec3 inner = mix(vec3(1.00, 0.52, 0.09), vec3(0.20, 0.85, 0.85), step(0.5, fract(level * 0.5)));
    float pr = pupil / R;
    float k = smoothstep(pr, 0.86, r + (f3 - 0.5) * 0.35);
    vec3 col = mix(inner, outer, smoothstep(0.0, 0.62, k));
    col *= 0.22 + 2.1 * fib;
    // collarette and crypts
    float coll = gauss((r - mix(pr, 1.0, 0.30) - (f3 - 0.5) * 0.12) * 17.0);
    col += inner * coll * (0.25 + 0.9 * f2);
    col *= 1.0 - 0.75 * smoothstep(0.60, 0.80, noiseA(a, 17.0, r * 5.5 + 31.0)) * smoothstep(pr + 0.08, 0.7, r);
    // threads of source code radiating through the stroma
    vec2 tc = vec2(log(max(r, 0.05)) * 0.55 - uG * 0.045, a / TAU * 3.0 + level * 0.2);
    float lod = max(0.0, log2(px * 900.0 / max(length(p), 0.02)));
    float code = textureLod(uCode, tc, lod).r;
    col += mix(vec3(0.5, 0.95, 1.0), vec3(1.0, 0.8, 0.45), 1.0 - k) * code * (0.35 + 0.8 * uVoice) * smoothstep(pr, pr + 0.1, r) * smoothstep(1.0, 0.8, r);
    col *= smoothstep(1.02, 0.84, r);                       // limbal ring
    col *= smoothstep(pr - 0.015, pr + 0.075 + 0.03 * f2, r);  // pupil edge
    col += vec3(1.0, 0.45, 0.1) * gauss((r - pr - 0.02) * 40.0) * 0.35;
    return col;
}

float lid(vec2 p, float open, float up) {
    float x = p.x / 0.93;
    float s = max(1.0 - x * x, 0.0);
    float h = up > 0.0 ? 0.50 * pow(s, 0.85) * open - 0.02 * x : -0.40 * pow(s, 1.0) * open - 0.02 * x;
    return (p.y - h) * up;    // positive outside
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    float open = smoothstep(-0.55, 0.25, uCue);
    // small saccades, then lock on to the viewer
    vec2 look = vec2(0.10, -0.02) * (1.0 - smoothstep(-0.1, 0.12, uCue))
              + vec2(-0.07, 0.025) * smoothstep(-0.9, -0.75, uCue) * (1.0 - smoothstep(-0.1, 0.12, uCue));

    float z = max(t - 1.7, 0.0);
    float logZ = 0.22 * t * 0.2 + z * z * 0.62 + z * 0.15;
    float zoom = exp(logZ);
    vec2 center = look * (1.0 - smoothstep(1.4, 2.0, t));
    vec2 p = center + (uv - center) / zoom;
    float px = 1.0 / uRes.y / zoom;

    float pupil = R * (0.36 + 0.035 * sin(t * 2.3) - 0.05 * uKick + 0.12 * (1.0 - open));
    float s = pupil * 0.86 / R;        // each pupil holds a whole smaller eye

    vec3 col = vec3(0.0);
    vec2 q = p - look;
    float qpx = px;
    float level = 0.0;
    for (int i = 0; i < 7; i++) {
        if (length(q) < pupil * 0.90) { q /= s; qpx /= s; level += 1.0; }
        else break;
    }
    float r = length(q);
    if (level < 0.5) {
        // sclera, shaded as a sphere in the dark
        vec2 e = p / 1.02;
        float nz = sqrt(max(1.0 - dot(e, e), 0.0));
        float vein = pow(sat(1.0 - abs(fbm(vec3(p * 6.0 + fbm(vec3(p * 3.0, 1.0), 4) * 1.6, 2.0), 4) - 0.5) * 16.0), 2.0);
        vec3 scl = vec3(0.085, 0.105, 0.15) * pow(nz, 2.4) * (0.75 + 0.25 * fbm(vec3(p * 40.0, 0.0), 3));
        float travel = pow(0.5 + 0.5 * sin(length(q) * 26.0 - uG * 7.0), 6.0);
        scl += vec3(0.05, 0.30, 0.48) * vein * smoothstep(R, 0.62, length(q)) * (0.18 + 0.8 * travel) * nz;
        scl *= smoothstep(R * 0.96, R * 1.35, r) * 0.6 + 0.4;
        col = r < R ? iris(q, 0.0, pupil, qpx) : scl;
        col = mix(col, scl, smoothstep(R * 0.985, R * 1.02, r) * step(R * 0.985, r));
    } else {
        col = r < R * 1.03 ? iris(q, level, pupil, qpx) : vec3(0.0);
    }

    // the reflected cursor, in every level's cornea
    for (int j = 0; j < 2; j++) {
        vec2 rq = (j == 0 ? q : q * s) - vec2(0.115, 0.105);
        if (j == 1 && level < 0.5) break;
        rq.x += rq.y * rq.y * 1.2;
        vec2 d = abs(rq) - vec2(0.011, 0.052);
        float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
        float on = j == 0 ? 1.0 : 0.35;
        col += vec3(1.0, 0.92, 0.80) * (smoothstep(0.004, -0.002, sd) * 3.4 + exp(-max(sd, 0.0) * 55.0) * 0.22) * on * (0.75 + 0.35 * uKick);
    }
    if (level < 0.5) {
        // soft window highlights on the dome
        vec2 h = q - vec2(-0.14, 0.10);
        col += vec3(0.35, 0.55, 0.9) * exp(-dot(h * vec2(1.0, 1.8), h * vec2(1.0, 1.8)) * 260.0) * 0.8;
        float arc = gauss((length(q) - R * 0.93) * 80.0) * smoothstep(0.2, -0.9, q.y / max(r, 1e-3));
        col += vec3(0.25, 0.5, 0.8) * arc * 0.35;
    }

    // lids: an almond of darkness with a rim of light and lashes of data
    float up = lid(p, max(open, 0.001), 1.0), dn = lid(p, max(open, 0.001), -1.0);
    float outside = max(up, dn);
    float cover = smoothstep(-0.004, 0.004, outside);
    float ao = smoothstep(0.0, -0.17, outside);
    col *= 0.12 + 0.88 * ao;
    vec3 skin = vec3(0.004, 0.006, 0.011) * (0.5 + fbm(vec3(p * 9.0, 3.0), 4));
    float rim = exp(-abs(outside) * 150.0);
    float lash = pow(noiseA(p.x * 3.1, 24.0, 0.0), 3.0) * exp(-max(outside, 0.0) * 16.0) * step(0.0, outside) * step(abs(p.x), 0.95);
    float streak = pow(sat(vnoise2(vec2((p.x + p.y * 0.35 * sign(p.x)) * 95.0, 4.0)) * 1.8 - 0.8), 2.0);
    skin += vec3(0.20, 0.55, 0.9) * (lash * 0.09 + streak * exp(-max(outside, 0.0) * 30.0) * 0.22) * step(abs(p.x), 0.93);
    // contour lines of code curving around the eye
    float crease = exp(-abs(outside - 0.11) * 90.0) + 0.5 * exp(-abs(outside - 0.20) * 90.0);
    float dash = step(0.35, vnoise2(vec2(p.x * 60.0 - uG * 3.0, floor(outside * 9.0))));
    skin += vec3(0.10, 0.35, 0.6) * crease * dash * 0.35;
    col = mix(col, skin, cover);
    col += vec3(0.35, 0.75, 1.0) * rim * (0.25 + 0.5 * uKick) * step(abs(p.x), 0.93);
    col *= smoothstep(0.0, 0.3, t);
    fragColor = vec4(col, 1.0);
}
