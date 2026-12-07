// Turn one forward pass into the city. Static things (plain, roof, Lexicon) are built
// once; everything that depends on the pass is rebuilt by setData().
import * as THREE from 'three';
import { LodField, Builder } from './world/builder.js';
import { storeyModule, deckBay, forestStructure, podium, roofStructure, plain } from './world/architecture.js';
import {
  neuronTower, neuronMaterial, monolithGeometry, monolithMaterial, floorPlate, floorMaterial, IRIS_BLADES, irisGeometry,
  irisMaterial, signGeometry, signMaterial, spireGeometry, spireMaterial, MONO_W,
} from './world/fixtures.js';
import { monoAtlas, plaquePages, tokenAtlas, plateAtlas, wordTexture, tokenDisplay, fmtPct, GLYPHS, SERIF, SANS, PAGE_COLS, PAGE_ROWS, PAGES_PER_ROW } from './world/text.js';
import { structureMaterial, MAT } from './render/surface.js';
import { Fibres, Threads, Beams, glassGeometry, glassMaterial, LightWord, dustMesh } from './world/glow.js';
import { neuronGlow, VOLUMES } from './world/bake.js';
import { NPL } from './render/pipeline.js';
import {
  BASE_Y, ROOF_Y, LAYER_H, MLP_FLOOR, ATTN_INJECT, MLP_INJECT, LN1_Y, LN2_Y, LENS_Y, SHAFT_R, layerY, deckY,
  stateAt, forestLayout, spireHeight, monolithHeight, spacingFor, AVENUE_END, lensY,
} from './world/constants.js';

const UP = new THREE.Vector3(0, 1, 0);
export function place(x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new THREE.Vector3(sx, sy, sz));
}
const under = (parent, x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().multiplyMatrices(parent, place(x, y, z, yaw, sx, sy, sz));

function single(geometry, material, matrices = [new THREE.Matrix4()], params = null) {
  const geo = geometry.clone();
  const p = new Float32Array(matrices.length * 4);
  if (params) params.forEach((v, i) => p.set(v, i * 4));
  geo.setAttribute('iParam', new THREE.InstancedBufferAttribute(p, 4));
  const mesh = new THREE.InstancedMesh(geo, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.frustumCulled = false;
  return mesh;
}

function floatTexture(data, w, h, format = THREE.RGBAFormat) {
  const t = new THREE.DataTexture(data, w, h, format, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.internalFormat = format === THREE.RGBAFormat ? 'RGBA32F' : format === THREE.RedFormat ? 'R32F' : null;
  t.needsUpdate = true;
  return t;
}

function volumeTexture(vol) {
  const t = new THREE.Data3DTexture(vol.data, vol.dims[0], vol.dims[1], vol.dims[2]);
  t.format = THREE.RGBAFormat;
  t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const percentile = (arr, q, stride = 1) => {
  const v = [];
  for (let i = 0; i < arr.length; i += stride) v.push(Math.abs(arr[i]));
  v.sort((a, b) => a - b);
  return v[Math.floor((v.length - 1) * q)] || 1;
};

const GOLD3 = new THREE.Vector3(1.0, 0.76, 0.43);

export class City {
  constructor(shared, assets) {
    const { textures, labels, layout, freq, neurons } = assets;
    this.shared = shared;
    this.tex = textures;
    this.labels = labels;
    this.layout = layout;
    this.neuronTable = neurons;
    const mx = Math.max(...freq);
    this.monoH = freq.map((c) => monolithHeight(c, mx));
    this.opaque = new THREE.Scene();
    this.forward = new THREE.Scene();
    this.opaque.matrixAutoUpdate = this.forward.matrixAutoUpdate = false;
    this.static = new THREE.Group();
    this.dyn = new THREE.Group();
    this.opaque.add(this.static, this.dyn);
    this.words = new THREE.Group();
    this.forward.add(this.words);

    this.uHook = { value: 1 };
    this.uCrown = { value: 1 };
    this.uLex = { value: new THREE.Vector4(AVENUE_END, 0, -1000, 1) };

    this.font = monoAtlas();
    this.tokenTex = tokenAtlas(labels);
    this.plates = plateAtlas();
    this.mat = {
      structure: structureMaterial(textures, shared),
      sign: signMaterial(textures, shared, this.plates, this.tokenTex.texture),
      iris: irisMaterial(textures, shared),
      mono: monolithMaterial(textures, shared, this.tokenTex.texture, this.uHook, this.uLex),
      spire: spireMaterial(textures, shared, this.uCrown),
      neuron: neuronMaterial(textures, shared, null, this.font),
      glass: glassMaterial(shared, textures.glass),
      floor: null,
    };
    this.geo = {
      storey: [0, 1, 2].map(storeyModule),
      deck: [0, 1, 2].map(deckBay),
      neuron: [0, 1, 2].map(neuronTower),
      mono: [0, 1, 2].map((v) => monolithGeometry(0, v)),
      monoLow: [monolithGeometry(1), monolithGeometry(2)],
      sign: signGeometry(),
      iris: irisGeometry(),
      plate: floorPlate(),
      spire: [spireGeometry(0), spireGeometry(1)],
      glass: glassGeometry(96),
    };
    const ring = new Builder();
    ring.ring(0, 0, 0, SHAFT_R + 0.04, SHAFT_R + 0.3, 0.14, 128, MAT.emissive);
    this.geo.ring = ring.geometry();

    // ---- static world
    this.plainMesh = single(plain(), this.mat.structure);
    this.static.add(this.plainMesh);
    const roof = roofStructure(layout);
    this.pylons = roof.pylons;
    this.roofMesh = single(roof.geometry, this.mat.structure);
    this.static.add(this.roofMesh);

    // the Lexicon: one weathered stone per token
    this.monoFields = [];
    this.monoItems = new Array(labels.length);
    const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let variant = 0; variant < 3; variant++) {
      const items = [];
      for (let v = variant; v < labels.length; v += 3) {
        const [x, z] = layout[v];
        const it = {
          id: v, m: place(x, 0, z, (rnd(v) - 0.5) * 0.12),
          p: [v, this.monoH[v], this.tokenTex.widths[v], 0], c: new THREE.Vector3(x, this.monoH[v] / 2, z),
        };
        items.push(it);
        this.monoItems[v] = it;
      }
      this.monoFields.push(new LodField([this.geo.mono[variant], ...this.geo.monoLow], this.mat.mono, items,
        { distances: [55, 420], radius: 18, group: this.static }));
    }

    this.spireItems = layout.map(([x, z]) => ({ m: place(x, ROOF_Y, z), p: [5, 0, 0, 1], c: new THREE.Vector3(x, ROOF_Y + 40, z) }));
    this.spireField = new LodField(this.geo.spire, this.mat.spire, this.spireItems, { distances: [220], radius: 170, group: this.static });

    // ---- forward: light and glass
    this.fibres = new Fibres(shared, this.forward);
    this.threads = new Threads(shared, this.forward);
    this.beams = new Beams(shared, this.forward);
    this.mirrors = [];
    for (const src of [this.fibres, this.threads]) {
      const u = { ...src.uniforms, uMirrorY: { value: 0 } };
      const m = src.material.clone();
      m.uniforms = u;
      const mesh = new THREE.Mesh(src.geo, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = 0;
      this.forward.add(mesh);
      this.mirrors.push({ mesh, u });
    }
    this.beamMirrorMaterial = this.beams.material.clone();
    this.beamMirrorUniforms = { ...this.beams.uniforms, uMirrorY: { value: 0 } };
    this.beamMirrorMaterial.uniforms = this.beamMirrorUniforms;
    this.beamMirrors = new THREE.Group();
    this.forward.add(this.beamMirrors);

    this.glassMesh = new THREE.InstancedMesh(this.geo.glass.clone(), this.mat.glass, 256 * 8);
    this.glassParam = new THREE.InstancedBufferAttribute(new Float32Array(256 * 8 * 4), 4);
    this.glassMesh.geometry.setAttribute('iParam', this.glassParam);
    this.glassMesh.frustumCulled = false;
    this.glassMesh.renderOrder = 2;
    this.glassMesh.count = 0;
    this.forward.add(this.glassMesh);
    this.dust = dustMesh(shared);
    this.forward.add(this.dust);

    this.fields = [];
    this.lights = [];
    this.lensWords = [];
    this.spireLabels = [];
    this.frustum = new THREE.Frustum();
    this._m = new THREE.Matrix4();
    this.data = null;
    this.glyphs = GLYPHS;
  }

  word(text, height, opts = {}) {
    const { texture, aspect } = wordTexture(text, { px: opts.px ?? 160, font: opts.font ?? SERIF, weight: opts.weight ?? 600, pad: 28 });
    const w = new LightWord(this.shared, texture, aspect, height * 1.36 * ((opts.px ?? 160) + 56 / 1.36) / (opts.px ?? 160), opts);
    w.text = text;                    // kept so the numbers on screen can be checked
    return w;
  }

  clearData() {
    for (const f of this.fields) f.dispose(this.dyn);
    this.fields = [];
    for (const m of [...this.dyn.children]) { this.dyn.remove(m); m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }
    for (const w of [...this.lensWords, ...this.spireLabels]) for (const x of w.words) x.dispose();
    for (const w of [...this.lensWords, ...this.spireLabels]) this.words.remove(w.group);
    this.lensWords = [];
    this.spireLabels = [];
    if (this.lift) { for (const x of this.lift.words) x.dispose(); this.words.remove(this.lift.group); this.lift = null; }
    for (const m of [...this.beamMirrors.children]) this.beamMirrors.remove(m);
    const s = this.shared;
    for (const u of [s.uTowers, s.uTowerLight, s.uClusters, s.uResid, s.uMono]) u.value?.dispose();
    this.pages?.dispose();
    this.actTex?.dispose();
    this.mat.floor?.dispose();
    this.lights = [];
  }

  setData(msg) {
    const { data, towers, light, grown = 0 } = msg;
    if (this.data) this.clearData();
    this.data = data;
    this.towers = towers;
    this.grown = grown;
    const n = data.n, f = data.focus, sh = this.shared;
    const focus = towers[f];
    this.focusTower = focus;
    this.forest = forestLayout(towers);
    const spacing = n - grown > 1 ? spacingFor(n - grown) : 40;
    this.spacing = spacing;

    this.buildTextures(data, towers);
    this.buildLightTextures(data, towers, light);

    // ---- token towers: storeys, decks, glass
    const storeys = [], decks = [], glass = [], signs = [], floorSigns = [], podiumSigns = [], irises = [], rings = [], ringParams = [];
    const deckMat = [MAT.brushed, MAT.copper, MAT.brass, MAT.bronze, MAT.corten, MAT.paint, MAT.basalt, MAT.warmconcrete];
    let maxNorm = 1e-6, maxDelta = 1e-6;
    for (let s = 0; s <= 16; s++) for (let p = 0; p < n; p++) maxNorm = Math.max(maxNorm, data.residNorm[s * n + p]);
    const delta = new Float32Array(16 * n);
    for (let s = 0; s < 16; s++) for (let p = 0; p < n; p++) {
      let q = 0;
      for (let d = 0; d < 256; d++) { const v = data.resid[((s + 1) * n + p) * 256 + d] - data.resid[(s * n + p) * 256 + d]; q += v * v; }
      delta[s * n + p] = Math.sqrt(q);
      maxDelta = Math.max(maxDelta, delta[s * n + p]);
    }
    this.delta = delta;
    for (let p = 0; p < n; p++) {
      const t = towers[p];
      const id = data.ids[p];
      podiumSigns.push({ m: under(place(t.x, 0, t.z, t.yaw), 0, 110.6, 11.16, 0, 11 * t.scale, 2.75 * t.scale, 0.04), p: [2, id, 0, 0.55], c: new THREE.Vector3(t.x, 110, t.z) });
      podiumSigns.push({ m: under(place(t.x, 0, t.z, t.yaw), 0, 110.6, -11.16, Math.PI, 11 * t.scale, 2.75 * t.scale, 0.04), p: [2, id, 0, 0.55], c: new THREE.Vector3(t.x, 110, t.z) });
      for (let l = 0; l < 8; l++) {
        const y = layerY(l);
        const M = place(t.x, y, t.z, t.yaw, t.scale, 1, t.scale);
        const c = new THREE.Vector3(t.x, y + 80, t.z);
        storeys.push({ m: M, p: [0, p * 8 + l, 0, 0], c });
        glass.push({ m: M, p: [p, l, (p * 8 + l) % 31, t.scale], c, d: 0 });
        const sc = new THREE.Vector3(t.x, y, t.z);
        for (const [dx, dz, yaw] of [[-6, 12.73, 0], [6, -12.73, Math.PI]]) floorSigns.push({ m: under(M, dx, -0.9, dz, yaw, 6, 1.125, 0.03), p: [0, 64 + l, 0, 0.16], c: sc });
        for (const [dx, dz, yaw] of [[6, 12.73, 0], [-6, -12.73, Math.PI]]) floorSigns.push({ m: under(M, dx, -0.9, dz, yaw, 4.4, 1.1, 0.03), p: [2, id, 0, 0.30], c: sc });
        for (const yy of [3.4, MLP_FLOOR + 3.4]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          signs.push({ m: under(M, sx * 10.9, yy, sz * 12.02, sz > 0 ? 0 : Math.PI, 2.0, 0.375, 0.004), p: [1, 72 + l, 0, 0], c: new THREE.Vector3(t.x, y + yy, t.z) });
        }
        for (let h = 0; h < 8; h++) {
          const dy = deckY(l, h);
          const D = place(t.x, dy, t.z, t.yaw + (h % 2 ? Math.PI : 0), spacing / 40, 1, t.scale);
          const dz = (h % 2 ? -1 : 1) * 15.1 * t.scale;
          const dc = new THREE.Vector3(t.x + Math.sin(t.yaw) * dz, dy, t.z + Math.cos(t.yaw) * dz);
          decks.push({ m: D, p: [deckMat[h], (p * 64 + l * 8 + h) % 97, 0, 0], c: dc });
          signs.push({ m: under(D, 0, -0.42, 17.17, 0, 2.6, 0.49, 0.035), p: [0, l * 8 + h, 0, 0.28], c: dc });
          signs.push({ m: under(D, 0, -0.42, 13.04, Math.PI, 2.6, 0.49, 0.035), p: [0, l * 8 + h, 0, 0.28], c: dc });
        }
        // LayerNorm irises: the aperture opens with the normalisation factor 1/std
        for (let sl = 0; sl < 2; sl++) {
          const std = data.lnStd[(l * 2 + sl) * n + p];
          const ap = Math.max(4.4, Math.min(10.7, 7.9 + 0.95 * Math.log(1 / Math.max(std, 1e-4))));
          const norm = data.residNorm[(2 * l + sl) * n + p] / maxNorm;
          const iy = y + (sl ? LN2_Y : LN1_Y);
          const IM = place(t.x, iy, t.z, t.yaw, t.scale, 1, t.scale);
          const ic = new THREE.Vector3(t.x, iy, t.z);
          for (let k = 0; k < IRIS_BLADES; k++) irises.push({ m: IM, p: [ap, 0.95, k, 0.25 + 1.1 * Math.sqrt(norm)], c: ic });
          // the ring where this sublayer's output joins the stream
          const jy = y + (sl ? MLP_INJECT : ATTN_INJECT);
          const dn = delta[(2 * l + sl) * n + p] / maxDelta;
          rings.push(place(t.x, jy - 0.07, t.z, t.yaw, t.scale, 1, t.scale));
          ringParams.push([0, p, 0.12 + 7.0 * Math.pow(dn, 1.15), 0]);
        }
      }
    }
    const field = (geoms, mat, items, opts, extra = {}) => {
      const f2 = new LodField(geoms, mat, items, { group: this.dyn, ...opts });
      Object.assign(f2, extra);
      this.fields.push(f2);
      return f2;
    };
    field(this.geo.storey, this.mat.structure, storeys, { distances: [90, 750], radius: 90 });
    field(this.geo.deck, this.mat.structure, decks, { distances: [70, 520], radius: 22 });
    field([this.geo.sign], this.mat.sign, signs, { distances: [], radius: 3 }, { maxDist: 260 });
    field([this.geo.sign], this.mat.sign, floorSigns, { distances: [], radius: 6 }, { maxDist: 900 });
    field([this.geo.sign], this.mat.sign, podiumSigns, { distances: [], radius: 8 }, { maxDist: 2600 });
    field([this.geo.iris], this.mat.iris, irises, { distances: [], radius: 13 }, { maxDist: 520 });
    this.dyn.add(single(this.geo.ring, this.mat.structure, rings, ringParams));
    this.glassItems = glass;

    // ---- podium under the avenue
    this.dyn.add(single(podium(towers[0].x - 45, towers[n - 1].x + 45), this.mat.structure));

    // ---- neuron forests of the focus token
    const act = data.mlp;
    this.scale = light.neuronScale;
    this.pages = plaquePages(data, this.neuronTable);
    this.mat.neuron.uniforms.tPages.value = this.pages;
    const forestGeo = forestStructure(this.forest, towers);
    this.dyn.add(single(forestGeo, this.mat.structure, Array.from({ length: 8 }, (_, l) => place(0, layerY(l) + MLP_FLOOR, 0))));
    this.neuronItems = [];
    for (let l = 0; l < 8; l++) {
      for (let i = 0; i < 1024; i++) {
        const pos = this.forest.neurons[i];
        const a = act[(l * n + f) * 1024 + i];
        const y = layerY(l) + MLP_FLOOR;
        this.neuronItems.push({
          l, i, a, m: place(pos.x, y, pos.z, Math.atan2(pos.x - focus.x, pos.z - focus.z)),
          p: [a, l * 1024 + i, neuronGlow(a, this.scale), l], c: new THREE.Vector3(pos.x, y + 7.8, pos.z),
        });
      }
    }
    field(this.geo.neuron, this.mat.neuron, this.neuronItems, { distances: [48, 300], radius: 8 });

    // ---- floor lights for every other token's MLP
    const actData = new Float32Array(1024 * n * 8);
    for (let p = 0; p < n; p++) for (let l = 0; l < 8; l++) actData.set(act.subarray((l * n + p) * 1024, (l * n + p + 1) * 1024), (p * 8 + l) * 1024);
    this.actTex = floatTexture(actData, 1024, n * 8, THREE.RedFormat);
    this.mat.floor = floorMaterial(this.tex, sh, this.actTex, this.scale);
    const plates = [];
    for (let p = 0; p < n; p++) {
      if (p === f) continue;
      const t = towers[p];
      for (let l = 0; l < 8; l++) {
        const y = layerY(l) + MLP_FLOOR;
        plates.push({ m: place(t.x, y, t.z, t.yaw, t.scale, 1, t.scale), p: [p * 8 + l, l, 0, 0], c: new THREE.Vector3(t.x, y, t.z) });
      }
    }
    field([this.geo.plate], this.mat.floor, plates, { distances: [], radius: 17 });

    // ---- forward objects
    this.fibres.setTowers(n);
    this.threads.setTowers(n);
    this.beams.build(data, towers);
    for (const mesh of this.beams.meshes) {
      const m = new THREE.Mesh(mesh.geometry, this.beamMirrorMaterial);
      m.frustumCulled = false;
      m.renderOrder = 0;
      m.userData = mesh.userData;
      this.beamMirrors.add(m);
    }

    // ---- the Crown
    const probs = data.finalProbs;
    for (let v = 0; v < probs.length; v++) {
      const p = probs[v];
      const h = spireHeight(p);
      const it = this.spireItems[v];
      it.p[0] = h; it.p[1] = p;
      it.p[2] = 0.022 + 30 * Math.pow(p, 0.62) + 9 * p;
      it.p[3] = 0.85 + 2.3 * Math.sqrt(p);
      it.c.y = ROOF_Y + h / 2;
    }

    // ---- the Lexicon remembers which stones this sentence came from
    for (const it of this.monoItems) {
      it.p[3] = 0;
      // lamp = the model's probability for this word, on a six-decade log scale
      it.p[2] = Math.pow(Math.max(0, Math.min(1, (Math.log10(data.finalProbs[it.id] + 1e-30) + 6.5) / 6.5)), 1.7);
    }
    for (let p = 0; p < n; p++) this.monoItems[data.ids[p]].p[3] = Math.max(this.monoItems[data.ids[p]].p[3], 0.55);
    this.monoItems[data.ids[f]].p[3] = 2.2;

    this.buildWords(data, focus);
    this.buildLights(data);
  }

  buildTextures(data, towers) {
    const n = data.n, sh = this.shared;
    this.towerData = new Float32Array(n * 2 * 4);
    towers.forEach((t, i) => {
      this.towerData.set([t.x, t.z, t.scale, t.yaw], i * 4);
      this.towerData.set([1, 0, 0, 0], (n + i) * 4);
    });
    sh.uTowers.value = floatTexture(this.towerData, n, 2);
    const resid = new Float32Array(256 * n * 17);
    for (let p = 0; p < n; p++) for (let s = 0; s < 17; s++) resid.set(data.resid.subarray((s * n + p) * 256, (s * n + p + 1) * 256), (p * 17 + s) * 256);
    sh.uResid.value = floatTexture(resid, 256, n * 17, THREE.RedFormat);
    sh.uResidScale.value = 1 / percentile(data.resid, 0.993, 11);
    const mono = new Float32Array(n * 4);
    for (let p = 0; p < n; p++) {
      const [x, z] = this.layout[data.ids[p]];
      mono.set([x, z, this.monoH[data.ids[p]], 0], p * 4);
    }
    sh.uMono.value = floatTexture(mono, n, 1);
    sh.uTowerCount.value = n;
    sh.uTowerX0.value = towers[0].x;
    sh.uTowerDX.value = n > 1 ? (towers[n - 1].x - towers[0].x) / (n - 1) : 40;
    sh.uFocusTower.value = data.focus;
  }

  // The light each shaft gives off, in sixteen 80 m pieces, from the very fibres drawn.
  buildLightTextures(data, towers, light) {
    const n = data.n, sh = this.shared, scale = sh.uResidScale.value;
    const tl = new Float32Array(32 * n * 4);
    const avg = new Float32Array(n * 3);
    for (let p = 0; p < n; p++) {
      const cum = [0, 0, 0];
      for (let s = 0; s < 16; s++) {
        const rgb = [0, 0, 0];
        for (let k = 0; k < 4; k++) {
          const state = stateAt(BASE_Y + 80 * s + 10 + 20 * k);
          for (let d = 0; d < 256; d++) {
            const v = data.resid[(state * n + p) * 256 + d];
            const mag = Math.pow(Math.abs(v) * scale, 0.72);
            const power = (0.004 + 1.9 * Math.pow(mag, 2.3)) * (0.056 + 0.104 * Math.min(mag, 1.3)) * Math.PI * 0.25;
            if (v >= 0) { rgb[0] += power; rgb[1] += power * 0.83; rgb[2] += power * 0.53; }
            else { rgb[0] += power * 0.92; rgb[1] += power * 0.36; rgb[2] += power * 0.12; }
          }
        }
        for (let c = 0; c < 3; c++) { rgb[c] *= towers[p].scale; cum[c] += rgb[c]; }
        tl.set([rgb[0], rgb[1], rgb[2], 0], (p * 32 + s) * 4);
        tl.set([cum[0], cum[1], cum[2], 0], (p * 32 + 16 + s) * 4);
      }
      for (let c = 0; c < 3; c++) avg[p * 3 + c] = cum[c] / 16;
    }
    this.towerAvg = avg;
    sh.uTowerLight.value = floatTexture(tl, 32, n);
    const nc = Math.ceil(n / 8);
    const cl = new Float32Array(nc * 2 * 4);
    for (let c = 0; c < nc; c++) {
      let x = 0, z = 0, count = 0;
      const rgb = [0, 0, 0];
      for (let p = c * 8; p < Math.min(n, c * 8 + 8); p++) {
        x += towers[p].x; z += towers[p].z; count++;
        for (let k = 0; k < 3; k++) rgb[k] += avg[p * 3 + k];
      }
      cl.set([x / count, z / count, 0, 0], c * 4);
      cl.set([rgb[0], rgb[1], rgb[2], 0], (nc + c) * 4);
    }
    sh.uClusters.value = floatTexture(cl, nc, 2);
    sh.uClusterCount.value = nc;

    if (sh.uVolG.value) sh.uVolG.value.dispose();
    if (sh.uVolF.value) sh.uVolF.value.dispose();
    sh.uVolG.value = volumeTexture(light.global);
    sh.uVolF.value = volumeTexture(light.focus);
    sh.uVolGMin.value.set(...light.global.min); sh.uVolGSize.value.set(...light.global.size);
    sh.uVolFMin.value.set(...light.focus.min); sh.uVolFSize.value.set(...light.focus.size);
    const F = light.forest;
    sh.uForestMaps.value.dispose();
    const maps = new THREE.DataArrayTexture(F.data, F.res, F.res, 8);
    maps.format = THREE.RedFormat; maps.type = THREE.HalfFloatType;
    maps.minFilter = maps.magFilter = THREE.LinearFilter;
    maps.unpackAlignment = 2;
    maps.needsUpdate = true;
    sh.uForestMaps.value = maps;
    sh.uForestCentre.value.set(F.centre[0], F.centre[1]);
    sh.uForestSize.value = F.size;
  }

  buildWords(data, focus) {
    const labels = this.labels;
    // logit lens: after each layer, the focus token's best guess with its probability,
    // and the next four
    for (let l = 0; l < 8; l++) {
      const lens = data.lens[l + 1];
      const group = new THREE.Group();
      const words = [];
      const add = (text, h, y, opts) => {
        const w = this.word(text, h, opts);
        w.addShade(this.shared);
        w.group.position.y = y;
        group.add(w.group);
        words.push(w);
        return w;
      };
      const p = lens.probs[0];
      const big = 3.4 + 4.4 * Math.sqrt(p);
      const gain = 2.0 + 6.0 * Math.sqrt(p);
      add(tokenDisplay(labels[lens.ids[0]]), big, 2.6, { gain, depth: 1.0, slices: 12, px: 220 });
      add(fmtPct(p), 2.4, 2.6 - big * 0.62 - 1.2, { gain: gain * 0.7, font: SANS, weight: 600, slices: 1, px: 160 });
      for (let k = 1; k < 5; k++) {
        const q = lens.probs[k];
        add(`${tokenDisplay(labels[lens.ids[k]])}   ${fmtPct(q)}`, 1.2, 2.6 - big * 0.62 - 2.75 - k * 1.55,
          { gain: 0.55 + 3.2 * Math.sqrt(q), font: SERIF, weight: 500, slices: 1, px: 96 });
      }
      this.words.add(group);
      this.lensWords.push({
        group, words, layer: l, p, top: lens.ids[0], big, y: lensY(l), gain: 1, scale: 1,
        gains: words.map((w) => w.gain),
      });
    }
    // the Crown's twenty tallest, each with its true share
    for (let k = 0; k < 20; k++) {
      const id = data.final.ids[k], p = data.final.probs[k];
      const [x, z] = this.layout[id];
      const group = new THREE.Group();
      const h = 6.2 + 8 * Math.sqrt(p);
      const a = this.word(tokenDisplay(labels[id]), h, { gain: 1.6 + 3.5 * Math.sqrt(p), slices: 1, px: 160 });
      const b = this.word(fmtPct(p), h * 0.6, { gain: 1.3 + 2.5 * Math.sqrt(p), font: SANS, weight: 600, slices: 1, px: 120 });
      a.group.position.y = h * 0.62;
      b.group.position.y = -h * 0.12;
      group.add(a.group, b.group);
      group.position.set(x, ROOF_Y + spireHeight(p) + h * 0.75 + 5, z);
      this.words.add(group);
      // Two of the film pass's words would sit on top of a neighbour as the camera rises, so
      // they ride higher (found by projecting all twenty along the film's path).
      const ride = (k === 9 && id === 296) || (k === 17 && id === 312) ? 3.45 * h : 0;
      this.spireLabels.push({ group, words: [a, b], k, id, p, ride, gains: [a.gain, b.gain], base: group.position.clone() });
    }
    // the chosen word, which lifts off its spire at the end of the film
    {
      const id = data.final.ids[0];
      const group = new THREE.Group();
      const w = this.word(tokenDisplay(labels[id]), 34, { gain: 9, depth: 1.0, slices: 16, px: 300 });
      group.add(w.group);
      group.visible = false;
      this.words.add(group);
      const [x, z] = this.layout[id];
      this.lift = { group, words: [w], id, base: new THREE.Vector3(x, ROOF_Y + spireHeight(data.final.probs[0]) + 24, z) };
    }
  }

  buildLights(data) {
    const f = data.focus;
    this.lights = [];
    for (let l = 0; l < 8; l++) {
      const acts = data.mlp.subarray((l * data.n + f) * 1024, (l * data.n + f + 1) * 1024);
      const order = Array.from(acts.keys()).sort((a, b) => acts[b] - acts[a]).slice(0, 7);
      for (const i of order) {
        const g = neuronGlow(acts[i], this.scale);
        if (g < 0.03) continue;
        const pos = this.forest.neurons[i];
        this.lights.push({ pos: new THREE.Vector3(pos.x, layerY(l) + MLP_FLOOR + 9.5, pos.z), color: GOLD3.clone().multiplyScalar(230 * g), range: 46, kind: 'neuron', layer: l });
      }
      const w = this.lensWords[l];
      this.lights.push({ pos: new THREE.Vector3(), color: GOLD3.clone().multiplyScalar(500 + 2600 * w.p), range: 120, kind: 'lens', layer: l, word: w });
    }
    for (let k = 0; k < 12; k++) {
      const s = this.spireLabels[k];
      const [x, z] = this.layout[s.id];
      this.lights.push({ pos: new THREE.Vector3(x, ROOF_Y + spireHeight(s.p) + 3, z), color: GOLD3.clone().multiplyScalar(300 + 5200 * Math.sqrt(s.p)), range: 190, kind: 'spire', k });
    }
    const id = data.ids[f];
    const [mx, mz] = this.layout[id];
    this.lights.push({ pos: new THREE.Vector3(mx, this.monoH[id] + 4, mz), color: GOLD3.clone().multiplyScalar(900), range: 110, kind: 'hook' });
    this.lights.push({ pos: this.lift.base.clone(), color: GOLD3.clone().multiplyScalar(0), range: 340, kind: 'lift' });
  }

  // threads grow from the stones into the towers: progress per token, 0..1
  setProgress(fn) {
    const n = this.data.n;
    let changed = false;
    for (let p = 0; p < n; p++) {
      const v = Math.max(0, Math.min(1, fn(p)));
      if (this.towerData[(n + p) * 4] !== Math.fround(v)) { this.towerData[(n + p) * 4] = v; changed = true; }
    }
    if (changed) this.shared.uTowers.value.needsUpdate = true;
  }

  declutter(camera, dt) {
    const placed = [], v = new THREE.Vector3(), right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const toScreen = (p) => v.copy(p).project(camera);
    for (const w of this.spireLabels) {
      if (!w.group.visible) continue;
      const s = w.group.scale.x, [a, b] = w.words;
      const h = 6.2 + 8 * Math.sqrt(w.p);
      const top = (0.62 * h + a.height * 0.3) * s, bot = (-0.12 * h - b.height * 0.3) * s;
      const half = Math.max(a.width, b.width) * 0.4 * s;
      const base = w.group.position.clone();
      let lift = 0, box = null;
      for (let step = 0; step < 6; step++) {
        const p = base.clone(); p.y += lift * s;
        const mid = toScreen(p);
        if (mid.z < -1 || mid.z > 1 || Math.abs(mid.x) > 1.3 || Math.abs(mid.y) > 1.3) { box = null; break; }
        const x0 = toScreen(p.clone().addScaledVector(right, -half)).x, x1 = toScreen(p.clone().addScaledVector(right, half)).x;
        const y0 = toScreen(p.clone().setY(p.y + bot)).y, y1 = toScreen(p.clone().setY(p.y + top)).y;
        box = [x0, Math.min(y0, y1), x1, Math.max(y0, y1)];
        if (!placed.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) break;
        lift += h * 1.15;
      }
      if (box) placed.push(box);
      w.lift = (w.lift ?? 0) + (lift - (w.lift ?? 0)) * (1 - Math.exp(-dt * 7));
      w.group.position.y += w.lift * s;
    }
  }

  // Per frame: levels of detail, the order of the glass, words facing the camera, the
  // forty-eight most important point lights, and which floor mirrors the light.
  update(camera, state = {}) {
    const s = this.shared;
    camera.updateMatrixWorld();
    this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this._m, THREE.WebGLCoordinateSystem, camera.reversedDepth);
    const bias = state.lodBias ?? 1;
    for (const f of this.monoFields) f.update(camera, this.frustum, bias);
    this.spireField.update(camera, this.frustum, bias);
    for (const f of this.fields) f.update(camera, this.frustum, bias, (f.maxDist ?? Infinity) * bias);

    // glass, back to front
    const cam = camera.position;
    const list = [];
    for (const it of this.glassItems) {
      if (!this.frustum.intersectsSphere(this._sphere ??= new THREE.Sphere(new THREE.Vector3(), 88)) && false) continue;
      it.d = it.c.distanceToSquared(cam);
      list.push(it);
    }
    list.sort((a, b) => b.d - a.d);
    const pa = this.glassParam.array;
    list.forEach((it, i) => { it.m.toArray(this.glassMesh.instanceMatrix.array, i * 16); pa.set(it.p, i * 4); });
    this.glassMesh.count = list.length;
    this.glassMesh.instanceMatrix.needsUpdate = true;
    this.glassParam.needsUpdate = true;

    // words
    const focus = this.focusTower;
    for (const w of this.lensWords) {
      const dx = cam.x - focus.x, dz = cam.z - focus.z;
      const d = Math.hypot(dx, dz) || 1;
      let ax = dx / d, az = dz / d;
      if (state.lensSide) { ax = state.lensSide[0]; az = state.lensSide[1]; }
      const off = SHAFT_R * focus.scale + 9.5;
      w.group.position.set(focus.x + ax * off, w.y, focus.z + az * off);
      w.group.rotation.y = Math.atan2(cam.x - w.group.position.x, cam.z - w.group.position.z);
      const show = state.lensGain ? state.lensGain(w.layer) : 1;
      w.words.forEach((x, i) => x.setGain(w.gains[i] * show));
      w.group.visible = show > 0.001;
      w.group.scale.setScalar(state.lensScale ? state.lensScale(w.layer) : 1);
      w.shown = show;
    }
    for (const w of this.spireLabels) {
      const g = state.crownLabels ? state.crownLabels(w.k) : 1;
      // at the end of the film the winning word is handed to the lifting one (state.answer),
      // while its share fades with the rest
      const answer = w.k === 0 ? state.answer : null;
      w.group.rotation.y = Math.atan2(cam.x - w.group.position.x, cam.z - w.group.position.z);
      const dist = w.base.distanceTo(cam);
      const scale = Math.max(1, Math.min(4.0, dist / 165));
      w.group.scale.setScalar(scale);
      w.group.position.y = w.base.y + w.ride * scale;
      // letter height over distance: past about a tenth of the screen the word gets out of the way
      let near = 1;
      if (state.crownNear) {
        const r = ((6.2 + 8 * Math.sqrt(w.p)) * scale) / Math.max(1, w.group.position.distanceTo(cam));
        const u = Math.max(0, Math.min(1, (r - 0.11) / 0.05));
        near = 1 - u * u * (3 - 2 * u);
      }
      w.group.visible = (g > 0.001 || (answer?.word ?? 0) > 0.001) && near > 0.001;
      w.words.forEach((x, i) => x.setGain(w.gains[i] * (answer && i === 0 ? answer.word : g) * near));
    }
    // exploring, the viewer can look from anywhere: words that would cover a likelier one
    // ride up out of the way (the film's own path never needs this)
    if (state.declutter !== undefined) this.declutter(camera, state.declutter);
    else for (const w of this.spireLabels) w.lift = 0;
    if (this.lift) {
      const L = state.lift;
      this.lift.group.visible = !!L && L.gain > 0.001;
      if (this.lift.group.visible) {
        // start exactly on the rooftop label (L.morph = 0), then rise and grow
        const from = this.spireLabels[0], size = (6.2 + 8 * Math.sqrt(from.p)) * from.group.scale.x;
        const y0 = from.group.position.y + 0.62 * size, y1 = this.lift.base.y + L.rise;
        this.lift.group.position.copy(this.lift.base).setY(y0 + (y1 - y0) * L.morph);
        this.lift.group.rotation.y = Math.atan2(cam.x - this.lift.base.x, cam.z - this.lift.base.z);
        this.lift.group.scale.setScalar(size / 34 + (L.scale - size / 34) * L.morph);
        this.lift.words[0].setGain(this.lift.words[0].gain * L.gain);
      }
    }

    // point lights
    const cand = [];
    for (const l of this.lights) {
      let k = 1;
      if (l.kind === 'lens') { l.pos.copy(l.word.group.position); k = l.word.shown ?? 1; }
      else if (l.kind === 'neuron') {
        const d = s.uTime.value - s.uForestFire.value[l.layer];
        const on = Math.max(0, Math.min(1, (d + 0.3) / 0.45));
        k = 0.3 + 0.7 * on * on * (3 - 2 * on) + (d > 0 ? 1.1 * Math.exp(-d * 2) : 0);
      }
      else if (l.kind === 'hook') k = this.uHook.value * (state.hookLight ?? 0.4);
      else if (l.kind === 'spire') k = this.uCrown.value * (state.crownLabels ? Math.max(0.15, state.crownLabels(l.k)) : 1);
      else if (l.kind === 'lift') {
        k = state.lift ? state.lift.gain : 0;
        if (this.lift.group.visible) { l.pos.copy(this.lift.group.position); l.color.copy(GOLD3).multiplyScalar(9000); }
      }
      if (k <= 0.001) continue;
      const d2 = l.pos.distanceToSquared(cam);
      cand.push({ l, k, score: (l.color.x * k) / Math.max(400, d2) });
    }
    cand.sort((a, b) => b.score - a.score);
    const count = Math.min(NPL, cand.length);
    for (let i = 0; i < count; i++) {
      const { l, k } = cand[i];
      s.uPL.value[i].set(l.pos.x, l.pos.y, l.pos.z, l.range);
      s.uPLC.value[i].set(l.color.x * k, l.color.y * k, l.color.z * k);
    }
    s.uPLCount.value = count;

    // which polished floor is below the camera
    let mirror = null;
    if (cam.y > 0) mirror = 0.0;            // the wet plain, unless a forest floor is just below
    const layer = Math.floor((cam.y - BASE_Y - MLP_FLOOR) / LAYER_H);
    if (layer >= 0 && layer < 8 && cam.y - (layerY(layer) + MLP_FLOOR) < 70) mirror = layerY(layer) + MLP_FLOOR;
    for (const m of this.mirrors) { m.mesh.visible = mirror !== null && state.mirrors !== false; m.u.uMirrorY.value = mirror ?? 0; }
    this.beamMirrors.visible = mirror !== null && state.mirrors !== false;
    this.beamMirrorUniforms.uMirrorY.value = mirror ?? 0;

    // beams far from the camera can be coarser, and hair threads of far floors are skipped
    for (const mesh of this.beams.meshes) {
      const y = layerY(mesh.userData.layer) + 54;
      const dist = Math.max(0, Math.abs(cam.y - y) - 80);
      mesh.visible = mesh.userData.kind === 'solid' || dist < (state.threadRange ?? 900);
    }
  }

  // ray picking for the explore mode
  neuronAt(ray) {
    let best = null, bestT = 1e9;
    const o = ray.origin, d = ray.direction;
    for (const it of this.neuronItems) {
      const base = it.c.y - 7.8;
      // slab test against the tower's box
      let t0 = 0, t1 = bestT;
      const mins = [it.c.x - 1.1, base, it.c.z - 1.1], maxs = [it.c.x + 1.1, base + 15, it.c.z + 1.1];
      const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
      let hit = true;
      for (let a = 0; a < 3; a++) {
        const inv = 1 / (dd[a] || 1e-9);
        let ta = (mins[a] - oo[a]) * inv, tb = (maxs[a] - oo[a]) * inv;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) { hit = false; break; }
      }
      if (hit && t0 < bestT) { bestT = t0; best = it; }
    }
    return best ? { item: best, t: bestT } : null;
  }
}

export { VOLUMES, MONO_W, ROOF_Y, LAYER_H, LENS_Y, PAGE_COLS, PAGE_ROWS, PAGES_PER_ROW };
