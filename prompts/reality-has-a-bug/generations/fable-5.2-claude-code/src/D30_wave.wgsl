// a 210 m tile of open water: 150 travelling waves that all wrap. x height, yz slope, w crest sharpness
@group(0) @binding(0) var oW: texture_storage_2d<rgba16float, write>;
@group(0) @binding(1) var<uniform> q: vec4f;
@group(0) @binding(2) var<storage, read> w: array<vec4f>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let p = (vec2f(g.xy) + .5) / 512.0; var h = 0.0; var s = vec2f(0); var c = 0.0; let n = arrayLength(&w) / 2u; for (var i = 0u; i < n; i++) { let a = w[i * 2u]; let b = w[i * 2u + 1u]; let ph = dot(a.xy, p) * 6.2831853 + a.w * q.x + b.x; let sn = sin(ph); let cs = cos(ph); h += a.z * sn; let k = a.xy * (6.2831853 / 210.0); s += k * a.z * cs; c += a.z * dot(k, k) / max(length(k), 1e-4) * sn; } textureStore(oW, g.xy, vec4f(h, s, clamp(c * 1.8 + .5, 0.0, 1.0))); }
