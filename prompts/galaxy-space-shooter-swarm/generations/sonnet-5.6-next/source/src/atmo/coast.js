// COAST_GLSL: submerged-terrain tint + shoreline foam helpers for the TERRAIN shader (WP-B frag.js calls them). Owner: WP-C.
// Prepend after ATMOS_GLSL (and CLOUD_GLSL if cloud shadows are used). The only uniform is uWaterP (shared, written by the Ocean system):
//   uWaterP = (clarity 0..1, foam 0..1, shellPresent 0/1, unused)  - shellPresent = 1 when a WP-C Ocean exists for the nearest body, i.e. the
//   terrain is responsible for the colour of everything below sea level and the translucent ocean shell only adds reflection / glint / waves.
export const COAST_GLSL = /* glsl */ `
uniform vec4 uWaterP;

// Colour of terrain seen through water.  lit = radiance of the dry bed (already lit), depth = metres below the surface (>0),
// viewPos = fragment (VIEW space), up = unit radial up (VIEW space), shallow / deep = desc.ocean.color / .deep (albedo-like body colours),
// sunC = direct light colour at the surface, amb = sky ambient, L = unit direction to the star (VIEW space).
// Spectral absorption kills red first (turquoise shallows -> deep blue); the body colour takes over with depth.
vec3 asc_waterTint(vec3 lit, float depth, vec3 viewPos, vec3 up, vec3 shallow, vec3 deep, vec3 sunC, vec3 amb, vec3 L) {
  float clar = uWaterP.x;
  float c = clamp(abs(dot(normalize(viewPos), up)), 0.0, 1.0);
  float cr = sqrt(max(1.0 - (1.0 - c * c) / 1.77, 0.04));              // refracted cosine (n = 1.33)
  float s = depth / max(cr, 0.10);                                     // slant path through the water
  vec3 k = vec3(0.30, 0.075, 0.040) * mix(2.2, 0.45, clar);           // absorption (1/m)
  vec3 Tb = exp(-k * (s + depth));                                     // down (sun) + up (view) attenuation of the bed light
  float hd = mix(30.0, 150.0, clar);                                   // depth where the body colour reaches 'deep' (generous: steep coasts keep a visible turquoise rim)
  vec3 body = mix(shallow, deep, 1.0 - exp(-depth / hd));
  vec3 bodyLit = body * (sunC * max(dot(up, L), 0.0) * 0.55 + amb * 1.15 + vec3(0.003, 0.004, 0.006));
  float scat = 1.0 - exp(-s * mix(0.30, 0.09, clar));                  // fraction of the signal that is water-leaving radiance
  return lit * Tb * (1.0 - scat) + bodyLit * scat;
}

// foam coverage 0..1 around the waterline. hs = height above the sea surface in metres (negative = submerged), wd = 0..1 noise (any
// band-limited fbm), t = time. Swash bands on the wet side, thin residue on the sand just above the waterline.
float asc_shoreFoam(float hs, float wd, float t) {
  float d = -hs;
  float band = (1.0 - smoothstep(0.0, 2.8, d)) * step(0.0, d);
  float waves = 0.5 + 0.5 * sin(d * 3.1 - t * 1.25 + wd * 5.0);
  float f = band * smoothstep(0.30, 0.85, wd * 0.6 + waves * 0.7);
  float residue = (1.0 - smoothstep(0.0, 0.8, hs)) * step(0.0, hs) * smoothstep(0.40, 0.85, wd + 0.2 * sin(t * 0.9 + hs * 9.0)) * 0.65;
  return clamp((f + residue) * uWaterP.y, 0.0, 1.0);
}
`;
