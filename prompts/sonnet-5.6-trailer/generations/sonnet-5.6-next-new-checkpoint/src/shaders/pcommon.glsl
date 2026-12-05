// Shared by the particle vertex shaders: same pinhole camera as the raymarchers.
uniform vec2  uRes;
uniform vec2  uJitter;
uniform vec3  uCamPos;
uniform mat3  uCamRot;   // columns: right, up, forward
uniform float uFocal;
uniform float uT;
uniform float uG;
uniform float uKick;
uniform float uVoice;
uniform float uCue;

out vec3 vCol;

#define PI  3.14159265359
#define TAU 6.28318530718

float gauss(float x) { return exp(-x * x); }   // pow() of a negative base is undefined
float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Places a world-space point with a diameter in world units. Sub-pixel points
// are dimmed rather than shrunk so brightness does not depend on resolution.
void emit(vec3 p, float size, vec3 col) {
    vec3 v = (p - uCamPos) * uCamRot;
    if (v.z < 0.08) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vCol = vec3(0.0); return; }
    float px = size * uRes.y * uFocal / v.z;
    float dim = 1.0;
    if (px < 1.5) { dim = (px / 1.5) * (px / 1.5); px = 1.5; }
    float maxPx = uRes.y * 0.06;
    if (px > maxPx) { dim *= sqrt(maxPx / px); px = maxPx; }
    vec2 ndc = vec2(2.0 * uFocal * v.x * uRes.y / uRes.x, 2.0 * uFocal * v.y);
    ndc -= 2.0 * uJitter / uRes * v.z;
    gl_Position = vec4(ndc, 0.0, v.z);
    gl_PointSize = px;
    vCol = col * dim;
}
