// ============================================================================
//  MATERIALS
// ============================================================================
// Adds a view-dependent fuzz/rim term (fibre halo for knits, soft SSS edge for clay)
function withRim(mat, amt = 1, power = 3.0) {
  mat.userData.rimAmt = { value: amt };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRimColor = U.rimColor;
    sh.uniforms.uRimGlobal = U.rimAmt;
    sh.uniforms.uRimAmt = mat.userData.rimAmt;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor; uniform float uRimGlobal; uniform float uRimAmt;')
      .replace('#include <opaque_fragment>', `
        {
          float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          float rim = pow(1.0 - ndv, ${power.toFixed(2)});
          outgoingLight += uRimColor * uRimGlobal * uRimAmt * rim * (0.35 + 0.65 * diffuseColor.rgb);
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'rim' + power.toFixed(2);
  return mat;
}
const matCache = new Map();
function cm(key, fn) { if (!matCache.has(key)) matCache.set(key, fn()); return matCache.get(key); }

function matKnit(tex, { color = '#ffffff', rough = 0.92, sheen = 0.3, sheenColor = '#9a9a9a', rim = 1.0, uvRepeat = [1, 1], key = null, normalScale = 0.8 } = {}) {
  const k = key || ('knit:' + (tex && tex.map ? tex.map.uuid : color) + uvRepeat.join(','));
  return cm(k, () => {
    const m = new THREE.MeshPhysicalMaterial({
      color, roughness: rough, metalness: 0, sheen, sheenRoughness: 0.4, sheenColor: C(sheenColor),
    });
    if (tex) {
      m.map = tex.map.clone(); m.map.repeat.set(uvRepeat[0], uvRepeat[1]); m.map.needsUpdate = true;
      m.normalMap = tex.normalMap.clone(); m.normalMap.repeat.set(tex.cols * uvRepeat[0] || uvRepeat[0], tex.rows * uvRepeat[1] || uvRepeat[1]); m.normalMap.needsUpdate = true;
      m.normalScale.set(normalScale, normalScale);
    }
    return withRim(m, rim, 3.2);
  });
}
function matClay(color, { rough = 0.52, rim = 0.35, clearcoat = 0.12, key = null } = {}) {
  return cm(key || 'clay' + color + rough + rim, () => {
    const m = new THREE.MeshPhysicalMaterial({
      color, roughness: rough, metalness: 0, clearcoat, clearcoatRoughness: 0.45,
      sheen: 0.35, sheenRoughness: 0.6, sheenColor: C(color).lerp(C('#ff9a60'), 0.6),
      normalMap: tClayNormal(), normalScale: new THREE.Vector2(0.18, 0.18),
    });
    return withRim(m, rim, 3.0);
  });
}
function matStd(color, rough = 0.6, metal = 0, extra = {}) {
  return cm('std' + color + rough + metal + JSON.stringify(Object.keys(extra)), () => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra)));
}
function matPhys(key, params) { return cm('phys' + key, () => new THREE.MeshPhysicalMaterial(params)); }
function matEmit(color, intensity = 3, key = '') {
  return cm('emit' + color + intensity + key, () => new THREE.MeshStandardMaterial({ color: '#000000', emissive: C(color), emissiveIntensity: intensity, roughness: 0.4 }));
}
function matBasic(color, key = '') { return cm('basic' + color + key, () => new THREE.MeshBasicMaterial({ color })); }
function matTex(key, map, { rough = 0.7, metal = 0, normalMap = null, color = '#ffffff', side = THREE.FrontSide, emissiveMap = null, emissive = 0 } = {}) {
  return cm('tex' + key, () => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: metal, color, side });
    if (normalMap) m.normalMap = normalMap;
    if (emissiveMap) { m.emissiveMap = emissiveMap; m.emissive = C('#ffffff'); m.emissiveIntensity = emissive; }
    return m;
  });
}
const MAT = {
  get eyeWhite() { return cm('eyeWhite', () => new THREE.MeshPhysicalMaterial({ color: '#f4efe8', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 })); },
  get black() { return cm('black', () => new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.5 })); },
  get mouth() { return cm('mouth', () => new THREE.MeshStandardMaterial({ color: '#3a0e10', roughness: 0.6, side: THREE.DoubleSide })); },
  get teeth() { return cm('teeth', () => new THREE.MeshPhysicalMaterial({ color: '#f3efe6', roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide })); },
  get tongue() { return cm('tongue', () => new THREE.MeshStandardMaterial({ color: '#c25a6a', roughness: 0.4, side: THREE.DoubleSide })); },
  get silver() { return cm('silver', () => new THREE.MeshStandardMaterial({ color: '#d8dade', roughness: 0.22, metalness: 1 })); },
  get chrome() { return cm('chrome', () => new THREE.MeshStandardMaterial({ color: '#f0f0f0', roughness: 0.12, metalness: 1 })); },
  get gold() { return cm('gold', () => new THREE.MeshStandardMaterial({ color: '#e0b04a', roughness: 0.25, metalness: 1 })); },
  get iron() { return cm('iron', () => new THREE.MeshStandardMaterial({ color: '#2a2522', roughness: 0.55, metalness: 0.6 })); },
  get whitePlastic() { return cm('whitePlastic', () => new THREE.MeshPhysicalMaterial({ color: '#f2f2f0', roughness: 0.35, clearcoat: 0.5 })); },
  get cream() { return cm('cream', () => new THREE.MeshStandardMaterial({ color: '#efe3c8', roughness: 0.55 })); },
  get porcelain() { return cm('porcelain', () => new THREE.MeshPhysicalMaterial({ color: '#f6f4ee', roughness: 0.18, clearcoat: 1 })); },
  get glass() { return cm('glass', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, specularIntensity: 1, depthWrite: false })); },
};
