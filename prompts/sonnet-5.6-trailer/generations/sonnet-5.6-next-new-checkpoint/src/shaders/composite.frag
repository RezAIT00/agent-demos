#version 460
// HDR -> display. Lens, transitions, tone curve, grade, letterbox, beat meter.
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uHdr;
uniform sampler2D uBloom;
uniform sampler2D uFlare;
uniform vec2  uRes;
uniform float uG;
uniform float uFrame;

uniform float uExposure, uBloomAmt, uFlareAmt, uCA, uVignette, uGrain, uSat;
uniform vec3  uTint;

uniform float uZoomBlur;    // radial smear (transitions)
uniform float uPunch;       // camera punch-in
uniform vec2  uShake;
uniform float uGlitch;
uniform float uFlash;
uniform float uFade;
uniform float uFlip;        // card flip angle, radians
uniform float uInvert;      // negative-world amount once flipped
uniform float uLetter;      // letterbox bar height, fraction of frame
uniform float uWarp;        // liquid ripple

uniform float uMeter[12];   // light of each syllable (da, DUM) x 6
uniform float uMeterAlpha;
uniform float uSixth;       // 0: the empty place, 1: filled

float gauss(float x) { return exp(-x * x); }   // pow() of a negative base is undefined
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

vec3 scene(vec2 uv) {
    vec2 c = uv - 0.5;
    float aspect = uRes.x / uRes.y;
    vec2 dir = c * vec2(aspect, 1.0);
    float r2 = dot(dir, dir);
    vec2 ca = c * (uCA * (0.35 + r2 * 1.6));
    vec3 col = vec3(0.0);
    int N = uZoomBlur > 0.001 ? 22 : 1;
    float jitter = hash21(gl_FragCoord.xy + uFrame);
    for (int i = 0; i < N; i++) {
        float s = N == 1 ? 0.0 : (float(i) + jitter) / float(N);
        float k = 1.0 - uZoomBlur * s * 0.35;
        vec2 p = 0.5 + c * k;
        vec3 h;
        h.r = texture(uHdr, 0.5 + (c + ca) * k).r;
        h.g = texture(uHdr, p).g;
        h.b = texture(uHdr, 0.5 + (c - ca) * k).b;
        vec3 b;
        b.r = texture(uBloom, p + ca * 1.6).r;
        b.g = texture(uBloom, p).g;
        b.b = texture(uBloom, p - ca * 1.6).b;
        col += h + b * uBloomAmt + texture(uFlare, p).rgb * vec3(0.35, 0.55, 1.0) * uFlareAmt;
    }
    return col / float(N);
}

vec3 tonemap(vec3 x) {
    // filmic curve on the channels, blended with a hue-preserving one
    vec3 a = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    float l = max(max(x.r, x.g), x.b);
    float lm = (l * (2.51 * l + 0.03)) / (l * (2.43 * l + 0.59) + 0.14);
    vec3 h = x * (lm / max(l, 1e-4));
    return clamp(mix(a, h, 0.30), 0.0, 1.0);
}

vec3 encode(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

float segSd(vec2 p, float h, float r) { p.y -= clamp(p.y, -h, h); return length(p) - r; }

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 uv = vUv;
    uv = 0.5 + (uv - 0.5) / (1.0 + uPunch) + uShake;

    // liquid ripple
    if (uWarp > 0.0001) {
        vec2 d = (uv - 0.5) * vec2(aspect, 1.0);
        float r = length(d);
        uv += normalize(d + 1e-5) * sin(r * 48.0 - uG * 22.0) * uWarp * 0.018 * exp(-r * 1.4);
    }

    // block glitch
    float gsplit = 0.0;
    if (uGlitch > 0.001) {
        float tick = floor(uG * 22.0);
        float band = floor(uv.y * mix(9.0, 38.0, hash21(vec2(tick, 3.0))));
        float h = hash21(vec2(band, tick));
        if (h > 1.0 - uGlitch * 0.55) uv.x += (hash21(vec2(band, tick + 9.0)) - 0.5) * 0.22 * uGlitch;
        vec2 cell = floor(uv * vec2(14.0, 9.0));
        if (hash21(cell + tick * 1.7) > 1.0 - uGlitch * 0.09)
            uv = (floor(uv * vec2(96.0, 54.0)) + 0.5) / vec2(96.0, 54.0) + (hash21(cell) - 0.5) * 0.08;
        gsplit = uGlitch * 0.012 * (0.3 + hash21(vec2(tick, 7.0)));
    }

    // card flip about the vertical axis
    float back = 0.0, cardMask = 1.0, edgeLight = 0.0;
    if (uFlip > 0.0001) {
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
        float c = cos(uFlip), s = sin(uFlip);
        float D = 2.2, pull = 1.0 + 0.55 * sin(uFlip);
        vec3 ro = vec3(0.0, 0.0, -D * pull), rd = vec3(p, D);
        vec3 ax = vec3(c, 0.0, s), n = vec3(-s, 0.0, c);
        float t = -dot(ro, n) / dot(rd, n);
        vec3 hp = ro + rd * t;
        vec2 q = vec2(dot(hp, ax), hp.y);
        back = step(c, 0.0);
        if (back > 0.5) q.x = -q.x;
        // the reverse side is a mirror image
        vec2 tc = q / vec2(aspect, 1.0) + 0.5;
        if (back > 0.5) tc.x = 1.0 - tc.x;
        cardMask = step(0.0, t) * step(abs(q.x), aspect * 0.5) * step(abs(q.y), 0.5);
        float e = min(aspect * 0.5 - abs(q.x), 0.5 - abs(q.y));
        edgeLight = exp(-abs(e) * 260.0) * sin(uFlip) * 2.0;
        uv = tc;
    }

    vec3 hdr = scene(uv);
    if (gsplit > 0.0) {
        hdr.r = scene(uv + vec2(gsplit, 0.0)).r;
        hdr.b = scene(uv - vec2(gsplit, 0.0)).b;
    }
    hdr *= cardMask;
    hdr += vec3(0.5, 0.8, 1.0) * edgeLight;

    // the room behind the flipping card
    if (uFlip > 0.0001 && cardMask < 0.5) {
        vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
        hdr += vec3(0.004, 0.006, 0.012) / (0.2 + dot(p, p)) * sin(uFlip) + vec3(0.2, 0.4, 0.8) * edgeLight;
    }

    float l0 = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
    hdr = max(mix(vec3(l0), hdr, uSat), 0.0) * uTint * uExposure;
    vec3 col = tonemap(hdr);

    vec2 v = (vUv - 0.5) * vec2(aspect, 1.0);
    col *= 1.0 - uVignette * smoothstep(0.35, 1.15, length(v * vec2(0.82, 1.0)));
    col = encode(col);

    if (uInvert > 0.0 && cardMask > 0.5 && (back > 0.5 || uFlip < 0.0001)) {
        // the mirrored world: ivory sky, ink-dark matter
        vec3 ink = pow(clamp(1.0 - col, 0.0, 1.0), vec3(1.35)) * vec3(0.97, 0.93, 0.86);
        col = mix(col, ink, uInvert);
    }

    col += uFlash * vec3(1.0, 0.97, 0.93);
    col *= uFade;

    // grain, strongest in the mid-shadows
    float g = hash21(gl_FragCoord.xy + fract(uFrame * 0.1371) * 977.0) +
              hash21(gl_FragCoord.yx + fract(uFrame * 0.0931) * 533.0) - 1.0;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col += g * uGrain * (0.35 + 0.65 * (1.0 - smoothstep(0.1, 0.8, lum)));

    // cinema bars
    if (uLetter > 0.0001) {
        float d = min(vUv.y, 1.0 - vUv.y) - uLetter;
        col *= smoothstep(-0.0008, 0.0008, d);
        col += vec3(0.35, 0.65, 1.0) * exp(-abs(d) * uRes.y * 0.6) * 0.12 * step(uLetter, 0.1279);
    }

    // the scansion meter: five heartbeats and one empty place
    if (uMeterAlpha > 0.001) {
        vec2 p = (vUv - vec2(0.5, 0.064)) * vec2(aspect, 1.0);
        float pitch = 0.060;
        // once the bars are gone it needs a pool of shade of its own
        float qx = (p.x / 0.27) * (p.x / 0.27), qy = p.y / 0.045;
        float shade = exp(-qx * qx - qy * qy);
        col *= 1.0 - shade * 0.72 * uMeterAlpha * (1.0 - smoothstep(0.02, 0.10, uLetter));
        if (abs(p.y) < 0.06 && abs(p.x) < pitch * 3.4) {
            float px = 1.0 / uRes.y;
            for (int i = 0; i < 6; i++) {
                float cx = (float(i) - 2.5) * pitch;
                for (int k = 0; k < 2; k++) {
                    vec2 q = p - vec2(cx + (k == 0 ? -0.0125 : 0.0085), 0.0);
                    float d = k == 0 ? length(q + vec2(0.0, 0.006)) - 0.0042 : segSd(q, 0.0115, 0.0036);
                    float lit = uMeter[i * 2 + k];
                    bool sixth = i == 5;
                    if (sixth && uSixth < 0.5) {
                        float ring = smoothstep(px * 1.8, 0.0, abs(d) - px * 0.5);
                        float dash = step(0.35, fract((q.y + q.x) * 190.0 - uG * 1.6));
                        col = mix(col, vec3(0.50, 0.72, 0.95), ring * dash * (0.55 + 0.45 * lit) * uMeterAlpha);
                    } else {
                        vec3 base = sixth ? vec3(1.0, 0.78, 0.36) : vec3(0.97, 0.94, 0.88);
                        float fill = smoothstep(px, -px, d);
                        col = mix(col, base, fill * (0.22 + 0.78 * lit) * uMeterAlpha);
                        col += base * exp(-max(d, 0.0) * (sixth ? 130.0 : 260.0)) * lit * (sixth ? 0.75 : 0.32) * (1.0 - fill) * uMeterAlpha;
                    }
                }
            }
        }
    }
    fragColor = vec4(col, 1.0);
}
