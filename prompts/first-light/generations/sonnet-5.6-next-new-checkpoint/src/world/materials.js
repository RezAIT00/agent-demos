// PBR materials. "Surface" materials are MeshStandardMaterial with two triplanar
// layers (panel + micro) injected, so every part gets seams, wear and grime without
// UVs. "Lamp" materials are unlit HDR quads that follow the world's power state.
import * as THREE from 'three';

const VERT_PARS = /* glsl */ `
varying vec3 vDetPos;
varying vec3 vDetNrm;
varying mat3 vDetToView;
uniform float uDetUnit;
`;

// Instanced parts are textured in their parent's space (continuous across parts);
// batched parts in their own geometry space so the texture travels with them.
const VERT_MAIN = /* glsl */ `
{
  vec3 dp = transformed;
  vec3 dn = objectNormal;
  mat3 toView = normalMatrix;
  #ifdef USE_INSTANCING
    mat3 im = mat3( instanceMatrix );
    #ifdef DETAIL_LOCAL
      dp *= vec3( length( im[0] ), length( im[1] ), length( im[2] ) );
      toView = normalMatrix * mat3( normalize( im[0] ), normalize( im[1] ), normalize( im[2] ) );
    #else
      dp = ( instanceMatrix * vec4( dp, 1.0 ) ).xyz;
      dn /= vec3( dot( im[0], im[0] ), dot( im[1], im[1] ), dot( im[2], im[2] ) );
      dn = im * dn;
    #endif
  #endif
  #ifdef USE_BATCHING
    toView = normalMatrix * mat3( batchingMatrix );
  #endif
  vDetPos = dp * uDetUnit;
  vDetNrm = normalize( dn );
  vDetToView = toView;
}
`;

const FRAG_PARS = /* glsl */ `
uniform sampler2D tPanel;
uniform sampler2D tPanelN;
uniform sampler2D tMicro;
uniform sampler2D tMicroN;
uniform vec2 uTile;
uniform vec4 uAmt;
uniform float uRoughVar;
varying vec3 vDetPos;
varying vec3 vDetNrm;
varying mat3 vDetToView;
`;

const FRAG_COLOR = /* glsl */ `
#include <color_fragment>
vec3 detN = normalize( vDetNrm );
vec3 tw = pow( abs( detN ), vec3( 6.0 ) );
tw /= ( tw.x + tw.y + tw.z );
vec3 q1 = vDetPos * uTile.x;
vec3 q2 = vDetPos * uTile.y;
vec4 d1 = texture( tPanel, q1.zy ) * tw.x + texture( tPanel, q1.xz + 0.31 ) * tw.y + texture( tPanel, q1.xy + 0.67 ) * tw.z;
vec4 d2 = texture( tMicro, q2.zy ) * tw.x + texture( tMicro, q2.xz ) * tw.y + texture( tMicro, q2.xy ) * tw.z;
diffuseColor.rgb *= mix( 1.0, d1.r * 2.0, uAmt.x ) * mix( 1.0, d2.r * 2.0, uAmt.x * 0.9 );
float grime = clamp( ( d1.b + d2.b * 0.7 ) * uAmt.y, 0.0, 0.85 );
diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.40, 0.33, 0.27 ), grime );
`;

const FRAG_ROUGH = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp( roughnessFactor + ( ( d1.g - 0.5 ) * 0.7 + ( d2.g - 0.5 ) * 0.55 ) * uRoughVar + grime * 0.3, 0.07, 1.0 );
`;

const FRAG_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{
  vec3 ax = texture( tPanelN, q1.zy ).xyz * 2.0 - 1.0;
  vec3 ay = texture( tPanelN, q1.xz + 0.31 ).xyz * 2.0 - 1.0;
  vec3 az = texture( tPanelN, q1.xy + 0.67 ).xyz * 2.0 - 1.0;
  vec2 mx = texture( tMicroN, q2.zy ).xy * 2.0 - 1.0;
  vec2 my = texture( tMicroN, q2.xz ).xy * 2.0 - 1.0;
  vec2 mz = texture( tMicroN, q2.xy ).xy * 2.0 - 1.0;
  ax.xy = ax.xy * uAmt.z + mx * uAmt.w;
  ay.xy = ay.xy * uAmt.z + my * uAmt.w;
  az.xy = az.xy * uAmt.z + mz * uAmt.w;
  ax = vec3( ax.xy + detN.zy, abs( ax.z ) * detN.x );
  ay = vec3( ay.xy + detN.xz, abs( ay.z ) * detN.y );
  az = vec3( az.xy + detN.xy, abs( az.z ) * detN.z );
  vec3 pn = normalize( ax.zyx * tw.x + ay.xzy * tw.y + az.xyz * tw.z );
  normal = normalize( vDetToView * pn );
  #ifdef DOUBLE_SIDED
    normal *= faceDirection;
  #endif
}
`;

export function createMaterials({ detail, uniforms }) {
  function surface(opts = {}) {
    const {
      color = 0x888888,
      metalness = 0.5,
      roughness = 0.5,
      vertexColors = false,
      tile = 24, // metres per panel-layer repeat
      micro = 2.4, // metres per micro-layer repeat
      albedo = 0.85,
      grime = 0.8,
      bump = 0.7,
      microBump = 0.45,
      roughVar = 1,
      local = false,
      envMapIntensity = 1,
      side = THREE.FrontSide,
      unit = 1, // multiply geometry units to metres
    } = opts;
    const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, vertexColors, side, envMapIntensity });
    const u = {
      tPanel: { value: detail.panel.data },
      tPanelN: { value: detail.panel.normal },
      tMicro: { value: detail.micro.data },
      tMicroN: { value: detail.micro.normal },
      uTile: { value: new THREE.Vector2(1 / tile, 1 / micro) },
      uAmt: { value: new THREE.Vector4(albedo, grime, bump, microBump) },
      uRoughVar: { value: roughVar },
      uDetUnit: { value: unit },
    };
    if (local) m.defines = { ...m.defines, DETAIL_LOCAL: '' };
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + VERT_PARS)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_MAIN);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', FRAG_ROUGH)
        .replace('#include <normal_fragment_maps>', FRAG_NORMAL);
    };
    m.customProgramCacheKey = () => 'surface' + (local ? 'L' : '');
    return m;
  }

  // Unlit emitters. Per instance aLamp = (shipX, random, appearAt, mode).
  // mode 0 power ripple | 1 steady | 2 strobe | 3 clamp warning | 4 welding arc
  function lamp(color = 0xffffff, intensity = 1) {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uIntensity: { value: intensity },
        uTime: uniforms.uTime,
        uPower: uniforms.uPower,
        uAssembly: uniforms.uAssembly,
        uClamps: uniforms.uClamps,
      },
      vertexShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec4 aLamp;
        uniform vec3 uColor;
        uniform float uIntensity, uTime, uPower, uAssembly, uClamps;
        varying vec3 vCol;
        float h11( float n ) { return fract( sin( n ) * 43758.5453 ); }
        void main() {
          vec3 col = uColor;
          #ifdef USE_INSTANCING_COLOR
            col *= instanceColor;
          #endif
          int mode = int( aLamp.w + 0.5 );
          vec3 outCol;
          if ( mode == 0 ) {
            // wave travels bow (+x) to stern (-x) over the first 80% of power
            float front = mix( 345.0, -345.0, clamp( uPower / 0.8, 0.0, 1.0 ) );
            float d = aLamp.x + ( aLamp.y - 0.5 ) * 16.0 - front;
            float on = uPower > 0.001 ? step( 0.0, d ) : 0.0;
            if ( d < 16.0 ) on *= step( 0.35, h11( floor( d * 0.7 ) + aLamp.y * 91.0 ) );
            float lead = on * exp( -d * d / 420.0 ) * 2.2 * ( 1.0 - smoothstep( 0.8, 0.92, uPower ) );
            float standby = aLamp.y > 0.91 ? 0.5 : 0.0;
            float k = on * ( 0.75 + 0.25 * aLamp.y ) + lead;
            outCol = col * uIntensity * max( k, standby ) + vec3( 0.004, 0.006, 0.01 );
          } else if ( mode == 2 ) {
            float ph = fract( uTime * 0.7 + aLamp.y );
            float b = step( ph, 0.07 ) + step( abs( ph - 0.16 ), 0.025 );
            outCol = col * uIntensity * ( 0.05 + b );
          } else if ( mode == 3 ) {
            float live = smoothstep( 0.0, 0.04, uClamps );
            float b = 0.5 + 0.5 * sin( uTime * 9.0 + aLamp.y * 6.2831 );
            outCol = col * uIntensity * ( 0.06 + live * ( 0.15 + b * b ) );
          } else if ( mode == 4 ) {
            float live = 1.0 - smoothstep( 21.0, 23.0, uTime + aLamp.y * 1.5 );
            float f = h11( floor( uTime * 24.0 ) + aLamp.y * 311.0 );
            float burst = step( 0.28, h11( floor( uTime * 1.6 + aLamp.y * 7.0 ) + aLamp.y * 53.0 ) );
            outCol = col * uIntensity * live * burst * ( 0.45 + 0.75 * f );
          } else {
            outCol = col * uIntensity;
          }
          vCol = outCol;
          vec3 p = position;
          if ( aLamp.z > uAssembly + 0.0005 ) p *= 0.0;
          // an arc that is not burning has no body (otherwise it is a black ball)
          if ( mode == 4 && outCol.b <= 0.0 ) p *= 0.0;
          vec4 mv = vec4( p, 1.0 );
          #ifdef USE_INSTANCING
            mv = instanceMatrix * mv;
          #endif
          mv = modelViewMatrix * mv;
          gl_Position = projectionMatrix * mv;
          #include <logdepthbuf_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 vCol;
        void main() {
          #include <logdepthbuf_fragment>
          gl_FragColor = vec4( vCol, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    m.userData.isLamp = true;
    m.userData.noShadow = true;
    return m;
  }

  const M = {
    // ship
    hull: surface({ color: 0xffffff, vertexColors: true, metalness: 0.42, roughness: 0.46, tile: 26, micro: 2.2 }),
    hullTrim: surface({ color: 0x70767e, metalness: 0.7, roughness: 0.4, tile: 11, micro: 1.6 }),
    hullLight: surface({ color: 0xb6bac0, metalness: 0.4, roughness: 0.42, tile: 15, micro: 2 }),
    hullDark: surface({ color: 0x2b3037, metalness: 0.75, roughness: 0.52, tile: 9, micro: 1.8, grime: 0.5 }),
    inner: surface({ color: 0x1b1f25, metalness: 0.65, roughness: 0.65, tile: 7, micro: 2, bump: 1.4, grime: 0.4 }),
    frame: surface({ color: 0x6a7078, metalness: 0.82, roughness: 0.42, tile: 6, micro: 1.2 }),
    primer: surface({ color: 0x8a4630, metalness: 0.35, roughness: 0.6, tile: 6, micro: 1.2 }),
    accent: surface({ color: 0xc95a1c, metalness: 0.3, roughness: 0.44, tile: 12, micro: 1.5 }),
    copper: surface({ color: 0xb07048, metalness: 0.95, roughness: 0.32, tile: 4, micro: 0.9, grime: 0.7, bump: 0.2 }),
    foil: surface({ color: 0xd9a443, metalness: 1.0, roughness: 0.3, tile: 5, micro: 1.4, albedo: 0.5, grime: 0.25, bump: 0.3, microBump: 2.2 }),
    nozzle: surface({ color: 0x4a4440, metalness: 0.9, roughness: 0.36, tile: 8, micro: 1.5, grime: 1.1, side: THREE.DoubleSide }),
    // yard
    steel: surface({ color: 0x4b525c, metalness: 0.72, roughness: 0.5, tile: 14, micro: 2.5 }),
    steelDark: surface({ color: 0x262b33, metalness: 0.7, roughness: 0.55, tile: 12, micro: 2.5 }),
    ochre: surface({ color: 0xb98021, metalness: 0.35, roughness: 0.55, tile: 13, micro: 2, grime: 1.1 }),
    white: surface({ color: 0xadb1b4, metalness: 0.3, roughness: 0.5, tile: 12, micro: 2 }),
    red: surface({ color: 0x8e2a1d, metalness: 0.35, roughness: 0.52, tile: 10, micro: 2 }),
    blue: surface({ color: 0x2c4f72, metalness: 0.4, roughness: 0.5, tile: 10, micro: 2 }),
    rubber: surface({ color: 0x15161a, metalness: 0.1, roughness: 0.85, tile: 3, micro: 0.7, grime: 0.2 }),
    // drones and small craft (textured in their own space so detail does not swim)
    droneShell: surface({ color: 0xd8a02c, metalness: 0.4, roughness: 0.4, tile: 5, micro: 0.9, local: true }),
    droneWhite: surface({ color: 0xc2c5c8, metalness: 0.35, roughness: 0.4, tile: 5, micro: 0.9, local: true }),
    droneDark: surface({ color: 0x33383f, metalness: 0.8, roughness: 0.42, tile: 4, micro: 0.8, local: true }),
    // shared
    glass: new THREE.MeshStandardMaterial({ color: 0x0a1119, metalness: 0.95, roughness: 0.07 }),
    solar: new THREE.MeshStandardMaterial({ color: 0x142456, metalness: 0.75, roughness: 0.24 }),
    suit: new THREE.MeshStandardMaterial({ color: 0xd7d3c8, metalness: 0.05, roughness: 0.72 }),
    suitOrange: new THREE.MeshStandardMaterial({ color: 0xd8641d, metalness: 0.05, roughness: 0.7 }),
    suitShade: new THREE.MeshStandardMaterial({ color: 0x8c877d, metalness: 0.05, roughness: 0.82 }),
    visor: new THREE.MeshStandardMaterial({ color: 0xcfa045, metalness: 1.0, roughness: 0.12 }),
    // emitters
    window: lamp(0xffffff, 2.2),
    strip: lamp(0xffffff, 3.2),
    nav: lamp(0xffffff, 7),
    work: lamp(0xffffff, 3.5),
    arc: lamp(0xffffff, 16),
  };
  M.surface = surface;
  M.lamp = lamp;
  return M;
}

// Warm / cool window colours.
export const WARM = new THREE.Color(1.0, 0.72, 0.42);
export const COOL = new THREE.Color(0.62, 0.8, 1.0);
export const CYAN = new THREE.Color(0.2, 0.72, 1.0);
export const AMBER = new THREE.Color(1.0, 0.45, 0.06);
export const RED = new THREE.Color(1.0, 0.05, 0.03);
export const GREEN = new THREE.Color(0.08, 1.0, 0.28);
export const WHITE = new THREE.Color(1.0, 0.96, 0.9);
