#version 460
#include "common.glsl"
// Lines I-II: a blinking cursor, the size of a tower, on a black mirror sea.
// Also reused for the "five beats" scene (uMode = 1): five cursors rise.

uniform float uAges[10];   // seconds since each of the last DUMs
uniform int   uMode;
uniform float uRise[6];    // mode 1: rise amount of each pillar
uniform float uSlam;       // mode 1: seconds since the sixth landed (negative while falling)
uniform float uFreeze;     // mode 1: time value used for water (freezes in the silence)

const vec3 CURSOR_COL = vec3(1.0, 0.90, 0.78);

float gOn;   // cursor brightness

int nLights() { return uMode == 0 ? 1 : 6; }

void pillar(int i, out vec3 c, out vec3 b, out float on) {
    if (uMode == 0) {
        c = vec3(0.0, 0.98, 0.0);
        b = vec3(0.17, 0.74, 0.035);
        on = gOn;
        return;
    }
    float x = (float(i) - 2.5) * 1.05;
    float r = uRise[i];
    b = vec3(0.17, 0.74, 0.035);
    c = vec3(x, -0.80 + 1.78 * r, 0.0);
    on = r > 0.001 ? (0.55 + 0.9 * exp(-max(0.0, (1.0 - r)) * 8.0) * 0.4) : 0.0;
    if (i == 5) {
        // slams down from above
        float s = uSlam;
        float fall = clamp(-s / 0.22, 0.0, 1.0);
        c = vec3(x, s < -0.22 ? 20.0 : 0.98 + 6.0 * fall * fall, 0.0);
        on = s < -0.22 ? 0.0 : 1.5 + 14.0 * exp(-max(s, 0.0) * 6.0) * step(0.0, s);
    }
}

// Closed-form in-scattering of a point light along a ray segment.
float scatter(vec3 ro, vec3 rd, vec3 c, float tmax) {
    vec3 q = ro - c;
    float b = dot(rd, q);
    float h = sqrt(max(dot(q, q) - b * b, 1e-4));
    return (atan((tmax + b) / h) - atan(b / h)) / h;
}

float boxHit(vec3 ro, vec3 rd, vec3 c, vec3 b) {
    vec3 m = 1.0 / rd, n = m * (ro - c), k = abs(m) * b;
    vec3 t1 = -n - k, t2 = -n + k;
    float tn = max(max(t1.x, t1.y), t1.z), tf = min(min(t2.x, t2.y), t2.z);
    if (tn > tf || tf < 0.0) return -1.0;
    return max(tn, 0.0);
}

// Light from every cursor along a ray: solid hit plus haze.
vec3 cursors(vec3 ro, vec3 rd, float tmax, float soft, float haze) {
    vec3 col = vec3(0.0);
    for (int i = 0; i < nLights(); i++) {
        vec3 c, b; float on;
        pillar(i, c, b, on);
        if (on <= 0.0) continue;
        float t = boxHit(ro, rd, c, b + soft);
        float ymin = ro.y + rd.y * max(t, 0.0);
        if (t >= 0.0 && t < tmax && ymin > 0.0) {
            vec3 p = ro + rd * t - c;
            float edge = smoothstep(0.0, 0.05, min(b.x + soft - abs(p.x), b.y + soft - abs(p.y)));
            float core = 0.55 + 0.9 * fbm(vec3(p.xy * vec2(5.0, 2.2) - vec2(0.0, uG * 0.9), uG * 0.2), 4);
            float lines = 0.88 + 0.12 * sin(p.y * 140.0 + uG * 6.0);
            col += CURSOR_COL * on * (uMode == 0 ? 2.1 : 1.15) * core * lines * mix(0.45, 1.0, edge);
        }
        float g = 0.0;
        for (int k = 0; k < 5; k++) {
            vec3 lp = c + vec3(0.0, (float(k) / 4.0 - 0.5) * 2.0 * b.y, 0.0);
            if (lp.y > -0.05) g += scatter(ro, rd, lp, min(tmax, 60.0));
        }
        col += CURSOR_COL * on * g * haze / 5.0;
    }
    return col;
}

vec3 sky(vec3 rd, float reveal) {
    float y = max(rd.y, 0.0);
    vec3 col = mix(vec3(0.0105, 0.016, 0.030), vec3(0.0008, 0.0012, 0.004), pow(y, 0.35)) * reveal;
    vec3 q = rd * 2.4 + vec3(0.0, 0.0, uG * 0.012);
    float w = fbm(q * 1.3 + 4.0, 4);
    float n = fbm(q * 2.0 + w * 2.2, 6);
    float band = gauss((rd.y - 0.17 - 0.16 * rd.x) * 4.2);
    vec3 neb = mix(vec3(0.05, 0.09, 0.24), vec3(0.28, 0.09, 0.24), sat(w * 2.0 - 0.6));
    col += neb * pow(sat(n * 1.7 - 0.55), 2.0) * (0.25 + 1.2 * band) * reveal * 0.9;
    col += starField(rd, 0.055, 1.2) * reveal * smoothstep(0.0, 0.06, rd.y);
    return col;
}

float waveHeight(vec2 p, float t, float dist) {
    float h = 0.0;
    float fade = 1.0 / (1.0 + dist * 0.12);
    h += 0.012 * sin(dot(p, vec2(0.9, 2.1)) * 1.6 + t * 1.1);
    h += 0.009 * sin(dot(p, vec2(-1.7, 1.1)) * 2.3 + t * 1.5);
    h += 0.020 * (vnoise(vec3(p * 1.7, t * 0.35)) - 0.5);
    h += 0.008 * (vnoise(vec3(p * 5.1, t * 0.7)) - 0.5) * fade;
    // one expanding ring for each heartbeat
    float r = length(p);
    for (int i = 0; i < 10; i++) {
        float a = uAges[i];
        if (a > 7.0) continue;
        float d = r - 0.25 - a * 2.1;
        h += 0.026 * exp(-a * 0.55) * exp(-d * d * 7.0) * sin(d * 17.0) / (1.0 + r * 0.14);
    }
    if (uMode == 1 && uSlam >= 0.0) {
        float d = length(p - vec2(2.625, 0.0)) - uSlam * 9.0;
        h += 0.22 * exp(-uSlam * 1.5) * exp(-d * d * 2.0) * sin(d * 9.0);
    }
    return h * fade;
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    vec3 ro, ta;
    float focal = 1.7, roll = 0.0, reveal;

    if (uMode == 0) {
        // blink: dark, then the heartbeat switches the cursor on
        float born = smoothstep(0.55, 0.75, t);
        float blink = t < 4.0 ? mix(0.10, 1.0, max(sat(uKick * 1.4), uDa * 0.5)) : 0.82 + 0.45 * uKick + 0.25 * uVoice;
        gOn = born * blink;
        reveal = smoothstep(3.2, 7.5, t);
        // a small cursor in the dark; then it is a tower; then we rise above it
        float near = smoothstep(3.3, 8.3, t), rise = smoothstep(7.8, 11.4, t);
        float dist = mix(12.5, 11.4, smoothstep(0.0, 4.0, t));
        dist = mix(dist, 5.6, near);
        dist = mix(dist, 9.6, rise);
        float ang = 0.62 * smoothstep(3.0, 12.0, t) - 0.14;
        float hgt = mix(mix(0.98, 0.42, near), 2.7, rise);
        ro = vec3(sin(ang) * dist, hgt, cos(ang) * dist);
        ta = vec3(0.0, mix(mix(0.98, 1.08, near), 0.72, rise), 0.0);
        // final rush into the light: portal to the next line
        float rush = smoothstep(11.25, 12.0, t);
        rush = rush * rush * rush;
        ro = mix(ro, vec3(0.0, 0.98, 0.12), rush);
        focal = mix(1.9, 1.6, near);
    } else {
        gOn = 1.0;
        reveal = 0.55;
        float a = smoothstep(0.0, 3.6, t);
        ro = vec3(mix(-1.6, 0.0, a), mix(0.45, 0.80, a), mix(5.4, 7.6, a));
        ta = vec3(mix(-0.9, 0.0, a), 0.66, 0.0);
        focal = 1.55;
        if (uSlam >= 0.0) {
            float sh = exp(-uSlam * 5.0);
            ro.xy += (vec2(vnoise(vec3(uG * 40.0, 1.0, 0.0)), vnoise(vec3(0.0, uG * 40.0, 3.0))) - 0.5) * 0.35 * sh;
        }
    }

    mat3 cam = lookAt(ro, ta, roll);
    vec3 rd = cam * normalize(vec3(uv, focal));
    float haze = (0.020 + 0.012 * uKick) * (uMode == 0 ? 1.0 : 0.16);
    vec3 col;

    if (rd.y < -1e-4) {
        float tw = -ro.y / rd.y;
        vec3 p = ro + rd * tw;
        float wt = uMode == 1 ? uFreeze : uG;
        float e = 0.012 + tw * 0.0015;
        float h0 = waveHeight(p.xz, wt, tw);
        vec3 n = normalize(vec3(h0 - waveHeight(p.xz + vec2(e, 0), wt, tw), e,
                                h0 - waveHeight(p.xz + vec2(0, e), wt, tw)));
        vec3 rr = reflect(rd, n);
        rr.y = abs(rr.y) + 1e-3;
        float fres = 0.03 + 0.97 * pow(1.0 - sat(dot(-rd, n)), 4.0);
        vec3 refl = sky(rr, reveal) + cursors(p + vec3(0, 0.002, 0), rr, 80.0, 0.012, haze * 1.5);
        float wr = uMode == 0 ? smoothstep(2.6, 5.5, t) : 1.0;
        col = refl * fres * (uMode == 0 ? 0.95 : 0.55) * wr;
        // direct light spilled on the surface
        float spill = 0.0;
        for (int i = 0; i < nLights(); i++) {
            vec3 c, b; float on; pillar(i, c, b, on);
            if (c.y > 5.0) continue;
            vec3 L = c - p; float d2 = dot(L, L);
            spill += on * max(dot(n, normalize(L)), 0.0) / (1.0 + d2 * d2 * 0.6);
        }
        col += CURSOR_COL * spill * 0.012 * wr;
        float fog = 1.0 - exp(-tw * 0.025);
        col = mix(col, sky(vec3(rd.x, 0.002, rd.z), reveal), fog);
        col += cursors(ro, rd, tw, 0.0, haze) ;
    } else {
        col = sky(rd, reveal) + cursors(ro, rd, 80.0, 0.0, haze);
    }

    // horizon mist
    col += vec3(0.05, 0.07, 0.13) * exp(-abs(rd.y) * 38.0) * reveal * 0.5;

    // mode 1: the empty sixth place, drawn as a dashed ghost
    if (uMode == 1 && uSlam < 0.0) {
        vec3 c = vec3(2.625, 0.98, 0.0), b = vec3(0.17, 0.74, 0.035);
        float tp = -ro.z / rd.z;
        if (tp > 0.0) {
            vec3 q = ro + rd * tp - c;
            vec2 d = abs(q.xy) - b.xy;
            float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
            float line = smoothstep(0.012, 0.004, abs(sd));
            float along = abs(d.x) < abs(d.y) ? q.y : q.x;
            float dash = step(0.45, fract(along * 7.0 - uG * 0.8));
            float flick = 0.45 + 0.55 * uKick + 0.35 * step(0.8, hash11(floor(uG * 18.0)));
            col += vec3(0.55, 0.75, 1.0) * line * dash * flick * 1.4;
        }
    }
    fragColor = vec4(col, 1.0);
}
