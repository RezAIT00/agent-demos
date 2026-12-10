// ---------- depth-aware transparency ----------
// uniforms shared by every depth-aware transparent material
const TRANS = {
  uDepth: { value: null }, uRes: { value: new V2() }, uNear: { value: 1 }, uFar: { value: 1000 },
  uInvProj: { value: new M4() }, uCamRot: { value: new M3() }, uTime: U.uTime, uSampleRot: U.uSampleRot,
};
const GLSL_TRANS = /* glsl */`
uniform highp sampler2D uDepth; uniform vec2 uRes; uniform float uNear, uFar;
float viewZFromDepth(float d){ return (2.0*uNear*uFar)/(uFar + uNear - (d*2.0-1.0)*(uFar - uNear)); }
float sceneViewZ(){ float d = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).x; return d >= 1.0 ? 1e30 : viewZFromDepth(d); }
`;
