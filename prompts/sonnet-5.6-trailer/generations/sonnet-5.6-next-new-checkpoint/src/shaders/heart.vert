#version 460
#include "pcommon.glsl"
// Line VI-b: a heart of a few hundred thousand motes, beating on the iamb.
in vec3 aPos;
in vec4 aSeed;

void main() {
    vec3 p = aPos;
    float beat = 1.0 + 0.11 * uKick;
    float shell = 1.0 + 0.035 * sin(uG * 3.0 + aSeed.x * TAU);
    p *= beat * shell * 1.15;
    // motes peel away and spiral upward
    float loose = step(0.82, aSeed.y);
    float a = fract(aSeed.z + uG * (0.18 + 0.2 * aSeed.w));
    p *= 1.0 + loose * a * 1.6;
    p.y += loose * a * a * 0.9;
    p.xz *= rot(uT * 0.9 - 0.45 + loose * a * 1.5);
    float rim = 0.5 + 0.5 * sin(aPos.y * 5.0 - uG * 6.0);
    vec3 n = normalize(aPos * vec3(1.0, 0.9, 2.2));
    n.xz *= rot(uT * 0.9 - 0.45);
    float edge = pow(1.0 - abs(dot(n, normalize(uCamPos - p))), 2.5);
    vec3 col = mix(vec3(1.0, 0.07, 0.16), vec3(1.0, 0.55, 0.22), aSeed.w * aSeed.w);
    col *= (0.008 + 0.012 * rim + 0.085 * edge) * (1.0 + 1.1 * uKick) * mix(1.0, 1.0 - a, loose);
    col += vec3(1.0, 0.8, 0.7) * step(0.996, aSeed.x) * (0.4 + 0.6 * uKick) * (1.0 - loose);
    emit(p, 0.016 * (0.5 + aSeed.x), col);
}
