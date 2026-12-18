import * as THREE from 'three';

export async function createStubFilm({ renderer, scene, camera, world }) {
  scene.background = new THREE.Color(0x04182a);
  scene.fog = new THREE.FogExp2(0x05243b, 0.0022);

  const hemi = new THREE.HemisphereLight(0x88ddff, 0x061524, 1.4);
  const sun = new THREE.DirectionalLight(0xfff1d0, 2.8);
  sun.position.set(180, 400, 120);
  scene.add(hemi, sun);

  const cues = [
    { t: 0.0,  type: 'coral_entry', strength: 0.8 },
    { t: 8.5,  type: 'kelp_whales', strength: 0.9 },
    { t: 16.5, type: 'vents_city',  strength: 0.9 },
    { t: 25.0, type: 'leviathan',   strength: 1.0 },
    { t: 33.5, type: 'ascent',      strength: 0.95 },
    { t: 37.5, type: 'breach',      strength: 1.0 },
    { t: 40.5, type: 'title',       strength: 0.8 }
  ];

  return {
    cues,
    render(t) {
      const s = world.track.trainS(t);
      const f = world.track.getFrame(s);
      // Clean chase camera behind & slightly above the train
      const camPos = f.pos.clone()
        .addScaledVector(f.tangent, -42)
        .addScaledVector(f.up, 14)
        .addScaledVector(f.right, Math.sin(t * 0.35) * 18);
      const lookAt = f.pos.clone().addScaledVector(f.tangent, 38);
      camera.position.copy(camPos);
      camera.up.set(0, 1, 0);
      camera.lookAt(lookAt);

      // Adapt fog color smoothly by depth
      if (f.pos.y >= 0) {
        scene.background.setHex(0xff9c5b);
        scene.fog.color.setHex(0xf58b4e);
        scene.fog.density = 0.00045;
      } else if (f.depth < 100) {
        scene.background.setHex(0x073b56);
        scene.fog.color.setHex(0x084664);
        scene.fog.density = 0.0018;
      } else if (f.depth < 210) {
        scene.background.setHex(0x042632);
        scene.fog.color.setHex(0x052c36);
        scene.fog.density = 0.0022;
      } else if (f.depth < 325) {
        scene.background.setHex(0x140b0c);
        scene.fog.color.setHex(0x1e110e);
        scene.fog.density = 0.0020;
      } else {
        scene.background.setHex(0x02040d);
        scene.fog.color.setHex(0x030716);
        scene.fog.density = 0.0020;
      }

      renderer.render(scene, camera);
    }
  };
}
