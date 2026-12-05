#version 460
// Anamorphic streak: a long horizontal smear, applied in a few passes.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform float uStep;
uniform float uThreshold;

void main() {
    float dx = uStep / float(textureSize(uSrc, 0).x);
    vec3 col = vec3(0.0);
    float wsum = 0.0;
    for (int i = -6; i <= 6; i++) {
        float w = exp(-abs(float(i)) * 0.32);
        vec3 c = texture(uSrc, vUv + vec2(float(i) * dx, 0.0)).rgb;
        if (uThreshold > 0.0) {
            float br = max(c.r, max(c.g, c.b));
            c *= max(br - uThreshold, 0.0) / max(br, 1e-4);
        }
        col += c * w;
        wsum += w;
    }
    fragColor = vec4(col / wsum, 1.0);
}
