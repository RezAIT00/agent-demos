// Sky, clouds, volumetric light, water and precipitation. OWNER: agent B.
import { SKYU_WGSL } from './shared.js';
import { TRANS_WGSL, MS_WGSL, SKYVIEW_WGSL, PANO_WGSL, SH_WGSL } from './luts.wgsl.js';
import { FROXEL_WGSL, FROXINT_WGSL, COMPOSITE_WGSL } from './fog.wgsl.js';
import { Clouds } from './clouds.js'; import { Water } from './water.js'; import { Precip } from './precip.js';
import { SUN_E } from './env.js';
let uid = 1; const ids = new WeakMap(), idOf = o => { let i = ids.get(o); if (!i) ids.set(o, i = uid++); return i; };
export class Atmosphere {
  constructor({ gpu, scene }) { this.gpu = gpu; this.scene = scene; this.groups = new Map(); this.frame = 0; this.u = new Float32Array(52); this.uBuf = gpu.uniform('skyU', 208); this.mieDone = -1; this.w = 0; this.h = 0; this.sections = 0; this.settings = { volumetrics: true, clouds: true, water: true }; this.env = null; this.resetFrames = 2; }
  // bind groups cached by resource identity
  bg(label, layout, res) { const key = label + '|' + res.map(idOf).join(','); let g = this.groups.get(key); if (!g) { if (this.groups.size > 600) this.groups.clear(); g = this.gpu.group(label, layout, res); this.groups.set(key, g); } return g; }
  async init() {
    const g = this.gpu, f16 = { storageTex: 'rgba16float' }, U = { uniform: 1 }, T = { tex: 'float' }, S = { sampler: 'filtering' }, C = GPUShaderStage.COMPUTE;
    this.samp = g.device.createSampler({ minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear' });
    this.trans = g.tex('transmittance', 'rgba16float', 256, 64); this.ms = g.tex('multiscatter', 'rgba16float', 32, 32); this.clear = g.tex('skyClear', 'rgba16float', 256, 128); this.pano = g.tex('skyPano', 'rgba16float', 1024, 384); this.sh = g.storage('skySH', 128);
    this.L3 = g.layout('lut3', [U, U, S, f16], C); this.L4 = g.layout('lut4', [U, U, S, f16, T], C); this.L5 = g.layout('lut5', [U, U, S, f16, T, T], C); this.LSH = g.layout('lutSH', [U, U, S, { rw: 1 }, T], C);
    this.pTrans = g.compute('trans', TRANS_WGSL, [this.L3]); this.pMS = g.compute('ms', MS_WGSL, [this.L4]); this.pView = g.compute('skyview', SKYVIEW_WGSL, [this.L5]); this.pPano = g.compute('pano', PANO_WGSL, [this.L5]); this.pSH = g.compute('skysh', SH_WGSL, [this.LSH]);
    const s = this.scene; s.set('skyView', this.pano); s.set('transmittance', this.trans); s.set('skySH', this.sh); s.skyLight = this.sh;
    this.clouds = new Clouds(this); await this.clouds.init(); this.water = new Water(this); await this.water.init(); this.precip = new Precip(this); await this.precip.init();
    const T3 = { tex: 'float', dim: '3d' }, S3 = { storageTex: 'rgba16float', dim: '3d' };
    this.LF = g.layout('froxel', [U, T3, S3, T3, T], C); this.LI = g.layout('froxint', [U, T3, S3, T3], C); this.LC = g.layout('fogcomp', [U, T, { tex: 'depth' }, T3, T3, T], GPUShaderStage.FRAGMENT);
    this.pFrox = g.compute('froxel', FROXEL_WGSL, [s.layout, this.LF]); this.pInt = g.compute('froxint', FROXINT_WGSL, [s.layout, this.LI]); this.pComp = g.render('fogcomp', { code: COMPOSITE_WGSL, layouts: [s.layout, this.LC], targets: ['rgba16float'] });
  }
  resize(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; const g = this.gpu; for (const t of [this.tmp, this.frA, this.frB, this.frI]) t?.destroy(); this.groups.clear();
    this.tmp = g.tex('hdrTmp', 'rgba16float', w, h, { storage: false, renderable: true }); const gy = Math.max(45, Math.min(68, Math.round(h / 13))), gx = Math.max(48, Math.min(184, Math.round(gy * w / h))), gz = 52; this.grid = [gx, gy, gz];
    const m = n => g.tex(n, 'rgba16float', gx, gy, { d: gz, dim: '3d' }); this.frA = m('froxA'); this.frB = m('froxB'); this.frI = m('froxI'); this.clouds.resize(w, h); this.resetFrames = 2; }
  setSection(cx, cy, cz, faces) { this.water?.setSection(cx, cy, cz, faces); }
  // reference height of the valley floors near the camera, so mist lies in the low ground wherever the player is
  findMistBase(cam) { const w = this.world || globalThis.__vx?.world; if (!w?.heightAt) return; const now = performance.now(), far = !this.mb || Math.hypot(cam[0] - this.mb[0], cam[2] - this.mb[2]) > 400; if (!far && now - this.mbT < 1500) return; this.mbT = now; const L = []; try { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) L.push(w.heightAt(Math.floor(cam[0] + i * 45), Math.floor(cam[2] + j * 45))); } catch { return; } L.sort((a, b) => a - b); const t = Math.max(65, L[Math.floor(L.length * 0.14)]) + 1; this.mistBase = this.mb && !far ? this.mistBase + (t - this.mistBase) * 0.25 : t; this.mb = cam.slice(); }
  // height of the water surface above a submerged camera (lakes lie at any height)
  waterTop(cam, o) { const w = this.world || globalThis.__vx?.world; if (!w?.getBlock) return 64.88; const x = Math.floor(cam[0] + o[0]), z = Math.floor(cam[2] + o[2]); let y = Math.floor(cam[1]); try { for (let i = 0; i < 90 && w.getBlock(x, y + 1, z) === 31; i++) y++; } catch { return 64.88; } return y + 0.88; }
  writeUniforms(env) {
    const F = this.scene.frame.v, c = env.c, u = this.u, o = F.origin || [0, 0, 0], cam = F.camPos || [0, 80, 0]; if (env.mist > 0.02) this.findMistBase([cam[0] + o[0], cam[1], cam[2] + o[2]]); const el = env.sunDir[1]; const moonKey = !env.keyIsSun; const dewT = Math.exp(-Math.pow((env.timeOfDay - 6.7) / 1.1, 2)) + 0.35 * Math.exp(-Math.pow((env.timeOfDay - 17.6) / 1.2, 2));
    const dew = (0.00003 + 0.00025 * Math.pow(env.humid ?? 0.5, 3) + 0.00040 * dewT) * (c.storm > 0.5 ? 0.3 : 1) * (0.5 + 0.5 * Math.min(1, c.mist * 1.6));
    u.set([SUN_E[0], SUN_E[1], SUN_E[2], c.mie], 0); u.set([...env.moonTOA, Math.max(0.03, cam[1] * 0.001)], 4); u.set([o[0] - env.cloudOff[0], o[2] - env.cloudOff[1], 1250 - 450 * (1 - c.type) * c.cover, 0], 8); u[11] = u[10] + 380 + 1500 * c.type * (0.45 + 0.55 * c.cover) + 1100 * c.storm;
    u.set([c.cover, c.type, c.density, c.cirrus], 12); u.set([c.haze, 900, c.fog, 70], 16); u.set([env.mist * 0.0125, this.mistBase ?? 67, 11, env.snowfall], 20); u.set([env.lightPos[0] - o[0], env.lightPos[1] - o[2], env.lightning, env.time % 3600], 24);
    const reset = this.resetFrames > 0 || F.reset ? 1 : 0; u.set([this.frame & 0xffff, this.clouds.B || 4, reset, moonKey ? 1 : 0], 28); u.set([env.windOff[0] % 4096, env.windOff[1] % 4096, (env.time * 0.5) % 4096, c.storm], 32); u.set([Math.min(1, 0.25 + c.wind / 12), 1, 1, env.time % 3600], 36); u.set([...(this.grid || [1, 1, 1]), Math.min(230, (F.meshRange || 240) * 0.95)], 40); u.set([dew, env.rainbow || 0, this.dbg || 0, F.underwater > 0.5 ? this.waterTop(cam, o) : 64.88], 44); const cp = this.cloudPrev || env.cloudOff; u.set([env.cloudOff[0] - cp[0], env.cloudOff[1] - cp[1], 0, 0], 48); this.cloudPrev = [...env.cloudOff];
    this.gpu.queue.writeBuffer(this.uBuf, 0, u);
  }
  update(enc, env) { const g = this.gpu, s = this.scene; this.env = env; this.frame++; this.writeUniforms(env); const fb = s.frameBuf, ub = this.uBuf, sm = this.samp;
    const p = enc.beginComputePass({ label: 'sky luts', timestampWrites: g.timers.span('sky') }); const run = (pipe, grp, x, y = 1) => { p.setPipeline(pipe); p.setBindGroup(0, grp); p.dispatchWorkgroups(x, y); };
    if (Math.abs(env.c.mie - this.mieDone) > 0.004) { this.mieDone = env.c.mie; run(this.pTrans, this.bg('trans', this.L3, [fb, ub, sm, this.trans]), 32, 8); run(this.pMS, this.bg('ms', this.L4, [fb, ub, sm, this.ms, this.trans]), 4, 4); }
    if (this.u[30] > 0.5 || this.frame % 4 === 0) run(this.pView, this.bg('view', this.L5, [fb, ub, sm, this.clear, this.trans, this.ms]), 32, 16); this.clouds.update(p, env);
    run(this.pPano, this.bg('pano', this.L5, [fb, ub, sm, this.pano, this.clear, this.clouds.panoTex]), 128, 48); if (this.u[30] > 0.5 || (this.frame & 1)) run(this.pSH, this.bg('sh', this.LSH, [fb, ub, sm, this.sh, this.pano]), 1); this.water.update(p, env); p.end(); }
  renderAfterOpaque(enc, T) { const g = this.gpu, s = this.scene; this.resize(T.w, T.h); s.rebuild(); const G = s.group, [gx, gy, gz] = this.grid;
    if (this.settings.water) this.water.render(enc, T); if (this.settings.clouds) this.clouds.render(enc, T);
    { const p = enc.beginComputePass({ label: 'volumetrics', timestampWrites: g.timers.span('volumetrics') }); p.setBindGroup(0, G); p.setPipeline(this.pFrox); p.setBindGroup(1, this.bg('frox', this.LF, [this.uBuf, this.frA, this.frB, this.clouds.base, this.water.caustic])); p.dispatchWorkgroups(Math.ceil(gx / 8), Math.ceil(gy / 8), Math.ceil(gz / 4)); p.setPipeline(this.pInt); p.setBindGroup(1, this.bg('froxi', this.LI, [this.uBuf, this.frB, this.frI, this.clouds.base])); p.dispatchWorkgroups(Math.ceil(gx / 8), Math.ceil(gy / 8)); p.end(); [this.frA, this.frB] = [this.frB, this.frA]; }
    { const p = enc.beginRenderPass({ label: 'fog', colorAttachments: [{ view: this.tmp.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }], timestampWrites: g.timers.span('fog') }); p.setPipeline(this.pComp); p.setBindGroup(0, G); p.setBindGroup(1, this.bg('comp', this.LC, [this.uBuf, T.hdr, T.depth, this.clouds.base, this.frI, this.clouds.out])); p.draw(3); p.end(); enc.copyTextureToTexture({ texture: this.tmp }, { texture: T.hdr }, [T.w, T.h]); }
    this.precip.render(enc, T); if (this.resetFrames > 0) this.resetFrames--; }
}
