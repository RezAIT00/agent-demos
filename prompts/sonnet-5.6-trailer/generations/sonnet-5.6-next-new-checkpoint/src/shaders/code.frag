#version 460
#include "common.glsl"
// Line VI-c: midnight code. The walls are this trailer's own source.

uniform sampler2D uCode;     // r: glyph coverage, g: syntax class

vec3 syntax(float cls) {
    if (cls < 0.2) return vec3(0.55, 0.72, 0.95);
    if (cls < 0.4) return vec3(1.00, 0.45, 0.62);
    if (cls < 0.6) return vec3(0.35, 0.95, 0.75);
    if (cls < 0.8) return vec3(1.00, 0.76, 0.34);
    return vec3(0.28, 0.40, 0.55);
}

vec3 wall(vec2 tc, float lod) {
    vec2 s = textureLod(uCode, tc, lod).rg;
    float g = textureLod(uCode, tc, lod + 3.5).r;
    vec3 c = syntax(textureLod(uCode, tc, 0.0).g);
    return c * (s.r * 1.9 + g * 0.55);
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    uv *= rot(0.35 * t - 0.25);
    vec3 rd = normalize(vec3(uv, 0.80));
    vec3 ro = vec3(0.25 * sin(t * 1.7), 0.15 * cos(t * 1.3), 0.0);
    float trav = t * 5.0 + 1.5 * t * t;

    vec3 col = vec3(0.0);
    float W = 2.1, H = 1.35;
    float tx = (sign(rd.x) * W - ro.x) / (rd.x + 1e-6);
    float ty = (sign(rd.y) * H - ro.y) / (rd.y + 1e-6);
    float th = min(tx, ty);
    vec3 p = ro + rd * th;
    float z = p.z + trav;
    vec2 tc;
    float side;
    if (tx < ty) {
        side = sign(rd.x) > 0.0 ? 1.0 : 2.0;
        tc = vec2(z * 0.115 * (side == 1.0 ? 1.0 : -1.0), -p.y * 0.14 + side * 0.31);
    } else {
        side = sign(rd.y) > 0.0 ? 3.0 : 4.0;
        tc = vec2(p.x * 0.145 + side * 0.27, -z * 0.060 + side * 0.17);
    }
    float lod = max(0.0, log2(th * 2160.0 / uRes.y * 0.55));
    float fog = exp(-th * 0.085);
    col += wall(tc, lod) * fog;
    // luminous ribs rushing past
    float rib = smoothstep(0.045, 0.0, abs(fract(z * 0.22) - 0.5) - 0.002);
    col += vec3(0.1, 0.5, 0.9) * rib * fog * (0.35 + 1.4 * uKick);

    // panes of code hanging in the corridor
    for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float zp = mod(fi * 4.3 - trav, 25.8) + 0.35;
        float tp = zp / rd.z;
        if (tp > th) continue;
        vec2 hp = (ro + rd * tp).xy;
        vec2 c = (hash22(vec2(fi, 3.0)) - 0.5) * vec2(3.0, 1.6);
        vec2 d = abs(hp - c) - vec2(0.62, 0.36);
        float sd = max(d.x, d.y);
        float a = smoothstep(25.0, 16.0, zp) * smoothstep(0.35, 1.2, zp);
        if (sd < 0.0) {
            vec2 ptc = (hp - c) * vec2(0.20, -0.20) + hash22(vec2(fi, 9.0));
            col = col * (1.0 - 0.72 * a) + wall(ptc, max(0.0, log2(tp * 2160.0 / uRes.y * 0.4))) * a * 1.3;
        }
        col += vec3(0.25, 0.7, 1.0) * smoothstep(0.012, 0.0, abs(sd)) * a * 0.9;
    }
    col += vec3(0.02, 0.07, 0.14) * (1.0 - fog) * 1.4;
    col += vec3(0.55, 0.78, 1.0) * exp(-dot(uv, uv) * 70.0) * 1.1;
    fragColor = vec4(col, 1.0);
}
