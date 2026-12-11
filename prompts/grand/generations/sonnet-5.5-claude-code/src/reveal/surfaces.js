// Materials of the reveal: skin with a little light under the surface, hair that shines along
// its strands, velvet, satin, cotton and patent leather. All patterns are anchored to rest
// positions so they ride with the skin and cloth.

const NOISE = /* glsl */ `
float rvHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rvNoise(vec3 x) {
	vec3 i = floor(x), f = fract(x);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(rvHash(i), rvHash(i + vec3(1, 0, 0)), f.x), mix(rvHash(i + vec3(0, 1, 0)), rvHash(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(rvHash(i + vec3(0, 0, 1)), rvHash(i + vec3(1, 0, 1)), f.x), mix(rvHash(i + vec3(0, 1, 1)), rvHash(i + vec3(1, 1, 1)), f.x), f.y), f.z) * 2.0 - 1.0;
}
vec3 rvBump(vec3 n, float h) {
	vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
	vec3 r1 = cross(dp2, n), r2 = cross(n, dp1);
	float det = dot(dp1, r1);
	vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
	return normalize(abs(det) * n - g);
}
`;

/** Add vRest (and extra varyings) and splice code into a three standard material. */
function extend(material, key, { pars = '', vertexPars = '', vertex = '', normal = '', color = '', rough = '', lights = '', rest = 'position' }) {
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest;\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n\tvRest = ${rest};\n${vertex}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;\n${pars}\n${NOISE}`);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>\n\tfloat rvFoot = max(length(dFdx(vRest)), length(dFdy(vRest)));\n${color}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`);
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`);
    if (lights) f = f.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${lights}`);
    sh.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `reveal-${key}`;
  return material;
}

export function createSurfaces(THREE) {
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, metalness: 0, sheen: 0.14, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.3, 0.22, 0.22), specularIntensity: 0.55 });
  extend(skin, 'skin', {
    vertexPars: 'attribute float aGloss; attribute float aThin; varying float vGloss; varying float vThin;',
    vertex: '\tvGloss = aGloss; vThin = aThin;',
    pars: 'varying float vGloss; varying float vThin;',
    color: /* glsl */ `
	// blood close under the surface in patches, cooler thin places between, and fine grain
	float blot = rvNoise(vRest * 0.075) * 0.65 + rvNoise(vRest * 0.23 + 7.0) * 0.35;
	float cool = rvNoise(vRest * 0.11 + 31.0);
	diffuseColor.rgb *= 1.0 + vec3(0.07, -0.13, -0.11) * blot + vec3(-0.07, -0.02, 0.07) * cool;
	diffuseColor.rgb *= 1.0 + (0.1 * rvNoise(vRest * 0.6) + 0.09 * rvNoise(vRest * 1.7)) * clamp(1.6 - rvFoot * 1.3, 0.0, 1.0);
`,
    rough: /* glsl */ `
	roughnessFactor = mix(0.56 + 0.14 * rvNoise(vRest * 0.45) + 0.08 * rvNoise(vRest * 1.6), 0.2, vGloss);
`,
    normal: /* glsl */ `
	{
		float fine = clamp(1.7 - rvFoot * 2.2, 0.0, 1.0);
		float h = (rvNoise(vRest * 1.9) * 0.085 + rvNoise(vRest * 4.7) * 0.03) * fine + rvNoise(vRest * 0.55) * 0.09 + rvNoise(vRest * vec3(0.9, 0.9, 2.6) + 3.0) * 0.05 * fine;
		normal = rvBump(normal, h * (1.0 - vGloss));
	}
`,
    lights: /* glsl */ `
void RE_Direct_Skin(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
	float nl = dot(geometryNormal, directLight.direction);
	// light that enters the skin and comes out past the terminator, mostly red
	vec3 wrap = max(vec3(0.0), (nl + vec3(0.4, 0.2, 0.14)) / (1.0 + vec3(0.4, 0.2, 0.14))) - max(0.0, nl);
	reflectedLight.directDiffuse += directLight.color * wrap * vec3(0.6, 0.28, 0.22) * material.diffuseColor * RECIPROCAL_PI;
	float back = pow(clamp(dot(geometryViewDir, -directLight.direction), 0.0, 1.0), 3.0);
	reflectedLight.directDiffuse += directLight.color * back * vThin * vec3(0.55, 0.09, 0.03) * 0.35;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin
`,
  });

  /** Strands as camera-facing ribbons; `width` in mm. Light follows the strand direction. */
  function hair({ color = [0.12, 0.055, 0.026], width = 0.5, key = 'hair' } = {}) {
    const uniforms = { uWidth: { value: width }, uDroop: { value: new THREE.Vector3(0, 0, 0) } };
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...color), roughness: 0.42, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.4 });
    const vertexPars = /* glsl */ `
attribute vec3 aTan; attribute vec3 aRoot; attribute vec3 aInfo; // side, s along, random
uniform float uWidth; uniform vec3 uDroop;
varying vec3 vHairT; varying vec3 vInfo;
// free ends keep hanging down while the head tips
vec3 rvHang(vec3 p, vec3 root, float s) {
	float w = s * s;
	vec3 q = p - root;
	float a = -uDroop.x * w, c = cos(a), sn = sin(a);
	q.yz = vec2(c * q.y - sn * q.z, sn * q.y + c * q.z);
	float b = -uDroop.z * w; c = cos(b); sn = sin(b);
	q.xy = vec2(c * q.x - sn * q.y, sn * q.x + c * q.y);
	return root + q;
}`;
    // normalMatrix is not set while three draws shadow maps (it keeps whatever the last picture
    // left there), so the strand's direction is turned by the model-view matrix itself
    const vertex = /* glsl */ `
	transformed = rvHang(transformed, aRoot, aInfo.y);
	vec3 rvAlong = aTan;
	#ifdef USE_INSTANCING
	rvAlong = mat3(instanceMatrix) * rvAlong;
	#endif
	rvAlong = normalize(mat3(modelViewMatrix) * rvAlong);
	vHairT = rvAlong;
	vInfo = aInfo;`;
    const widen = /* glsl */ `#include <project_vertex>
	{
		vec3 tv = rvAlong;
		vec3 sideV = normalize(cross(tv, isOrthographic ? vec3(0.0, 0.0, 1.0) : -mvPosition.xyz));
		float taper = 1.0 - 0.75 * smoothstep(0.72, 1.0, aInfo.y);
		mvPosition.xyz += sideV * aInfo.x * uWidth * 0.5 * taper * (0.8 + 0.4 * aInfo.z);
		gl_Position = projectionMatrix * mvPosition;
	}`;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
        .replace('#include <project_vertex>', widen);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHairT; varying vec3 vInfo;')
        .replace('#include <color_fragment>', `#include <color_fragment>
	// each lock its own tone, a few strands catching gold, ends lighter than roots
	diffuseColor.rgb *= (0.45 + 1.1 * vInfo.z) * (0.7 + 0.6 * vInfo.y);
	diffuseColor.rgb *= mix(vec3(1.0), vec3(1.75, 1.6, 1.25), smoothstep(0.82, 1.0, vInfo.z));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	normal = normalize(vNormal); // the shape of the whole head of hair, both faces alike`)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
float rvLobe(vec3 T, vec3 H, float power) { float th = dot(T, H); return pow(sqrt(max(0.0, 1.0 - th * th)), power); }
void RE_Direct_Hair(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	vec3 T = normalize(vHairT), L = directLight.direction, V = geometryViewDir, N = geometryNormal;
	float tl = dot(T, L);
	float wrap = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
	reflectedLight.directDiffuse += directLight.color * material.diffuseColor * sqrt(max(0.0, 1.0 - tl * tl)) * wrap * RECIPROCAL_PI * 1.15;
	vec3 H = normalize(L + V);
	float jit = (vInfo.z - 0.5) * 0.18;
	float s1 = rvLobe(normalize(T + N * (0.08 + jit)), H, 110.0);
	float s2 = rvLobe(normalize(T - N * (0.16 - jit)), H, 22.0);
	float lit = clamp((dot(N, L) + 0.35) / 1.35, 0.0, 1.0);
	vec3 spec = vec3(0.038) * s1 + material.diffuseColor * s2 * 0.55;
	reflectedLight.directSpecular += (1.0 - grandDiffuseOnly) * directLight.color * spec * lit;
	// light coming through from behind lights the fringe like a halo
	float back = pow(clamp(dot(V, -L), 0.0, 1.0), 2.0);
	float rim = 1.0 - clamp(dot(N, V), 0.0, 1.0);
	reflectedLight.directSpecular += (1.0 - grandDiffuseOnly) * directLight.color * sqrt(material.diffuseColor) * back * (0.08 + 1.3 * rim * rim * rim) * (0.6 + 0.8 * vInfo.z) * 0.75;
	// the outline catches any light that is off to the side or behind
	reflectedLight.directSpecular += (1.0 - grandDiffuseOnly) * directLight.color * sqrt(material.diffuseColor) * rim * rim * clamp(0.6 - dot(V, L), 0.0, 1.0) * lit * 0.22;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair`);
    };
    m.customProgramCacheKey = () => `reveal-${key}`;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    depth.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
        // the sun's shadow camera is orthographic, and a depth material is not told so: without
        // this the strands would turn with the camera's distance, which the fit may change
        .replace('#include <project_vertex>', widen.replace('isOrthographic ? vec3(0.0, 0.0, 1.0) : -mvPosition.xyz', 'vec3(0.0, 0.0, 1.0)'));
    };
    depth.customProgramCacheKey = () => `reveal-${key}-depth`;
    return { material: m, depth, uniforms };
  }

  const cloth = (key, { color, roughness, sheen, sheenColor, weave = 1.4, bumpH = 0.12, mottle = 0.12, rest = 'position', vertexPars = '', vertexColors = false, side = THREE.FrontSide, clearcoat = 0 }) => {
    const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(...color), roughness, metalness: 0, sheen, sheenRoughness: 0.45, sheenColor: new THREE.Color().setRGB(...sheenColor), vertexColors, side, clearcoat, clearcoatRoughness: 0.2, specularIntensity: 0.25 });
    return extend(m, key, {
      rest, vertexPars,
      color: /* glsl */ `
	diffuseColor.rgb *= 1.0 + ${mottle.toFixed(3)} * (rvNoise(vRest * 0.05) + 0.6 * rvNoise(vRest * 0.21) + 0.5 * rvNoise(vRest * ${weave.toFixed(2)}) * clamp(1.6 - rvFoot * ${weave.toFixed(2)}, 0.0, 1.0));
`,
      normal: /* glsl */ `
	normal = rvBump(normal, ${bumpH.toFixed(3)} * (rvNoise(vRest * ${weave.toFixed(2)}) * clamp(1.6 - rvFoot * ${weave.toFixed(2)}, 0.0, 1.0) + 2.5 * rvNoise(vRest * 0.12)));
`,
    });
  };

  const restAttr = { rest: 'aRest', vertexPars: 'attribute vec3 aRest;' };
  const velvetColor = [0.0045, 0.042, 0.054];
  const velvetSheen = [0.055, 0.27, 0.31];
  const velvet = cloth('velvet', { color: velvetColor, roughness: 0.92, sheen: 1, sheenColor: velvetSheen });
  const velvetRest = cloth('velvet-rest', { color: velvetColor, roughness: 0.92, sheen: 1, sheenColor: velvetSheen, side: THREE.DoubleSide, ...restAttr });
  const velvetSkirt = cloth('velvet-skirt', { color: velvetColor, roughness: 0.92, sheen: 1, sheenColor: velvetSheen, side: THREE.DoubleSide, vertexColors: true, ...restAttr });
  const cotton = cloth('cotton', { color: [0.56, 0.53, 0.49], roughness: 0.8, sheen: 0.3, sheenColor: [0.8, 0.78, 0.75], weave: 2.2, bumpH: 0.07, mottle: 0.04, side: THREE.DoubleSide, ...restAttr });
  const tights = cloth('tights', { color: [0.23, 0.175, 0.14], roughness: 0.74, sheen: 0.5, sheenColor: [0.5, 0.44, 0.4], weave: 1.9, bumpH: 0.06, mottle: 0.08, ...restAttr });
  const satin = cloth('satin', { color: [0.3, 0.028, 0.025], roughness: 0.27, sheen: 0.7, sheenColor: [0.9, 0.34, 0.26], weave: 1.1, bumpH: 0.12, mottle: 0.16, side: THREE.DoubleSide, ...restAttr });
  const leather = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
  extend(leather, 'leather', {
    vertexPars: 'attribute float aGloss; varying float vGloss;',
    vertex: '\tvGloss = aGloss;',
    pars: 'varying float vGloss;',
    rough: '\troughnessFactor = mix(0.78, 0.13, vGloss);\n',
    normal: '\tnormal = rvBump(normal, 0.05 * rvNoise(vRest * 0.35) * vGloss);\n',
  });

  const scalp = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.05, 0.02, 0.008), roughness: 0.62, metalness: 0, envMapIntensity: 0.4 });
  extend(scalp, 'scalp', {
    color: '\tdiffuseColor.rgb *= 1.0 + 0.5 * rvNoise(vRest * vec3(1.6, 0.25, 1.6)) * clamp(1.6 - rvFoot * 1.4, 0.0, 1.0);\n',
    normal: '\tnormal = rvBump(normal, 0.35 * rvNoise(vRest * vec3(1.1, 0.16, 1.1)) * clamp(1.6 - rvFoot, 0.0, 1.0));\n',
  });
  const eye = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 });

  return { skin, hair, velvet, velvetRest, velvetSkirt, cotton, tights, satin, leather, eye, scalp, cloth, extend };
}
