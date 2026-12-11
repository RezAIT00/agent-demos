// Global patches to three's shader chunks for the Grand light rig. They apply to every
// material that uses three's lighting, including other areas' onBeforeCompile materials.
//
// Directional lights, in order (see lights.js):
//   film: 0 key far, 1 key near cascade, 2 sky far, 3 sky near cascade
//   live: 0 key far, 1 key near cascade, 2 sky (static)
// The "near" lights carry no light of their own: they only supply a sharper shadow map.

let patched = false;

const shadow = (i) => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowIntensity, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`;

const cascade = (name, far, near) => `
		float ${name} = 1.0;
		if ( receiveShadow ) {
			float w = grandCascadeWeight( vDirectionalShadowCoord[ ${near} ] );
			float sFar = w < 1.0 ? ${shadow(far)} : 1.0;
			float sNear = w > 0.0 ? ${shadow(near)} : 1.0;
			${name} = mix( sFar, sNear, w );
		}`;

function directionalRig(n, original) {
  return `
#if ( NUM_DIR_LIGHTS >= ${n} ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS >= ${n} )
	{
${cascade('sKey', 0, 1)}
		getDirectionalLightInfo( directionalLights[ 0 ], directLight );
		directLight.color *= sKey * grandPool;
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		${n === 4 ? cascade('sSky', 2, 3) : `float sSky = receiveShadow ? ${shadow(2)} : 1.0;`}
		getDirectionalLightInfo( directionalLights[ 2 ], directLight );
		grandSkyVis = dot( geometryNormal, directLight.direction ) > 0.0 ? sSky : 1.0;
		directLight.color *= sSky * mix( 0.25, 1.0, grandPool );
		grandDiffuseOnly = 1.0;
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		grandDiffuseOnly = 0.0;
	}
#else
${original}
#endif
`;
}

export function patchShaderChunks(THREE, { film }) {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk;
  const must = (src, find, replace) => {
    if (!src.includes(find)) throw new Error(`shader chunk patch failed: ${find.slice(0, 60)}`);
    return src.replace(find, replace);
  };

  C.lights_pars_begin = `
#define GRAND_ENV_DIFFUSE ${film ? '0.30' : '0.75'}
#define GRAND_SPEC_OCC ${film ? '0.85' : '0.35'}
float grandDiffuseOnly = 0.0;
float grandSkyVis = 1.0;
float grandPool = 1.0; // stage light falls off away from the piano (set per material, see lights.js)
float grandCascadeWeight( vec4 c ) {
	vec3 p = c.xyz / c.w;
	if ( p.z > 1.0 || p.z < 0.0 ) return 0.0;
	vec2 d = abs( p.xy - 0.5 ) * 2.0;
	return 1.0 - smoothstep( 0.80, 0.97, max( d.x, d.y ) );
}
` + C.lights_pars_begin;

  let phys = C.lights_physical_pars_fragment;
  phys = must(phys, 'reflectedLight.directSpecular += irradiance * BRDF_GGX', 'reflectedLight.directSpecular += ( 1.0 - grandDiffuseOnly ) * irradiance * BRDF_GGX');
  phys = must(phys, 'clearcoatSpecularDirect += ccIrradiance *', 'clearcoatSpecularDirect += ( 1.0 - grandDiffuseOnly ) * ccIrradiance *');
  C.lights_physical_pars_fragment = phys;

  const begin = C.lights_fragment_begin;
  const a = begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const b = begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (a < 0 || b < 0) throw new Error('shader chunk patch failed: directional block');
  C.lights_fragment_begin = begin.slice(0, a) + directionalRig(film ? 4 : 3, begin.slice(a, b)) + begin.slice(b);

  C.lights_fragment_maps = must(C.lights_fragment_maps, 'iblIrradiance += getIBLIrradiance( geometryNormal );',
    'iblIrradiance += GRAND_ENV_DIFFUSE * getIBLIrradiance( geometryNormal );');

  C.lights_fragment_end += `
#if defined( RE_IndirectSpecular ) && defined( STANDARD )
	{
		float grandSo = mix( 1.0, grandSkyVis, GRAND_SPEC_OCC );
		reflectedLight.indirectSpecular *= grandSo;
		#ifdef USE_CLEARCOAT
			clearcoatSpecularIndirect *= grandSo;
		#endif
		#ifdef USE_SHEEN
			sheenSpecularIndirect *= grandSo;
		#endif
	}
#endif
`;

  // Exponential haze (aerial perspective), never fully opaque.
  C.fog_fragment = must(C.fog_fragment, 'float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );',
    'float fogFactor = min( 1.0 - exp( - fogDensity * vFogDepth ), 0.82 );');
}
