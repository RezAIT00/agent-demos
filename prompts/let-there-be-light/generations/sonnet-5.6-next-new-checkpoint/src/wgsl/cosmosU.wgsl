// ---------------------------------------------------------------- uniforms of everything beyond the star system
struct CU {
  camGal: vec4f,   // camera in galaxy coordinates (kpc); w = motion-blur time step (Myr)
  ax: vec4f,       // world direction of the galaxy x axis; w = star gain
  ay: vec4f,       // y axis; w = star softening distance (kpc)
  az: vec4f,       // z axis; w = galaxy glow gain
  core1: vec4f,    // first core (kpc); w = starburst amount
  core2: vec4f,    // second core (kpc); w = simulated time (Myr)
  focus: vec4f,    // focus point relative to the camera (kpc); w = star point weight
  webCam: vec4f,   // camera relative to the focus (Mpc); w = distance (Mpc)
  webW: vec4f,     // weights of the first three of five nested web levels; w = point gain
  coll: vec4f,     // collapse scale, collapse angle, written-text brightness, film time
  misc: vec4f,     // Mpc per pixel at the focus, web volume gain, collapse brightness, text dimming of the web
  flags: vec4f,    // galaxy volume, star points, web, nebula in this pass
  webX: vec4f,     // weights of the fourth and fifth web levels
}
const GAL_HALF = vec3f(48.0, 24.0, 48.0);
const WEB_SIZE = 4500.0;   // Mpc, the largest of three self-similar levels
const NTEXT = 150000u;
// five self-similar levels, each four times the last: closer steps would leave gaps and the zoom would pulse
fn webWeight(level: u32) -> f32 {
  switch level { case 0u: { return C.webW.x; } case 1u: { return C.webW.y; } case 2u: { return C.webW.z; } case 3u: { return C.webX.x; } default: { return C.webX.y; } }
}
fn webSize(level: u32) -> f32 { return WEB_SIZE / pow(4.0, f32(4u - level)); }
