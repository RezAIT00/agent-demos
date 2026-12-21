import * as THREE from 'three';
// Minimal stand-ins so the game always runs, whoever's file is missing or broken.
export const stubs = {
  world(ctx) {
    const { scene, L } = ctx, colliders = [], m = new THREE.MeshStandardMaterial({ color: 0x556066, roughness: .6, metalness: .3 });
    const box = (x0, x1, y0, y1, z0, z1) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; scene.add(b); b.updateMatrixWorld(true); colliders.push({ mesh: b, material: 'steel' }); };
    for (const k of ['pipeDeck', 'drillFloor', 'bridge']) { const d = L[k]; box(d.x[0], d.x[1], d.y - .6, d.y, d.z[0], d.z[1]); }
    for (const s of L.stairs) for (let i = 0; i < 16; i++) box(s.x[0], s.x[1], 0, (i + 1) * .25, 22 - (i + 1) * .375, 22 - i * .375);
    for (let i = 0; i < 8; i++) box(-3, 3, 4, 4 + (i + 1) * .25, -34 - (i + 1) * .375, -34 - i * .375);
    const [hx, hy, hz] = L.helideck.c; box(hx - 16, hx + 16, hy - .6, hy, hz - 17, hz + 17.2);
    box(-16, 16, 0, 18, 50, 66); box(-8, -5, 0, 2.6, 28, 40); box(5, 8, 0, 2.6, 26, 38); box(-4, 4, 4, 5.2, -1, 1);
    const sun = new THREE.DirectionalLight(0xbfd4ff, 2); sun.position.set(30, 60, 20); scene.add(sun, new THREE.HemisphereLight(0x8fb0d0, 0x302820, 1.2)); scene.background = new THREE.Color(0x223040);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x0c2a33, roughness: .2 })); sea.rotation.x = -Math.PI / 2; sea.position.y = L.oceanY; scene.add(sea);
    return { colliders, oceanHeight: () => L.oceanY, lightning() {}, update() {} };
  },
  combat(ctx) {
    const pos = new THREE.Vector3(...ctx.L.start.p), P = { pos, yaw: 0, pitch: 0, vel: new THREE.Vector3(), hp: 100, height: 1.8, radius: .35, control: 'user', update(dt) {
      const k = ctx.input.keys; P.yaw -= ctx.input.mx * .002; P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - ctx.input.my * .002)); ctx.input.mx = ctx.input.my = 0;
      const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), sp = 5;
      const d = new THREE.Vector3(-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s, 0, -Math.cos(P.yaw) * f - Math.sin(P.yaw) * s).multiplyScalar(sp * dt); P.vel.y = P.grounded ? -1 : P.vel.y - 18 * dt; d.y = P.vel.y * dt;
      P.grounded = ctx.physics.moveCapsule(pos, P.radius, P.height, d).grounded; ctx.camera.position.set(pos.x, pos.y + 1.68, pos.z); ctx.camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
    }, setPose(p, yaw, pitch) { pos.set(...p); P.yaw = yaw; P.pitch = pitch; }, damage(a) { P.hp -= a; ctx.events.emit('playerHurt', { amount: a }); } };
    return { player: P, weapons: { mag: 30, magSize: 30, reserve: 120, trigger() {}, setAds() {}, reload() {}, flareShot() {}, update() {} }, enemies: { list: [], spawn() { return null; }, clear() {}, raycast() { return null; }, update() {} } };
  },
  image(ctx) {
    ctx.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    return { update() {}, resize() {}, render() { const { renderer: r, scene, camera, viewCamera } = ctx; r.setRenderTarget(null); r.clear(); r.render(scene, camera); r.clearDepth(); const bg = scene.background; scene.background = null; r.render(scene, viewCamera); scene.background = bg; } };
  },
  colossus() { return { phase: 'hidden', weakPoints: [], setPhase(p) { this.phase = p; }, raycast() { return null; }, update() {} }; },
  audio() { return { update() {}, start() {} }; },
  hud() { return { update() {}, message() {} }; },
  director() { return { update() {}, start() {} }; }
};
