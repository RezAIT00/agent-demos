// One material per (kind, wedge): the same programs, told which hour they belong to.
import * as THREE from 'three';
import { SOLID_VS, SOLID_FS, DEPTH_FS } from './glsl/solid.js';
import { FACADE_VS, FACADE_FS } from './glsl/facade.js';
import { TERRAIN_VS, TERRAIN_FS, FOLIAGE_VS, FOLIAGE_FS, FOLIAGE_DEPTH_FS, WATER_VS, WATER_FS, MAX_WAKES } from './glsl/nature.js';
import { PEOPLE_VS, PEOPLE_FS, CREATURE_VS, CREATURE_FS } from './glsl/life.js';
import { SECTION_VS, SECTION_FS, MAX_HOLES } from './glsl/section.js';

export function makeGlobals() {
  return {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uWD: { value: null },
    uSkyTab: { value: null },
    uNoise: { value: null },
  };
}

const KINDS = {
  solid: { vs: SOLID_VS, fs: SOLID_FS },
  facade: { vs: FACADE_VS, fs: FACADE_FS },
  terrain: { vs: TERRAIN_VS, fs: TERRAIN_FS },
  foliage: { vs: FOLIAGE_VS, fs: FOLIAGE_FS, depth: FOLIAGE_DEPTH_FS, side: THREE.DoubleSide },
  water: { vs: WATER_VS, fs: WATER_FS },
  people: { vs: PEOPLE_VS, fs: PEOPLE_FS },
  creature: { vs: CREATURE_VS, fs: CREATURE_FS, side: THREE.DoubleSide },
  section: { vs: SECTION_VS, fs: SECTION_FS, side: THREE.DoubleSide },
};

export class Materials {
  constructor(globals) {
    this.g = globals;
    this.cache = new Map();
  }

  // opts: instancing, instanceColor, fade [near, far], near [a, b], sway, doubleSide
  get(kind, wedge, opts = {}) {
    const key = [kind, wedge, opts.instancing ? 1 : 0, opts.instanceColor ? 1 : 0, opts.fade ? opts.fade.join('-') : '', opts.near ? opts.near.join('-') : '', opts.sway ? 1 : 0, opts.doubleSide ? 1 : 0, opts.tag || ''].join('|');
    let m = this.cache.get(key);
    if (m) return m;
    const k = KINDS[kind];
    const defines = {};
    if (opts.instancing) defines.USE_INSTANCING = '';
    if (opts.instanceColor) defines.USE_INSTANCING_COLOR = '';
    if (opts.sway) defines.SWAY = '';
    const uniforms = {
      ...this.g,
      uWedge: { value: wedge },
      uFade: { value: new THREE.Vector2(...(opts.fade || [0, 0])) },
      uNear: { value: new THREE.Vector2(...(opts.near || [0, 0])) },
    };
    if (kind === 'water') {
      uniforms.uBoatA = { value: Array.from({ length: MAX_WAKES }, () => new THREE.Vector4()) };
      uniforms.uBoatB = { value: Array.from({ length: MAX_WAKES }, () => new THREE.Vector4()) };
    }
    if (kind === 'section') {
      uniforms.uHole = { value: Array.from({ length: MAX_HOLES }, () => new THREE.Vector4()) };
      uniforms.uFlags = { value: new THREE.Vector4() };
    }
    const side = opts.doubleSide ? THREE.DoubleSide : k.side ?? THREE.FrontSide;
    m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: k.vs, fragmentShader: k.fs, uniforms, defines, side });
    m.userData.depth = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: k.vs, fragmentShader: k.depth || DEPTH_FS, uniforms, defines, side: kind === 'solid' || kind === 'facade' ? THREE.DoubleSide : side, colorWrite: false });
    this.cache.set(key, m);
    return m;
  }
}
