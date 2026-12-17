@group(0) @binding(0) var a: texture_2d<f32>;
@group(0) @binding(1) var b: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn mip(@builtin(global_invocation_id) g: vec3u) { let d = vec2i(textureDimensions(a)); let p = vec2i(g.xy) * 2; var c = vec4f(0); for (var i = 0; i < 4; i++) { c += textureLoad(a, min(p + vec2i(i & 1, i >> 1), d - 1), 0); } textureStore(b, g.xy, c * .25); }
