// String state for shaders. A float texture holds the modal amplitudes (mm) of every string at
// one tau; the GLSL chunk turns (stringId, s) into a point. Use it for the string geometry and
// for anything that rides on a string, so they can never disagree.
//
//   const state = createStringState(THREE, physics, layout, { modes: 64 });
//   material.uniforms (or onBeforeCompile shader.uniforms): Object.assign(u, state.uniforms)
//   vertex shader: prepend state.glsl, then vec3 p = stringPoint(aStringId, aS);
//   each sub-sample: state.update(tau)
//
// Positions are in world units, the same frame as the layout; apply the usual modelView matrix.

export function createStringState(THREE, physics, layout, { modes = 64 } = {}) {
  const n = layout.strings.length;
  const data = new Float32Array(n * modes);
  const modeTexture = new THREE.DataTexture(data, modes, n, THREE.RedFormat, THREE.FloatType);
  modeTexture.minFilter = modeTexture.magFilter = THREE.NearestFilter;
  modeTexture.generateMipmaps = false;
  modeTexture.needsUpdate = true;

  const geom = new Float32Array(n * 2 * 4);
  for (const s of layout.strings) {
    geom.set([s.agraffe[0], s.agraffe[1], s.agraffe[2], s.radius], s.id * 8);
    geom.set([s.bridge[0], s.bridge[1], s.bridge[2], s.wound ? s.coreRadius : 0], s.id * 8 + 4);
  }
  const geomTexture = new THREE.DataTexture(geom, 2, n, THREE.RGBAFormat, THREE.FloatType);
  geomTexture.minFilter = geomTexture.magFilter = THREE.NearestFilter;
  geomTexture.generateMipmaps = false;
  geomTexture.needsUpdate = true;

  const uniforms = {
    uStringModes: { value: modeTexture },
    uStringGeom: { value: geomTexture },
  };

  const glsl = /* glsl */ `
#ifndef GRAND_STRINGS
#define GRAND_STRINGS
#define STRING_MODES ${modes}
uniform highp sampler2D uStringModes;
uniform highp sampler2D uStringGeom;
vec4 stringEndA(float id) { return texelFetch(uStringGeom, ivec2(0, int(id + 0.5)), 0); }
vec4 stringEndB(float id) { return texelFetch(uStringGeom, ivec2(1, int(id + 0.5)), 0); }
float stringRadius(float id) { return stringEndA(id).w; }
float stringCoreRadius(float id) { return stringEndB(id).w; } // 0 for plain wire
// transverse displacement (x) and its derivative d/ds (y), in world units
vec2 stringWave(float id, float s) {
  int row = int(id + 0.5);
  float th = 3.14159265358979 * s;
  float c1 = cos(th);
  float s1 = sin(th);
  float sPrev = 0.0, sCur = s1, cPrev = 1.0, cCur = c1;
  float u = 0.0, du = 0.0;
  for (int i = 0; i < STRING_MODES; i++) {
    float q = texelFetch(uStringModes, ivec2(i, row), 0).r;
    u += q * sCur;
    du += q * float(i + 1) * 3.14159265358979 * cCur;
    float sNext = 2.0 * c1 * sCur - sPrev;
    float cNext = 2.0 * c1 * cCur - cPrev;
    sPrev = sCur; sCur = sNext; cPrev = cCur; cCur = cNext;
  }
  return vec2(u, du);
}
float stringDisp(float id, float s) { return stringWave(id, s).x; }
vec3 stringRest(float id, float s) { return mix(stringEndA(id).xyz, stringEndB(id).xyz, s); }
vec3 stringPoint(float id, float s) {
  vec3 p = stringRest(id, s);
  p.y += stringDisp(id, s);
  return p;
}
// point and unit tangent together (cheaper than calling both)
void stringFrame(float id, float s, out vec3 p, out vec3 t) {
  vec2 w = stringWave(id, s);
  p = stringRest(id, s);
  p.y += w.x;
  t = stringEndB(id).xyz - stringEndA(id).xyz;
  t.y += w.y;
  t = normalize(t);
}
#endif
`;

  let lastTau = NaN;
  let lastVersion = -1;
  return {
    modes,
    data,
    modeTexture,
    geomTexture,
    uniforms,
    glsl,
    update(tau) {
      if (tau === lastTau && physics.perf.version === lastVersion) return;
      lastTau = tau;
      lastVersion = physics.perf.version;
      physics.modalState(tau, data, modes);
      modeTexture.needsUpdate = true;
    },
  };
}
