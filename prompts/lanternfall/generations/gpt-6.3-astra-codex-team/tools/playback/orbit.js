import { AdditiveBlending, ACESFilmicToneMapping, Vector2, Vector3, Matrix4, Quaternion, Raycaster, MathUtils } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// A still frame of the same simulation, with a new optical centre. Only draw
// after input. The GPU can sleep while somebody studies a frame or watches video.
export function createOrbit({renderer, scenes, cameras, modules, film, drawPasses}, canvas) {
  const eye = cameras.near, sky = cameras.far;
  const controls = new OrbitControls(eye, canvas);
  const center = new Vector3(), home = new Vector3(), forward = new Vector3();
  const ray = new Raycaster(), pointer = new Vector2();
  const surfaces = [];
  const savedSize = new Vector2();
  let active = false, scheduled = 0, finish, t, snapshot, hero;
  controls.minDistance = 0.025;
  controls.maxDistance = 1.5e9;
  controls.enableDamping = false;
  controls.zoomSpeed = 1.5;
  controls.rotateSpeed = 0.78;
  controls.enabled = false;

  function resize(highQuality) {
    const w = Math.max(innerWidth,1), h = Math.max(innerHeight,1);
    const pixelLimit = highQuality ? 3200000 : 860000;
    const scale = Math.min(devicePixelRatio * (highQuality ? 1.5 : 1), Math.sqrt(pixelLimit/(w*h)));
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height)
      renderer.setSize(width,height,false);
    eye.aspect = sky.aspect = w/h;
  }
  // Flight coordinates are local to one side of a fold. The overview keeps
  // the active world at that location and puts the other two in the same
  // coordinate system. Use the ring shot's actual giant-to-moon vector.
  const seaOffset = new Vector3(-203e6,45e6,158e6);
  const moonOffset = new Vector3();
  function updateWorlds(r) {
    const planets = modules.planets;
    const {giant,volcano,ocean} = planets.bodies ?? {};
    const cluster = giant?.parent;
    const water = t >= 11 && t < 41;
    const overview = r >= 35e6 && cluster && cluster !== planets.far && volcano && ocean;
    if (overview) {
      // Refresh time-dependent weather on the inactive worlds as well.
      planets.update(t,eye.position,water ? 'rings' : 'ocean');
      if (water) moonOffset.subVectors(volcano.position,cluster.position);
    }
    planets.update(t,eye.position);
    if (!overview) return;
    if (water) {
      cluster.position.copy(ocean.position).sub(seaOffset);
      volcano.position.copy(cluster.position).add(moonOffset);
      cluster.visible = volcano.visible = true;
    } else {
      ocean.position.copy(cluster.position).add(seaOffset);
      ocean.visible = true;
    }
  }
  function draw(highQuality) {
    if (!active) return;
    resize(highQuality);
    const r = eye.position.distanceTo(center);
    eye.near = Math.max(.001, Math.min(r*1e-7,300));
    eye.far = Math.max(snapshot.eye.far, r*1.5+1e5);
    eye.fov = sky.fov = 43;
    eye.zoom = sky.zoom = 1;
    sky.position.set(0,0,0);
    sky.quaternion.copy(eye.quaternion);
    sky.far = Math.max(snapshot.sky.far,3e9);
    for (const camera of [eye,sky]) {
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    updateWorlds(r);
    if (snapshot.air) {
      const altitude = Math.max(0,eye.position.y);
      modules.atmosphere.setState({
        t, altitude, sunDir:modules.sky.sunDir, cameraPos:eye.position,

        lightningSeed:73193, heroPos:center
      });
      modules.atmosphere.near.visible = r < 5e5;
    }
    if(modules.vfx?.near) {
      modules.vfx.near.visible=snapshot.vfx && r<90000;
      if(modules.vfx.near.visible)modules.vfx.update(t,eye);
    }
    // Preserve world-space geometry and lighting while dropping image-plane
    // effects such as cinematic DOF, lens ghosts and subframe motion blur.
    renderer.setRenderTarget(null);
    renderer.toneMapping = ACESFilmicToneMapping;
    drawPasses();
  }
  function invalidate() {
    if (!active) return;
    if (!scheduled) scheduled = requestAnimationFrame(() => {
      scheduled = 0;
      draw(false);
    });
    clearTimeout(finish);
    finish = setTimeout(() => draw(true),180);
  }
  function hit(event) {
    const box = canvas.getBoundingClientRect();
    pointer.set(2*(event.clientX-box.left)/box.width-1, 1-2*(event.clientY-box.top)/box.height);
    eye.updateMatrixWorld();
    ray.setFromCamera(pointer,eye); ray.near = .001;
    return ray.intersectObjects(surfaces, false)[0];
  }
  function reset() {
    if (!active) return;
    controls.target.copy(center);
    eye.position.copy(home);
    controls.update();
    invalidate();
  }
  // A repeatable inspection view on a real, instanced ceramic locking pin.
  // Choose a surface facing the current camera, favouring the dorsal shell.
  function detail() {
    if(!active) return;
    const p=new Vector3(), m=new Matrix4(), n=new Vector3(), q=new Vector3();
    const towards=eye.position.clone().sub(center).normalize();
    const up=new Vector3(0,1,0).applyQuaternion(hero.getWorldQuaternion(new Quaternion()));
    let best;
    for(const pins of surfaces){
      if(!pins.isInstancedMesh||!pins.name?.includes('locking pins')) continue;
      for(let i=0;i<pins.count;i++){
        pins.getMatrixAt(i,m);m.premultiply(pins.matrixWorld);
        p.setFromMatrixPosition(m);n.setFromMatrixColumn(m,1).normalize();
        q.copy(p).sub(center);
        const score=n.dot(towards)*.6 + n.dot(up)*.7
          + Math.min(2,q.dot(up))*.27 - .05*Math.abs(q.length()-4);
        if(!best||score>best.score)best={score,p:p.clone(),n:n.clone()};
      }
    }
    if(!best)return;
    controls.target.copy(best.p);
    eye.position.copy(best.p).addScaledVector(best.n,.076).addScaledVector(towards,.023);
    controls.update();invalidate();
  }
  function wheel(event) {
    if (!active) return;
    // Capture ahead of OrbitControls. At short range anchor zoom to the actual
    // hull surface under the pointer, not the centre of the ship behind it.
    event.stopImmediatePropagation();
    event.preventDefault();
    let distance = controls.getDistance();
    const units = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? innerHeight : 1;
    const zoom = Math.exp(MathUtils.clamp(event.deltaY*units*(distance > 90 ? .005 : .0027),-3,3));
    eye.getWorldDirection(forward);
    if (zoom < 1 && eye.position.distanceTo(center)<120) {
      const intersection = hit(event);
      if (intersection) {
        const depth = intersection.point.clone().sub(eye.position).dot(forward);
        const radius = Math.max(controls.minDistance, depth*zoom);
        eye.position.lerp(intersection.point, 1-radius/depth);
        controls.target.copy(eye.position).addScaledVector(forward,radius);
        controls.update();
        invalidate();
        return;
      }
    }
    distance = MathUtils.clamp(distance*zoom, controls.minDistance, controls.maxDistance);
    // Pull back to the fighter when leaving a close-up, even after panning
    // over the hull. Wide shots remain freely pannable.
    if (zoom > 1 && distance > 8 && controls.target.distanceTo(center) < 18)
      controls.target.lerp(center, MathUtils.smoothstep(distance,8,48));
    eye.position.copy(controls.target).addScaledVector(forward,-distance);
    controls.update();
    invalidate();
  }
  canvas.addEventListener('wheel',wheel,{capture:true,passive:false});
  canvas.addEventListener('dblclick',event => {
    if (!active) return;
    const point = hit(event)?.point;
    if (!point) return reset();
    eye.getWorldDirection(forward);
    const radius = MathUtils.clamp(eye.position.distanceTo(point)*.4,.075,2);
    controls.target.copy(point);
    eye.position.copy(point).addScaledVector(forward,-radius);
    controls.update();
    invalidate();
  });
  controls.addEventListener('change',invalidate);
  window.addEventListener('resize',invalidate);

  async function open(time) {
    t = time;
    await window.renderFrame(time);
    hero = film.hero;
    if (!hero) scenes.near.traverseVisible(o => {
      if (o.userData.isHero || (!hero && o.userData.anchors?.cockpit)) hero=o;
    });
    if (!hero) throw Error('Film has no hero fighter for inspection.');
    renderer.getSize(savedSize);
    snapshot = { eye:eye.clone(),sky:sky.clone(),air:modules.atmosphere.near.visible,vfx:modules.vfx?.near?.visible,
      tone:renderer.toneMapping,exposure:renderer.toneMappingExposure };
    hero.updateWorldMatrix(true,true);
    hero.getWorldPosition(center);
    surfaces.length = 0;
    hero.traverseVisible(mesh => {
      if (mesh.isMesh && mesh.material?.blending !== AdditiveBlending && mesh.material?.opacity !== 0)
        surfaces.push(mesh);
    });
    home.subVectors(eye.position,center);
    if (home.length() < 2) home.set(10,7,22).applyQuaternion(hero.getWorldQuaternion(new Quaternion()));
    home.setLength(MathUtils.clamp(home.length(),24,36)/Math.min(1,innerWidth/innerHeight)).add(center);
    eye.up.set(0,1,0);
    active = controls.enabled = true;
    reset();
    draw(false);
  }
  function close() {
    active = controls.enabled = false;
    cancelAnimationFrame(scheduled);
    scheduled = 0;
    clearTimeout(finish);
    if (!snapshot) return;
    eye.copy(snapshot.eye);
    sky.copy(snapshot.sky);
    modules.planets.update(t,eye.position);
    modules.atmosphere.near.visible = snapshot.air;
    if(modules.vfx?.near)modules.vfx.near.visible=snapshot.vfx;
    renderer.toneMapping = snapshot.tone;
    renderer.toneMappingExposure = snapshot.exposure;
    renderer.setSize(savedSize.x,savedSize.y,false);
    snapshot = null;
  }
  return { open,close,controls,reset,detail };
}
