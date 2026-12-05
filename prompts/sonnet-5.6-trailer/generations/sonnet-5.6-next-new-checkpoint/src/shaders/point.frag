#version 460
in vec3 vCol;
out vec4 fragColor;
void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = dot(q, q);
    if (d > 1.0) discard;
    fragColor = vec4(vCol * (exp(-d * 3.2) - 0.04), 1.0);
}
