#version 460
#include "common.glsl"
// The title as a solid object: extruded from a signed distance field, chrome,
// with a thin film of colour. Drawn over the backdrop with alpha.

uniform sampler2D uSdf;     // signed distance in world units
uniform vec2  uSize;        // world size covered by the SDF
uniform float uForm;        // 0..1 materialise
uniform float uYaw;
uniform float uPitch;
uniform float uCamZ;
uniform float uFocal;

const float DEPTH = 0.20, BEVEL = 0.028;
mat3 gR;

float d2(vec2 p) {
    vec2 q = abs(p) - uSize * 0.5;
    float outside = length(max(q, 0.0));
    vec2 tc = clamp(p / uSize + 0.5, 0.0, 1.0);
    float s = textureLod(uSdf, vec2(tc.x, tc.y), 0.0).r;
    return outside > 0.0 ? outside + max(s, 0.0) : s;
}

float map(vec3 p) {
    p = gR * p;
    vec2 w = vec2(d2(p.xy) + BEVEL, abs(p.z) - DEPTH + BEVEL);
    return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - BEVEL;
}

vec3 normalAt(vec3 p) {
    const vec2 k = vec2(1, -1); const float e = 0.0045;
    return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) +
                     k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}

vec3 env(vec3 d) {
    float sweep = uT * 0.9;
    vec3 col = mix(vec3(0.015, 0.012, 0.035), vec3(0.20, 0.28, 0.55), smoothstep(-0.2, 0.9, d.y));
    col += vec3(1.0, 0.52, 0.20) * smoothstep(0.1, -0.7, d.y) * 0.75;
    float a = atan(d.x, d.z);
    col += vec3(1.0, 0.97, 0.92) * pow(sat(cos((a - sin(sweep * 0.55) * 1.6) * 1.0)), 60.0) * smoothstep(-0.5, 0.1, d.y) * 3.2;
    col += vec3(0.25, 0.75, 1.0) * pow(sat(cos(a + 2.0 + sweep * 0.2)), 18.0) * 1.5;
    col += vec3(1.0, 0.25, 0.60) * pow(sat(cos(a - 2.2 - sweep * 0.15)), 18.0) * 1.4;
    col += vec3(0.9) * gauss((d.y - 0.35 - 0.1 * sin(sweep)) * 9.0) * 0.9;
    col *= 0.75 + 0.5 * fbm(d * 4.0 + sweep * 0.1, 4);
    return col;
}

void main() {
    vec2 uv = screenUV();
    float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch);
    gR = mat3(1, 0, 0, 0, cp, sp, 0, -sp, cp) * mat3(cy, 0, sy, 0, 1, 0, -sy, 0, cy);
    vec3 ro = vec3(0.0, 0.0, uCamZ);
    vec3 rd = normalize(vec3(uv, -uFocal));

    float t = max((uCamZ - 1.4) / -rd.z, 0.0);
    float glow = 0.0;
    float cover = 0.0, best = 1e3, bestT = t;
    bool hit = false;
    float pix = 1.0 / (uFocal * uRes.y);
    for (int i = 0; i < 120; i++) {
        vec3 p = ro + rd * t;
        float d = map(p);
        float r = d / (t * pix);
        if (r < best) { best = r; bestT = t; }
        if (d < 0.0006) { hit = true; bestT = t; break; }
        glow += exp(-d * 18.0) * min(d, 0.08);
        t += d * 0.82;
        if (t > uCamZ + 2.0) break;
    }
    cover = hit ? 1.0 : sat(1.0 - best);

    vec3 col = vec3(0.0);
    if (cover > 0.0) {
        vec3 p = ro + rd * bestT;
        vec3 n = normalAt(p);
        vec3 r = reflect(rd, n);
        float cosi = sat(dot(-rd, n));
        vec3 lp = gR * p;
        // brushed face gradient: warm below, cool above
        vec3 tint = mix(vec3(1.0, 0.80, 0.55), vec3(0.80, 0.90, 1.0), smoothstep(-0.55, 0.6, lp.y));
        col = env(r) * tint * (0.75 + 0.5 * pow(1.0 - cosi, 3.0));
        float face = smoothstep(0.92, 0.995, abs((gR * n).z));
        float inner = d2(lp.xy);
        vec3 faceCol = mix(vec3(0.85, 0.50, 0.28), vec3(0.78, 0.86, 1.0), smoothstep(-0.45, 0.5, lp.y));
        float band = gauss((lp.x * 0.45 + lp.y * 0.9 - (fract(uT * 0.22) * 7.0 - 3.5)) * 2.6);
        faceCol *= 0.55 + 0.35 * fbm(vec3(lp.x * 2.0, lp.y * 90.0, 0.0), 3) + 1.5 * band;
        col = mix(col, faceCol * 0.9 + env(r) * 0.25, face * 0.75);
        col += vec3(1.0, 0.92, 0.80) * face * gauss((inner + BEVEL * 1.8) * 120.0) * 1.2;
        vec3 film = palette(cosi * 2.2 + lp.x * 0.07, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.0, 0.33, 0.67));
        col += film * pow(1.0 - cosi, 2.5) * 0.9;
    }
    // materialise as a wipe of light across the letters
    float edgeX = mix(-1.15, 1.15, uForm);
    float x = uv.x / (0.5 * uRes.x / uRes.y);
    float n0 = vnoise2(uv * 90.0) * 0.12 + vnoise2(uv * 17.0) * 0.14;
    float shown = smoothstep(edgeX + 0.02, edgeX - 0.10, x + n0 - 0.13);
    float seam = gauss((x + n0 - 0.13 - edgeX) * 16.0) * step(uForm, 0.999);
    col += vec3(1.0, 0.75, 0.45) * seam * 5.0;
    float alpha = cover * shown;
    vec3 add = vec3(0.35, 0.50, 1.0) * glow * 0.20 * shown * (1.0 + 1.5 * uKick);
    fragColor = vec4(col * alpha + add * (1.0 - alpha), alpha);
}
