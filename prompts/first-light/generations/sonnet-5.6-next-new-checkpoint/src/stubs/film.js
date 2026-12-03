// STUB film (Producer). Neutral studio-ish lighting + a simple camera per beat,
// so World can inspect their model. URL overrides (still.mjs --cam etc.):
//   cam=x,y,z  target=x,y,z  fov=deg  assembly=0..1  power=0..1  clamps=0..1
import * as THREE from 'three';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const v3 = (s) => new THREE.Vector3(...s.split(',').map(Number));

export async function createFilm({ renderer, scene, camera, world }) {
  const q = new URLSearchParams(location.search);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  scene.background = new THREE.Color(0x02040a);

  const sunDir = (world.sunDirection || new THREE.Vector3(0.7, -0.12, -0.7)).clone().normalize();
  world.setSunDirection?.(sunDir.clone());

  // Procedural environment: dark space, blue planet glow below, warm sun.
  const env = new THREE.Scene();
  env.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(100, 64, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { sun: { value: sunDir } },
        vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform vec3 sun; varying vec3 d;
          void main(){ vec3 n = normalize(d);
            vec3 c = mix(vec3(0.10,0.22,0.42), vec3(0.015,0.02,0.035), smoothstep(-0.35,0.15,n.y));
            c += vec3(0.25,0.27,0.3)*smoothstep(0.2,1.0,n.y);
            c += vec3(1.0,0.6,0.3)*(pow(max(dot(n,sun),0.),200.)*20.0 + pow(max(dot(n,sun),0.),8.)*0.5);
            gl_FragColor = vec4(c,1.); }`,
      })
    )
  );
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, 0.02).texture;

  const sun = new THREE.DirectionalLight(0xffd2a8, 3.2);
  sun.position.set(0.7, 0.35, 0.55).multiplyScalar(1000);
  const rim = new THREE.DirectionalLight(0xff9a55, 2.0);
  rim.position.copy(sunDir).multiplyScalar(1000);
  const hemi = new THREE.HemisphereLight(0x90a8d0, 0x1a2c48, 0.6);
  scene.add(sun, rim, hemi);

  const a = world.anchors;
  const P = (o) => o.getWorldPosition(new THREE.Vector3());
  const orbit = (c, r, az, el) =>
    c.clone().add(new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(r));

  let shipHome = null;

  function render(t) {
    if (!shipHome) shipHome = world.ship.position.clone();
    const opt = (k, d) => (q.has(k) ? Number(q.get(k)) : d);
    world.setAssembly(opt('assembly', t < 5 ? 0.35 : 0.35 + 0.65 * ramp(t, 13, 22.5)));
    world.setPower(opt('power', ramp(t, 23, 29.5)));
    world.setClamps(opt('clamps', ramp(t, 27.5, 30)));
    const launch = ramp(t, 30.5, 40);
    world.ship.position.copy(shipHome);
    world.ship.position.x += launch * launch * 1600;
    world.update(t);
    scene.updateMatrixWorld(true);

    let pos, tgt, fov = 35;
    if (t < 5) {
      const w = P(a.weld);
      const k = Math.pow(ramp(t, 1.5, 5), 3);
      pos = orbit(w, 4 + k * 160, 1.1 - t * 0.04, 0.35);
      tgt = w;
    } else if (t < 13) {
      pos = orbit(P(a.shipCenter), 950 - (t - 5) * 25, 0.7 + (t - 5) * 0.04, 0.22);
      tgt = P(a.shipCenter);
    } else if (t < 23) {
      const k = ramp(t, 13, 23);
      pos = new THREE.Vector3(-330 + k * 560, 55 - k * 10, 78);
      tgt = pos.clone().add(new THREE.Vector3(100, -22, -32));
      fov = 55;
    } else if (t < 30) {
      pos = orbit(P(a.shipCenter), 620, 1.9 - (t - 23) * 0.03, 0.16);
      tgt = P(a.shipCenter);
    } else if (t < 35) {
      pos = orbit(P(a.stern), 330, 2.55, 0.18);
      tgt = P(a.stern);
      fov = 50;
    } else {
      pos = new THREE.Vector3(-1100 + (t - 35) * 40, 260, 1100);
      tgt = P(a.shipCenter);
    }
    if (q.has('cam')) pos = v3(q.get('cam'));
    if (q.has('target')) tgt = v3(q.get('target'));
    if (q.has('fov')) fov = Number(q.get('fov'));

    camera.fov = fov;
    camera.near = Math.max(0.05, Math.min(5, pos.distanceTo(tgt) * 0.02));
    camera.far = 200000;
    camera.position.copy(pos);
    camera.lookAt(tgt);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  // Sample cues; the real Film defines the real list.
  const cues = [
    { t: 0.0, type: 'weld', strength: 1, dur: 4.2 },
    { t: 5.0, type: 'reveal', strength: 1 },
    ...Array.from({ length: 14 }, (_, i) => ({ t: 13.4 + i * 0.65, type: 'lock', strength: 0.5 + (i % 3) * 0.25 })),
    { t: 17.0, type: 'whoosh', strength: 0.7 },
    { t: 23.0, type: 'power_up', strength: 1, dur: 6.5 },
    ...Array.from({ length: 6 }, (_, i) => ({ t: 23.5 + i * 0.7, type: 'light_ripple', strength: 0.6 })),
    { t: 26.5, type: 'spool', strength: 1, dur: 3.5 },
    { t: 27.6, type: 'clamp', strength: 1 },
    { t: 28.4, type: 'clamp', strength: 0.8 },
    { t: 30.0, type: 'ignition', strength: 1 },
    { t: 30.6, type: 'launch', strength: 1, dur: 4.4 },
    { t: 31.0, type: 'shake', strength: 1, dur: 2.5 },
    { t: 34.4, type: 'flyby', strength: 0.8 },
    { t: 35.5, type: 'sunrise', strength: 1 },
    { t: 37.0, type: 'title', strength: 1 },
  ];

  return { render, cues };
}
