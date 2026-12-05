#version 460
// Line VIII: warp-speed stars as screen-space streak quads (6 vertices each).
uniform vec2  uRes;
uniform vec2  uJitter;
uniform float uTravel;    // distance flown
uniform float uStretch;   // streak length in world units
uniform float uFocal;
uniform float uT;

out vec3 vCol;
out vec2 vQ;

float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }

vec2 project(vec3 p) { return uFocal * p.xy / p.z * uRes.y; }   // pixels from centre

void main() {
    int id = gl_VertexID / 6, vi = gl_VertexID % 6;
    float fi = float(id);
    float h1 = hash11(fi * 0.713 + 1.0), h2 = hash11(fi * 1.377 + 5.0);
    float h3 = hash11(fi * 2.119 + 9.0), h4 = hash11(fi * 3.011 + 2.0);
    float ang = h1 * 6.2831853 + uT * 0.07;
    float rad = 0.7 + pow(h2, 0.8) * 22.0;
    float z = mod(h3 * 90.0 - uTravel, 90.0) + 0.35;
    vec3 p0 = vec3(cos(ang) * rad, sin(ang) * rad, z);
    vec3 p1 = p0 + vec3(0.0, 0.0, uStretch * (0.4 + h4));
    vec2 a = project(p0), b = project(p1);
    vec2 d = a - b;
    float len = length(d);
    vec2 dir = len > 1e-3 ? d / len : vec2(1.0, 0.0);
    vec2 n = vec2(-dir.y, dir.x);
    float w = clamp(0.020 * uRes.y * uFocal / z * (0.4 + h4), 1.2, uRes.y * 0.004);
    vec2 corners[6] = vec2[](vec2(0, -1), vec2(1, -1), vec2(1, 1), vec2(0, -1), vec2(1, 1), vec2(0, 1));
    vec2 c = corners[vi];
    vec2 px = mix(b - dir * w, a + dir * w, c.x) + n * c.y * w - uJitter;
    gl_Position = vec4(px * 2.0 / uRes, 0.0, 1.0);
    vec3 tint = mix(vec3(0.45, 0.65, 1.0), vec3(1.0, 0.82, 0.6), step(0.72, h1));
    tint = mix(tint, vec3(1.0, 0.4, 0.8), step(0.95, h2));
    float fade = smoothstep(90.0, 55.0, z) * smoothstep(0.35, 2.0, z);
    float brightness = (0.35 + 4.0 * pow(h4, 8.0)) * fade * min(1.0, 40.0 / (len / uRes.y * 400.0 + 8.0));
    vCol = tint * brightness;
    vQ = vec2(c.x, c.y);
}
