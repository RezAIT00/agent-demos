import * as THREE from 'three';

// Core dimensional constants for the 260 m Abyssal Leviathan
export const LEVIATHAN_BODY_LEN = 236.0; // spine arc length from skull-neck junction to caudal tip
export const LEVIATHAN_HEAD_LEN = 24.0;  // snout tip forward from skull-neck junction (+Z in head space)
export const LEVIATHAN_TOTAL_LEN = LEVIATHAN_BODY_LEN + LEVIATHAN_HEAD_LEN; // 260.0 m total
export const SPINE_STATIONS = 80;        // ultra-smooth longitudinal rings (80 >> 40+ required)
export const MIN_SURFACE_CLEARANCE = 14.2; // strict hard clearance from track centerline (tunnel outer ribs ~8.0 m)

// Active visibility window (smoothly dives out into deep abyss outside Zone 4)
export const ACTIVE_T_START = 22.8;
export const ACTIVE_T_END = 35.8;

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Smooth piecewise Hermite interpolation on [t, val] knots
function evalKnots(knots, t) {
  if (t <= knots[0][0]) return knots[0][1];
  const last = knots.length - 1;
  if (t >= knots[last][0]) return knots[last][1];
  for (let i = 0; i < last; i++) {
    const [t0, v0] = knots[i];
    const [t1, v1] = knots[i + 1];
    if (t <= t1) {
      const f = (t - t0) / Math.max(1e-6, t1 - t0);
      const s = f * f * (3 - 2 * f);
      return v0 + (v1 - v0) * s;
    }
  }
  return knots[last][1];
}

// Anatomical cross-section profile along u in [0, 1] (0 = neck behind skull, 1 = whip tail tip).
// Inspired by a serpentine sea-dragon × giant deep-sea oarfish hybrid:
// muscular wide thorax tapering gracefully into a laterally compressed ribbon-serpent body.
export function bodyProfile(u) {
  const uc = THREE.MathUtils.clamp(u, 0, 1);

  // Width (rx, horizontal lateral half-axis) and height (ry, dorsal-ventral half-axis)
  let rx, ry;
  if (uc < 0.09) {
    // Muscular neck swelling behind armored occiput into mighty thorax
    const f = uc / 0.09;
    const s = f * f * (3 - 2 * f);
    rx = THREE.MathUtils.lerp(3.65, 5.15, s);
    ry = THREE.MathUtils.lerp(3.95, 5.45, s);
  } else if (uc < 0.24) {
    // Broad rib-caged chest transitioning toward sleek serpentine oarfish trunk
    const f = (uc - 0.09) / 0.15;
    const s = f * f * (3 - 2 * f);
    rx = THREE.MathUtils.lerp(5.15, 4.35, s);
    ry = THREE.MathUtils.lerp(5.45, 5.25, s);
  } else if (uc < 0.72) {
    // Elongated vertically compressed ribbon body (strong lateral swimming musculature)
    const f = (uc - 0.24) / 0.48;
    const env = Math.pow(1 - f, 0.78);
    rx = 1.65 + (4.35 - 1.65) * Math.pow(1 - f, 0.92);
    ry = 2.25 + (5.25 - 2.25) * env;
  } else {
    // Whip-like dragon tail tapering smoothly down to caudal fluke stem
    const f = (uc - 0.72) / 0.28;
    const env = Math.pow(1 - f, 1.15);
    rx = Math.max(0.24, 1.65 * env);
    ry = Math.max(0.32, 2.25 * Math.pow(1 - f, 1.05));
  }

  // Dorsal ribbon fin height along u (huge oarfish crown crest transitioning into sweeping dorsal curtain)
  let dorsalHeight = 0;
  if (uc >= 0.01 && uc <= 0.97) {
    const f = (uc - 0.01) / 0.96;
    const frontEase = smoothstep(0.0, 0.06, f);
    const tailEase = 1 - smoothstep(0.86, 1.0, f);
    // Iconic tall oarfish crest behind neck (u ~ 0.08..0.28), tapering gracefully with scalloped bays
    const crestPeak = 1.0 + 0.65 * Math.exp(-Math.pow((uc - 0.12) / 0.11, 2));
    const scallop = 0.88 + 0.12 * Math.sin(uc * 96.0);
    dorsalHeight = (2.6 + 4.4 * Math.pow(1 - f * 0.78, 1.05)) * crestPeak * frontEase * tailEase * scallop;
  }

  // Ventral keel ribbon fin height along tail/posterior trunk
  let ventralHeight = 0;
  if (uc >= 0.34 && uc <= 0.96) {
    const f = (uc - 0.34) / 0.62;
    const frontEase = smoothstep(0.0, 0.14, f);
    const tailEase = 1 - smoothstep(0.84, 1.0, f);
    ventralHeight = 3.8 * frontEase * tailEase * (0.9 + 0.1 * Math.sin(uc * 78.0 + 1.1));
  }

  // Rib segmentation bump amplitude
  const ribAmp = 0.10 * (1 - smoothstep(0.65, 1.0, uc));
  const boundingR = Math.max(rx, ry) + 0.35;

  return { rx, ry, dorsalHeight, ventralHeight, ribAmp, boundingR };
}

// Reusable scratch vectors (no per-call allocations in hot loops except returned pose data)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _t0 = new THREE.Vector3();
const _t1 = new THREE.Vector3();
const _n = new THREE.Vector3();
const _b = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _lookTarget = new THREE.Vector3();
const _headDir = new THREE.Vector3();
const _headRight = new THREE.Vector3();
const _headUp = new THREE.Vector3();

// Evaluate the raw parametric helical-sinusoidal centerline around the track at body param tau >= 0 (tau=0 is head neck).
function evalRawSpinePoint(tau, t, track, sHead, headTheta, baseRadius, enterFade, exitFade, swimPhase, rawPtsOut) {
  // Arc length progresses backward behind the head along the track (dsBack)
  // while coiling cleanly around the tunnel in a majestic helix!
  const dsPerMeter = 1.0 / track.TRACK_LENGTH;

  // Helical radius widens smoothly from close hero head pass out around mid-coil,
  // staying strictly clear of the 8.0 m tunnel ribs (and keeping chase camera sightlines clean!).
  const midSwell = Math.sin(tau * Math.PI) * 5.8;
  const waveR = Math.sin(tau * 10.5 - swimPhase * 1.65) * (1.8 + tau * 3.8);
  const abyssFlare = (enterFade * Math.pow(tau, 1.15) * 44.0) + (exitFade * Math.pow(1 - tau, 0.25) * 52.0);
  // Extra head approach/retreat distance on entry & exit so it emerges from/vanishes into pitch-black abyss
  const headDive = enterFade * 48.0 * Math.pow(1 - tau, 0.7) + exitFade * 68.0;

  let r = baseRadius + midSwell + waveR + abyssFlare + headDive;

  // Helical coiling angle (radians, 0 = +right, PI/2 = +up, PI = -right, 3PI/2 = -up).
  // Counter-clockwise spiral wrapping ~1.52 graceful turns along the 236 m body length!
  const turns = 1.52;
  const swayTheta = Math.sin(tau * 9.0 - swimPhase * 2.15) * (0.09 + 0.16 * tau);
  const theta = headTheta + tau * (turns * Math.PI * 2.0) + swayTheta;

  // Longitudinal offset behind head along the track (compressed slightly by helix pitch to hit ~236 m arc length)
  const longitudinalSpanM = evalKnots([
    [23.0, 152],
    [26.5, 168],
    [29.0, 146],
    [31.5, 162],
    [34.5, 180]
  ], t);
  const ds = -(tau * longitudinalSpanM) * dsPerMeter;
  const s = THREE.MathUtils.clamp(sHead + ds, 0.505, 0.785);

  const frame = track.getFrame(s);

  // Enforce strict minimum radial clearance for every body station so NO solid geometry ever clips < 14 m
  const prof = bodyProfile(tau);
  const minCenterR = MIN_SURFACE_CLEARANCE + prof.boundingR + 1.1; // +1.1 m extra safety margin
  if (r < minCenterR) r = minCenterR;

  const rightOff = Math.cos(theta) * r;
  const upOff = Math.sin(theta) * r;

  rawPtsOut.copy(frame.pos)
    .addScaledVector(frame.right, rightOff)
    .addScaledVector(frame.up, upOff);

  // Keep deep abyssal Leviathan comfortably below ocean floor descent (Y <= -140 m) on exit dive!
  if (exitFade > 0.01) {
    rawPtsOut.y = Math.min(rawPtsOut.y, frame.pos.y - exitFade * 55.0);
    if (rawPtsOut.y > -135.0) rawPtsOut.y = -135.0;
  }

  return { s, theta, r, frame };
}

// Compute exact Leviathan world pose at time t (100% deterministic pure function of t).
export function computeLeviathanPose(t, track) {
  const tc = THREE.MathUtils.clamp(t, 0, track.DURATION);
  const visible = tc >= ACTIVE_T_START && tc <= ACTIVE_T_END;

  // Smooth entry/exit fade curves (0 = full Zone 4 hero presence, 1 = deep in abyss)
  const enterFade = 1.0 - smoothstep(23.0, 26.0, tc);
  const exitFade = smoothstep(31.8, 34.8, tc);
  const presence = visible ? (1.0 - Math.max(enterFade, exitFade) * 0.92) : 0.0;

  const sTrain = track.trainS(tc);
  const trainFrame = track.getFrame(sTrain);
  const dsPerM = 1.0 / track.TRACK_LENGTH;

  // Lead distance ahead of trainS(t) (in meters):
  // - t=25.5: looming ~76 m ahead out of pitch-black trench
  // - t=26.5: colossal head ~58 m ahead-right, coils spiraling around tunnel right ahead
  // - t=27.5..29.8: head slows to pace ~26..36 m ahead right over the lead car roof/nose!
  // - t=31.5: sweeping gracefully ~64 m ahead-left/up peeling into the dark abyss!
  const leadMeters = evalKnots([
    [22.8, 128],
    [25.0,  86],
    [26.5,  58],
    [27.8,  38],
    [29.0,  29],
    [29.8,  33],
    [30.8,  50],
    [31.5,  64],
    [33.0,  94],
    [35.8, 155]
  ], tc);
  const sHead = THREE.MathUtils.clamp(sTrain + leadMeters * dsPerM, 0.54, 0.775);

  // Head orbital angle around the tunnel (0 = +right, PI/2 = directly above roof, PI = -left)
  // Sweeps gracefully from mid-right -> right-over-the-roof -> left-above peeling away!
  const headTheta = evalKnots([
    [22.8,  0.30],
    [25.0,  0.48],
    [26.5,  0.66], // upper-right hero silhouette framing the train
    [27.8,  0.90], // swooping tightly upward toward glass roof
    [29.0,  0.98], // right above upper-right roof glass! golden-cyan eye locks onto cabin!
    [30.0,  1.26], // crossing straight overhead across the panoramic glass roof!
    [31.5,  1.88], // sweeping majestically past upper-left toward deep abyss
    [33.0,  2.32],
    [35.8,  2.65]
  ], tc);

  // Base radial clearance of the neck/head centerline from the track center.
  const baseRadius = evalKnots([
    [22.8, 38.0],
    [25.0, 30.0],
    [26.5, 24.2],
    [27.8, 23.4],
    [29.0, 23.6], // towering right outside the glass roof while keeping open roaring jaw strictly >= 14.2 m clear!
    [29.8, 23.8],
    [30.8, 26.2],
    [31.5, 29.6],
    [33.0, 42.0],
    [35.8, 72.0]
  ], tc);

  const swimPhase = tc * 1.45;

  // Step 1: Oversample raw helical-sinusoidal curve (160 samples) to integrate exact 3D arc length
  const RAW_N = 160;
  const rawPts = new Array(RAW_N);
  const rawArc = new Float64Array(RAW_N);
  const rawFrames = new Array(RAW_N);
  const rawThetas = new Float64Array(RAW_N);
  const rawS = new Float64Array(RAW_N);

  // Dynamically scan tau enough so integrated arc length reliably exceeds LEVIATHAN_BODY_LEN (236 m)
  const maxTauScan = 1.25;
  for (let i = 0; i < RAW_N; i++) {
    const tau = (i / (RAW_N - 1)) * maxTauScan;
    const p = new THREE.Vector3();
    const meta = evalRawSpinePoint(tau, tc, track, sHead, headTheta, baseRadius, enterFade, exitFade, swimPhase, p);
    rawPts[i] = p;
    rawFrames[i] = meta.frame;
    rawThetas[i] = meta.theta;
    rawS[i] = meta.s;
    if (i === 0) rawArc[0] = 0;
    else rawArc[i] = rawArc[i - 1] + p.distanceTo(rawPts[i - 1]);
  }

  // Step 2: Resample exactly SPINE_STATIONS points at exact arc-length intervals [0 .. LEVIATHAN_BODY_LEN]
  const stations = new Array(SPINE_STATIONS);
  let rIdx = 0;
  for (let i = 0; i < SPINE_STATIONS; i++) {
    const u = i / (SPINE_STATIONS - 1);
    const targetArc = u * LEVIATHAN_BODY_LEN;
    while (rIdx < RAW_N - 2 && rawArc[rIdx + 1] < targetArc) rIdx++;
    const a0 = rawArc[rIdx];
    const a1 = rawArc[rIdx + 1];
    const frac = a1 > a0 ? THREE.MathUtils.clamp((targetArc - a0) / (a1 - a0), 0, 1) : 0;

    const pos = new THREE.Vector3().lerpVectors(rawPts[rIdx], rawPts[rIdx + 1], frac);
    const sVal = THREE.MathUtils.lerp(rawS[rIdx], rawS[rIdx + 1], frac);
    const thVal = THREE.MathUtils.lerp(rawThetas[rIdx], rawThetas[rIdx + 1], frac);
    const trFrame = track.getFrame(sVal);

    // Secondary clearance guard post-interpolation (belt-and-suspenders safety)
    const prof = bodyProfile(u);
    _vA.subVectors(pos, trFrame.pos);
    // Remove component along track tangent for radial distance
    const along = _vA.dot(trFrame.tangent);
    _vB.copy(_vA).addScaledVector(trFrame.tangent, -along);
    const radialDist = _vB.length();
    const hardMinR = MIN_SURFACE_CLEARANCE + prof.boundingR + 0.8;
    if (radialDist < hardMinR) {
      if (radialDist > 1e-4) _vB.multiplyScalar(hardMinR / radialDist);
      else _vB.copy(trFrame.up).multiplyScalar(hardMinR);
      pos.copy(trFrame.pos).addScaledVector(trFrame.tangent, along).add(_vB);
    }

    stations[i] = {
      u,
      pos,
      trackFrame: trFrame,
      theta: thVal,
      profile: prof,
      tangent: new THREE.Vector3(), // forward direction (toward head, -du)
      normal: new THREE.Vector3(),  // dorsal UP
      binormal: new THREE.Vector3() // RIGHT (normal x tangent => right-handed: right=X, up=Y, forward=Z)
    };
  }

  // Step 3: Compute smooth tangents pointing HEAD-WARD (from i+1 to i-1)
  for (let i = 0; i < SPINE_STATIONS; i++) {
    const prev = stations[Math.max(0, i - 1)].pos;
    const next = stations[Math.min(SPINE_STATIONS - 1, i + 1)].pos;
    stations[i].tangent.subVectors(prev, next).normalize();
  }

  // Step 4: Twist-free parallel transport (Bishop) frames seeded at head station 0
  // Bias initial dorsal UP outward away from the tunnel + slightly world-up so dorsal fin fans outward heroically!
  const headSt = stations[0];
  _vA.subVectors(headSt.pos, headSt.trackFrame.pos).normalize(); // radial outward away from tunnel
  _vB.set(0, 1, 0).multiplyScalar(0.55).addScaledVector(_vA, 0.72).normalize();
  // Gram-Schmidt orthogonalize against head tangent
  const dot = _vB.dot(headSt.tangent);
  headSt.normal.copy(_vB).addScaledVector(headSt.tangent, -dot).normalize();
  headSt.binormal.crossVectors(headSt.normal, headSt.tangent).normalize(); // right-handed: X = Y x Z

  for (let i = 1; i < SPINE_STATIONS; i++) {
    const prev = stations[i - 1];
    const curr = stations[i];
    _q.setFromUnitVectors(prev.tangent, curr.tangent);
    curr.normal.copy(prev.normal).applyQuaternion(_q).normalize();

    // Gentle outward radial dorsal stabilization so the tall oarfish ribbon fin always fans cleanly
    // outward around the helical coil rather than folding inward against the glass tunnel!
    _vA.subVectors(curr.pos, curr.trackFrame.pos);
    const along = _vA.dot(curr.trackFrame.tangent);
    _vA.addScaledVector(curr.trackFrame.tangent, -along).normalize(); // radial outward
    curr.normal.lerp(_vA, 0.085);
    const d = curr.normal.dot(curr.tangent);
    curr.normal.addScaledVector(curr.tangent, -d).normalize();
    curr.binormal.crossVectors(curr.normal, curr.tangent).normalize();
  }

  // Step 5: Compute Head Articulation & Gaze Lock toward the Train!
  // During t = 26.2 .. 31.8 s the colossal armored head swoops & turns to lock its glowing golden-cyan eye
  // directly onto the train's panoramic roof / cabin while still staying strictly >= 14.0 m from the track!
  const headPos = stations[0].pos.clone();

  // Base forward direction curves gracefully along the spine tangent (slightly turned back toward the train during hero pass!)
  const gazeWeight = smoothstep(25.6, 27.9, tc) * (1.0 - smoothstep(30.6, 32.6, tc));

  // Target point the Leviathan stares at: lead car panoramic roof just ahead of trainS(t)
  _lookTarget.copy(trainFrame.pos)
    .addScaledVector(trainFrame.tangent, 12.0)
    .addScaledVector(trainFrame.up, 1.5);

  // Default swimming forward direction = spine forward tangent
  _headDir.copy(stations[0].tangent);

  // Direction from head to train cabin roof
  _vC.subVectors(_lookTarget, headPos).normalize();
  // Subtle menacing jaw opening peaking right during the close flyover (t ~ 28.5 .. 30.0 s)
  const breath = Math.sin(tc * 1.15);
  const roar = Math.exp(-Math.pow((tc - 29.1) / 1.45, 2));
  const jawOpen = 0.14 + 0.06 * Math.max(0, breath) + roar * 0.42;

  // Turn head gracefully in a terrifying 3/4 stare toward the train cabin roof!
  const turnBlend = gazeWeight * 0.34;
  _headDir.lerp(_vC, turnBlend).normalize();

  // Subtle menacing banking roll and breathing pitch
  const headRefUp = stations[0].normal.clone().lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();
  _headRight.crossVectors(headRefUp, _headDir).normalize();
  if (_headRight.lengthSq() < 1e-4) _headRight.set(1, 0, 0);
  _headUp.crossVectors(_headDir, _headRight).normalize();

  const rollAngle = gazeWeight * 0.18 + Math.sin(tc * 0.9) * 0.05;
  _axis.copy(_headDir);
  _q.setFromAxisAngle(_axis, rollAngle);
  _headRight.applyQuaternion(_q).normalize();
  _headUp.applyQuaternion(_q).normalize();

  _m.makeBasis(_headRight, _headUp, _headDir);
  const headQuat = new THREE.Quaternion().setFromRotationMatrix(_m);

  // Strict radial clearance enforcement for EVERY head extreme (snout, open roaring lower jaw chin, fangs & horns!)
  const chinLocal = new THREE.Vector3(0, -1.05 - Math.sin(jawOpen) * 17.6, 5.4 + Math.cos(jawOpen) * 17.6);
  const headTestLocals = [
    new THREE.Vector3(0, -1.2, 24.4),
    chinLocal,
    new THREE.Vector3(0, -1.05 - Math.sin(jawOpen) * 10.0, 5.4 + Math.cos(jawOpen) * 10.0),
    new THREE.Vector3(2.8, 0.0, 19.0),
    new THREE.Vector3(-2.8, 0.0, 19.0)
  ];
  const minHeadClear = 14.4;
  for (let iter = 0; iter < 5; iter++) {
    let worstClear = 9999;
    let pushDir = null;
    for (const loc of headTestLocals) {
      const wp = loc.clone().applyQuaternion(headQuat).add(headPos);
      // Sample nearby track segment for accurate curve clearance
      for (let ds = -0.008; ds <= 0.008; ds += 0.002) {
        const tf = track.getFrame(THREE.MathUtils.clamp(sHead + ds, 0.50, 0.79));
        const rel = wp.clone().sub(tf.pos);
        const along = rel.dot(tf.tangent);
        if (Math.abs(along) > 12) continue;
        const radVec = rel.addScaledVector(tf.tangent, -along);
        const d = radVec.length();
        if (d < worstClear) {
          worstClear = d;
          pushDir = d > 1e-4 ? radVec.clone().normalize() : headPos.clone().sub(tf.pos).normalize();
        }
      }
    }
    if (worstClear >= minHeadClear || !pushDir) break;
    // Gently pitch head outward + shift head slightly outward so roaring jaws stay terrifyingly tight outside glass!
    const deficit = minHeadClear - worstClear;
    _headDir.addScaledVector(pushDir, THREE.MathUtils.clamp(deficit * 0.055, 0.04, 0.35)).normalize();
    _headRight.crossVectors(headRefUp, _headDir).normalize();
    if (_headRight.lengthSq() < 1e-4) _headRight.set(1, 0, 0);
    _headUp.crossVectors(_headDir, _headRight).normalize();
    _m.makeBasis(_headRight, _headUp, _headDir);
    headQuat.setFromRotationMatrix(_m);
  }
  // If any corner of the jaw is still < 14.4 m after pitching, nudge headPos radially outward (keeps neck seamlessly attached via station 0)
  let postWorst = 9999;
  let postPush = null;
  for (const loc of headTestLocals) {
    const wp = loc.clone().applyQuaternion(headQuat).add(headPos);
    const tf = track.getFrame(THREE.MathUtils.clamp(sHead, 0.50, 0.79));
    const rel = wp.clone().sub(tf.pos);
    const along = rel.dot(tf.tangent);
    const radVec = rel.addScaledVector(tf.tangent, -along);
    if (radVec.length() < postWorst) {
      postWorst = radVec.length();
      postPush = radVec.lengthSq() > 1e-4 ? radVec.normalize() : tf.up.clone();
    }
  }
  if (postWorst < minHeadClear && postPush) {
    const shift = minHeadClear - postWorst;
    headPos.addScaledVector(postPush, shift);
    for (let i = 0; i < 8; i++) {
      const w = Math.pow(1.0 - i / 8.0, 1.5);
      stations[i].pos.addScaledVector(postPush, shift * w);
    }
  }

  // Mid-body hero coil anchor (u ~ 0.34, wrapping cleanly around the tunnel in full view!)
  const midSt = stations[Math.floor(SPINE_STATIONS * 0.34)];
  _m.makeBasis(midSt.binormal, midSt.normal, midSt.tangent);
  const midQuat = new THREE.Quaternion().setFromRotationMatrix(_m);

  // Choose which eye faces the train best (for anchors.leviathanEye)
  const leftEyeWorld = new THREE.Vector3(2.85, 1.48, 11.4).applyQuaternion(headQuat).add(headPos);
  const rightEyeWorld = new THREE.Vector3(-2.85, 1.48, 11.4).applyQuaternion(headQuat).add(headPos);
  const dL = leftEyeWorld.distanceToSquared(_lookTarget);
  const dR = rightEyeWorld.distanceToSquared(_lookTarget);
  const activeEyeWorld = dL <= dR ? leftEyeWorld : rightEyeWorld;

  return {
    visible,
    presence,
    t: tc,
    swimPhase,
    sHead,
    stations,
    headPos,
    headQuat,
    headDir: _headDir.clone(),
    headUp: _headUp.clone(),
    headRight: _headRight.clone(),
    jawOpen,
    gazeWeight,
    roar,
    lookTarget: _lookTarget.clone(),
    midPos: midSt.pos.clone(),
    midQuat,
    activeEyeWorld
  };
}
