// ---------- one uniform block, declared once, used by both JavaScript and WGSL

const UF = { mats: ['vp', 'ivp', 'rvp', 'sh0', 'sh1', 'sh2'], vecs: ['cam', 'res', 'lens', 'jit', 'sun', 'sunC', 'amb0', 'amb1', 'amb2', 'fog', 'sky', 'skyO', 'glue', 'sunp', 'rip', 'ripC', 'ripA', 'ripB', 'ripN', 'ripL', 'clip', 'sTex', 'sCol', 'sShd', 'sGrv', 'sSol', 'sysO', 'sea', 'seaO', 'land', 'fnt', 'cty', 'brg', 'up', 'cur', 'curC', 'curQ', 'kbd', 'kb2', 'cs0', 'cs1', 'cs2', 'can', 'misc', 'cld', 'dive', 'post'] };
const UO = {}; { let o = 0; for (const m of UF.mats) { UO[m] = o; o += 16; } for (const v of UF.vecs) { UO[v] = o; o += 4; } UF.size = o; }
const USTRIDE = Math.ceil(UF.size * 4 / 256) * 256;
WGSL.ustruct = 'struct U { ' + UF.mats.map(m => m + ': mat4x4f, ').join('') + UF.vecs.map(v => v + ': vec4f, ').join('') + '};\n';
// slots inside the shared effects buffer (array<vec4f>)
const FX = { peak: 0, ring: 16, sA: 32, sB: 96, sC: 160, key: 224, em: 288, size: 416 };
WGSL.fxconst = Object.entries(FX).map(([k, v]) => `const FX_${k}: u32 = ${v}u;`).join('\n') + '\n';
