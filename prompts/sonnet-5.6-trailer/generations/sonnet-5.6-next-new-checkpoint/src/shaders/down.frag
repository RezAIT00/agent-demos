#version 460
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform float uThreshold;   // > 0 only on the first level

vec3 s(vec2 o) { return texture(uSrc, vUv + o / vec2(textureSize(uSrc, 0))).rgb; }

void main() {
    vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2));
    vec3 d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0));
    vec3 g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2));
    vec3 j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
    vec3 col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
    if (uThreshold > 0.0) {
        float br = max(col.r, max(col.g, col.b));
        float knee = uThreshold * 0.6;
        float soft = clamp(br - uThreshold + knee, 0.0, 2.0 * knee);
        soft = soft * soft / (4.0 * knee + 1e-4);
        col *= max(soft, br - uThreshold) / max(br, 1e-4);
        col /= 1.0 + br * 0.04;      // tame fireflies
    }
    fragColor = vec4(col, 1.0);
}
