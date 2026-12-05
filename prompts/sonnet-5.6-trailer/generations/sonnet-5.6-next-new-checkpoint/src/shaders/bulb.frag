#version 460
#include "common.glsl"
// Line IV: something in the darkness answers back (an animated Mandelbulb).

float gPow, gPhase;

float de(vec3 p, out vec3 trap) {
    vec3 w = p;
    float m = dot(w, w), dz = 1.0;
    trap = vec3(1e3);
    for (int i = 0; i < 7; i++) {
        float r = sqrt(m);
        dz = gPow * pow(r, gPow - 1.0) * dz + 1.0;
        float b = gPow * acos(clamp(w.y / r, -1.0, 1.0)) + gPhase;
        float a = gPow * atan(w.x, w.z) - gPhase * 0.7;
        w = p + pow(r, gPow) * vec3(sin(b) * sin(a), cos(b), sin(b) * cos(a));
        m = dot(w, w);
        trap = min(trap, vec3(m, abs(w.y), abs(w.x)));
        if (m > 64.0) break;
    }
    return 0.25 * log(m) * sqrt(m) / dz;
}

vec3 normalAt(vec3 p, float e) {
    vec3 tr; const vec2 k = vec2(1, -1);
    return normalize(k.xyy * de(p + k.xyy * e, tr) + k.yyx * de(p + k.yyx * e, tr) +
                     k.yxy * de(p + k.yxy * e, tr) + k.xxx * de(p + k.xxx * e, tr));
}

float ambientOcc(vec3 p, vec3 n) {
    float o = 0.0, s = 1.0; vec3 tr;
    for (int i = 1; i <= 5; i++) {
        float h = 0.012 * float(i * i) * 0.6 + 0.004;
        o += (h - de(p + n * h, tr)) * s;
        s *= 0.72;
    }
    return sat(1.0 - 5.0 * o);
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    gPow = 7.0 + 1.6 * sin(t * 0.42 + 0.4) + 0.25 * uKick;
    gPhase = t * 0.34;

    float a = smoothstep(0.0, 4.4, t);
    float dist = mix(4.9, 2.95, a * (2.0 - a));
    float ang = 0.9 + t * 0.20;
    vec3 ro = vec3(sin(ang) * dist, mix(1.35, 0.55, a), cos(ang) * dist);
    vec3 ta = vec3(0.0, -0.06, 0.0);
    mat3 cam = lookAt(ro, ta, 0.08 * sin(t * 0.6));
    vec3 rd = cam * normalize(vec3(uv, 1.75));

    float wake = smoothstep(0.1, 1.6, t);
    float answer = uCue > 0.0 ? 1.0 : 0.0;
    float front = max(uCue, 0.0) * 1.25;           // pulse radius after "answered"

    float tt = 0.0, glow = 0.0, pulseGlow = 0.0;
    bool hit = false;
    vec3 trap;
    // start on the bounding sphere
    float bb = dot(ro, rd), cc = dot(ro, ro) - 1.55 * 1.55, disc = bb * bb - cc;
    if (disc > 0.0) {
        tt = max(-bb - sqrt(disc), 0.0);
        float tEnd = -bb + sqrt(disc);
        for (int i = 0; i < 190; i++) {
            vec3 p = ro + rd * tt;
            float d = de(p, trap);
            float eps = 0.00045 * tt * (2160.0 / uRes.y) * 0.8;
            if (d < max(eps, 0.0002)) { hit = true; break; }
            float g = exp(-d * 34.0) * clamp(d, 0.004, 0.06);
            glow += g;
            pulseGlow += g * gauss((length(p) - front) * 12.0) * answer;
            tt += d * 0.82;
            if (tt > tEnd) break;
        }
    }

    float r2 = length(uv);
    vec3 col = vec3(0.0004, 0.0010, 0.0028) + vec3(0.004, 0.014, 0.030) * exp(-r2 * 3.0) * wake;
    col += starField(rd, 0.025, 0.5) * wake;

    if (hit) {
        vec3 p = ro + rd * tt;
        de(p, trap);
        vec3 tr0 = trap;
        float e = max(0.0006, 0.0005 * tt * (2160.0 / uRes.y));
        vec3 n = normalAt(p, e);
        float ao = ambientOcc(p, n);
        // obsidian with a thin iridescent skin, one hard warm key, cold rim
        vec3 base = palette(sat(tr0.x * 0.75) + 0.05 * t, vec3(0.085, 0.060, 0.075), vec3(0.065, 0.045, 0.055),
                            vec3(1.0, 1.0, 1.0), vec3(0.00, 0.18, 0.35));
        vec3 L1 = normalize(vec3(0.8, 0.65, -0.35));
        vec3 L2 = normalize(-ro + vec3(0.0, 1.5, 0.0));
        float d1 = pow(sat(dot(n, L1)), 1.6);
        float fres = pow(1.0 - sat(dot(-rd, n)), 3.5);
        vec3 h = normalize(L1 - rd);
        float spec = pow(sat(dot(n, h)), 40.0);
        col = base * (d1 * vec3(2.6, 1.35, 0.70) + sat(0.5 + 0.5 * n.y) * vec3(0.10, 0.25, 0.55) * 0.8) * ao;
        col += spec * vec3(1.0, 0.70, 0.42) * 1.3 * ao * ao;
        col += fres * vec3(0.05, 0.45, 0.90) * ao * 0.85;
        col += pow(sat(dot(n, L2)), 2.0) * vec3(0.35, 0.02, 0.18) * 0.45 * ao;
        // living seams, brighter as the voice speaks
        float vein = pow(sat(1.0 - tr0.y * 9.0), 4.0);
        col += vein * vec3(1.0, 0.36, 0.06) * (0.9 + 5.0 * uVoice + 2.4 * uKick) * ao;
        float ring = gauss((length(p) - front) * 24.0) * answer * exp(-max(uCue, 0.0) * 0.8);
        col += ring * vec3(0.4, 0.85, 1.0) * (0.35 + vein * 5.0) * 1.2;
        col *= wake;
        col = mix(col, vec3(0.002, 0.006, 0.014), sat((tt - dist + 0.2) * 0.60));
    }
    col += glow * vec3(0.05, 0.30, 0.75) * 0.34 * wake * (1.0 + 1.6 * uVoice);
    col += pulseGlow * vec3(0.4, 0.8, 1.0) * 1.8 * exp(-max(uCue, 0.0) * 1.0);
    fragColor = vec4(col, 1.0);
}
