#version 460
#include "pcommon.glsl"
// Loose letters flying past the camera after the question breaks apart.
in vec4 aSeed;
in float aGlyph;

flat out float vGlyph;
flat out float vSpin;

uniform float uBurst;

void main() {
    float s = uT - uBurst - aSeed.w * 0.9;
    float rad = 0.8 + aSeed.x * 6.0;
    float ang = aSeed.y * TAU + s * (0.5 - aSeed.z) * 1.2;
    float z = mix(-9.0, 7.5, fract(aSeed.z + max(s, 0.0) * (0.16 + 0.2 * aSeed.x)));
    vec3 p = vec3(cos(ang) * rad, sin(ang) * rad * 0.62, z);
    float on = smoothstep(0.0, 0.5, s) * smoothstep(7.5, 5.0, z) * smoothstep(-9.0, -6.0, z);
    vec3 col = mix(vec3(0.35, 0.75, 1.0), vec3(1.0, 0.55, 0.8), step(0.7, aSeed.x)) * on * 0.8;
    emit(p, 0.11 + 0.11 * aSeed.y, col);
    vGlyph = aGlyph;
    vSpin = (aSeed.w - 0.5) * 1.4 + (aSeed.z - 0.5) * s;
}
