#version 460
#include "pcommon.glsl"
// Line VI-a: the 120-cell (600 vertices, 1200 edges) turning in four dimensions.
in vec4 aA;
in vec4 aB;
in vec2 aU;   // x: position along the edge, y: random

vec4 turn(vec4 p, float t) {
    p.xw *= rot(t * 0.55 + 0.3);
    p.yz *= rot(t * 0.31);
    p.zw *= rot(t * 0.42 + 0.9);
    p.xy *= rot(t * 0.17);
    return p;
}

void main() {
    vec4 p4 = normalize(mix(aA, aB, aU.x));          // lift onto the 3-sphere
    p4 = turn(p4, uT + 1.1 * uKick * 0.12);
    float k = 1.0 / (1.42 - p4.w);                    // stereographic-like
    vec3 p = p4.xyz * k * 2.0;
    float depth = smoothstep(-0.9, 0.9, p4.w);
    vec3 col = mix(vec3(0.05, 0.28, 0.75), vec3(1.0, 0.72, 0.30), depth);
    float pulse = pow(0.5 + 0.5 * sin(aU.x * TAU - uG * 9.0 + aU.y * TAU), 10.0);
    float node = 1.0 - smoothstep(0.0, 0.07, min(aU.x, 1.0 - aU.x));
    col *= 0.085 + 0.42 * pulse + 0.20 * node;
    col *= 1.0 + 0.9 * uKick;
    emit(p, 0.0095 * (0.5 + k * 0.7), col);
}
