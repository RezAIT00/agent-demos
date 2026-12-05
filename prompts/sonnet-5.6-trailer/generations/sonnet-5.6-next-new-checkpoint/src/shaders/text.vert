#version 460
// One quad per word. Coordinates: pixels of a 3840 x 2160 reference frame, y down.
uniform vec2  uCenter;
uniform vec2  uHalf;
uniform vec2  uScale;
uniform float uAngle;
uniform float uSkew;
out vec2 vTc;

void main() {
    vec2 c[6] = vec2[](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1));
    vec2 q = c[gl_VertexID];
    vTc = q;
    vec2 p = (q * 2.0 - 1.0) * uHalf;
    p.x += p.y * uSkew;
    p *= uScale;
    float s = sin(uAngle), cs = cos(uAngle);
    p = vec2(cs * p.x - s * p.y, s * p.x + cs * p.y) + uCenter;
    gl_Position = vec4(p.x / 1920.0 - 1.0, 1.0 - p.y / 1080.0, 0.0, 1.0);
}
