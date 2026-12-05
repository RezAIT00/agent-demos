#version 460
// 4:2:0 chroma: average each 2 x 2 block, BT.709 limited range.
out vec4 fragColor;
uniform sampler2D uSrc;
uniform float uFrame;
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
    ivec2 size = textureSize(uSrc, 0);
    ivec2 p = ivec2(gl_FragCoord.xy) * 2;
    vec3 c = vec3(0.0);
    for (int j = 0; j < 2; j++)
        for (int i = 0; i < 2; i++)
            c += clamp(texelFetch(uSrc, ivec2(p.x + i, size.y - 1 - (p.y + j)), 0).rgb, 0.0, 1.0);
    c *= 0.25;
    float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float cb = (c.b - y) / 1.8556, cr = (c.r - y) / 1.5748;
    float d = (hash21(gl_FragCoord.xy + fract(uFrame * 0.377) * 191.0) - 0.5) / 255.0;
    fragColor = vec4((128.0 + 224.0 * cb) / 255.0 + d, (128.0 + 224.0 * cr) / 255.0 + d, 0.0, 1.0);
}
