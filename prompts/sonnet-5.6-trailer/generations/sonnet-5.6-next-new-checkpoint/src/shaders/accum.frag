#version 460
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform float uWeight;
void main() {
    vec3 c = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0).rgb;
    if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
    fragColor = vec4(min(c, vec3(60.0)) * uWeight, 1.0);
}
