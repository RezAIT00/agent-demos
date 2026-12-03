p='src/00_core.js'
s=open(p,encoding='utf8').read()
# tint bits
s=s.replace("const GL = (hex) => ((hex === 0 ? 0x010101 : hex) | (1 << 27)) >>> 0;","const GL = (hex) => ((hex === 0 ? 0x010101 : hex) | (1 << 27)) >>> 0;\nconst TN = (hex, k = 1) => ((hex === 0 ? 0x010101 : hex) | (k << 28)) >>> 0;   // tint slot 1..3 (colour replaced per instance)")
# geobuf mask
s=s.replace("this.p = new Float32Array(cap * 3); this.nr = new Float32Array(cap * 3); this.c = new Float32Array(cap * 3); this.g = new Float32Array(cap);","this.p = new Float32Array(cap * 3); this.nr = new Float32Array(cap * 3); this.c = new Float32Array(cap * 3); this.g = new Float32Array(cap); this.m = new Float32Array(cap);")
s=s.replace("this.p = f(this.p, 3); this.nr = f(this.nr, 3); this.c = f(this.c, 3); this.g = f(this.g, 1);","this.p = f(this.p, 3); this.nr = f(this.nr, 3); this.c = f(this.c, 3); this.g = f(this.g, 1); this.m = f(this.m, 1);")
s=s.replace("    g.setAttribute('glow', new THREE.BufferAttribute(this.g.slice(0, this.n), 1));","    g.setAttribute('glow', new THREE.BufferAttribute(this.g.slice(0, this.n), 1));\n    g.setAttribute('mask', new THREE.BufferAttribute(this.m.slice(0, this.n), 1));")
s=s.replace("        gb.g[vi] = glw;","        gb.g[vi] = glw; gb.m[vi] = (v >>> 28) & 3;")
s=s.replace("const glowLvl = (v >> 24) & 7;","const glowLvl = (v >> 24) & 7, tnt = (v >>> 28) & 3;")
s=s.replace("if (!glowLvl && !isGlass && jit > 0) br = 1 + jit * (hash3(x, y, z, 11 + a) * 2 - 1);","if (!glowLvl && !isGlass && jit > 0 && !tnt) br = 1 + jit * (hash3(x, y, z, 11 + a) * 2 - 1);")
open(p,'w',encoding='utf8').write(s)
print('core patched')
