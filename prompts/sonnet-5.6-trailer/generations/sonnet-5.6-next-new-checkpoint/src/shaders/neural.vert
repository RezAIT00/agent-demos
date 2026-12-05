#version 460
#include "pcommon.glsl"
// Line V: a mind. A few thousand neurons, their curved connections drawn as
// motes of light, pulses running along them, with a real depth of field.
in vec3 aP0;
in vec3 aP1;    // bend control point
in vec3 aP2;
in vec3 aU;     // x: position along the fibre, y: fibre hash, z: 1 for a cell body

vec3 hue(float x) {
    if (x > 0.91) return vec3(1.0, 0.36, 0.08);
    if (x > 0.74) return vec3(0.46, 0.10, 1.0);
    return mix(vec3(0.02, 0.14, 0.95), vec3(0.02, 0.75, 0.90), clamp(x * 1.4, 0.0, 1.0));
}

void main() {
    float u = aU.x, h = aU.y, soma = aU.z;
    vec3 p = mix(mix(aP0, aP1, u), mix(aP1, aP2, u), u);
    p += 0.035 * vec3(sin(uG * 1.3 + p.z * 2.1), sin(uG * 1.1 + p.x * 2.7), sin(uG * 0.9 + p.y * 2.3)) * sin(u * PI);

    float depth = dot(p - uCamPos, uCamRot[2]);
    float dist = length(p - uCamPos);

    // action potential: a bright head with a short tail
    float x = fract(u * 0.75 - uG * (0.55 + 0.8 * hash11(h * 31.0)) + h * 7.0);
    float pulse = gauss((x - 0.5) * 22.0) + 0.30 * gauss((x - 0.56) * 7.0);
    // a thought sweeping outward when the voice says "everything"
    float sweep = uCue > 0.0 ? gauss((dist - uCue * 9.0) * 0.8) : 0.0;

    vec3 col = hue(h) * (0.050 + 0.30 * sweep);
    col += vec3(1.0, 0.76, 0.42) * pulse * (0.55 + 0.5 * uVoice);
    float size = 0.011 * (1.0 + 0.9 * pow(abs(u - 0.5) * 2.0, 6.0) + 0.7 * pulse);
    if (soma > 0.5) {
        col = hue(h) * (0.65 + 2.4 * uKick * step(0.4, h) + 2.0 * sweep);
        size = 0.045 + 0.075 * pow(hash11(h * 91.0), 4.0);
    }

    // circle of confusion around the focal distance; energy is conserved
    float coc = abs(depth - 3.4) * 0.0075 * clamp(3.4 / max(depth, 0.3), 0.4, 3.0);
    float blurred = size + coc;
    col *= (size / blurred) * (size / blurred) * 1.15 + 0.03 * (size / blurred);
    col *= exp(-max(dist - 2.5, 0.0) * 0.19) * smoothstep(0.15, 0.9, depth);
    emit(p, blurred, col * (1.0 + 0.35 * uKick));
}
