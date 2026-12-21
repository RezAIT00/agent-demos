// Per-frame uniform block. One schema generates both the WGSL struct and the JS writer. OWNER: lead.
const SCHEMA = [
  ['viewProj','mat4x4f'],      // jittered: render space -> clip (reversed-Z, infinite far)
  ['invViewProj','mat4x4f'],   // inverse of the jittered matrix
  ['viewProjNJ','mat4x4f'],    // same without jitter (use for motion vectors)
  ['prevViewProjNJ','mat4x4f'],// last frame, unjittered, already expressed in THIS frame's render space
  ['shadowVP0','mat4x4f'],['shadowVP1','mat4x4f'], // foliage shadow map cascades: render space -> light clip
  ['camPos','vec3f'],['time','f32'],         // camera in render space; seconds (wraps at 3600)
  ['prevCamPos','vec3f'],['dt','f32'],
  ['origin','vec3i'],['frame','u32'],        // world = render + origin (origin.xz multiple of 32, origin.y = 0)
  ['originWrap','vec3f'],['fovY','f32'],     // origin mod 4096, add to render-space pos for noise/texture coords
  ['camRight','vec3f'],['near','f32'],
  ['camUp','vec3f'],['aspect','f32'],
  ['camForward','vec3f'],['exposureComp','f32'],
  ['renderSize','vec2f'],['outputSize','vec2f'], // internal (G-buffer) pixels, output pixels
  ['jitter','vec2f'],['prevJitter','vec2f'],     // in internal pixels, -0.5..0.5
  ['sunDir','vec3f'],['sunAngle','f32'],     // TO the sun, unit; angular RADIUS in radians (0.00465 real)
  ['sunColor','vec3f'],['sunUp','f32'],      // illuminance at ground on a perpendicular surface (hn units, atmosphere applied); 0..1 visibility
  ['moonDir','vec3f'],['moonPhase','f32'],
  ['moonColor','vec3f'],['starVis','f32'],
  ['keyDir','vec3f'],['keyAngle','f32'],     // the one shadow casting directional light: sun by day, moon at night
  ['keyColor','vec3f'],['cloudShadowScale','f32'], // metres covered by the cloud shadow map (centred on the camera)
  ['windDir','vec2f'],['windSpeed','f32'],['gust','f32'],   // m/s; 0..1
  ['wetness','f32'],['puddle','f32'],['snow','f32'],['rain','f32'],   // all 0..1
  ['cloudCover','f32'],['fogDensity','f32'],['mist','f32'],['lightning','f32'],
  ['playerPos','vec3f'],['underwater','f32'],   // feet of the player in render space; 0/1 camera in water
  ['voxMin','vec3f'],['lightCount','u32'],      // valid voxel volume bounds in render space
  ['voxMax','vec3f'],['debugMode','u32'],
  ['farRange','f32'],['meshRange','f32'],['shadowRange0','f32'],['shadowRange1','f32'],
  ['seaLevel','f32'],['quality','u32'],['photo','u32'],['accum','u32'],  // quality 0 perf 1 high 2 ultra 3 photo; accum = accumulation index in photo mode
  ['aperture','f32'],['focusDist','f32'],['mipBias','f32'],['reset','u32'], // reset=1: history invalid this frame
];
const SZ = { mat4x4f:[64,16], vec4f:[16,16], vec3f:[12,16], vec3i:[12,16], vec2f:[8,8], f32:[4,4], u32:[4,4], i32:[4,4] };
const OFF = {}; let o = 0;
for (const [n, t] of SCHEMA) { const [s, a] = SZ[t]; o = Math.ceil(o / a) * a; OFF[n] = [o / 4, t]; o += s; }
export const FRAME_SIZE = Math.ceil(o / 16) * 16;
export const FRAME_WGSL = `struct Frame {\n${SCHEMA.map(([n, t]) => `  ${n}: ${t},`).join('\n')}\n};\n`;
export class FrameUniforms {
  constructor() { this.buf = new ArrayBuffer(FRAME_SIZE); this.f = new Float32Array(this.buf); this.u = new Uint32Array(this.buf); this.i = new Int32Array(this.buf); this.v = {}; }
  set(name, val) { const e = OFF[name]; if (!e) throw new Error('unknown frame field ' + name); const [p, t] = e; const A = t === 'u32' ? this.u : (t === 'vec3i' || t === 'i32') ? this.i : this.f;
    if (typeof val === 'number' || typeof val === 'boolean') A[p] = +val; else for (let k = 0; k < val.length; k++) A[p + k] = val[k]; this.v[name] = val; return this; }
}
