import fs from 'fs';
const src = ['01_util.js', '10_audio.js'].map(f => fs.readFileSync('src/' + f, 'utf8')).join('\n');
const fn = new Function('THREE', 'location', 'document', src + `
let pre = null; const _m = master;
master = function (L, R) { pre = [Float32Array.from(L), Float32Array.from(R)]; _m(L, R); master.report = _m.report; };
const a = renderSoundtrack();
return { a, pre };`);
const { a, pre } = fn({ ColorManagement: {} }, { search: '?render=1' }, {});
// estimate linear gain applied by normalisation using quiet regions (ratio of RMS where no limiting), then GR per window
const win = 4800; const out = [];
let g = 0, gn = 0;
for (let i = 0; i < a.left.length; i += win) {
  let pp = 0, qp = 0;
  for (let k = i; k < i + win && k < a.left.length; k++) { pp = Math.max(pp, Math.abs(pre[0][k])); qp = Math.max(qp, Math.abs(a.left[k])); }
  out.push([i / 48000, pp, qp]);
}
const ratios = out.filter(r => 20 * Math.log10(r[2]) < -8 && r[1] > 1e-4).map(r => r[2] / r[1]).sort((x, y) => x - y);
const G = ratios[Math.floor(ratios.length / 2)];
console.log('norm gain dB', (20 * Math.log10(G)).toFixed(1));
console.log(out.map(([t, pp, qp]) => t.toFixed(1) + ':' + (20 * Math.log10(pp * G + 1e-9) - 20 * Math.log10(qp + 1e-9)).toFixed(1)).join(' '));
