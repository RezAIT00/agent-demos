import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  NUM_WEDGES,
  wedgeLocalToWorld,
  worldToWedgeLocal,
} from '../core/coords.js';
import { hash2, createPRNG } from '../core/prng.js';
import { registerDeferredCSM } from '../core/textures.js';
import { getRenderedMeshHeight } from '../terrain/heightfield.js';

// ---------------------------------------------------------------------------
// Activity & Variant Maps
// ---------------------------------------------------------------------------

export const HUMAN_ACTIVITIES = {
  walk: 0,
  stand_chat: 1,
  farm_bend: 2,
  surf_crouch: 3,
  paddle_row: 4,
  climb_bridge: 5,
  wash_laundry: 6,
  camel_ride: 7,
  volleyball: 8,
};

export const HUMAN_VARIANTS = [
  'default',
  'sugegasa',
  'parka',
  'sari',
  'maasai',
  'helmet',
  'backpack',
  'tourist',
];

const _humanQueues = Array.from({ length: NUM_WEDGES }, () => []);
const _wedgeHumanBatches = Array.from({ length: NUM_WEDGES }, () => []);
const _variantGeoms = new Map();
let _humanMaterial = null;
let _initialized = false;

const _sharedUniforms = {
  uTime: { value: 0 },
};

const _dummy = new THREE.Object3D();
const _tmpVec = new THREE.Vector3();
const _tmpColor = new THREE.Color();

// ---------------------------------------------------------------------------
// Registry API (M3 <-> M4)
// ---------------------------------------------------------------------------

/**
 * desc: {
 *   variant?: string,
 *   activity?: 'walk'|'stand_chat'|'farm_bend'|'surf_crouch'|'paddle_row'|'climb_bridge'|'wash_laundry'|'camel_ride'|'volleyball',
 *   pathFn?: (t: number) => { x, z, y?, yaw? },
 *   x?: number, z?: number, y?: number,
 *   speed?: number,
 *   phase?: number,
 *   scale?: number,
 *   baseYaw?: number,
 *   colorPrimary?: number | string,
 *   colorSecondary?: number | string,
 *   skinTone?: number | string,
 * }
 */
export function registerHuman(wedgeIdx, desc = {}) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return null;
  const variant = HUMAN_VARIANTS.includes(desc.variant) ? desc.variant : 'default';
  const activityName = desc.activity && desc.activity in HUMAN_ACTIVITIES ? desc.activity : 'walk';

  const entry = {
    wedgeIdx,
    variant,
    activityName,
    activityId: HUMAN_ACTIVITIES[activityName],
    pathFn: typeof desc.pathFn === 'function' ? desc.pathFn : null,
    x: desc.x ?? 0,
    z: desc.z ?? 0,
    y: desc.y,
    speed: desc.speed ?? (activityName === 'stand_chat' ? 0.4 : 1.0),
    phase: desc.phase ?? hash2(Math.round((desc.x ?? 0) * 7), Math.round((desc.z ?? 0) * 7), wedgeIdx * 97 + 13) * Math.PI * 2,
    scale: desc.scale ?? 1.0,
    baseYaw: desc.baseYaw ?? 0,
    colorPrimary: desc.colorPrimary ?? null,
    colorSecondary: desc.colorSecondary ?? null,
    skinTone: desc.skinTone ?? null,
  };
  _humanQueues[wedgeIdx].push(entry);
  return entry;
}

// ---------------------------------------------------------------------------
// Anatomical Multi-Part Human Rig Builder (1.76 m tall)
// ---------------------------------------------------------------------------
// aJoint = vec4(partId, pivotY, pivotX, limbSide)
//   partId:
//     0 = pelvis / hips
//     1 = L thigh,  2 = L shin + foot
//     3 = R thigh,  4 = R shin + foot
//     5 = L upper arm, 6 = L forearm + hand
//     7 = R upper arm, 8 = R forearm + hand
//     9 = upper torso + shoulders + neck + head + accessories
// aColorZone = float (0: skin, 1: primary clothing, 2: secondary clothing/pants, 3: hat/hair/shoes/pack)

function _tagPart(geom, partId, pivotY, pivotX, limbSide, colorZone) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (g !== geom) geom.dispose();
  if (!g.attributes.normal) g.computeVertexNormals();

  const count = g.attributes.position.count;
  const joints = new Float32Array(count * 4);
  const zones = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    joints[i * 4] = partId;
    joints[i * 4 + 1] = pivotY;
    joints[i * 4 + 2] = pivotX;
    joints[i * 4 + 3] = limbSide;
    zones[i] = colorZone;
  }

  g.setAttribute('aJoint', new THREE.BufferAttribute(joints, 4));
  g.setAttribute('aColorZone', new THREE.BufferAttribute(zones, 1));
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

function _buildHumanVariantGeometry(variant) {
  const parts = [];

  // 1. Pelvis / Hips (part 0, y = 0.85..0.98)
  const pelvis = new THREE.CylinderGeometry(0.145, 0.135, 0.16, 8, 1);
  pelvis.scale(1.18, 1.0, 0.78);
  pelvis.translate(0, 0.90, 0);
  parts.push(_tagPart(pelvis, 0, 0.90, 0, 0, variant === 'sari' ? 1 : 2));

  // 2. Torso / Chest (part 9, waist pivot 0.94, y = 0.95..1.42)
  const chestW = variant === 'parka' ? 0.185 : 0.16;
  const torso = new THREE.CylinderGeometry(chestW, 0.138, 0.48, 8, 2);
  torso.scale(1.16, 1.0, 0.74);
  torso.translate(0, 1.19, 0);
  parts.push(_tagPart(torso, 9, 0.94, 0, 0, 1));

  // Shoulders collar
  const shoulders = new THREE.CapsuleGeometry(0.068, 0.30, 4, 6);
  shoulders.rotateZ(Math.PI / 2);
  shoulders.translate(0, 1.40, 0);
  parts.push(_tagPart(shoulders, 9, 0.94, 0, 0, 1));

  // Sari diagonal drape across chest & shoulder
  if (variant === 'sari') {
    const drape = new THREE.BoxGeometry(0.32, 0.44, 0.24);
    drape.rotateZ(0.28);
    drape.translate(-0.02, 1.22, 0.01);
    parts.push(_tagPart(drape, 9, 0.94, 0, 0, 1));
  }

  // Maasai draped shuka cloak
  if (variant === 'maasai') {
    const shuka = new THREE.CylinderGeometry(0.20, 0.23, 0.62, 8, 1);
    shuka.scale(1.08, 1.0, 0.82);
    shuka.translate(0, 1.12, 0);
    parts.push(_tagPart(shuka, 9, 0.94, 0, 0, 1));
  }

  // Neck (y = 1.44..1.52)
  const neck = new THREE.CylinderGeometry(0.048, 0.056, 0.09, 6, 1);
  neck.translate(0, 1.48, 0);
  parts.push(_tagPart(neck, 9, 0.94, 0, 0, 0));

  // Head (sculpted ellipsoid, y = 1.52..1.73)
  const head = new THREE.SphereGeometry(0.105, 8, 7);
  head.scale(0.88, 1.08, 0.96);
  head.translate(0, 1.62, 0.01);
  parts.push(_tagPart(head, 9, 0.94, 0, 0, 0));

  // Hair cap (default / sari / tourist)
  if (variant !== 'helmet' && variant !== 'parka') {
    const hair = new THREE.SphereGeometry(0.109, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
    hair.scale(0.90, 1.06, 0.98);
    hair.rotateX(-0.22);
    hair.translate(0, 1.63, -0.005);
    parts.push(_tagPart(hair, 9, 0.94, 0, 0, 3));
  }

  // Variant Hats / Accessories
  if (variant === 'sugegasa') {
    // Conical woven straw farmer hat
    const brim = new THREE.ConeGeometry(0.30, 0.14, 12, 1);
    brim.translate(0, 1.73, 0);
    parts.push(_tagPart(brim, 9, 0.94, 0, 0, 3));
  } else if (variant === 'parka') {
    // Thick winter hood collar
    const hood = new THREE.SphereGeometry(0.132, 8, 6);
    hood.scale(0.98, 1.08, 1.05);
    hood.translate(0, 1.62, -0.02);
    parts.push(_tagPart(hood, 9, 0.94, 0, 0, 1));
  } else if (variant === 'helmet') {
    // Safety / rafting / climbing helmet
    const helm = new THREE.SphereGeometry(0.122, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
    helm.translate(0, 1.64, 0);
    parts.push(_tagPart(helm, 9, 0.94, 0, 0, 3));
    // Life vest / climbing harness
    const vest = new THREE.BoxGeometry(0.34, 0.36, 0.25);
    vest.translate(0, 1.22, 0);
    parts.push(_tagPart(vest, 9, 0.94, 0, 0, 3));
  } else if (variant === 'backpack') {
    const pack = new THREE.BoxGeometry(0.28, 0.44, 0.18);
    pack.translate(0, 1.22, -0.18);
    parts.push(_tagPart(pack, 9, 0.94, 0, 0, 3));
  } else if (variant === 'tourist') {
    // Sun hat
    const brim = new THREE.CylinderGeometry(0.22, 0.24, 0.025, 10, 1);
    brim.translate(0, 1.70, 0);
    parts.push(_tagPart(brim, 9, 0.94, 0, 0, 3));
    const crown = new THREE.CylinderGeometry(0.105, 0.115, 0.08, 8, 1);
    crown.translate(0, 1.74, 0);
    parts.push(_tagPart(crown, 9, 0.94, 0, 0, 3));
  }

  // 3. Legs: Left (hip x = -0.095, partId 1 & 2) & Right (hip x = +0.095, partId 3 & 4)
  for (let side = 0; side < 2; side++) {
    const sx = side === 0 ? -0.095 : 0.095;
    const thighId = side === 0 ? 1 : 3;
    const shinId = side === 0 ? 2 : 4;
    const limbSide = side === 0 ? -1 : 1;

    // Thigh (y = 0.46..0.88)
    const thigh = new THREE.CylinderGeometry(0.072, 0.056, 0.42, 7, 1);
    thigh.translate(sx, 0.67, 0);
    parts.push(_tagPart(thigh, thighId, 0.88, sx, limbSide, variant === 'sari' ? 1 : 2));

    // Shin (y = 0.08..0.46)
    const shin = new THREE.CylinderGeometry(0.054, 0.038, 0.38, 7, 1);
    shin.translate(sx, 0.27, 0);
    parts.push(_tagPart(shin, shinId, 0.46, sx, limbSide, variant === 'sari' ? 1 : 2));

    // Foot (y = 0.0..0.08)
    const foot = new THREE.BoxGeometry(0.085, 0.07, 0.21);
    foot.translate(sx, 0.035, 0.045);
    parts.push(_tagPart(foot, shinId, 0.46, sx, limbSide, 3));
  }

  // 4. Arms: Left (shoulder x = -0.215, partId 5 & 6) & Right (shoulder x = +0.215, partId 7 & 8)
  for (let side = 0; side < 2; side++) {
    const sx = side === 0 ? -0.215 : 0.215;
    const uId = side === 0 ? 5 : 7;
    const fId = side === 0 ? 6 : 8;
    const limbSide = side === 0 ? -1 : 1;

    // Upper arm (y = 1.15..1.40)
    const uArm = new THREE.CylinderGeometry(0.052, 0.043, 0.26, 6, 1);
    uArm.translate(sx, 1.27, 0);
    parts.push(_tagPart(uArm, uId, 1.40, sx, limbSide, 1));

    // Forearm (y = 0.92..1.15)
    const fArm = new THREE.CylinderGeometry(0.041, 0.032, 0.24, 6, 1);
    fArm.translate(sx, 1.03, 0);
    parts.push(_tagPart(fArm, fId, 1.15, sx, limbSide, variant === 'parka' ? 1 : 0));

    // Hand (y = 0.84..0.92)
    const hand = new THREE.SphereGeometry(0.036, 5, 5);
    hand.scale(0.8, 1.25, 0.9);
    hand.translate(sx, 0.88, 0.01);
    parts.push(_tagPart(hand, fId, 1.15, sx, limbSide, 0));
  }

  return mergeGeometries(parts, false);
}

function _getVariantGeometry(variant) {
  if (!_variantGeoms.has(variant)) {
    _variantGeoms.set(variant, _buildHumanVariantGeometry(variant));
  }
  return _variantGeoms.get(variant);
}

// ---------------------------------------------------------------------------
// Custom GPU Articulated Skeletal Shader (registerDeferredCSM)
// ---------------------------------------------------------------------------

function _getHumanMaterial() {
  if (_humanMaterial) return _humanMaterial;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });

  const patchFn = (shader) => {
    shader.uniforms.uTime = _sharedUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aJoint;
        attribute float aColorZone;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aActivity;
        attribute vec3 aColorPrimary;
        attribute vec3 aColorSecondary;
        attribute vec3 aSkinTone;
        uniform float uTime;
        varying vec3 vHumanColor;

        vec3 rotXAround(vec3 p, float py, float pz, float ang) {
          float c = cos(ang);
          float s = sin(ang);
          float dy = p.y - py;
          float dz = p.z - pz;
          return vec3(p.x, py + dy * c - dz * s, pz + dy * s + dz * c);
        }
        vec3 rotXNorm(vec3 n, float ang) {
          float c = cos(ang);
          float s = sin(ang);
          return vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
        }
        vec3 rotZAround(vec3 p, float px, float py, float ang) {
          float c = cos(ang);
          float s = sin(ang);
          float dx = p.x - px;
          float dy = p.y - py;
          return vec3(px + dx * c - dy * s, py + dx * s + dy * c, p.z);
        }
        vec3 rotZNorm(vec3 n, float ang) {
          float c = cos(ang);
          float s = sin(ang);
          return vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z);
        }
        `
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        int partIdN = int(aJoint.x + 0.5);
        float limbSideN = aJoint.w;
        int actN = int(aActivity + 0.5);
        float cycN = uTime * max(0.2, aSpeed) * 3.2 + aPhase;

        float hipAngN = 0.0;
        float kneeAngN = 0.0;
        float shAngN = 0.0;
        float shRollN = 0.0;
        float elbAngN = 0.0;
        float torsoPitchN = 0.0;

        if (actN == 0) {
          // walk
          float s = sin(cycN);
          float c = cos(cycN);
          if (partIdN == 1 || partIdN == 2) { hipAngN = s * 0.52; kneeAngN = -max(0.0, -c) * 0.72; }
          if (partIdN == 3 || partIdN == 4) { hipAngN = -s * 0.52; kneeAngN = -max(0.0, c) * 0.72; }
          if (partIdN == 5 || partIdN == 6) { shAngN = -s * 0.44; elbAngN = 0.24 + 0.14 * c; }
          if (partIdN == 7 || partIdN == 8) { shAngN = s * 0.44; elbAngN = 0.24 - 0.14 * c; }
          torsoPitchN = 0.05;
        } else if (actN == 1) {
          // stand_chat
          if (partIdN == 5 || partIdN == 6) { shAngN = 0.22 + 0.18 * sin(cycN * 0.6); elbAngN = 0.65 + 0.22 * cos(cycN * 0.8); shRollN = -0.08; }
          if (partIdN == 7 || partIdN == 8) { shAngN = 0.18 + 0.16 * cos(cycN * 0.55); elbAngN = 0.55 + 0.2 * sin(cycN * 0.7); shRollN = 0.08; }
          torsoPitchN = 0.04 * sin(cycN * 0.35);
        } else if (actN == 2) {
          // farm_bend
          torsoPitchN = -0.68 - 0.22 * sin(cycN * 0.75);
          if (partIdN == 1 || partIdN == 3) { hipAngN = 0.16; }
          if (partIdN == 2 || partIdN == 4) { kneeAngN = -0.22; }
          if (partIdN >= 5 && partIdN <= 8) { shAngN = 0.72 + 0.2 * sin(cycN * 0.75); elbAngN = 0.28; }
        } else if (actN == 3) {
          // surf_crouch
          torsoPitchN = -0.34;
          if (partIdN == 1 || partIdN == 2 || partIdN == 3 || partIdN == 4) {
            hipAngN = 0.52; kneeAngN = -0.82;
          }
          if (partIdN >= 5 && partIdN <= 8) {
            shRollN = limbSideN * (0.78 + 0.18 * sin(cycN * 0.9));
            shAngN = 0.25; elbAngN = 0.4;
          }
        } else if (actN == 4) {
          // paddle_row (seated, rhythmic row pull)
          torsoPitchN = -0.18 + 0.26 * sin(cycN);
          if (partIdN == 1 || partIdN == 2 || partIdN == 3 || partIdN == 4) {
            hipAngN = 1.22; kneeAngN = -1.25;
          }
          if (partIdN >= 5 && partIdN <= 8) {
            shAngN = 0.65 - 0.42 * sin(cycN); elbAngN = 0.45 + 0.2 * sin(cycN);
          }
        } else if (actN == 5) {
          // climb_bridge
          float s = sin(cycN * 0.85);
          if (partIdN == 1 || partIdN == 2) { hipAngN = 0.35 + s * 0.42; kneeAngN = -0.45 - max(0.0, s) * 0.55; }
          if (partIdN == 3 || partIdN == 4) { hipAngN = 0.35 - s * 0.42; kneeAngN = -0.45 - max(0.0, -s) * 0.55; }
          if (partIdN >= 5 && partIdN <= 8) { shAngN = 0.62 + s * 0.2 * limbSideN; elbAngN = 0.65; }
          torsoPitchN = -0.22;
        } else if (actN == 6) {
          // wash_laundry
          torsoPitchN = -0.58 - 0.14 * sin(cycN * 1.1);
          if (partIdN == 1 || partIdN == 2 || partIdN == 3 || partIdN == 4) {
            hipAngN = 0.85; kneeAngN = -1.35;
          }
          if (partIdN >= 5 && partIdN <= 8) {
            shAngN = 0.78 + 0.28 * sin(cycN * 1.1); elbAngN = 0.55 - 0.25 * sin(cycN * 1.1);
          }
        } else if (actN == 7) {
          // camel_ride (seated straddle)
          torsoPitchN = 0.08 * sin(cycN * 0.9);
          if (partIdN == 1 || partIdN == 2 || partIdN == 3 || partIdN == 4) {
            hipAngN = 0.82; kneeAngN = -0.95;
          }
          if (partIdN >= 5 && partIdN <= 8) {
            shAngN = 0.48; elbAngN = 0.65;
          }
        } else if (actN == 8) {
          // volleyball
          float jmp = max(0.0, sin(cycN * 0.85));
          torsoPitchN = -0.18 + 0.24 * jmp;
          if (partIdN >= 1 && partIdN <= 4) { hipAngN = 0.25 * (1.0 - jmp); kneeAngN = -0.45 * (1.0 - jmp); }
          if (partIdN >= 5 && partIdN <= 8) { shAngN = 0.45 + 1.55 * jmp; elbAngN = 0.45 * (1.0 - jmp); shRollN = limbSideN * 0.22; }
        }

        if (partIdN == 2 || partIdN == 4) { objectNormal = rotXNorm(objectNormal, kneeAngN); }
        if (partIdN >= 1 && partIdN <= 4) { objectNormal = rotXNorm(objectNormal, hipAngN); }
        if (partIdN == 6 || partIdN == 8) { objectNormal = rotXNorm(objectNormal, elbAngN); }
        if (partIdN >= 5 && partIdN <= 8) {
          objectNormal = rotZNorm(objectNormal, shRollN);
          objectNormal = rotXNorm(objectNormal, shAngN);
        }
        if (partIdN >= 5) { objectNormal = rotXNorm(objectNormal, torsoPitchN); }
        `
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        int partId = int(aJoint.x + 0.5);
        float pivotX = aJoint.z;
        float limbSide = aJoint.w;
        int act = int(aActivity + 0.5);
        float cyc = uTime * max(0.2, aSpeed) * 3.2 + aPhase;

        float hipAng = 0.0;
        float kneeAng = 0.0;
        float legRoll = 0.0;
        float shAng = 0.0;
        float shRoll = 0.0;
        float elbAng = 0.0;
        float torsoPitch = 0.0;
        float bodyShiftY = 0.0;

        if (act == 0) {
          float s = sin(cyc);
          float c = cos(cyc);
          if (partId == 1 || partId == 2) { hipAng = s * 0.52; kneeAng = -max(0.0, -c) * 0.72; }
          if (partId == 3 || partId == 4) { hipAng = -s * 0.52; kneeAng = -max(0.0, c) * 0.72; }
          if (partId == 5 || partId == 6) { shAng = -s * 0.44; elbAng = 0.24 + 0.14 * c; }
          if (partId == 7 || partId == 8) { shAng = s * 0.44; elbAng = 0.24 - 0.14 * c; }
          torsoPitch = 0.05;
          bodyShiftY = abs(c) * 0.045;
        } else if (act == 1) {
          if (partId == 5 || partId == 6) { shAng = 0.22 + 0.18 * sin(cyc * 0.6); elbAng = 0.65 + 0.22 * cos(cyc * 0.8); shRoll = -0.08; }
          if (partId == 7 || partId == 8) { shAng = 0.18 + 0.16 * cos(cyc * 0.55); elbAng = 0.55 + 0.2 * sin(cyc * 0.7); shRoll = 0.08; }
          torsoPitch = 0.04 * sin(cyc * 0.35);
        } else if (act == 2) {
          torsoPitch = -0.68 - 0.22 * sin(cyc * 0.75);
          if (partId == 1 || partId == 3) { hipAng = 0.16; }
          if (partId == 2 || partId == 4) { kneeAng = -0.22; }
          if (partId >= 5 && partId <= 8) { shAng = 0.72 + 0.2 * sin(cyc * 0.75); elbAng = 0.28; }
          bodyShiftY = -0.05;
        } else if (act == 3) {
          torsoPitch = -0.34;
          if (partId >= 1 && partId <= 4) { hipAng = 0.52; kneeAng = -0.82; legRoll = limbSide * 0.16; }
          if (partId >= 5 && partId <= 8) { shRoll = limbSide * (0.78 + 0.18 * sin(cyc * 0.9)); shAng = 0.25; elbAng = 0.4; }
          bodyShiftY = -0.22;
        } else if (act == 4) {
          torsoPitch = -0.18 + 0.26 * sin(cyc);
          if (partId >= 1 && partId <= 4) { hipAng = 1.22; kneeAng = -1.25; legRoll = limbSide * 0.12; }
          if (partId >= 5 && partId <= 8) { shAng = 0.65 - 0.42 * sin(cyc); elbAng = 0.45 + 0.2 * sin(cyc); }
          bodyShiftY = -0.45;
        } else if (act == 5) {
          float s = sin(cyc * 0.85);
          if (partId == 1 || partId == 2) { hipAng = 0.35 + s * 0.42; kneeAng = -0.45 - max(0.0, s) * 0.55; }
          if (partId == 3 || partId == 4) { hipAng = 0.35 - s * 0.42; kneeAng = -0.45 - max(0.0, -s) * 0.55; }
          if (partId >= 5 && partId <= 8) { shAng = 0.62 + s * 0.2 * limbSide; elbAng = 0.65; }
          torsoPitch = -0.22;
        } else if (act == 6) {
          torsoPitch = -0.58 - 0.14 * sin(cyc * 1.1);
          if (partId >= 1 && partId <= 4) { hipAng = 0.85; kneeAng = -1.35; legRoll = limbSide * 0.15; }
          if (partId >= 5 && partId <= 8) { shAng = 0.78 + 0.28 * sin(cyc * 1.1); elbAng = 0.55 - 0.25 * sin(cyc * 1.1); }
          bodyShiftY = -0.34;
        } else if (act == 7) {
          torsoPitch = 0.08 * sin(cyc * 0.9);
          if (partId >= 1 && partId <= 4) { hipAng = 0.82; kneeAng = -0.95; legRoll = limbSide * 0.42; }
          if (partId >= 5 && partId <= 8) { shAng = 0.48; elbAng = 0.65; }
          bodyShiftY = -0.36;
        } else if (act == 8) {
          float jmp = max(0.0, sin(cyc * 0.85));
          torsoPitch = -0.18 + 0.24 * jmp;
          if (partId >= 1 && partId <= 4) { hipAng = 0.25 * (1.0 - jmp); kneeAng = -0.45 * (1.0 - jmp); }
          if (partId >= 5 && partId <= 8) { shAng = 0.45 + 1.55 * jmp; elbAng = 0.45 * (1.0 - jmp); shRoll = limbSide * 0.22; }
          bodyShiftY = jmp * 0.52 - 0.08 * (1.0 - jmp);
        }

        if (partId == 2 || partId == 4) {
          transformed = rotXAround(transformed, 0.46, 0.0, kneeAng);
        }
        if (partId >= 1 && partId <= 4) {
          transformed = rotXAround(transformed, 0.88, 0.0, hipAng);
          if (legRoll != 0.0) transformed = rotZAround(transformed, pivotX, 0.88, legRoll);
        }
        if (partId == 6 || partId == 8) {
          transformed = rotXAround(transformed, 1.15, 0.0, elbAng);
        }
        if (partId >= 5 && partId <= 8) {
          transformed = rotZAround(transformed, pivotX, 1.40, shRoll);
          transformed = rotXAround(transformed, 1.40, 0.0, shAng);
        }
        if (partId >= 5) {
          transformed = rotXAround(transformed, 0.94, 0.0, torsoPitch);
        }
        transformed.y += bodyShiftY;

        if (aColorZone < 0.5) {
          vHumanColor = aSkinTone;
        } else if (aColorZone < 1.5) {
          vHumanColor = aColorPrimary;
        } else if (aColorZone < 2.5) {
          vHumanColor = aColorSecondary;
        } else {
          vHumanColor = mix(aColorSecondary * 0.45, aColorPrimary * 0.85, 0.35);
        }
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vHumanColor;
        `
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= vHumanColor;
        `
      );
  };

  mat.onBeforeCompile = (shader, renderer) => patchFn(shader, renderer);
  mat.customProgramCacheKey = () => 'nocsm_humans_rig';
  registerDeferredCSM(mat, patchFn, 'humans_rig');
  _humanMaterial = mat;
  return mat;
}

// ---------------------------------------------------------------------------
// Deterministic Country Palette Defaults
// ---------------------------------------------------------------------------

const SKIN_PALETTE = [
  [0.92, 0.76, 0.66],
  [0.85, 0.67, 0.53],
  [0.72, 0.52, 0.38],
  [0.54, 0.36, 0.25],
  [0.34, 0.21, 0.15],
];

const VARIANT_PALETTES = {
  sugegasa: {
    prim: [[0.18, 0.26, 0.42], [0.22, 0.30, 0.36], [0.32, 0.28, 0.22]],
    sec: [[0.14, 0.16, 0.22], [0.20, 0.18, 0.16]],
    skinIdx: [0, 1],
  },
  parka: {
    prim: [[0.78, 0.18, 0.16], [0.85, 0.62, 0.14], [0.15, 0.48, 0.56], [0.16, 0.24, 0.44]],
    sec: [[0.14, 0.15, 0.18], [0.18, 0.20, 0.24]],
    skinIdx: [0, 1],
  },
  sari: {
    prim: [[0.88, 0.22, 0.42], [0.92, 0.52, 0.12], [0.12, 0.58, 0.52], [0.68, 0.18, 0.56]],
    sec: [[0.75, 0.55, 0.18], [0.82, 0.25, 0.20]],
    skinIdx: [2, 3],
  },
  maasai: {
    prim: [[0.78, 0.12, 0.12], [0.72, 0.10, 0.16], [0.82, 0.16, 0.10]],
    sec: [[0.16, 0.22, 0.48], [0.12, 0.12, 0.14]],
    skinIdx: [4],
  },
  helmet: {
    prim: [[0.88, 0.45, 0.12], [0.16, 0.42, 0.68], [0.78, 0.72, 0.18]],
    sec: [[0.18, 0.22, 0.28], [0.15, 0.15, 0.18]],
    skinIdx: [0, 1, 2],
  },
  backpack: {
    prim: [[0.34, 0.44, 0.28], [0.68, 0.36, 0.20], [0.25, 0.38, 0.52]],
    sec: [[0.38, 0.32, 0.24], [0.22, 0.22, 0.25]],
    skinIdx: [0, 1, 2],
  },
  tourist: {
    prim: [[0.86, 0.78, 0.64], [0.24, 0.56, 0.74], [0.84, 0.34, 0.28], [0.30, 0.62, 0.42]],
    sec: [[0.26, 0.32, 0.44], [0.58, 0.52, 0.42]],
    skinIdx: [0, 1, 2, 3],
  },
  default: {
    prim: [[0.24, 0.30, 0.40], [0.46, 0.42, 0.38], [0.64, 0.28, 0.24], [0.26, 0.44, 0.34]],
    sec: [[0.16, 0.18, 0.22], [0.28, 0.26, 0.24]],
    skinIdx: [0, 1, 2, 3],
  },
};

function _resolveRGB(val, fallback) {
  if (val !== null && val !== undefined) {
    _tmpColor.set(val);
    return [_tmpColor.r, _tmpColor.g, _tmpColor.b];
  }
  return fallback;
}

// ---------------------------------------------------------------------------
// Init & Per-Frame Pure f(t) Update
// ---------------------------------------------------------------------------

export function initHumans(wedgeGroups) {
  if (_initialized) return;
  const mat = _getHumanMaterial();

  for (let w = 0; w < NUM_WEDGES; w++) {
    const group = wedgeGroups && wedgeGroups[w] ? wedgeGroups[w] : new THREE.Group();
    const list = _humanQueues[w];
    if (!list.length) continue;

    // Group by variant
    const byVar = new Map();
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!byVar.has(it.variant)) byVar.set(it.variant, []);
      byVar.get(it.variant).push(it);
    }

    const batches = [];
    for (const [variant, items] of byVar.entries()) {
      const baseGeom = _getVariantGeometry(variant);
      const geom = baseGeom.clone();
      const count = items.length;

      const phases = new Float32Array(count);
      const speeds = new Float32Array(count);
      const activities = new Float32Array(count);
      const colPrim = new Float32Array(count * 3);
      const colSec = new Float32Array(count * 3);
      const skins = new Float32Array(count * 3);

      const pal = VARIANT_PALETTES[variant] || VARIANT_PALETTES.default;
      const rng = createPRNG(w * 2003 + variant.charCodeAt(0) * 97);

      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

      const mesh = new THREE.InstancedMesh(geom, mat, count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      for (let i = 0; i < count; i++) {
        const h = items[i];
        phases[i] = h.phase;
        speeds[i] = h.speed;
        activities[i] = h.activityId;

        const pCol = _resolveRGB(h.colorPrimary, pal.prim[(rng() * pal.prim.length) | 0]);
        const sCol = _resolveRGB(h.colorSecondary, pal.sec[(rng() * pal.sec.length) | 0]);
        const skIdx = pal.skinIdx[(rng() * pal.skinIdx.length) | 0];
        const skCol = _resolveRGB(h.skinTone, SKIN_PALETTE[skIdx]);

        colPrim[i * 3] = pCol[0];
        colPrim[i * 3 + 1] = pCol[1];
        colPrim[i * 3 + 2] = pCol[2];
        colSec[i * 3] = sCol[0];
        colSec[i * 3 + 1] = sCol[1];
        colSec[i * 3 + 2] = sCol[2];
        skins[i * 3] = skCol[0];
        skins[i * 3 + 1] = skCol[1];
        skins[i * 3 + 2] = skCol[2];

        const initPos = h.pathFn ? h.pathFn(0) : { x: h.x, z: h.z, y: h.y, yaw: h.baseYaw };
        const ix = initPos.x ?? h.x;
        const iz = initPos.z ?? h.z;
        const iy = initPos.y !== undefined ? initPos.y : h.y !== undefined ? h.y : getRenderedMeshHeight(w, ix, iz);
        if (ix < minX) minX = ix;
        if (ix > maxX) maxX = ix;
        if (iz < minZ) minZ = iz;
        if (iz > maxZ) maxZ = iz;

        _dummy.position.set(ix, iy, iz);
        _dummy.rotation.set(0, initPos.yaw ?? h.baseYaw, 0);
        _dummy.scale.setScalar(h.scale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }

      geom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
      geom.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
      geom.setAttribute('aActivity', new THREE.InstancedBufferAttribute(activities, 1));
      geom.setAttribute('aColorPrimary', new THREE.InstancedBufferAttribute(colPrim, 3));
      geom.setAttribute('aColorSecondary', new THREE.InstancedBufferAttribute(colSec, 3));
      geom.setAttribute('aSkinTone', new THREE.InstancedBufferAttribute(skins, 3));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.name = `humans_w${w}_${variant}`;
      group.add(mesh);

      const center = new THREE.Vector3(
        0.5 * (minX + maxX),
        20,
        0.5 * (minZ + maxZ)
      );
      const radius = Math.hypot(maxX - center.x, maxZ - center.z) + 250;

      batches.push({
        mesh,
        items,
        center,
        radius,
        hasDynamic: items.some((it) => it.pathFn !== null),
      });
    }

    _wedgeHumanBatches[w] = batches;
  }

  _initialized = true;
}

export function updateHumans(t, camera) {
  _sharedUniforms.uTime.value = t;
  if (!_initialized) return;

  const camX = camera ? camera.position.x : 0;
  const camY = camera ? camera.position.y : 0;
  const camZ = camera ? camera.position.z : 0;

  for (let w = 0; w < NUM_WEDGES; w++) {
    const batches = _wedgeHumanBatches[w];
    for (let b = 0; b < batches.length; b++) {
      const batch = batches[b];
      if (camera) {
        wedgeLocalToWorld(w, batch.center, t, _tmpVec);
        const d = Math.hypot(_tmpVec.x - camX, _tmpVec.y - camY, _tmpVec.z - camZ);
        const vis = d - batch.radius < 1100;
        batch.mesh.visible = vis;
        if (!vis) continue;
      }

      if (!batch.hasDynamic) continue;

      const items = batch.items;
      const mesh = batch.mesh;
      for (let i = 0; i < items.length; i++) {
        const h = items[i];
        if (!h.pathFn) continue;

        const p = h.pathFn(t);
        const x = p.x ?? h.x;
        const z = p.z ?? h.z;
        const y = p.y !== undefined ? p.y : h.y !== undefined ? h.y : getRenderedMeshHeight(w, x, z);

        let yaw = p.yaw;
        if (yaw === undefined) {
          const pNext = h.pathFn(t + 0.05);
          const dx = (pNext.x ?? x) - x;
          const dz = (pNext.z ?? z) - z;
          yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : h.baseYaw;
        }

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.setScalar(h.scale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

export function getHumansStats() {
  let count = 0;
  for (let w = 0; w < NUM_WEDGES; w++) count += _humanQueues[w].length;
  return { totalHumans: count };
}
