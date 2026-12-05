#version 460
#include "common.glsl"
// Deep-space backdrop behind particle scenes. uStyle picks the mood.

uniform int uStyle;

void main() {
    vec2 uv = screenUV();
    vec3 rd = normalize(vec3(uv, 1.2));
    vec3 col = vec3(0.0);
    float t = uT;

    if (uStyle == 0) {            // line III: the night
        rd.xz *= rot(t * 0.05);
        vec3 q = rd * 2.6;
        float w = fbm(q + vec3(0, t * 0.04, 0), 5);
        float n = fbm(q * 1.8 + w * 2.5, 6);
        col = mix(vec3(0.004, 0.006, 0.018), vec3(0.03, 0.015, 0.07), w);
        col += vec3(0.04, 0.12, 0.25) * pow(sat(n * 1.9 - 0.75), 2.0) * smoothstep(1.0, 3.2, t);
        col += starField(rd, 0.06, 1.0) * smoothstep(1.4, 2.8, t);
    } else if (uStyle == 1) {     // line VI-a: proofs
        float r = length(uv);
        col = vec3(0.002, 0.008, 0.020) * (1.2 - r);
        vec2 g = abs(fract(uv * rot(0.2 * t) * 11.0) - 0.5);
        col += vec3(0.02, 0.07, 0.12) * smoothstep(0.485, 0.5, max(g.x, g.y)) * exp(-r * 2.5);
        float rings = smoothstep(0.012, 0.0, abs(fract(r * 6.0 - t * 0.8) - 0.5) - 0.006);
        col += vec3(0.02, 0.05, 0.09) * rings * exp(-r * 1.5);
    } else if (uStyle == 2) {     // line VI-b: love notes
        float r = length(uv);
        vec2 q = uv * 2.2;
        vec2 w = vec2(fbm2(q + t * 0.23, 5), fbm2(q - t * 0.19 + 5.2, 5));
        float ink = fbm2(q + 2.6 * w, 6);
        col = mix(vec3(0.008, 0.000, 0.004), vec3(0.085, 0.006, 0.020), smoothstep(0.35, 0.85, ink));
        col += vec3(0.30, 0.11, 0.02) * pow(sat(w.x * 1.7 - 0.75), 3.0);
        col *= 1.15 - 0.9 * r;
        col += vec3(0.10, 0.008, 0.022) * exp(-r * r * 9.0) * (0.3 + uKick);
    } else if (uStyle == 3) {     // line VIII: among named stars
        rd.xy *= rot(t * 0.07);
        vec3 q = rd * 2.0 + vec3(0.0, 0.0, t * 0.06);
        float w = fbm(q * 1.4, 5);
        float n = fbm(q * 2.4 + w * 3.0, 6);
        float m = fbm(q * 3.1 - w * 2.0 + 11.0, 5);
        col = vec3(0.003, 0.004, 0.012);
        col += vec3(0.05, 0.16, 0.34) * pow(sat(n * 1.9 - 0.7), 2.2);
        col += vec3(0.36, 0.08, 0.22) * pow(sat(m * 2.0 - 0.85), 2.0);
        col += vec3(0.50, 0.30, 0.10) * pow(sat(w * n * 3.4 - 0.75), 2.0);
        col *= 1.0 - 0.75 * sat(fbm(q * 5.0 + 3.0, 5) * 2.4 - 1.15);
        col += starField(rd, 0.07, 0.9);
        col += vec3(0.7, 0.8, 1.0) * exp(-dot(uv, uv) * 30.0) * smoothstep(2.4, 4.0, t) * 1.6;
    } else if (uStyle == 5) {     // line V: inside the mind
        rd.xy *= rot(t * 0.12);
        float n = fbm(rd * 2.8 + fbm(rd * 2.0 + t * 0.08, 4) * 2.0, 5);
        col = vec3(0.0012, 0.0028, 0.011);
        col += vec3(0.012, 0.030, 0.095) * pow(sat(n * 1.9 - 0.65), 2.0);
        col += vec3(0.030, 0.045, 0.11) * exp(-dot(uv, uv) * 7.0) * (0.6 + 1.4 * uKick);
    } else if (uStyle == 4) {     // title
        rd.xz *= rot(t * 0.025);
        vec3 q = rd * 2.2;
        float w = fbm(q + vec3(t * 0.03, 0, 0), 5);
        float n = fbm(q * 2.0 + w * 2.8 - vec3(0, t * 0.02, 0), 6);
        float r = length(uv);
        col = vec3(0.002, 0.002, 0.008);
        col += vec3(0.07, 0.10, 0.34) * pow(sat(n * 1.9 - 0.7), 2.0);
        col += vec3(0.40, 0.12, 0.06) * pow(sat(w * n * 3.5 - 0.8), 2.0);
        col *= 0.35 + 0.75 * smoothstep(0.05, 0.7, r);
        col += starField(rd, 0.06, 1.0);
    }
    fragColor = vec4(col, 1.0);
}
