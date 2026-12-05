// Shared by every scene. Scenes write linear HDR colour.
uniform vec2  uRes;      // render target size in pixels
uniform vec2  uJitter;   // sub-pixel offset for this temporal sample
uniform float uT;        // seconds since the scene began
uniform float uDur;      // scene length in seconds
uniform float uG;        // global trailer time
uniform float uKick;     // envelope of the last stressed beat (DUM), 1 -> 0
uniform float uDa;       // envelope of the last unstressed beat
uniform float uVoice;    // narration loudness, 0..1
uniform float uCue;      // seconds since the scene's key spoken word (negative before)

out vec4 fragColor;

#define PI  3.14159265359
#define TAU 6.28318530718

float gauss(float x) { return exp(-x * x); }   // pow() of a negative base is undefined
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3  sat3(vec3 x) { return clamp(x, 0.0, 1.0); }

float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p)  { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash31(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2  hash22(vec2 p)  { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3  hash33(vec3 p3) { p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }

float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash31(i),               hash31(i + vec3(1,0,0)), f.x),
                   mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
                   mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}

float vnoise2(vec2 x) {
    vec2 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1,0)), f.x),
               mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), f.x), f.y);
}

float fbm(vec3 p, int oct) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < oct; i++) { s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
    return s;
}

float fbm2(vec2 p, int oct) {
    float a = 0.5, s = 0.0;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < oct; i++) { s += a * vnoise2(p); p = m * p; a *= 0.5; }
    return s;
}

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d) { return a + b * cos(TAU * (c * t + d)); }

float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
    vec3 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
}

float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// Screen coordinate: y in [-0.5, 0.5], x scaled by aspect.
uniform vec2 uOrigin;    // viewport origin (non-zero when drawing into an atlas)
vec2 screenUV() { return (gl_FragCoord.xy - uOrigin + uJitter - 0.5 * uRes) / uRes.y; }

mat3 lookAt(vec3 ro, vec3 ta, float roll) {
    vec3 f = normalize(ta - ro);
    vec3 r = normalize(cross(f, vec3(sin(roll), cos(roll), 0.0)));
    vec3 u = cross(r, f);
    return mat3(r, u, f);
}

// Sparse star field on the sphere of directions.
vec3 starField(vec3 d, float density, float bright) {
    vec3 col = vec3(0.0);
    for (int L = 0; L < 3; L++) {
        float sc = 90.0 * pow(2.1, float(L));
        vec3 p = d * sc;
        vec3 id = floor(p);
        vec3 h = hash33(id);
        if (h.x < density) {
            vec3 c = id + 0.25 + 0.5 * hash33(id + 7.1);
            float dist = length(p - c);
            float s = exp(-dist * dist * 38.0);
            vec3 tint = mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.85, 0.65), h.y);
            col += tint * s * bright * (0.35 + 2.5 * pow(h.z, 6.0)) / (1.0 + float(L));
        }
    }
    return col;
}
