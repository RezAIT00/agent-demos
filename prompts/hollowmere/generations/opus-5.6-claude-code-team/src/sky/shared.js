// Own uniform block shared by all sky passes. OWNER: agent B.
export const SKYU_WGSL = /* wgsl */`
struct SkyU {
  toa: vec4f,    // sun illuminance above the atmosphere (hn), w = aerosol scale
  moon: vec4f,   // moon illuminance above the atmosphere, w = camera height km
  cl0: vec4f,    // world offset to add to render-space xz for cloud coordinates, cloud base m, cloud top m
  cl1: vec4f,    // cover, type, density, cirrus
  haze: vec4f,   // aerosol extinction 1/m, scale height m, fog extinction, fog scale height m
  mist: vec4f,   // mist extinction 1/m, reference height y, thickness m, snowfall 0..1
  flash: vec4f,  // lightning: render-space x, z, intensity, seconds
  misc: vec4f,   // frame, cloud block size, reset, moon is key
  wind: vec4f,   // air offset x, z (m), cloud noise evolution, storminess
  water: vec4f,  // wind sea amplitude, glitter, foam, seconds
  size: vec4f,   // froxel grid x, y, z, far distance
  extra: vec4f,  // humid air near the ground 1/m, rainbow, debug bits, free
  drift: vec4f,  // cloud movement since the last frame x, z (m)
};
`;
export const FS_VS = /* wgsl */`struct FSO { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> FSO { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); var o: FSO; o.p = vec4f(q * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(q.x, 1.0 - q.y); return o; }
`;
