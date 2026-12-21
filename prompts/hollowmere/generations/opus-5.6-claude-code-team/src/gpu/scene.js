// Owns group 0. OWNER: lead.
import { FrameUniforms, FRAME_SIZE } from './frame.js';
const V3 = { tex: 'float', dim: '3d' };
const ORDER = ['frame','voxTex','voxL1','voxL2','blocks','noise','sampLin','sampRep','sampNear','matAlbedo','matNormal','skyView','transmittance','cloudShadow','farHeight','farColor','foliageShadow','sampCmp','lights','skySH','exposure',
  'pr00','pr01','pr02','pr03','pr10','pr11','pr12','pr13','pr20','pr21','pr22','pr23','pr30','pr31','pr32','pr33'];
export class Scene {
  constructor(gpu) {
    this.gpu = gpu; const d = gpu.device; this.frame = new FrameUniforms(); this.frameBuf = gpu.uniform('frame', FRAME_SIZE);
    this.layout = gpu.layout('scene', [{ uniform: 1 }, { tex: 'uint', dim: '3d' }, { tex: 'uint', dim: '3d' }, { tex: 'uint', dim: '3d' }, { read: 1 }, { tex: 'float' }, { sampler: 'filtering' }, { sampler: 'filtering' }, { sampler: 'filtering' },
      { tex: 'float', dim: '2d-array' }, { tex: 'float', dim: '2d-array' }, { tex: 'float' }, { tex: 'float' }, { tex: 'float' }, { tex: 'float', dim: '2d-array' }, { tex: 'float', dim: '2d-array' }, { tex: 'depth', dim: '2d-array' }, { sampler: 'comparison' }, { read: 1 }, { read: 1 }, { read: 1 }, ...Array(16).fill(V3)]);
    const S = (o) => d.createSampler(o), L = 'linear';
    const t = this.res = {}; const one = (fmt, dim, arr) => d.createTexture({ label: 'dummy', size: [1, 1, 1], format: fmt, dimension: dim || '2d', usage: 4 | 2 | (fmt.startsWith('depth') ? 16 : 0) }).createView(arr ? { dimension: '2d-array' } : {});
    Object.assign(t, { frame: this.frameBuf, voxTex: one('r8uint', '3d'), voxL1: one('r8uint', '3d'), voxL2: one('r8uint', '3d'), blocks: gpu.storage('blocks0', 80 * 256), noise: one('rgba8unorm'),
      sampLin: S({ minFilter: L, magFilter: L, mipmapFilter: L }), sampRep: S({ minFilter: L, magFilter: L, mipmapFilter: L, addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', maxAnisotropy: 8 }), sampNear: S({}), sampCmp: S({ compare: 'less', minFilter: L, magFilter: L }),
      matAlbedo: one('rgba8unorm', null, 1), matNormal: one('rgba8unorm', null, 1), skyView: one('rgba16float'), transmittance: one('rgba16float'), cloudShadow: this.white(), farHeight: one('r32float', null, 1), farColor: one('rgba8unorm', null, 1), foliageShadow: one('depth32float', null, 1),
      lights: gpu.storage('lights0', 32 * 64), skySH: gpu.storage('skySH0', 64, new Float32Array([20, 26, 36, 0, 0, 0, 0, 0, 6, 10, 18, 0, 0, 0, 0, 0])), exposure: gpu.storage('exposure0', 16, new Float32Array([0.01, 20, 0, 0])) });
    this.dummyShadow = t.foliageShadow; for (const n of ORDER.slice(21)) t[n] = one('rgba16float', '3d'); this.dirty = true;
  }
  white() { const x = this.gpu.device.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: 4 | 2 }); this.gpu.queue.writeTexture({ texture: x }, new Uint8Array([255, 255, 255, 255]), {}, [1, 1]); return x.createView(); }
  set(name, r) { if (!(name in this.res)) throw new Error('scene.set: unknown resource ' + name); if (r instanceof GPUTexture) r = r.createView(r.dimension === '3d' ? {} : { dimension: /matAlbedo|matNormal|farHeight|farColor|foliageShadow/.test(name) ? '2d-array' : '2d' }); this.res[name] = r; this.dirty = true; }
  rebuild() { if (!this.dirty) return; this.dirty = false; this.version = (this.version || 0) + 1; this.group = this.gpu.group('scene', this.layout, ORDER.map(n => this.res[n])); this.shadowGroup = this.gpu.group('sceneShadow', this.layout, ORDER.map(n => n === 'foliageShadow' ? this.dummyShadow : this.res[n])); }
  upload() { this.rebuild(); this.gpu.queue.writeBuffer(this.frameBuf, 0, this.frame.buf); }
}
