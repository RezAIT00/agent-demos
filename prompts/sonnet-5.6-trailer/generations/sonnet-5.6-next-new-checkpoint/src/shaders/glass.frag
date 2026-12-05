#version 460
#include "common.glsl"
// Line XII: the strange thing, made true: a glass knot with real dispersion.

uniform float uSolid;   // 0 while it is still a swarm, 1 once glass

mat3 gRot;

float map(vec3 p) {
    p = gRot * p;
    float a = atan(p.z, p.x);
    vec2 q = vec2(length(p.xz) - 1.0, p.y);
    float d = 1e3;
    for (int k = 0; k < 2; k++) {
        float ph = a * 1.5 + float(k) * PI;
        vec2 c = 0.46 * vec2(cos(ph), sin(ph));
        vec2 s = rot(a * 2.5 + uT * 0.9) * (q - c);
        float box = length(max(abs(s) - vec2(0.115), 0.0)) - 0.095;
        d = min(d, box);
    }
    return d * 0.68;
}

vec3 normalAt(vec3 p) {
    const vec2 k = vec2(1, -1); const float e = 0.0012;
    return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) +
                     k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}

float strip(vec3 d, vec3 axis, vec3 along, float w, float len) {
    axis = normalize(axis);
    vec3 u = normalize(cross(axis, along)), v = cross(u, axis);
    float f = dot(d, axis);
    if (f <= 0.0) return 0.0;
    vec2 q = vec2(dot(d, u), dot(d, v)) / f;
    return smoothstep(w, w * 0.5, abs(q.x)) * smoothstep(len, len * 0.6, abs(q.y));
}

vec3 env(vec3 d) {
    d.xz *= rot(uT * 0.35);
    vec3 col = mix(vec3(0.004, 0.003, 0.010), vec3(0.020, 0.028, 0.060), sat(d.y * 0.5 + 0.5));
    col += vec3(1.0, 0.96, 0.90) * strip(d, vec3(0.7, 0.6, 0.4), vec3(0, 1, 0), 0.10, 0.9) * 7.0;
    col += vec3(0.10, 0.65, 1.0) * strip(d, vec3(-1.0, 0.1, 0.3), vec3(0, 1, 0), 0.16, 1.2) * 3.6;
    col += vec3(1.0, 0.16, 0.55) * strip(d, vec3(0.2, -0.5, -1.0), vec3(1, 0, 0), 0.14, 1.4) * 3.4;
    col += vec3(1.0, 0.58, 0.12) * strip(d, vec3(1.0, -0.2, -0.5), vec3(0, 1, 1), 0.07, 1.0) * 5.0;
    col += vec3(0.8, 0.9, 1.0) * strip(d, vec3(-0.3, 1.0, -0.2), vec3(1, 0, 0), 0.30, 0.6) * 1.8;
    col += vec3(0.9, 0.95, 1.0) * strip(d, vec3(-0.5, -0.1, -1.0), vec3(0, 1, 0), 0.025, 1.5) * 4.0;
    return col;
}

float march(vec3 ro, vec3 rd, float side, int steps, float tmax) {
    float t = 0.0;
    for (int i = 0; i < steps; i++) {
        float d = map(ro + rd * t) * side;
        if (d < 0.0006) return t;
        t += max(d, 0.0015 * (side < 0.0 ? 1.0 : 0.3));
        if (t > tmax) break;
    }
    return -1.0;
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    float ax = 0.55 + 0.30 * t, ay = 0.4 + 0.42 * t;
    mat3 rx = mat3(1, 0, 0, 0, cos(ax), -sin(ax), 0, sin(ax), cos(ax));
    mat3 ry = mat3(cos(ay), 0, sin(ay), 0, 1, 0, -sin(ay), 0, cos(ay));
    gRot = rx * ry;

    float dist = mix(6.5, 5.5, smoothstep(0.0, 4.0, t));
    vec3 ro = vec3(0.0, 0.0, dist);
    vec3 rd = normalize(vec3(uv, -1.9));

    // backdrop: soft pools of light, far out of focus
    float r = length(uv);
    vec3 col = mix(vec3(0.020, 0.016, 0.045), vec3(0.001, 0.001, 0.004), sat(r * 1.25));
    for (int i = 0; i < 28; i++) {
        float fi = float(i);
        vec2 c = (hash22(vec2(fi, 17.0)) - 0.5) * vec2(1.9, 1.05);
        c.x += 0.03 * sin(t * 0.5 + fi);
        c.y += t * 0.012 * (0.5 + hash11(fi));
        float rad = 0.012 + 0.04 * hash11(fi + 3.0);
        float d = length(uv - c);
        vec3 tint = palette(hash11(fi + 8.0), vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.0, 0.33, 0.67));
        col += tint * (smoothstep(rad, rad * 0.85, d) * 0.020 + gauss((d - rad * 0.92) * 220.0) * 0.012);
    }

    // bounding sphere
    float b = dot(ro, rd), c = dot(ro, ro) - 1.85 * 1.85, h = b * b - c;
    if (h > 0.0) {
        float start = max(-b - sqrt(h), 0.0);
        float th = march(ro + rd * start, rd, 1.0, 140, 4.2);
        if (th >= 0.0) {
            vec3 p = ro + rd * (start + th);
            vec3 n = normalAt(p);
            float cosi = sat(dot(-rd, n));
            float fres = 0.045 + 0.955 * pow(1.0 - cosi, 5.0);
            vec3 refl = env(reflect(rd, n));

            vec3 inDir = refract(rd, n, 1.0 / 1.52);
            vec3 q = p - n * 0.004;
            vec3 trans = vec3(0.0);
            float path = 0.0;
            vec3 dir = inDir;
            for (int bounce = 0; bounce < 3; bounce++) {
                float ti = march(q, dir, -1.0, 80, 3.0);
                if (ti < 0.0) ti = 0.25;
                path += ti;
                vec3 pe = q + dir * ti;
                vec3 ne = -normalAt(pe);
                vec3 outG = refract(dir, ne, 1.52);
                float k = bounce == 2 ? 1.0 : 0.82;
                if (dot(outG, outG) > 0.5 || bounce == 2) {
                    vec3 outR = refract(dir, ne, 1.46), outB = refract(dir, ne, 1.60);
                    if (dot(outG, outG) < 0.5) outG = reflect(dir, ne);
                    if (dot(outR, outR) < 0.5) outR = outG;
                    if (dot(outB, outB) < 0.5) outB = outG;
                    // a second, narrower tap per band softens the rainbow fringes
                    trans = vec3(env(outR).r * 0.6 + env(normalize(mix(outR, outG, 0.5))).r * 0.4,
                                 env(outG).g,
                                 env(outB).b * 0.6 + env(normalize(mix(outB, outG, 0.5))).b * 0.4) * k;
                    break;
                }
                dir = reflect(dir, ne);
                q = pe + ne * 0.004;
            }
            vec3 absorb = exp(-path * vec3(0.30, 0.14, 0.07));
            vec3 irid = palette(cosi * 1.4 + 0.1 * t, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.0, 0.33, 0.67));
            vec3 g = mix(trans * absorb * 1.25, refl, fres) + irid * pow(1.0 - cosi, 2.0) * 0.20;
            g += vec3(0.02, 0.05, 0.09) * (1.0 + 2.0 * uKick) * (1.0 - cosi);
            col = mix(col, g, uSolid);
        }
    }
    fragColor = vec4(col, 1.0);
}
