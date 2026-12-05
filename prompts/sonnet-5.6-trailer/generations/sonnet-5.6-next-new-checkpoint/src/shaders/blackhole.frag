#version 460
#include "common.glsl"
// Line IX: the turn. Light bent around a black hole (integrated null geodesics).

vec3 background(vec3 d) {
    vec3 col = starField(d, 0.10, 1.4);
    float band = gauss(dot(d, normalize(vec3(0.25, 1.0, 0.15))) * 3.2);
    float n = fbm(d * 5.0 + fbm(d * 3.0, 4) * 2.0, 5);
    col += (vec3(0.05, 0.09, 0.22) * n + vec3(0.22, 0.08, 0.14) * pow(sat(n * 1.8 - 0.7), 2.0)) * (0.15 + band);
    return col;
}

vec4 disk(vec3 p, vec3 dir) {
    float r = length(p.xz);
    if (r < 2.35 || r > 11.5) return vec4(0.0);
    float a = atan(p.z, p.x);
    float om = 6.5 / pow(r, 1.5);
    float sw = a + om * uG * 0.75;
    vec3 q = vec3(cos(sw) * r * 0.55, sin(sw) * r * 0.55, r * 2.3);
    float n = fbm(q + fbm(q * 2.1, 3) * 1.1, 5);
    float rings = 0.55 + 0.45 * sin(r * 8.5 + n * 6.0);
    float dens = smoothstep(2.35, 2.9, r) * smoothstep(11.5, 5.5, r) * sat(n * 2.1 - 0.5) * (0.45 + 0.75 * rings);
    float temp = pow(2.6 / r, 1.5);
    vec3 col = mix(vec3(0.75, 0.16, 0.03), vec3(1.0, 0.58, 0.22), sat(temp * 1.5));
    col = mix(col, vec3(0.85, 0.92, 1.0), sat(temp * 1.9 - 0.95));
    // relativistic beaming: the approaching side flares
    vec3 vel = normalize(vec3(-p.z, 0.0, p.x)) * sqrt(0.5 / max(r - 1.0, 0.8));
    float beta = length(vel);
    float dop = sqrt(1.0 - beta * beta) / (1.0 + dot(vel, normalize(dir)));
    float boost = pow(dop, 2.7);
    float inten = (0.35 + 3.6 * temp * temp) * boost * (1.0 + 0.5 * uKick);
    return vec4(col * inten, sat(dens * 1.25));
}

void main() {
    vec2 uv = screenUV();
    float t = uT;
    float a = smoothstep(0.0, 4.2, t);
    float dist = mix(21.0, 12.5, a);
    float inc = mix(0.075, 0.23, a);
    float ang = -0.4 + t * 0.12;
    vec3 ro = vec3(sin(ang) * cos(inc), sin(inc), cos(ang) * cos(inc)) * dist;
    mat3 cam = lookAt(ro, vec3(0.0), mix(-0.30, 0.10, a));
    vec3 rd = cam * normalize(vec3(uv, 1.45));

    vec3 pos = ro, vel = rd;
    vec3 L = cross(pos, vel);
    float h2 = dot(L, L);
    vec3 col = vec3(0.0);
    float trans = 1.0;
    float ring = 0.0;
    bool fell = false;
    for (int i = 0; i < 520; i++) {
        float r2 = dot(pos, pos), r = sqrt(r2);
        if (r < 1.0) { fell = true; break; }
        if (r > 26.0 && dot(pos, vel) > 0.0) break;
        float dt = clamp(0.065 * (r - 0.85), 0.012, 0.9);
        if (abs(pos.y) < 1.5 && r < 12.0) dt = min(dt, 0.03 + abs(pos.y) * 0.35);
        vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
        vec3 nv = vel + acc * dt;
        vec3 np = pos + nv * dt;
        if (np.y * pos.y < 0.0) {
            float f = pos.y / (pos.y - np.y);
            vec4 d = disk(mix(pos, np, f), nv);
            col += trans * d.rgb * d.a;
            trans *= 1.0 - d.a * 0.86;
        }
        ring += dt * gauss((r - 1.55) * 3.0) * 0.012;
        pos = np; vel = nv;
        if (trans < 0.01) break;
    }
    if (!fell) col += trans * background(normalize(vel));
    col += vec3(1.0, 0.65, 0.35) * ring * 0.55;
    col *= smoothstep(0.0, 0.2, t) * 0.85 + 0.15;
    fragColor = vec4(col * 0.92, 1.0);
}
