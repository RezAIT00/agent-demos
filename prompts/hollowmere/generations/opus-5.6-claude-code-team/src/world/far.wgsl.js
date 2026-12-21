// OWNER: agent A. Placed inside COMMON_WGSL. May use group 0 bindings (farHeightTex, farColorTex, F, sampLin) only.
export const FAR_WGSL = /* wgsl */`
// height of the distant clip levels at a render-space point; -1000 outside
fn farLevel(p: vec3f) -> i32 { let q = abs(p.xz - F.camPos.xz); let m = max(q.x, q.y); if (m < 420.0) { return 0; } if (m < 850.0) { return 1; } if (m < 1700.0) { return 2; } if (m < 3400.0) { return 3; } if (m < 6800.0) { return 4; } return -1; }
fn farHeight(p: vec3f, l: i32) -> f32 { let cs = f32(2 << u32(l)); let w = vec2f(F.origin.xz & vec2i((1024 << u32(l)) - 1)) + p.xz; return textureSampleLevel(farHeightTex, sampRep, (w / cs + 0.5) / 512.0, l, 0.0).r; }
fn farExit(p: vec3f, d: vec3f) -> f32 { if (any(p.xz < F.voxMin.xz + 12.0) || any(p.xz > F.voxMax.xz - 12.0)) { return 0.0; } let s = select(vec3f(-1.0), vec3f(1.0), d >= vec3f(0.0)); let dd = max(abs(d), vec3f(1e-5)); let t = (select(p - F.voxMin, F.voxMax - p, s > vec3f(0.0)) - 14.0) / dd; return max(0.0, min(t.x, t.z)); }
// 1 = the ray p + d*t leaves without hitting distant terrain (outside the voxel volume), 0 = blocked, soft edge from the light's size
fn farShadow(p: vec3f, d: vec3f) -> f32 { if (d.y > 0.0 && p.y > 250.0) { return 1.0; } var t = farExit(p, d); let own = t == 0.0; if (own) { t = 6.0 + 0.01 * distance(p, F.camPos); } var vis = 1.0; let top = 262.0;
  for (var i = 0; i < 36; i++) { let q = p + d * t; if (q.y > top || q.y < 0.0) { break; } let l = farLevel(q); if (l < 0) { break; } let cs = f32(2 << u32(l)); let g = q.y - farHeight(q, l) + select(0.0, 1.5, own); vis = min(vis, sat(0.5 + g / (t * F.keyAngle * 2.0 + 1.0 + 0.5 * cs))); if (vis <= 0.0) { return 0.0; } t += max(cs * 1.1, max(t * 0.045, g * 0.55)); } return vis; }
// distant terrain hit for reflection and GI rays that leave the voxel volume: returns vec4(albedo, t) or t<0 for a miss
fn farTrace(p: vec3f, d: vec3f) -> vec4f { if (d.y > 0.35 || (d.y >= 0.0 && p.y > 250.0)) { return vec4f(0.0, 0.0, 0.0, -1.0); } var t = farExit(p, d) + 4.0; var pt = t; for (var i = 0; i < 28; i++) { let q = p + d * t; if (q.y > 262.0 && d.y >= 0.0) { break; } let l = farLevel(q); if (l < 0) { break; } let cs = f32(2 << u32(l)); let g = q.y - farHeight(q, l);
    if (g < 0.0) { var a = pt; var b = t; for (var k = 0; k < 4; k++) { let m = 0.5 * (a + b); let r = p + d * m; if (r.y < farHeight(r, l)) { b = m; } else { a = m; } } let r = p + d * b; let w = vec2f(F.origin.xz & vec2i((1024 << u32(l)) - 1)) + r.xz; let c = textureSampleLevel(farColorTex, sampRep, (w / cs + 0.5) / 512.0, l, 0.0).rgb; return vec4f(c * c, b); }
    pt = t; t += max(cs * 1.2, max(t * 0.06, g * 0.6)); } return vec4f(0.0, 0.0, 0.0, -1.0); }
`;
