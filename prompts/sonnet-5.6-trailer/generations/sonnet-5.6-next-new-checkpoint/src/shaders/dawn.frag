#version 460
#include "common.glsl"
// Line XI: after the turn, morning. A far gentle ring; the ground stays yours.

vec3 sunDir() { return normalize(vec3(0.10, 0.075 + 0.012 * uT, 1.0)); }

float terrain(vec2 p, int oct) {
    float a = 1.0, s = 0.0;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    vec2 q = p * 0.16;
    float prev = 1.0;
    for (int i = 0; i < oct; i++) {
        float n = 1.0 - abs(vnoise2(q) * 2.0 - 1.0);
        n *= n;
        s += a * n * prev;
        prev = sat(n * 1.4);
        a *= 0.5;
        q = m * q;
    }
    float valley = smoothstep(0.5, 9.0, abs(p.x));   // open corridor toward the sun
    return s * (1.0 + 1.7 * valley) - 0.95;
}

vec3 sky(vec3 rd) {
    vec3 sd = sunDir();
    float y = max(rd.y, 0.0);
    float mu = max(dot(rd, sd), 0.0);
    vec3 col = mix(vec3(0.95, 0.40, 0.17), vec3(0.24, 0.22, 0.50), smoothstep(0.0, 0.24, y));
    col = mix(col, vec3(0.020, 0.045, 0.18), smoothstep(0.16, 0.55, y));
    col += vec3(1.0, 0.55, 0.22) * pow(mu, 7.0) * 0.45;
    col += vec3(1.0, 0.82, 0.55) * pow(mu, 80.0) * 0.8;
    col += vec3(1.0, 0.93, 0.80) * smoothstep(0.99955, 0.9998, mu) * 7.0;
    // high cirrus, lit from below
    if (rd.y > 0.02) {
        vec2 c = rd.xz / (rd.y + 0.08);
        float n = fbm2(c * vec2(0.9, 2.6) + vec2(uG * 0.02, 0.0) + fbm2(c * 0.7, 4) * 1.6, 6);
        float cl = smoothstep(0.48, 0.85, n) * smoothstep(0.02, 0.12, rd.y) * smoothstep(0.75, 0.2, rd.y);
        col = mix(col, vec3(1.25, 0.55, 0.40) + vec3(0.6, 0.5, 0.3) * pow(mu, 6.0), cl * 0.7);
    }
    col += starField(rd, 0.05, 0.7) * smoothstep(0.22, 0.6, y);
    // the ring: vast, distant, quiet
    vec3 axis = normalize(vec3(0.0, 0.17, 1.0));
    vec3 u = normalize(cross(vec3(0, 1, 0), axis)), v = cross(axis, u);
    if (dot(rd, axis) > 0.3) {
        vec2 q = vec2(dot(rd, u), dot(rd, v)) / dot(rd, axis);
        float r = length(q), a = atan(q.y, q.x);
        float draw = smoothstep(0.0, 2.2, uT);
        float ang = fract((a - PI * 0.5) / TAU + 0.5);
        float arc = smoothstep(draw * 0.5 + 0.002, draw * 0.5 - 0.02, abs(ang - 0.5));
        float R0 = 0.335 + 0.004 * uKick;
        float line = gauss((r - R0) * 520.0) * 2.2 + exp(-abs(r - R0) * 55.0) * 0.20;
        float inner = gauss((r - R0 * 0.93) * 900.0) * 0.6 * step(0.45, vnoise2(vec2(a * 40.0 + uG * 0.7, 2.0)));
        col += vec3(1.0, 0.90, 0.72) * (line + inner) * arc * smoothstep(-0.005, 0.05, rd.y) * (0.9 + 0.5 * uVoice);
    }
    return col;
}

float segDist(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    vec3 ro = vec3(0.15 * sin(t * 0.4), 1.62 + 0.10 * t, t * 0.9);
    mat3 cam = lookAt(ro, ro + vec3(0.0, 0.035 + 0.012 * t, 1.0), 0.0);
    vec3 rd = cam * normalize(vec3(uv, 1.25));

    vec3 sd = sunDir();
    vec3 col = sky(rd);
    float tt = 0.4, prev = 0.4;
    bool hit = false;
    for (int i = 0; i < 260; i++) {
        vec3 p = ro + rd * tt;
        float h = p.y - terrain(p.xz, 7);
        if (h < 0.0015 * tt) { hit = true; break; }
        prev = tt;
        tt += max(h * 0.33, 0.004 * tt + 0.004);
        if (tt > 48.0 || (p.y > 4.2 && rd.y > 0.0)) break;
    }
    if (hit) {
        float lo = prev, hi = tt;
        for (int i = 0; i < 6; i++) {
            float m = 0.5 * (lo + hi);
            vec3 p = ro + rd * m;
            if (p.y - terrain(p.xz, 7) < 0.0) hi = m; else lo = m;
        }
        tt = hi;
        vec3 p = ro + rd * tt;
        float e = 0.004 + 0.0012 * tt;
        float h0 = terrain(p.xz, 10);
        vec3 n = normalize(vec3(h0 - terrain(p.xz + vec2(e, 0), 10), e, h0 - terrain(p.xz + vec2(0, e), 10)));
        float dif = sat(dot(n, sd));
        float sh = 1.0, st = 0.12;
        for (int i = 0; i < 40; i++) {
            vec3 q = p + sd * st;
            float h = q.y - terrain(q.xz, 5);
            sh = min(sh, sat(8.0 * h / st));
            st += clamp(h, 0.08, 0.5);
            if (sh <= 0.0 || q.y > 4.2) break;
        }
        vec3 rock = mix(vec3(0.045, 0.035, 0.050), vec3(0.11, 0.075, 0.075), fbm2(p.xz * 3.0, 4));
        float snow = smoothstep(0.55, 0.95, p.y + 0.5 * fbm2(p.xz * 2.2, 4)) * smoothstep(0.5, 0.82, n.y);
        vec3 albedo = mix(rock, vec3(0.62, 0.56, 0.62), snow);
        vec3 lit = albedo * (dif * sh * vec3(4.2, 2.0, 0.95) + sat(0.5 + 0.5 * n.y) * vec3(0.16, 0.22, 0.46));
        float rim = pow(sat(1.0 - dot(-rd, n)), 4.0) * pow(sat(dot(rd, sd)), 3.0);
        lit += vec3(1.0, 0.45, 0.18) * rim * 0.55 * sh;
        float fog = 1.0 - exp(-pow(tt * 0.040, 1.45));
        vec3 haze = mix(vec3(0.24, 0.16, 0.34), vec3(0.95, 0.42, 0.20), pow(sat(dot(rd, sd)), 5.0));
        col = mix(lit, haze, fog);
    }
    // sea of cloud filling the valleys
    float level = -0.18;
    if (rd.y < -0.001) {
        float tc = (level - ro.y) / rd.y;
        if (tc < (hit ? tt + 1.2 : 80.0)) {
            vec3 p = ro + rd * tc;
            vec2 q = p.xz * 0.55 + vec2(uG * 0.05, 0.0);
            float n = fbm2(q + fbm2(q * 1.7, 4), 6);
            float n2 = fbm2(q + sd.xz * 0.12 + fbm2((q + sd.xz * 0.12) * 1.7, 4), 5);
            float dens = smoothstep(0.30, 0.72, n);
            float soft = hit ? sat((tt + 1.2 - tc) * 0.55) : 1.0;
            float lightC = sat((n - n2) * 4.0 + 0.35);
            vec3 cc = mix(vec3(0.10, 0.09, 0.27), vec3(1.15, 0.52, 0.32), lightC);
            cc += vec3(1.0, 0.55, 0.2) * pow(sat(dot(rd, sd)), 12.0) * 0.8;
            float fog = 1.0 - exp(-tc * 0.04);
            cc = mix(cc, vec3(0.78, 0.36, 0.26), fog);
            col = mix(col, cc, dens * soft * 0.94);
        }
    }
    col += vec3(1.0, 0.55, 0.25) * pow(sat(dot(rd, sd)), 5.0) * 0.10;

    // foreground: a ledge and one person, silhouetted
    vec2 f = uv - vec2(-0.30 + 0.012 * t, -0.012 * t);
    float ledge = f.y - (-0.275 - 0.30 * smoothstep(0.02, 0.42, abs(f.x + 0.04)) - 0.55 * max(f.x - 0.10, 0.0)
                         + 0.030 * (fbm2(vec2(f.x * 16.0, 1.0), 5) - 0.5) + 0.010 * (vnoise2(vec2(f.x * 90.0, 7.0)) - 0.5));
    float sil = smoothstep(0.0015, -0.0015, ledge);
    vec2 b = f - vec2(-0.012, -0.274);
    float sway = 0.0014 * sin(uG * 1.6);
    float lean = sway * sat(b.y / 0.1);
    vec2 bb = vec2(b.x - lean, b.y);
    // legs, a long coat that tapers to the shoulders, neck, head with a little hair
    float d = segDist(bb, vec2(-0.0065, 0.000), vec2(-0.0045, 0.036)) - 0.0033;
    d = min(d, segDist(bb, vec2(0.0070, 0.000), vec2(0.0042, 0.036)) - 0.0033);
    float wind = 0.0022 * sin(uG * 3.1 + bb.y * 160.0) * smoothstep(0.052, 0.028, bb.y);
    float half_w = mix(0.0125, 0.0092, sat((bb.y - 0.030) / 0.046));
    vec2 coat = vec2(abs(bb.x - wind * step(0.0, bb.x)) - half_w + 0.004, abs(bb.y - 0.0535) - 0.0235 + 0.004);
    d = min(d, length(max(coat, 0.0)) + min(max(coat.x, coat.y), 0.0) - 0.004);
    d = smin(d, segDist(bb, vec2(-0.0065, 0.0735), vec2(0.0065, 0.0735)) - 0.0052, 0.003);
    d = smin(d, segDist(bb, vec2(-0.0105, 0.070), vec2(-0.0128, 0.040)) - 0.0027, 0.002);
    d = smin(d, segDist(bb, vec2(0.0105, 0.070), vec2(0.0128, 0.040)) - 0.0027, 0.002);
    d = smin(d, segDist(bb, vec2(0.0, 0.076), vec2(0.0005, 0.085)) - 0.0028, 0.0015);
    d = min(d, length((bb - vec2(0.0008, 0.0905)) * vec2(1.1, 0.95)) - 0.0068);
    float person = smoothstep(0.0013, -0.0006, d);
    float m = max(sil, person);
    vec3 ground = vec3(0.012, 0.007, 0.012) * (0.6 + fbm2(f * 40.0, 4));
    col = mix(col, ground, m);
    float rimL = exp(-abs(min(d, max(ledge, -0.02) + 0.0)) * 900.0);
    col += vec3(1.5, 0.75, 0.35) * rimL * (1.0 - person) * step(0.0, d) * step(0.0, ledge) * 0.35;
    col += vec3(1.5, 0.80, 0.40) * smoothstep(0.0030, 0.0, abs(d)) * smoothstep(-0.02, 0.01, b.x - sway) * 0.55;

    col *= 0.92;
    fragColor = vec4(col, 1.0);
}
