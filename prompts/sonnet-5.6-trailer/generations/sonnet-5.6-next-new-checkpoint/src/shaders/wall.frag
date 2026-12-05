#version 460
#include "common.glsl"
// Line XIII: every world at once. A wall of living screens that curls into a
// bottomless well. The tiles are the earlier scenes, rendered live.

uniform sampler2D uAtlas;    // 4 x 4 slots of 16:9 tiles
uniform float uStart;        // tile that fills the frame at the start
uniform float uTiles;        // how many screens there are
uniform sampler2D uHero;     // full-resolution copy of the screen we start in

vec3 tile(vec2 cell, vec2 f, float lodPix) {
    float idx = mod(cell.x + cell.y * 5.0 + uStart, uTiles);
    if (abs(cell.x) < 0.5 && abs(cell.y) < 0.5) idx = uStart;
    vec2 base = vec2(mod(idx, 4.0), floor(idx / 4.0));
    vec2 g = clamp(f, 0.004, 0.996);
    vec2 tc = (base + g) / 4.0;
    vec3 c;
    if (idx > uTiles - 1.5)      // the last screen is the hero shot
        c = textureLod(uHero, f, max(0.0, log2(lodPix * 4.0))).rgb;
    else
        c = textureLod(uAtlas, tc, max(0.0, log2(lodPix))).rgb;
    // bezel glow
    vec2 d = min(f, 1.0 - f) * vec2(16.0, 9.0) / 9.0;
    float edge = min(d.x, d.y);
    float bezel = smoothstep(0.02, 0.45, uT);
    c *= mix(1.0, smoothstep(0.006, 0.020, edge), bezel);
    c += vec3(0.35, 0.75, 1.0) * gauss((edge - 0.012) * 190.0) * (0.25 + 1.2 * uKick) * bezel;
    return c;
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    float aspect = 16.0 / 9.0;

    // flat wall: pull back from one screen to a hundred, tilting as we go
    float pull = smoothstep(0.05, 1.9, t);
    float scale = exp(mix(0.0, log(7.5), pull * pull * (3.0 - 2.0 * pull)));
    float tiltX = 0.55 * smoothstep(0.5, 2.0, t), roll = 0.30 * smoothstep(0.8, 2.6, t);
    vec3 ro = vec3(0.0, 0.0, -1.6), rd = vec3(uv, 1.6);
    vec3 n = vec3(0.0, sin(tiltX), -cos(tiltX));
    vec3 ex = vec3(1.0, 0.0, 0.0), ey = vec3(0.0, cos(tiltX), sin(tiltX));
    float th = dot(-ro, n) / dot(rd, n);
    vec3 hp = ro + rd * th;
    vec2 w = vec2(dot(hp, ex), dot(hp, ey)) * rot(roll) * scale;
    vec2 tc = w / vec2(aspect, 1.0) + 0.5;
    float texPerPx = 540.0 * scale / uRes.y * max(th, 0.2) * 1.25;
    vec3 flatCol = tile(floor(tc), fract(tc), texPerPx);
    flatCol *= mix(1.0, exp(-length(w) / scale * 0.55), pull);

    // the well: screens wrapped around a tunnel, spiralling inward
    float s = max(t - 1.5, 0.0);
    float r = length(uv) + 1e-4, a = atan(uv.y, uv.x);
    float depth = 0.42 / r;
    float trav = s * 1.5 + s * s * s * 0.55;
    float u = a / TAU * 8.0 + depth * 0.65 + s * 0.8;
    float v = (depth + trav) * 1.35;
    vec2 c = vec2(u, v);
    vec2 cell = floor(c);
    cell.x = mod(cell.x, 8.0);
    float lodW = 540.0 * 1.35 * 0.42 / (r * r) / uRes.y;
    vec3 well = tile(cell, vec2(fract(c.x), fract(c.y)), max(lodW, 540.0 * 8.0 / TAU / r / uRes.y / 1.78));
    well *= smoothstep(0.015, 0.20, r) * (0.8 + 0.5 * uKick);
    well += vec3(0.75, 0.88, 1.0) * exp(-r * r / (0.004 + 0.012 * sat(s * 0.5))) * (0.4 + s * 0.7);

    // the wall tears open from the centre into the well
    float front = pow(sat((t - 1.55) / 1.1), 1.6) * 1.35;
    float wob = 0.05 * (vnoise(vec3(a * 5.0, uG * 3.0, 0.0)) - 0.5);
    float m = smoothstep(front + 0.012, front - 0.012, r + wob);
    vec3 col = mix(flatCol, well, m);
    col += vec3(0.5, 0.85, 1.0) * gauss((r + wob - front) * 55.0) * step(0.001, front) * 1.8;
    // final whiteout creeping from the vanishing point
    col += vec3(0.8, 0.9, 1.0) * smoothstep(3.55, 4.0, t) * exp(-r * 2.2) * 2.0;
    fragColor = vec4(col, 1.0);
}
