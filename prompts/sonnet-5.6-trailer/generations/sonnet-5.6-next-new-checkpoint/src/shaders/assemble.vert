#version 460
#include "pcommon.glsl"
// Motes that gather into a shape: the glass knot (line XII) and the title.
in vec3 aPos;
in vec4 aSeed;

uniform int   uMode;     // 0: swarm -> knot, 1: supernova -> title
uniform float uGather;   // seconds the gathering takes
uniform float uDelay;    // seconds before gathering starts
uniform float uFade;     // global multiplier
uniform mat3  uObjRot;   // orientation of the solid the motes are gathering into

void main() {
    float t = uT;
    float s = clamp((t - uDelay - aSeed.w * uGather * 0.45) / (uGather * 0.55), 0.0, 1.0);
    float e = 1.0 - pow(1.0 - s, 3.0);
    vec3 dir = normalize(aSeed.xyz - 0.5);
    vec3 p, col;
    float size;
    if (uMode == 0) {
        float r = 2.0 + 5.0 * hash11(aSeed.x * 77.0);
        vec3 start = dir * r;
        start.xz *= rot(t * (1.0 + aSeed.y) + r * 0.4);
        vec3 end = uObjRot * aPos;
        p = mix(start, end, e);
        p += dir * (1.0 - e) * e * 1.4;
        col = mix(vec3(0.15, 0.55, 1.0), vec3(1.0, 0.45, 0.85), aSeed.y) * 0.035;
        col = mix(col, vec3(0.9, 0.97, 1.0) * 0.05, e);
        size = 0.016;
    } else {
        // blast: fast outward then drag, followed by the pull into letterforms
        float speed = 2.0 + 16.0 * pow(hash11(aSeed.z * 53.0), 2.0);
        vec3 blast = dir * speed * (1.0 - exp(-t * 2.1)) * 0.9;
        blast.xz *= rot(t * 0.25 * (aSeed.y - 0.3));
        vec3 home = uObjRot * (aPos + (aSeed.xyz - 0.5) * 0.012);
        home.z += sin(uG * 1.7 + aPos.x * 2.0) * 0.012;
        float stray = step(0.86, aSeed.y);   // some never settle: they stay as stardust
        e *= 1.0 - stray;
        p = mix(blast, home, e);
        p += vec3(sin(aSeed.x * 40.0 + t * 2.0), cos(aSeed.z * 31.0 + t * 1.7), sin(aSeed.y * 23.0 + t)) * 0.9 * e * (1.0 - e);
        vec3 hot = mix(vec3(1.0, 0.62, 0.25), vec3(0.35, 0.55, 1.0), smoothstep(0.2, 0.8, aSeed.x));
        float flash = exp(-t * 1.8);
        col = hot * (0.05 + 0.55 * flash);
        col = mix(col, mix(vec3(1.0, 0.8, 0.55), vec3(0.6, 0.75, 1.0), aSeed.x) * 0.018, e);
        col *= mix(1.0, 0.5, stray * smoothstep(1.0, 3.0, t));
        size = mix(0.030, 0.011, e) * (0.5 + aSeed.y);
    }
    emit(p, size, col * uFade * (1.0 + 0.5 * uKick));
}
