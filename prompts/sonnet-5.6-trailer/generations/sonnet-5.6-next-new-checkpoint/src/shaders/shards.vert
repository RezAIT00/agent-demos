#version 460
// The sixth beat breaks the previous picture into flying glass.
in vec2 aUv;
in vec2 aCentre;
in vec3 aBary;
in float aSeed;

uniform float uAge;
uniform float uAspect;

out vec2 vUv;
out vec3 vBary;
out float vShade;
out float vFade;

float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }

mat3 axisRot(vec3 a, float t) {
    float c = cos(t), s = sin(t), k = 1.0 - c;
    return mat3(a.x*a.x*k + c, a.x*a.y*k + a.z*s, a.x*a.z*k - a.y*s,
                a.y*a.x*k - a.z*s, a.y*a.y*k + c, a.y*a.z*k + a.x*s,
                a.z*a.x*k + a.y*s, a.z*a.y*k - a.x*s, a.z*a.z*k + c);
}

void main() {
    vec3 centre = vec3((aCentre - 0.5) * vec2(uAspect, 1.0), 0.0);
    vec3 p = vec3((aUv - 0.5) * vec2(uAspect, 1.0), 0.0);
    float h = hash11(aSeed), h2 = hash11(aSeed + 3.1), h3 = hash11(aSeed + 7.7);
    float r = length(centre.xy - vec2(0.55, 0.0));
    float t = max(uAge - r * 0.10, 0.0);
    vec3 axis = normalize(vec3(h - 0.5, h2 - 0.5, h3 - 0.5) + 1e-3);
    mat3 m = axisRot(axis, t * (2.0 + 7.0 * h2));
    vec3 vel = vec3(normalize(centre.xy - vec2(0.55, 0.0) + 1e-4) * (0.35 + 0.9 * h), 0.0);
    vel.z = 0.25 + 2.2 * h3 * h3;           // toward the viewer
    vec3 q = centre + m * (p - centre) + vel * t * (1.0 + t);
    float D = 1.6;
    float w = D - q.z;
    if (w < 0.08) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    gl_Position = vec4(q.x * D * 2.0 / uAspect, q.y * D * 2.0, 0.0, w);
    vUv = aUv;
    vBary = aBary;
    vec3 n = m * vec3(0.0, 0.0, 1.0);
    vShade = pow(abs(dot(n, normalize(vec3(0.5, 0.6, 0.6)))), 18.0);
    vFade = smoothstep(1.45, 0.55, t) * smoothstep(0.08, 0.35, w);
}
