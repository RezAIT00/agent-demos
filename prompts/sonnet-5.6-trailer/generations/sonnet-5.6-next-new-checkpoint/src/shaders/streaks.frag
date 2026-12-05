#version 460
in vec3 vCol;
in vec2 vQ;
out vec4 fragColor;
void main() {
    float across = exp(-vQ.y * vQ.y * 4.0);
    float along = smoothstep(0.0, 0.7, vQ.x) * smoothstep(1.0, 0.93, vQ.x);
    fragColor = vec4(vCol * across * along, 1.0);
}
