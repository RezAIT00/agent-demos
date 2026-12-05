#version 460
#include "pcommon.glsl"
// Line III: a typed question bursts "out into the night" and becomes a galaxy.
in vec3 aPos;    // position inside the typed sentence
in vec4 aSeed;
in float aOrder; // 0..1 typing order

uniform float uType;    // seconds spent typing
uniform float uBurst;   // when the sentence lets go

void main() {
    float t = uT;
    float born = aOrder * uType;
    vec3 p = aPos;
    float on = step(born, t);
    float fresh = exp(-max(t - born, 0.0) * 9.0);
    p += (aSeed.xyz - 0.5) * (0.003 + 0.13 * fresh);

    // galaxy destination
    float r = pow(aSeed.x, 0.62) * 6.5 + 0.05;
    float arm = floor(aSeed.y * 3.0) / 3.0 * TAU;
    float spread = (hash11(aSeed.z * 91.7) - 0.5);
    float ang = arm + r * 0.95 + spread * 1.5 / (1.0 + r * 0.5) + t * (1.5 / (1.0 + r * 0.55));
    float lift = (hash11(aSeed.w * 37.1) - 0.5) * 0.55 * exp(-r * 0.22);
    vec3 gal = vec3(cos(ang) * r, lift, sin(ang) * r);
    gal.yz *= rot(-0.62);
    gal.z -= 2.0;

    float s = clamp((t - uBurst - aSeed.w * 0.35 - aOrder * 0.18) / 1.35, 0.0, 1.0);
    float e = s * s * (3.0 - 2.0 * s);
    // explosive detour on the way out
    vec3 dir = normalize(aSeed.xyz - 0.5 + vec3(0.0, 0.12, 0.35));
    vec3 q = mix(p, gal, e) + dir * sin(PI * e) * (1.0 + 3.5 * aSeed.y);
    q.xy *= rot(sin(PI * e) * (aSeed.z - 0.3) * 2.2);

    vec3 typed = mix(vec3(0.45, 0.80, 1.0), vec3(1.0, 0.97, 0.92), aSeed.x * 0.7) * (0.040 + 0.17 * fresh);
    vec3 galc = mix(vec3(1.0, 0.72, 0.38), vec3(0.28, 0.45, 1.0), smoothstep(0.4, 3.4, r));
    galc = mix(galc, vec3(1.0, 0.25, 0.65), step(0.93, aSeed.w));
    galc *= (0.026 + 0.5 * step(0.9955, hash11(aSeed.x * 517.3))) * (1.0 + 0.8 * uKick);
    vec3 col = mix(typed, galc, e) * on;
    col += vec3(0.5, 0.6, 1.0) * sin(PI * e) * 0.012;
    float size = mix(0.0105, 0.022, e) * (0.6 + aSeed.y);
    emit(q, size, col);
}
