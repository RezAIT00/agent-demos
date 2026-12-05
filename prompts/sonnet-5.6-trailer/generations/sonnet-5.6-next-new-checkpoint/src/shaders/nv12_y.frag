#version 460
// Display RGB -> BT.709 limited-range luma (rows flipped for ffmpeg).
out vec4 fragColor;
uniform sampler2D uSrc;
uniform float uFrame;
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
    ivec2 size = textureSize(uSrc, 0);
    ivec2 p = ivec2(gl_FragCoord.xy);
    vec3 c = clamp(texelFetch(uSrc, ivec2(p.x, size.y - 1 - p.y), 0).rgb, 0.0, 1.0);
    float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float d = (hash21(vec2(p) + fract(uFrame * 0.213) * 311.0) - 0.5) / 255.0;
    fragColor = vec4((16.0 + 219.0 * y) / 255.0 + d, 0.0, 0.0, 1.0);
}
