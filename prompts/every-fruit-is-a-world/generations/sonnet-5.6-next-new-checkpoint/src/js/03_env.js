// ---------------------------------------------------------------- environment (image-based light)
const ENV_SCENE_FS = /* glsl */`
${'' /* directions are world directions from the board */}
${GLSL_NOISE}
uniform vec3 uSunDir;
in vec3 vDir;
layout(location=0) out vec4 fragColor;
vec3 sky(vec3 d){
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(vec3(1.35,1.65,2.1), vec3(0.28,0.55,1.45), pow(h, 0.55));
  float cl = smoothstep(0.52, 0.8, fbm(d*3.1 + vec3(2.0,0.0,5.0)));
  c = mix(c, vec3(2.2,2.15,2.05), cl*0.8);
  return c;
}
void main(){
  vec3 d = normalize(vDir);
  // room base: warm plaster, brighter high up
  vec3 col = mix(vec3(0.30,0.22,0.16), vec3(0.78,0.68,0.56), smoothstep(-0.15, 0.85, d.y));
  // counter / board below
  float below = smoothstep(0.02, -0.12, d.y);
  vec3 wood = mix(vec3(0.46,0.27,0.11), vec3(0.62,0.50,0.34), smoothstep(-0.3,-0.8,d.y));
  col = mix(col, wood*(0.75+0.5*vnoise(d*9.0)), below);
  // teal tiled wall behind
  if (d.z < -0.2 && d.y > -0.02) {
    vec2 t = vec2(d.x, d.y) / -d.z * 7.0;
    vec2 f = abs(fract(t) - 0.5);
    float grout = smoothstep(0.47, 0.49, max(f.x,f.y));
    vec3 teal = vec3(0.035,0.30,0.32) * (0.8 + 0.5*hash12(floor(t)));
    float band = smoothstep(0.75, 0.55, d.y/-d.z);
    col = mix(col, mix(teal, vec3(0.5,0.47,0.4), grout), band * smoothstep(-0.2,-0.5,d.z));
  }
  // window (back right), with sky and leaves
  vec3 wc = normalize(vec3(-0.42, 0.42, -0.80));
  vec3 wx = normalize(cross(wc, vec3(0,1,0))), wy = cross(wx, wc);
  float z = dot(d, wc);
  if (z > 0.1) {
    vec2 p = vec2(dot(d,wx), dot(d,wy)) / z;
    vec2 hw = vec2(0.50, 0.52);
    float box = max(abs(p.x)/hw.x, abs(p.y)/hw.y);
    float inside = smoothstep(1.02, 0.97, box);
    if (inside > 0.0) {
      vec3 o = sky(d) * 1.35;
      float leaf = fbm(vec3(p*7.0, 1.0));
      float lm = smoothstep(0.50, 0.58, leaf + 0.22*smoothstep(0.35,-0.5,p.y) - 0.04);
      vec3 lc = mix(vec3(0.05,0.18,0.02), vec3(0.55,0.95,0.14), vnoise(vec3(p*26.0,2.0)));
      o = mix(o, lc, lm);
      float mull = step(abs(p.x), 0.018) + step(abs(p.y - 0.05), 0.016);
      o = mix(o, vec3(0.9,0.86,0.78), min(1.0,mull));
      col = mix(col, o, inside);
    }
    float frame = smoothstep(1.17,1.12,box) * (1.0-inside);
    col = mix(col, vec3(1.0,0.95,0.86), frame);
  }
  // soft warm fill from the room behind the camera, and a second small window to the left
  col += vec3(2.2,1.75,1.25) * pow(max(0.0, dot(d, normalize(vec3(0.35,0.55,0.76)))), 9.0);
  col += vec3(1.2,0.95,0.7) * pow(max(0.0, dot(d, normalize(vec3(-0.65,0.35,0.68)))), 12.0);
  col += vec3(0.7,0.9,1.2) * pow(max(0.0, dot(d, normalize(vec3(0.92,0.30,-0.25)))), 24.0);
  col += vec3(2.4,2.0,1.45) * pow(max(0.0, dot(d, uSunDir)), 160.0);
  // ceiling
  col = mix(col, vec3(0.82,0.76,0.66), smoothstep(0.82, 0.97, d.y)*0.6);
  fragColor = vec4(col, 1.0);
}`;

function buildEnvironment(renderer) {
  const srcRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { uSunDir: GU.uSunDir },
    vertexShader: 'out vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: ENV_SCENE_FS,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(500, 64, 48), mat));
  const cubeCam = new THREE.CubeCamera(1, 1000, srcRT);
  cubeCam.update(renderer, scene);

  // GGX prefilter into the mips of a second cube
  const size = 256, mips = 7;
  const dst = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  renderer.initRenderTarget(dst);
  cubeCam.renderTarget = dst; cubeCam.update(renderer, scene); // fills all levels (box filtered) before refinement
  dst.texture.generateMipmaps = false;
  const filt = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { uSrc: { value: srcRT.texture }, uFace: { value: 0 }, uRough: { value: 0 } },
    vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform samplerCube uSrc; uniform int uFace; uniform float uRough; in vec2 vUv;
      layout(location=0) out vec4 fragColor;
      vec3 dirFor(vec2 uv){
        vec2 c = uv*2.0-1.0;
        if(uFace==0) return vec3(1.0,-c.y,-c.x);
        if(uFace==1) return vec3(-1.0,-c.y,c.x);
        if(uFace==2) return vec3(c.x,1.0,c.y);
        if(uFace==3) return vec3(c.x,-1.0,-c.y);
        if(uFace==4) return vec3(c.x,-c.y,1.0);
        return vec3(-c.x,-c.y,-1.0);
      }
      float rad(uint b){ b=(b<<16u)|(b>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u); b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); return float(b)*2.3283064365386963e-10; }
      void main(){
        vec3 N = normalize(dirFor(vUv));
        float a = uRough*uRough;
        vec3 up = abs(N.y)<0.99?vec3(0,1,0):vec3(1,0,0);
        vec3 T = normalize(cross(up,N)), B = cross(N,T);
        vec3 sum = vec3(0); float w = 0.0;
        const uint CNT = 128u;
        for(uint i=0u;i<CNT;i++){
          vec2 xi = vec2(float(i)/float(CNT), rad(i));
          float phi = 6.2831853*xi.x;
          float ct = sqrt((1.0-xi.y)/(1.0+(a*a-1.0)*xi.y)), st = sqrt(1.0-ct*ct);
          vec3 H = T*(st*cos(phi)) + B*(st*sin(phi)) + N*ct;
          vec3 L = 2.0*dot(N,H)*H - N;
          float nl = dot(N,L);
          if(nl>0.0){
            float d = (ct*ct)*(a*a-1.0)+1.0;
            float pdf = a*a/(3.14159*d*d)*0.25;
            float lod = max(0.0, 0.5*log2((6.0*256.0*256.0)/(float(CNT)*pdf*12.566))+1.0);
            sum += textureLod(uSrc, L, lod).rgb*nl; w += nl;
          }
        }
        fragColor = vec4(sum/max(w,1e-4), 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), filt);
  const qs = new THREE.Scene(); qs.add(quad);
  const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  for (let m = 1; m < mips; m++) {
    const s = size >> m;
    dst.viewport.set(0, 0, s, s);
    for (let f = 0; f < 6; f++) {
      filt.uniforms.uFace.value = f;
      filt.uniforms.uRough.value = m / (mips - 1);
      renderer.setRenderTarget(dst, f, m);
      renderer.setViewport(0, 0, s, s);
      renderer.render(qs, qc);
    }
  }
  dst.viewport.set(0, 0, size, size);
  renderer.setRenderTarget(null);
  GU.uEnv.value = dst.texture;
  GU.uEnvMips.value = mips;

  // spherical harmonics (irradiance / pi) from a small float cube
  const n = 32;
  const small = new THREE.WebGLCubeRenderTarget(n, { type: THREE.FloatType });
  const cc2 = new THREE.CubeCamera(1, 1000, small);
  cc2.update(renderer, scene);
  const sh = Array.from({ length: 9 }, () => [0, 0, 0]);
  const buf = new Float32Array(n * n * 4);
  let wsum = 0;
  for (let f = 0; f < 6; f++) {
    renderer.readRenderTargetPixels(small, 0, 0, n, n, buf, f);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (2 * (x + 0.5)) / n - 1, v = (2 * (y + 0.5)) / n - 1;
      let d;
      if (f === 0) d = V3(1, -v, -u); else if (f === 1) d = V3(-1, -v, u); else if (f === 2) d = V3(u, 1, v);
      else if (f === 3) d = V3(u, -1, -v); else if (f === 4) d = V3(u, -v, 1); else d = V3(-u, -v, -1);
      const len2 = 1 + u * u + v * v;
      const dw = 4 / (n * n * Math.pow(len2, 1.5));
      d.normalize();
      const Y = [0.282095, 0.488603 * d.y, 0.488603 * d.z, 0.488603 * d.x, 1.092548 * d.x * d.y, 1.092548 * d.y * d.z,
        0.315392 * (3 * d.z * d.z - 1), 1.092548 * d.x * d.z, 0.546274 * (d.x * d.x - d.y * d.y)];
      const i = (y * n + x) * 4;
      for (let k = 0; k < 9; k++) for (let c = 0; c < 3; c++) sh[k][c] += buf[i + c] * Y[k] * dw;
      wsum += dw;
    }
  }
  const A = [1, 2 / 3, 2 / 3, 2 / 3, 0.25, 0.25, 0.25, 0.25, 0.25];
  for (let k = 0; k < 9; k++) {
    const s = A[k] * (4 * Math.PI / wsum);
    GU.uSH.value[k].set(sh[k][0] * s, sh[k][1] * s, sh[k][2] * s);
  }
  small.dispose(); srcRT.dispose();
}
