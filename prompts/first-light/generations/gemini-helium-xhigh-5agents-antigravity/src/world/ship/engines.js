// 7-engine fusion torch cluster (3 colossal primary + 4 secondary cruise bells),
// form-fitting chamfered thrust bulkhead shroud, hydraulic gimbal actuators,
// concentric magnetic choke baffles, and layered amber-to-sapphire plasma core shaders.

import * as THREE from 'three';
import {
  AFT_STATIONS,
  ENGINE_SPECS,
  buildLoftGeometry,
  stampShipX,
} from './geometry.js';

function makeBellProfile(rThroat, rExit, length) {
  const pts = [];
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const s = i / segs; // 0 = exit rim, 1 = throat
    const t = 1 - s;
    const flare = Math.pow(t, 0.66);
    const r = rThroat + (rExit - rThroat) * flare;
    const y = s * length;
    pts.push(new THREE.Vector2(r, y));
  }
  return pts;
}

export function buildEngines({ mats }) {
  const group = new THREE.Group();
  group.name = 'fusion_drive_cluster';

  // Form-fitting chamfered stern thrust shroud wrapping cleanly from x=-252 to -272
  // so every engine throat, turbo-pump, and gimbal piston anchors into solid armored metal!
  const shroudStations = [
    { ...AFT_STATIONS[4], x: -252 },
    { x: -264, yTop: 23.0, zDT: 13.5, yDT: 21.8, zUS: 27.0, yUS: 16.5, zUF: 35.5, yUF: 7.5, zLF: 35.0, yLF: -12.5, zVB: 20.5, yVB: -19.2, yBot: -20.8 },
    { x: -272, yTop: 19.5, zDT: 11.5, yDT: 18.5, zUS: 24.5, yUS: 14.0, zUF: 32.5, yUF: 6.2, zLF: 32.0, yLF: -10.8, zVB: 18.5, yVB: -16.8, yBot: -18.2 },
  ];
  const shroud = new THREE.Mesh(buildLoftGeometry(shroudStations, 18), mats.hullDark);
  shroud.name = 'stern_thrust_shroud';
  shroud.castShadow = true;
  shroud.receiveShadow = true;
  group.add(shroud);

  // Sculpted chamfered thrust collar closes cleanly; keep only a recessed circular baffle inside shroud
  // (removed boxy rectangular plateRing whose corners poked past the chamfered shroud!)

  const engineAnchors = [];
  const coreShaders = [];

  for (const spec of ENGINE_SPECS) {
    const unit = new THREE.Group();
    unit.name = `engine_${spec.id}`;
    unit.position.set(spec.xExit, spec.y, spec.z);

    // 1. Sculpted outer & inner regenerative cooling bell nozzle
    const prof = makeBellProfile(spec.rThroat, spec.rExit, spec.length);
    const outerGeom = new THREE.LatheGeometry(prof, 44);
    outerGeom.rotateZ(-Math.PI / 2);
    stampShipX(outerGeom, spec.xExit);
    const outerBell = new THREE.Mesh(outerGeom, mats.nozzleOuter);
    outerBell.castShadow = true;
    outerBell.receiveShadow = true;
    unit.add(outerBell);

    const innerGeom = new THREE.LatheGeometry(
      prof.map((p) => new THREE.Vector2(p.x * 0.955, p.y)),
      40
    );
    innerGeom.rotateZ(-Math.PI / 2);
    stampShipX(innerGeom, spec.xExit);
    const innerBell = new THREE.Mesh(innerGeom, mats.nozzleInner);
    unit.add(innerBell);

    // Thick structural lip ring around exit rim
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(spec.rExit * 0.975, spec.rExit * 0.055, 14, 44),
      mats.hullDark
    );
    rimRing.rotation.y = Math.PI / 2;
    unit.add(rimRing);

    // Internal dark concentric magnetic choke baffles inside bell mouth for rich silhouette depth!
    for (const [frac, rScale, thick] of [
      [0.24, 0.86, 0.028],
      [0.52, 0.78, 0.032],
    ]) {
      const idx = Math.round(frac * (prof.length - 1));
      const rp = prof[idx];
      const baffle = new THREE.Mesh(
        new THREE.TorusGeometry(rp.x * rScale, spec.rExit * thick, 10, 36),
        mats.voidDark
      );
      baffle.rotation.y = Math.PI / 2;
      baffle.position.x = rp.y;
      unit.add(baffle);
    }

    // External circumferential cooling hoop stiffeners
    for (const frac of [0.18, 0.42, 0.66, 0.86]) {
      const idx = Math.round(frac * (prof.length - 1));
      const rp = prof[idx];
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(rp.x + spec.rExit * 0.022, spec.rExit * 0.032, 8, 36),
        frac === 0.66 ? mats.copper : mats.frameSteel
      );
      hoop.rotation.y = Math.PI / 2;
      hoop.position.x = rp.y;
      unit.add(hoop);
    }

    // Axial stiffening ribs + gimbal hydraulic actuator pistons anchored back into thrust shroud
    const ribCount = spec.role === 'primary' ? 12 : 8;
    for (let i = 0; i < ribCount; i++) {
      const ang = (i / ribCount) * Math.PI * 2;
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(spec.length * 0.76, spec.rExit * 0.044, spec.rExit * 0.072),
        mats.hullDark
      );
      const midR = spec.rThroat + (spec.rExit - spec.rThroat) * 0.62;
      rib.position.set(
        spec.length * 0.52,
        Math.sin(ang) * midR,
        Math.cos(ang) * midR
      );
      rib.rotation.x = -ang;
      rib.rotation.z = -0.18;
      unit.add(rib);

      if (i % (spec.role === 'primary' ? 3 : 2) === 0) {
        const act = new THREE.Mesh(
          new THREE.CylinderGeometry(spec.rExit * 0.034, spec.rExit * 0.04, spec.length * 0.42, 8),
          mats.rawMetal
        );
        act.rotation.z = Math.PI / 2;
        act.position.set(
          spec.length * 0.72,
          Math.sin(ang) * (spec.rThroat + spec.rExit * 0.30),
          Math.cos(ang) * (spec.rThroat + spec.rExit * 0.30)
        );
        unit.add(act);
      }
    }

    // Turbo-pump manifold ring anchoring throat cleanly into thrust collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.rThroat * 1.45, spec.rThroat * 1.72, 9.5, 20),
      mats.hullPrimary
    );
    collar.rotation.z = Math.PI / 2;
    collar.position.x = spec.length - 2.0;
    unit.add(collar);

    // 2. Layered Fusion Core Plasma Liner (rich amber edge -> sapphire-cyan core, NOT flat white!)
    const coreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uPower: { value: 0.0 },
        uTime: { value: 0.0 },
        uSeed: { value: spec.z * 0.13 + spec.y * 0.17 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uPower;
        uniform float uTime;
        uniform float uSeed;
        varying vec2 vUv;
        void main() {
          float p = clamp(uPower, 0.0, 1.0);
          float spool = smoothstep(0.18, 0.96, p);
          float depth = vUv.y; // 0 = exit rim, 1 = deep throat
          float stripes = 0.78 + 0.22 * sin(vUv.x * 37.699 + uSeed * 4.0);
          float pulse = 0.92 + 0.08 * sin(uTime * 19.0 + uSeed * 6.0);
          vec3 edgeCol = vec3(0.95, 0.30, 0.05);
          vec3 midCol = vec3(0.32, 0.62, 1.0);
          vec3 coreCol = vec3(0.82, 0.95, 1.0);
          vec3 col = mix(edgeCol, midCol, smoothstep(0.15, 0.72, depth) * smoothstep(0.2, 0.85, spool));
          col = mix(col, coreCol, smoothstep(0.68, 1.0, depth) * smoothstep(0.55, 1.0, spool));
          float alpha = spool * smoothstep(0.0, 0.82, depth) * pulse * stripes * 0.92;
          gl_FragColor = vec4(col * (spool * 2.15 * pulse), alpha);
        }
      `,
    });
    coreShaders.push(coreMat);

    const linerG = new THREE.CylinderGeometry(spec.rThroat * 0.92, spec.rExit * 0.80, spec.length * 0.88, 32, 1, true);
    linerG.rotateZ(-Math.PI / 2);
    linerG.translate(spec.length * 0.46, 0, 0);
    unit.add(new THREE.Mesh(linerG, coreMat));

    // Radial-gradient throat core disc (hot sapphire-white iris surrounded by amber halo!)
    const diskMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uPower: { value: 0.0 },
        uTime: { value: 0.0 },
        uSeed: { value: spec.z * 0.19 + spec.y * 0.11 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uPower;
        uniform float uTime;
        uniform float uSeed;
        varying vec2 vUv;
        void main() {
          float p = clamp(uPower, 0.0, 1.0);
          float spool = smoothstep(0.16, 0.96, p);
          vec2 c = vUv * 2.0 - 1.0;
          float r = length(c);
          if (r > 1.0) discard;
          float pulse = 0.92 + 0.08 * sin(uTime * 23.0 + uSeed * 9.0);
          vec3 rim = vec3(1.0, 0.34, 0.06);
          vec3 mid = vec3(0.28, 0.72, 1.0);
          vec3 iris = vec3(0.92, 0.97, 1.0);
          vec3 col = mix(iris, mid, smoothstep(0.18, 0.62, r));
          col = mix(col, rim, smoothstep(0.58, 0.98, r));
          float ringMach = 0.85 + 0.25 * cos(r * 14.0 - uTime * 8.0);
          float fall = smoothstep(1.0, 0.15, r);
          float intensity = spool * (0.95 + 1.9 * fall) * pulse * ringMach;
          gl_FragColor = vec4(col * intensity, spool * fall);
        }
      `,
    });
    coreShaders.push(diskMat);
    const diskG = new THREE.CircleGeometry(spec.rThroat * 1.48, 32);
    diskG.rotateY(-Math.PI / 2);
    const disk = new THREE.Mesh(diskG, diskMat);
    disk.position.x = spec.length * 0.74;
    unit.add(disk);

    // Subtle recessed glowing fusion choke ring inside nozzle throat
    const throatRingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x000000) });
    const throatRing = new THREE.Mesh(
      new THREE.TorusGeometry(spec.rThroat * 1.12, spec.rThroat * 0.16, 10, 32),
      throatRingMat
    );
    throatRing.rotation.y = Math.PI / 2;
    throatRing.position.x = spec.length * 0.72;
    unit.add(throatRing);
    coreShaders.push({ isThroat: true, mat: throatRingMat, seed: spec.z * 0.17 });

    group.add(unit);

    // Engine exit anchor marker positioned strictly at nozzle exit plane center, facing -X
    const anchor = new THREE.Object3D();
    anchor.name = `anchor_engine_${spec.id}`;
    anchor.position.set(spec.xExit, spec.y, spec.z);
    anchor.rotation.set(0, -Math.PI / 2, 0);
    anchor.userData = {
      id: spec.id,
      role: spec.role,
      radius: spec.rExit,
      directionLocal: [-1, 0, 0],
    };
    engineAnchors.push(anchor);
  }

  let currentPower = 0;

  function setPower(p) {
    currentPower = Math.max(0, Math.min(1, p));
    const spool = Math.max(0, Math.min(1, (currentPower - 0.18) / 0.82));
    for (const s of coreShaders) {
      if (s.isThroat) {
        const c = new THREE.Color();
        if (spool < 0.01) {
          c.setRGB(0, 0, 0);
        } else if (spool < 0.55) {
          c.setRGB(spool * 2.2, spool * 0.68, spool * 0.14);
        } else {
          const k = (spool - 0.55) / 0.45;
          c.setRGB(1.2 + k * 0.85, 0.38 + k * 1.45, 0.08 + k * 2.15);
        }
        s.mat.color.copy(c);
      } else {
        s.uniforms.uPower.value = currentPower;
      }
    }
  }

  function update(t) {
    for (const s of coreShaders) {
      if (!s.isThroat) {
        s.uniforms.uTime.value = t;
      }
    }
  }

  return { group, engineAnchors, setPower, update };
}
