#version 460
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSrc;
uniform float uRadius;

void main() {
    vec2 t = uRadius / vec2(textureSize(uSrc, 0));
    vec3 c = texture(uSrc, vUv).rgb * 4.0;
    c += (texture(uSrc, vUv + vec2(t.x, 0)).rgb + texture(uSrc, vUv - vec2(t.x, 0)).rgb +
          texture(uSrc, vUv + vec2(0, t.y)).rgb + texture(uSrc, vUv - vec2(0, t.y)).rgb) * 2.0;
    c += texture(uSrc, vUv + t).rgb + texture(uSrc, vUv - t).rgb +
         texture(uSrc, vUv + vec2(t.x, -t.y)).rgb + texture(uSrc, vUv + vec2(-t.x, t.y)).rgb;
    fragColor = vec4(c / 16.0, 1.0);
}
