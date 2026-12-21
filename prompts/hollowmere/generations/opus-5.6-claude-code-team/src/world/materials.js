// PBR texture arrays from CC0 photoscans (see docs/credits_a.md). OWNER: agent A.
import { LAYER_NAMES, blockInfoBuffer } from './info.js';
export async function loadMaterials(gpu, scene, size, onProgress) {
  const n = LAYER_NAMES.length, mips = Math.log2(size) + 1; const U = GPUTextureUsage;
  const mk = (label, format) => gpu.device.createTexture({ label, format, size: [size, size, n], mipLevelCount: mips, usage: U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT });
  const alb = mk('matAlbedo', 'rgba8unorm-srgb'), nrm = mk('matNormal', 'rgba8unorm'); let done = 0;
  scene.set('blocks', gpu.storage('blocks', 80 * 256, new Uint8Array(blockInfoBuffer())));
  const base = new URL('../../assets/materials/', import.meta.url);
  const one = async (tex, name, suf, layer) => { try { const r = await fetch(new URL((size === 1024 ? '1k/' : '') + name + suf + '.webp', base)); if (!r.ok) throw new Error(r.status + ' ' + name + suf); const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (size !== 2048 && size !== 1024) Object.assign(o, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
      const bmp = await createImageBitmap(await r.blob(), o); gpu.queue.copyExternalImageToTexture({ source: bmp }, { texture: tex, origin: [0, 0, layer], premultipliedAlpha: false }, [size, size]); bmp.close(); } catch (e) { console.error('material ' + name + suf + ': ' + e.message); } onProgress?.(++done / (n * 2)); };
  const jobs = LAYER_NAMES.flatMap((name, i) => [[alb, name, '_a', i], [nrm, name, '_n', i]]); let k = 0;
  await Promise.all(Array.from({ length: 12 }, async () => { while (k < jobs.length) await one(...jobs[k++]); }));
  gpu.genMips(alb); gpu.genMips(nrm); scene.set('matAlbedo', alb); scene.set('matNormal', nrm); return { alb, nrm };
}
