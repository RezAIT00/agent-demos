// Device, helpers, GPU timers. OWNER: lead.
export class GPU {
  static async create(canvas) {
    if (!navigator.gpu) throw new Error('WebGPU is not available in this browser');
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('No WebGPU adapter was found');
    const want = ['timestamp-query','float32-filterable','shader-f16','indirect-first-instance','rg11b10ufloat-renderable','texture-compression-bc','subgroups','bgra8unorm-storage'];
    const lim = {}; for (const k of ['maxTextureDimension2D','maxTextureDimension3D','maxTextureArrayLayers','maxSampledTexturesPerShaderStage','maxSamplersPerShaderStage','maxStorageBuffersPerShaderStage','maxStorageTexturesPerShaderStage','maxStorageBufferBindingSize','maxBufferSize','maxColorAttachmentBytesPerSample','maxComputeInvocationsPerWorkgroup','maxComputeWorkgroupStorageSize','maxComputeWorkgroupSizeX','maxComputeWorkgroupSizeY']) lim[k] = adapter.limits[k];
    const device = await adapter.requestDevice({ requiredFeatures: want.filter(f => adapter.features.has(f)), requiredLimits: lim });
    const g = new GPU(); g.adapter = adapter; g.device = device; g.queue = device.queue; g.canvas = canvas; g.info = adapter.info; g.lost = false;
    g.has = f => device.features.has(f);
    device.addEventListener('uncapturederror', e => { g.errorCount = (g.errorCount || 0) + 1; if (g.errorCount < 30) console.error('WEBGPU ' + e.error.message); });
    device.lost.then(i => { g.lost = true; if (i.reason !== 'destroyed' || g.testLoss) { console.error('DEVICE LOST ' + i.message); g.onLost?.(i); } });
    if (canvas) { g.ctx = canvas.getContext('webgpu'); g.format = navigator.gpu.getPreferredCanvasFormat(); g.ctx.configure({ device, format: g.format, alphaMode: 'opaque', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }); }
    g.timers = new Timers(g); return g;
  }
  module(label, code) {
    const m = this.device.createShaderModule({ label, code });
    m.getCompilationInfo().then(i => { for (const x of i.messages) if (x.type === 'error') { const L = code.split('\n'); console.error(`WGSL ${label}:${x.lineNum}:${x.linePos} ${x.message}\n` + L.slice(Math.max(0, x.lineNum - 3), x.lineNum + 1).join('\n')); } });
    return m;
  }
  buffer(label, size, usage, data) { const b = this.device.createBuffer({ label, size: Math.max(16, Math.ceil(size / 4) * 4), usage: usage | GPUBufferUsage.COPY_DST }); if (data) this.queue.writeBuffer(b, 0, data.buffer || data, data.byteOffset || 0, data.byteLength); return b; }
  storage(label, size, data) { return this.buffer(label, size, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC, data); }
  uniform(label, size, data) { return this.buffer(label, size, GPUBufferUsage.UNIFORM, data); }
  // usage default: sampled + storage + copy. Add GPUTextureUsage.RENDER_ATTACHMENT for targets (renderable:true)
  tex(label, format, w, h, { d = 1, mips = 1, dim = '2d', storage = true, renderable = false, usage = 0 } = {}) {
    const U = GPUTextureUsage; return this.device.createTexture({ label, format, size: [w, h, d], mipLevelCount: mips, dimension: dim, usage: U.TEXTURE_BINDING | U.COPY_DST | U.COPY_SRC | (storage ? U.STORAGE_BINDING : 0) | (renderable ? U.RENDER_ATTACHMENT : 0) | usage }); }
  // entries: array of e.g. {tex:'float'|'uint'|'depth'|'unfilterable', dim:'2d'}, {storageTex:'rgba16float', dim, access}, {uniform:1}, {read:1}, {rw:1}, {sampler:'filtering'|'comparison'}
  layout(label, entries, visibility) {
    const V = GPUShaderStage, all = V.VERTEX | V.FRAGMENT | V.COMPUTE;
    return this.device.createBindGroupLayout({ label, entries: entries.map((e, binding) => { let vis = e.vis || visibility || all; const o = { binding, visibility: vis };
      if (e.tex) o.texture = { sampleType: { float: 'float', uint: 'uint', depth: 'depth', unfilterable: 'unfilterable-float', sint: 'sint' }[e.tex], viewDimension: e.dim || '2d' };
      else if (e.storageTex) { o.storageTexture = { format: e.storageTex, access: e.access || 'write-only', viewDimension: e.dim || '2d' }; o.visibility &= ~V.VERTEX; }
      else if (e.uniform) o.buffer = { type: 'uniform' }; else if (e.read) o.buffer = { type: 'read-only-storage' };
      else if (e.rw) { o.buffer = { type: 'storage' }; o.visibility &= ~V.VERTEX; } else if (e.sampler) o.sampler = { type: e.sampler }; return o; }) }); }
  // resources: GPUBuffer | GPUTexture | GPUTextureView | GPUSampler
  group(label, layout, resources) { return this.device.createBindGroup({ label, layout, entries: resources.map((r, binding) => ({ binding, resource: r instanceof GPUBuffer ? { buffer: r } : r instanceof GPUTexture ? r.createView(r.dimension === '3d' ? {} : { dimension: r.depthOrArrayLayers > 1 ? '2d-array' : '2d' }) : r })) }); }
  compute(label, code, layouts, entryPoint = 'main', constants) { return this.device.createComputePipeline({ label, layout: this.device.createPipelineLayout({ bindGroupLayouts: layouts }), compute: { module: typeof code === 'string' ? this.module(label, code) : code, entryPoint, constants } }); }
  render(label, { code, layouts, vs = 'vs', fs = 'fs', targets, depth, topology = 'triangle-list', cull = 'none' }) { const module = typeof code === 'string' ? this.module(label, code) : code;
    return this.device.createRenderPipeline({ label, layout: this.device.createPipelineLayout({ bindGroupLayouts: layouts }), vertex: { module, entryPoint: vs }, fragment: targets ? { module, entryPoint: fs, targets: targets.map(t => typeof t === 'string' ? { format: t } : t) } : undefined, primitive: { topology, cullMode: cull }, depthStencil: depth }); }
  // Generates mips for 2d / 2d-array textures (renderable float or unorm formats)
  genMips(tex, layers = tex.depthOrArrayLayers) {
    const key = tex.format; this._mp ??= {};
    this._mp[key] ??= (() => { const m = this.module('mips', `@group(0) @binding(0) var t:texture_2d<f32>;@group(0) @binding(1) var s:sampler;struct O{@builtin(position) p:vec4f,@location(0) u:vec2f};@vertex fn vs(@builtin(vertex_index) i:u32)->O{let q=vec2f(f32((i<<1u)&2u),f32(i&2u));var o:O;o.p=vec4f(q*2.-1.,0.,1.);o.u=vec2f(q.x,1.-q.y);return o;}@fragment fn fs(i:O)->@location(0) vec4f{return textureSampleLevel(t,s,i.u,0.);}`); return this.device.createRenderPipeline({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format: key }] } }); })();
    const p = this._mp[key], samp = this._ms ??= this.device.createSampler({ minFilter: 'linear', magFilter: 'linear' }), enc = this.device.createCommandEncoder();
    for (let l = 0; l < layers; l++) for (let m = 1; m < tex.mipLevelCount; m++) { const v = (k) => tex.createView({ dimension: '2d', baseArrayLayer: l, arrayLayerCount: 1, baseMipLevel: k, mipLevelCount: 1 }); const r = enc.beginRenderPass({ colorAttachments: [{ view: v(m), loadOp: 'clear', storeOp: 'store' }] }); r.setPipeline(p); r.setBindGroup(0, this.device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: v(m - 1) }, { binding: 1, resource: samp }] })); r.draw(3); r.end(); }
    this.queue.submit([enc.finish()]);
  }
}
// usage: const p = encoder.beginComputePass({ label, timestampWrites: gpu.timers.span('name') })
class Timers {
  constructor(g) { this.g = g; this.on = g.device.features.has('timestamp-query'); this.ms = {}; this.names = []; this.N = 96; if (!this.on) return;
    this.qs = g.device.createQuerySet({ type: 'timestamp', count: this.N * 2 }); this.res = g.device.createBuffer({ size: this.N * 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }); this.free = [0, 1, 2, 3].map(() => g.device.createBuffer({ size: this.N * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })); }
  begin() { this.names = []; }
  span(name) { if (!this.on || this.names.length >= this.N) return undefined; const i = this.names.push(name) - 1; return { querySet: this.qs, beginningOfPassWriteIndex: i * 2, endOfPassWriteIndex: i * 2 + 1 }; }
  resolve(enc) { this.pending = null; if (!this.on || !this.names.length || !this.free.length) return; const b = this.free.pop(); enc.resolveQuerySet(this.qs, 0, this.names.length * 2, this.res, 0); enc.copyBufferToBuffer(this.res, 0, b, 0, this.names.length * 16); this.pending = { b, names: this.names.slice() }; }
  after() { const p = this.pending; if (!p) return; this.pending = null; p.b.mapAsync(GPUMapMode.READ).then(() => { const t = new BigInt64Array(p.b.getMappedRange()); const s = {}; let lo = null, hi = null; p.names.forEach((n, i) => { const a = t[i * 2], b = t[i * 2 + 1]; const d = Number(b - a) / 1e6; if (d >= 0 && d < 1000) { s[n] = (s[n] || 0) + d; if (lo === null || a < lo) lo = a; if (hi === null || b > hi) hi = b; } }); for (const n in this.ms) if (!(n in s)) delete this.ms[n]; for (const n in s) this.ms[n] = this.ms[n] === undefined ? s[n] : this.ms[n] * 0.9 + s[n] * 0.1; if (lo !== null) { const tot = Number(hi - lo) / 1e6; this.total = this.total ? this.total * 0.9 + tot * 0.1 : tot; } p.b.unmap(); this.free.push(p.b); }).catch(() => {}); }
}
