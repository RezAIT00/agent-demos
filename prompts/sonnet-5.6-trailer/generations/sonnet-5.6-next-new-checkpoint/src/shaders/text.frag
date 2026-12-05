#version 460
in vec2 vTc;
out vec4 fragColor;    // premultiplied
uniform sampler2D uTex;   // r: glyphs, g: soft halo
uniform vec3  uColor;
uniform vec3  uGlow;
uniform float uAlpha;
uniform float uSoft;      // 0 sharp, 1 dissolved into the halo
uniform float uShadow;
uniform vec3  uBacking;   // colour of the soft backing behind the glyphs
uniform float uSplit;     // chromatic split in texture units
uniform float uAdd;       // 1: purely additive (no occlusion)

void main() {
    vec2 s = texture(uTex, vTc).rg;
    vec3 cov = vec3(s.r);
    if (uSplit > 0.0) {
        cov.r = texture(uTex, vTc + vec2(uSplit, 0.0)).r;
        cov.b = texture(uTex, vTc - vec2(uSplit, 0.0)).r;
    }
    cov = mix(cov, vec3(s.g * 0.9), uSoft);
    float a = max(cov.r, max(cov.g, cov.b));
    float shadow = clamp(s.g * 1.5, 0.0, 1.0) * uShadow;
    vec3 rgb = uColor * cov + uGlow * s.g * s.g * (1.0 - a) + uBacking * shadow * (1.0 - a);
    float alpha = max(a, shadow) * (1.0 - uAdd);
    fragColor = vec4(rgb * uAlpha, alpha * uAlpha);
}
