#version 460
in vec3 vCol;
flat in float vGlyph;
flat in float vSpin;
out vec4 fragColor;
uniform sampler2D uAtlas;   // 8 x 8 grid of characters
void main() {
    vec2 q = gl_PointCoord - 0.5;
    float c = cos(vSpin), s = sin(vSpin);
    q = mat2(c, -s, s, c) * q * 1.25 + 0.5;
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) discard;
    vec2 cell = vec2(mod(vGlyph, 8.0), floor(vGlyph / 8.0));
    float a = texture(uAtlas, (cell + q) / 8.0).r;
    fragColor = vec4(vCol * a, 1.0);
}
