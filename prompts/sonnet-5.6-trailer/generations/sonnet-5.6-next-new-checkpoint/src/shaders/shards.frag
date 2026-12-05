#version 460
in vec2 vUv;
in vec3 vBary;
in float vShade;
in float vFade;
out vec4 fragColor;
uniform sampler2D uShot;
uniform float uAge;
void main() {
    float e = min(vBary.x, min(vBary.y, vBary.z));
    float edge = smoothstep(0.035, 0.0, e) * smoothstep(0.0, 0.12, uAge);
    vec3 col = texture(uShot, vUv).rgb * mix(0.55, 1.0, smoothstep(0.0, 0.5, uAge));
    col += vec3(0.7, 0.85, 1.0) * (edge * 1.6 + vShade * 1.8 * smoothstep(0.0, 0.2, uAge));
    col += vec3(1.0, 0.9, 0.8) * exp(-uAge * 9.0) * 0.2;
    float a = vFade * 0.95;
    fragColor = vec4(col * a, a);
}
