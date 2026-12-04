// ---------------------------------------------------------------- tiny WebGPU helpers (no libraries)
const UNIFORM_FIELDS = ['camRight', 'camUp', 'camFwd', 'camPlanet', 'camSite', 'sun', 'sunCol', 'jitter', 'res', 'front', 'frontT',
  'wind', 'storm', 'tide', 'tide2', 'moon', 'moonB', 'moonAxis', 'orbit', 'orbitN', 'curl', 'flags', 'shadowMap', 'misc', 'star',
  'starCol', 'shock', 'neb', 'aur', 'aur2', 'rain', 'spout1', 'spout2', 'extra', 'launch', 'motion',
  'wvA', 'wvB', 'wvC', 'bnA', 'bnB', 'bnC', 'stA', 'trA', 'shA', 'shB'];
const MAX_LIGHTS = 8;
const U_FLOATS = (UNIFORM_FIELDS.length + MAX_LIGHTS * 2) * 4;
const GLOBAL_WGSL = `struct Uni {\n${UNIFORM_FIELDS.map(f => `  ${f}: vec4f,`).join('\n')}\n  lights: array<vec4f, ${MAX_LIGHTS * 2}>,\n}
@group(0) @binding(0) var<uniform> U: Uni;
@group(0) @binding(1) var sRep: sampler;
@group(0) @binding(2) var sClamp: sampler;
@group(0) @binding(3) var tTrans: texture_2d<f32>;
@group(0) @binding(4) var tMS: texture_2d<f32>;
@group(0) @binding(5) var tNoise: texture_3d<f32>;
@group(0) @binding(6) var tDetail: texture_3d<f32>;
@group(0) @binding(7) var tWeather: texture_cube<f32>;
@group(0) @binding(8) var tTerrain: texture_2d<f32>;
@group(0) @binding(9) var tMoon: texture_cube<f32>;
`;

const worldShader = (...parts) => [SHADERS.common, GLOBAL_WGSL, SHADERS.world, SHADERS.clouds, ...parts.map(p => SHADERS[p])].join('\n');

class Gpu {
  constructor(device) { this.device = device; this.modules = []; }
  static async create() {
    if (!navigator.gpu) throw new Error('WebGPU is not available in this browser');
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('no WebGPU adapter');
    const lim = adapter.limits;
    const device = await adapter.requestDevice({
      requiredFeatures: ['float32-filterable', 'float32-blendable'].filter(f => adapter.features.has(f)),
      requiredLimits: {
        maxStorageBufferBindingSize: lim.maxStorageBufferBindingSize, maxBufferSize: lim.maxBufferSize,
        maxStorageBuffersPerShaderStage: Math.min(10, lim.maxStorageBuffersPerShaderStage),
        maxSampledTexturesPerShaderStage: Math.min(24, lim.maxSampledTexturesPerShaderStage),
        maxStorageTexturesPerShaderStage: Math.min(8, lim.maxStorageTexturesPerShaderStage),
        maxColorAttachmentBytesPerSample: Math.min(32, lim.maxColorAttachmentBytesPerSample),
      },
    });
    const g = new Gpu(device);
    g.adapterInfo = adapter.info;
    device.addEventListener('uncapturederror', e => { console.error('GPU error: ' + e.error.message); g.error = g.error || e.error.message; });
    device.lost.then(i => { console.error('GPU device lost: ' + i.message); g.error = 'device lost: ' + i.message; });
    return g;
  }
  module(code, label) {
    const m = this.device.createShaderModule({ code, label });
    this.modules.push({ m, label, code });
    return m;
  }
  async checkModules() {
    const errors = [];
    for (const { m, label, code } of this.modules) {
      const info = await m.getCompilationInfo();
      for (const msg of info.messages) {
        if (msg.type !== 'error') continue;
        const line = code.split('\n')[msg.lineNum - 1] || '';
        errors.push(`${label}:${msg.lineNum}:${msg.linePos} ${msg.message}\n    ${line.trim()}`);
      }
    }
    if (errors.length) throw new Error('WGSL errors:\n' + errors.slice(0, 12).join('\n'));
  }
  buffer(size, usage, data) {
    const b = this.device.createBuffer({ size: Math.ceil(size / 4) * 4, usage, mappedAtCreation: false });
    if (data) this.device.queue.writeBuffer(b, 0, data);
    return b;
  }
  storage(sizeOrData, extra = 0) {
    const data = typeof sizeOrData === 'number' ? null : sizeOrData;
    return this.buffer(data ? data.byteLength : sizeOrData, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC | extra, data);
  }
  uniform(size) { return this.buffer(size, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST); }
  texture(w, h, format, usage, extra = {}) {
    return this.device.createTexture({ size: [w, h, extra.layers || extra.depth || 1], format, usage, dimension: extra.depth ? '3d' : '2d' });
  }
  // bind group layout from [[binding, kind]]
  layout(entries, visibility) {
    const E = entries.map(([binding, kind]) => {
      const e = { binding, visibility: visibility ?? (GPUShaderStage.COMPUTE) };
      const [k, fmt] = kind.split(':');
      if (k === 'uniform') e.buffer = { type: 'uniform' };
      else if (k === 'sro') e.buffer = { type: 'read-only-storage' };
      else if (k === 'srw') e.buffer = { type: 'storage' };
      else if (k === 'tex') e.texture = { sampleType: 'float' };
      else if (k === 'unfilt') e.texture = { sampleType: 'unfilterable-float' };
      else if (k === 'texarr') e.texture = { sampleType: 'float', viewDimension: '2d-array' };
      else if (k === 'tex3d') e.texture = { sampleType: 'float', viewDimension: '3d' };
      else if (k === 'cube') e.texture = { sampleType: 'float', viewDimension: 'cube' };
      else if (k === 'samp') e.sampler = { type: 'filtering' };
      else if (k === 'st') e.storageTexture = { format: fmt, access: 'write-only' };
      else if (k === 'starr') e.storageTexture = { format: fmt, access: 'write-only', viewDimension: '2d-array' };
      else if (k === 'st3d') e.storageTexture = { format: fmt, access: 'write-only', viewDimension: '3d' };
      else throw new Error('unknown binding kind ' + kind);
      return e;
    });
    return this.device.createBindGroupLayout({ entries: E });
  }
  group(layout, resources) {
    return this.device.createBindGroup({
      layout,
      entries: Object.entries(resources).map(([b, r]) => ({ binding: Number(b), resource: r instanceof GPUBuffer ? { buffer: r } : r })),
    });
  }
  computePipeline(module, entryPoint, layouts) {
    return this.device.createComputePipeline({ layout: this.device.createPipelineLayout({ bindGroupLayouts: layouts }), compute: { module, entryPoint } });
  }
  renderPipeline(module, vs, fs, layouts, targets, opts = {}) {
    return this.device.createRenderPipeline({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: layouts }),
      vertex: { module, entryPoint: vs },
      fragment: { module, entryPoint: fs, targets },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: opts.depth ? { format: 'depth32float', depthWriteEnabled: opts.depthWrite ?? true, depthCompare: opts.compare || 'greater' } : undefined,
    });
  }
  gridIndices(cols, rows) {
    const idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
    let k = 0;
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      idx[k++] = a; idx[k++] = d; idx[k++] = b; idx[k++] = b; idx[k++] = d; idx[k++] = e;
    }
    return { buffer: this.buffer(idx.byteLength, GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST, idx), count: idx.length };
  }
  run(encode) {
    const enc = this.device.createCommandEncoder();
    encode(enc);
    this.device.queue.submit([enc.finish()]);
  }
}
