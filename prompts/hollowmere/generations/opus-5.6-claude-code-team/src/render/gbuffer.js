// G-buffer formats shared by every drawer. OWNER: lead.
export const GB = {
  depth: 'depth32float',                 // reversed-Z: clear 0, compare 'greater', infinite far
  targets: ['rgba8unorm-srgb', 'rgba16float', 'rgba8uint', 'rg16float'],
  depthState: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' },
  shadowState: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 1, depthBiasSlopeScale: 1.5 }, // shadow map: normal Z 0..1, clear 1
};
// Append GBUF_WGSL after COMMON_WGSL in any shader that writes the G-buffer; the fragment entry returns packG(...)
export const GBUF_WGSL = /* wgsl */`
const CLASS_BLOCK: u32 = 1u;    // cube faces of the world (geometric normal is axis aligned)
const CLASS_FOLIAGE: u32 = 2u;  // thin translucent things: leaves, grass, petals (two sided, uses translucency)
const CLASS_MODEL: u32 = 3u;    // creatures, items, doors, rocks, debris
const CLASS_HAND: u32 = 4u;     // first person view model
const CLASS_FAR: u32 = 5u;      // distant terrain beyond the voxel volume
struct GOut { @location(0) albedoAO: vec4f, @location(1) normalRough: vec4f, @location(2) mat: vec4u, @location(3) vel: vec2f };
struct GSurf { albedo: vec3f, ao: f32, normal: vec3f, rough: f32, geoN: vec3f, cls: u32, metal: f32, trans: f32, emissive: f32, specCut: f32 };
fn gsurf(albedo: vec3f, normal: vec3f, rough: f32, geoN: vec3f, cls: u32) -> GSurf { return GSurf(albedo, 1.0, normal, rough, geoN, cls, 0.0, 0.0, 0.0, 0.0); }
// specCut 0..1 removes specular reflection (dry soil, litter, moss have almost none)
fn faceIndex(n: vec3f) -> u32 { let a = abs(n); if (a.x > a.y && a.x > a.z) { return select(1u, 0u, n.x > 0.0); } if (a.y > a.z) { return select(3u, 2u, n.y > 0.0); } return select(5u, 4u, n.z > 0.0); }
fn velocityOf(curRS: vec3f, prevRS: vec3f) -> vec2f { let a = F.viewProjNJ * vec4f(curRS, 1.0); let b = F.prevViewProjNJ * vec4f(prevRS, 1.0); let ca = a.xy / a.w; let cb = b.xy / b.w; return (cb - ca) * vec2f(0.5, -0.5); } // uvPrev = uv + vel
// emissive: radiance = albedo * emissive (hn units, 1 hn = 100 cd/m2), log encoded
fn packG(s: GSurf, vel: vec2f) -> GOut { var o: GOut; o.albedoAO = vec4f(s.albedo, s.ao); o.normalRough = vec4f(octEncode(s.normal), s.rough, s.specCut);
  o.mat = vec4u(s.cls | (faceIndex(s.geoN) << 4u), u32(clamp(s.metal, 0.0, 1.0) * 255.0), u32(clamp(s.trans, 0.0, 1.0) * 255.0), u32(clamp(log2(1.0 + s.emissive * 16.0) / 16.0, 0.0, 1.0) * 255.0)); o.vel = vel; return o; }
`;
