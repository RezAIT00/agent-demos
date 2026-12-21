// OWNER: agent B. Placed inside COMMON_WGSL. May use group 0 bindings (skyViewTex, transmittanceTex, skySH, F, sampLin) only.
// skyViewTex is an atlas 1024x384: rows 0..255 = panorama WITH volumetric clouds, rows 256..383 (256 wide) = clear sky only.
export const ATM_WGSL = /* wgsl */`
const ATM_RG = 6360.0; const ATM_RT = 6460.0; // km
const ATM_SUN_E = vec3f(1331.0, 1280.0, 1235.0); // hn, top of the atmosphere
fn atmTransUV(h: f32, mu: f32) -> vec2f { let H2 = ATM_RT * ATM_RT - ATM_RG * ATM_RG; let H = sqrt(H2); let hh = max(h, 0.0); let rho2 = hh * (2.0 * ATM_RG + hh); let rho = sqrt(rho2); let r = ATM_RG + hh;
  let disc = max(0.0, r * r * mu * mu - rho2 + H2); let d = max(0.0, -r * mu + sqrt(disc)); let dMin = ATM_RT - r; let dMax = rho + H; return vec2f(0.5 / 256.0 + clamp((d - dMin) / (dMax - dMin), 0.0, 1.0) * (255.0 / 256.0), 0.5 / 64.0 + clamp(rho / H, 0.0, 1.0) * (63.0 / 64.0)); }
fn atmHorizonMu(h: f32) -> f32 { let r = ATM_RG + max(h, 0.0); return -sqrt(max(0.0, 1.0 - (ATM_RG / r) * (ATM_RG / r))); }
// elevation mapping shared by both panoramas: fine near the horizon
fn skyV(y: f32) -> f32 { let l = asin(clamp(y, -1.0, 1.0)) / 1.5707963; return 0.5 + 0.5 * sign(l) * sqrt(abs(l)); }
fn skyDirFromUV(u: f32, v: f32) -> vec3f { let c = v * 2.0 - 1.0; let l = sign(c) * c * c * 1.5707963; let a = (u - 0.5) * 6.2831853; return vec3f(cos(l) * cos(a), sin(l), cos(l) * sin(a)); }
fn skyU(d: vec3f) -> f32 { return atan2(d.z, d.x + select(0.0, 1e-7, abs(d.x) + abs(d.z) < 1e-6)) / 6.2831853 + 0.5; }
fn skyUVCloudy(d: vec3f) -> vec2f { return vec2f((0.5 + skyU(d) * 1023.0) / 1024.0, (0.5 + skyV(d.y) * 255.0) / 384.0); }
fn skyUVClear(d: vec3f) -> vec2f { return vec2f((0.5 + skyU(d) * 255.0) / 1024.0, (256.5 + skyV(d.y) * 127.0) / 384.0); }
`;
export const SKY_WGSL = /* wgsl */`
${ATM_WGSL}
// transmittance to space at height h (m, world) toward d
fn skyTransmittance(hm: f32, y: f32) -> vec3f { let h = max(hm, 0.0) * 0.001; let mh = atmHorizonMu(h); return textureSampleLevel(transmittanceTex, sampLin, atmTransUV(h, max(y, mh + 0.0005)), 0.0).rgb * smoothstep(mh - 0.006, mh + 0.004, y); }
// sky radiance (hn) for a direction, without the sun disk, with the slowly updated volumetric cloud panorama. Used by GI, reflections, fog.
fn skyRadiance(d: vec3f) -> vec3f { return textureSampleLevel(skyViewTex, sampLin, skyUVCloudy(d), 0.0).rgb; }
fn skyClear(d: vec3f) -> vec3f { return textureSampleLevel(skyViewTex, sampLin, skyUVClear(d), 0.0).rgb; }
fn skyPole() -> vec3f { return vec3f(0.0, 0.66913, -0.74314); }
fn skyStars(d: vec3f) -> vec3f {
  let pole = skyPole(); let sx = normalize(F.sunDir - pole * dot(F.sunDir, pole)); let sz = cross(sx, pole); let c = vec3f(dot(d, sx), dot(d, pole), dot(d, sz)); // rotates with the sidereal day
  let a = abs(c); var uv: vec2f; var f = 0u; if (a.x >= a.y && a.x >= a.z) { uv = c.yz / a.x; f = select(1u, 0u, c.x > 0.0); } else if (a.y >= a.z) { uv = c.xz / a.y; f = select(3u, 2u, c.y > 0.0); } else { uv = c.xy / a.z; f = select(5u, 4u, c.z > 0.0); }
  let px = 1.15 * F.fovY / F.renderSize.y; var L = vec3f(0.0);
  for (var k = 0u; k < 2u; k++) { let G = select(38.0, 71.0, k == 1u); let g = (uv * 0.5 + 0.5) * G; let cell = floor(g); let r = rnd4(hash3i(vec3i(vec2i(cell), i32(f + k * 8u)))); let r2 = rnd4(hash3i(vec3i(vec2i(cell) + 977, i32(f + k * 8u))));
    let m = select(6.6, 7.6, k == 1u) + 2.0 * log(max(r.x, 1e-5)) * 0.4342945; let sp = cell + 0.1 + 0.8 * r.yz; let suv = (sp / G) * 2.0 - 1.0; let s3 = normalize(vec3f(suv, 1.0)); let q3 = normalize(vec3f(uv, 1.0)); let ang = length(s3 - q3);
    let e = 2.6e-8 * pow(10.0, -0.4 * m) * 32.0; let core = exp(-ang * ang / (0.5 * px * px)) / (1.5708 * px * px); let t = r2.x; let tint = mix(vec3f(1.0, 0.78, 0.55), vec3f(0.72, 0.84, 1.15), smoothstep(0.1, 0.6, t));
    let tw = 1.0 + 0.35 * (1.0 - sat(d.y * 1.6)) * sin(F.time * (5.0 + 9.0 * r2.y) + r2.z * 40.0); L += tint * (e * core * tw); }
  // the Milky Way: a tilted great circle with a brighter core and dark dust lanes
  let mn = normalize(vec3f(0.46, 0.52, -0.72)); let b = dot(c, mn); let lx = normalize(cross(mn, vec3f(0.0, 1.0, 0.0))); let lon = atan2(dot(c, cross(mn, lx)), dot(c, lx)); let core = exp(-lon * lon * 0.9);
  if (abs(b) < 0.45) { let n1 = fbm3(c * 5.0 + 11.0, 4); let n2 = fbm3(c * 16.0 + 31.0, 4); let w = 0.105 + 0.07 * core; let band = exp(-b * b / (w * w)); let dust = smoothstep(0.42, 0.66, fbm3(c * 7.5 + 57.0 + n1, 5)) * exp(-b * b / (w * w * 0.22));
    let glow = band * (0.35 + 0.9 * core) * (0.45 + 0.75 * n1) * (0.75 + 0.5 * n2) * (1.0 - 0.8 * dust); L += vec3f(1.02, 1.0, 1.10) * mix(1.3e-4, 7.0e-4, sat(F.moonColor.g * 30.0)) * glow; }
  return L; }
fn skyMoon(d: vec3f) -> vec4f { let R = 0.0059; let q = d - F.moonDir; let ang = length(q); if (ang > R * 1.2) { return vec4f(0.0); }
  let bx = normalize(cross(vec3f(0.0, 1.0, 0.001), F.moonDir)); let by = cross(F.moonDir, bx); let p = vec2f(dot(q, bx), dot(q, by)) / R; let r2 = dot(p, p); let px = F.fovY / F.renderSize.y / R; let cover = 1.0 - smoothstep(1.0 - px, 1.0 + px, sqrt(r2));
  let z = sqrt(max(0.0, 1.0 - r2)); let n = normalize(bx * p.x + by * p.y - F.moonDir * z); let l = dot(n, F.sunDir); let lit = pow(sat(l * 1.02 + 0.01), 0.42);
  let mp = vec3f(p * 1.7, z * 1.7) + vec3f(4.3, 9.1, 2.2); let maria = smoothstep(0.40, 0.66, fbm3(mp, 4) + 0.12 * (p.y - 0.3 * p.x)); let fine = fbm3(mp * 7.0, 4); let crat = smoothstep(0.62, 0.80, fbm3(mp * 4.3 + 7.0, 3));
  let alb = mix(1.0, 0.52, maria) * (0.80 + 0.36 * fine) + 0.18 * crat; return vec4f(vec3f(1.0, 0.965, 0.90) * alb * (lit + 0.004), cover); }
// what the camera sees where nothing was drawn: clear sky + sun disk + moon + stars (volumetric clouds are composited later by the atmosphere pass)
fn skyBackground(d: vec3f) -> vec3f { let camY = F.camPos.y; var L = skyClear(d); let T = skyTransmittance(camY, d.y);
  if (F.starVis > 0.002 && d.y > -0.02) { L += skyStars(d) * F.starVis * T; }
  let m = skyMoon(d); if (m.a > 0.0) { L += m.rgb * m.a * T * mix(22.0, 0.035, F.starVis); }
  let a = length(d - F.sunDir); let px = F.fovY / F.renderSize.y; let R = F.sunAngle; if (a < R + px) { let r = sat(a / R); let mu = sqrt(1.0 - r * r * 0.999); let limb = pow(vec3f(mu), vec3f(0.42, 0.52, 0.65)); let c = ATM_SUN_E / (PI * R * R) * T * limb; L += c * min(1.0, 52000.0 / max(1.0, max(c.r, max(c.g, c.b)))) * (1.0 - smoothstep(R - 0.5 * px, R + 0.5 * px, a)); }
  return L; }
`;
