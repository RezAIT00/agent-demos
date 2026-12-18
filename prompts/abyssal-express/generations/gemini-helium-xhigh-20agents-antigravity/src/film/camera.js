import * as THREE from 'three';

// Feature-film 12-shot camera choreography for ABYSSAL EXPRESS (45.0 s, 1080x1350 4:5).
// Pure deterministic function of t in [0, 45.0]. Zero frame-to-frame state.

const _tmpV0 = new THREE.Vector3();
const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpV4 = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _tmpFwd = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpRollQ = new THREE.Quaternion();
const _worldUp = new THREE.Vector3(0, 1, 0);

function clamp01(x) {
  return x <= 0 ? 0 : x >= 1 ? 1 : x;
}

function seg(t, t0, t1) {
  return clamp01((t - t0) / Math.max(1e-6, t1 - t0));
}

function smooth(x) {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
}

function smoother(x) {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

function easeOutCubic(x) {
  const u = 1 - clamp01(x);
  return 1 - u * u * u;
}

function easeInOutQuad(x) {
  const u = clamp01(x);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

function lerp(a, b, f) {
  return a + (b - a) * f;
}

// Compute a track-relative world position at arc parameter s + meter offsets along
// tangent (fwd), right, and up. Keeps exterior shots well clear of the 8 m tunnel ribs.
function frameOffset(track, sBase, fwdM, rightM, upM, out) {
  const dsApprox = fwdM / (track.TRACK_LENGTH || 6177.6);
  const sAt = Math.max(0.002, Math.min(0.998, sBase + dsApprox));
  const f = track.getFrame(sAt);
  out.copy(f.pos)
    .addScaledVector(f.right, rightM)
    .addScaledVector(f.up, upM);
  return out;
}

// Safe anchor reader: returns true and copies world pos only when anchor exists,
// has finite coordinates, and lies within maxDist of reference pos.
function readAnchorSafe(anchors, name, refPos, maxDist, out) {
  if (!anchors || !anchors[name]) return false;
  const a = anchors[name];
  if (a.isObject3D) {
    a.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(a.matrixWorld);
  } else if (typeof a.x === 'number' && typeof a.y === 'number' && typeof a.z === 'number') {
    out.set(a.x, a.y, a.z);
  } else {
    return false;
  }
  if (!Number.isFinite(out.x) || !Number.isFinite(out.y) || !Number.isFinite(out.z)) return false;
  if (refPos && out.distanceToSquared(refPos) > maxDist * maxDist) return false;
  return true;
}

// Deterministic multi-frequency handheld/kinetic micro-shake (smooth, never stroby).
function applyKineticShake(t, ampPos, ampLook, freqScale, pos, look, right, up) {
  if (ampPos <= 0 && ampLook <= 0) return;
  const f = freqScale;
  const sx = Math.sin(t * 7.3 * f + 0.4) * 0.52 + Math.sin(t * 16.1 * f + 2.1) * 0.30 + Math.sin(t * 27.9 * f + 1.3) * 0.18;
  const sy = Math.sin(t * 6.1 * f + 1.9) * 0.50 + Math.cos(t * 13.7 * f + 0.8) * 0.32 + Math.sin(t * 23.3 * f + 4.0) * 0.18;
  if (ampPos > 0) {
    pos.addScaledVector(right, sx * ampPos).addScaledVector(up, sy * ampPos);
  }
  if (ampLook > 0) {
    look.addScaledVector(right, -sy * ampLook * 0.7).addScaledVector(up, sx * ampLook * 0.9);
  }
}

export function createCameraDirector({ track }) {
  const breachFrame = track.getFrame(track.BREACH_S);
  const breachFwdHoriz = new THREE.Vector3(breachFrame.tangent.x, 0, breachFrame.tangent.z).normalize();
  const breachRightHoriz = new THREE.Vector3().crossVectors(_worldUp, breachFwdHoriz).normalize();

  // Base POV position strictly inside the lead car glass dome (offset slightly off-axis
  // so the overhead panoramic view clears the center dorsal spine cleanly!).
  function getCabinPovPos(t, f, anchors, outPos, sideSign = 1) {
    // Fallback cleanly inside the passenger window side beneath curved glass canopy (roof apex = +0.56).
    outPos.copy(f.pos)
      .addScaledVector(f.tangent, 4.6)
      .addScaledVector(f.right, 0.56 * sideSign)
      .addScaledVector(f.up, -1.05);
    // Use train_int's exported cabinPov only if close to lead car center & clear inside dome.
    if (readAnchorSafe(anchors, 'cabinPov', f.pos, 18.0, _tmpV0)) {
      // Shift slightly to window-seat side & higher toward clear curved glass!
      _tmpV0.addScaledVector(f.right, 0.58 * sideSign).addScaledVector(f.up, 0.34).addScaledVector(f.tangent, 0.55);
      outPos.lerp(_tmpV0, 0.85);
    }
    // Subtle high-speed maglev micro-float
    outPos.addScaledVector(f.up, Math.sin(t * 2.1) * 0.04 + Math.cos(t * 4.3) * 0.015);
    outPos.addScaledVector(f.right, Math.sin(t * 1.4 + 0.7) * 0.025);
    return outPos;
  }

  function evaluate(t, world) {
    const tc = Math.max(0, Math.min(track.DURATION, t));
    const s = track.trainS(tc);
    const f = track.getFrame(s);
    const anchors = world?.anchors || null;

    let fov = 52;
    let roll = 0;
    let near = 0.35;
    let shotId = 'coral_hook';
    let isInterior = false;
    let streakMul = 1.0;
    let shakePos = 0;
    let shakeLook = 0;
    let whipAmount = 0;
    let breachPulse = 0;
    let lookUpBias = 0;

    _tmpUp.copy(_worldUp);

    if (tc < 5.00) {
      // ── SHOT 1 (0.00 – 5.00 s): FRAME-0 KINETIC HOOK — Coral Reef & Galleon Rush ──
      shotId = 'coral_hook';
      const u = seg(tc, 0.00, 5.00);
      const eu = smooth(u);
      // Rush ahead on the clear PORT side (galleon sits starboard at s=0.0715, right=+29.5!)
      // so the gleaming bullet nose, sunlit coral walls & full Spanish galleon command the 4:5 frame
      // with zero hull/lantern obstructions!
      const fwdM = lerp(30.0, 22.0, easeInOutQuad(u)) + Math.sin(u * Math.PI) * 3.5;
      const rightM = lerp(-15.5, -18.0, smooth(seg(u, 0.0, 0.65))) + smooth(seg(u, 0.65, 1.0)) * 2.0;
      const upM = lerp(3.0, 10.5, eu) + Math.sin(u * Math.PI * 1.1) * 1.8;
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);

      // Frame 0 locks directly onto gleaming bullet nose; sweeps starboard to reveal galleon & reef arch
      const lookFwd = lerp(0.0, -8.0, smooth(seg(u, 0.15, 0.85)));
      const lookRight = lerp(1.5, 8.5, smooth(seg(u, 0.35, 1.0)));
      const lookUp = lerp(0.8, 4.5, eu);
      frameOffset(track, s, lookFwd, lookRight, lookUp, _tmpLook);

      fov = lerp(53, 60, Math.sin(u * Math.PI * 0.85));
      roll = lerp(-0.065, 0.05, smoother(u));
      shakePos = 0.06 + 0.05 * Math.sin(u * Math.PI);
      shakeLook = 0.14;
      streakMul = 0.90;

    } else if (tc < 8.50) {
      // ── SHOT 2 (5.00 – 8.50 s): Sunken Armada Dreadnought Drone Glide ──
      shotId = 'dreadnought';
      const u = seg(tc, 5.00, 8.50);
      const eu = easeInOutQuad(u);
      // Starboard high-to-low drone sweep showcasing the colossal dreadnought bow (s=0.1375, right=-35)
      // towering across the port canyon as the sleek train speeds underneath toward the coral arch!
      const fwdM = lerp(26.0, -14.0, eu);
      const rightM = lerp(24.0, 21.0, smooth(u));
      const upM = lerp(3.5, 9.5, smooth(u));
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);

      // Look diagonally across the train toward the rusted dreadnought & towering coral archway
      const lookFwd = lerp(-18.0, 18.0, eu);
      frameOffset(track, s, lookFwd, lerp(-14.0, -6.0, u), lerp(4.5, 7.5, smooth(u)), _tmpLook);

      fov = lerp(52, 58, smooth(u));
      roll = lerp(0.055, -0.045, smoother(u));
      shakePos = 0.07;
      shakeLook = 0.14;
      streakMul = 0.85;

    } else if (tc < 12.00) {
      // ── SHOT 3 (8.50 – 12.00 s): Diving Into Towering Kelp Cathedral ──
      shotId = 'kelp_dive';
      const u = seg(tc, 8.50, 12.00);
      const eu = smoother(u);
      // High grand crane dive swooping down from the emerald kelp canopy toward the curving tunnel
      const fwdM = lerp(-36.0, -16.0, eu);
      const rightM = lerp(22.0, 15.5, smooth(u));
      const upM = lerp(30.0, 8.5, easeOutCubic(u));
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);

      // Look down the cathedral corridor & slightly skyward near end as whales enter frame overhead
      const lookFwd = lerp(42.0, 34.0, u);
      const lookUp = lerp(-2.0, 12.0, smoother(seg(u, 0.45, 1.0)));
      frameOffset(track, s, lookFwd, lerp(-3.0, -5.0, u), lookUp, _tmpLook);

      fov = lerp(49, 57, smooth(u));
      roll = lerp(-0.055, 0.045, eu);
      shakePos = 0.06;
      shakeLook = 0.12;
      streakMul = 0.90;

    } else if (tc < 15.50) {
      // ── SHOT 4 (12.00 – 15.50 s): BREATHTAKING INSIDE-CABIN PANORAMIC POV (Whales!) ──
      shotId = 'whale_pov';
      isInterior = true;
      near = 0.18;
      streakMul = 0.18; // keep panoramic glass pristine for whale awe!
      const u = seg(tc, 12.00, 15.50);
      getCabinPovPos(tc, f, anchors, _tmpPos, 1);

      // Look forward & dramatically upward through the clear starboard glass panel at the 36 m whale & calf
      const arch = Math.sin(u * Math.PI);
      const defaultLookFwd = 22.0;
      const defaultLookUp = lerp(9.5, 17.5, arch) + Math.sin(u * Math.PI * 0.9) * 3.0;
      const defaultLookRight = lerp(5.5, 10.5, smoother(u));
      _tmpLook.copy(_tmpPos)
        .addScaledVector(f.tangent, defaultLookFwd)
        .addScaledVector(f.up, defaultLookUp)
        .addScaledVector(f.right, defaultLookRight);

      // Softly track real whaleLead anchor if within 110 m overhead so framing nails the giant!
      if (readAnchorSafe(anchors, 'whaleLead', f.pos, 110.0, _tmpV1)) {
        const upCheck = _tmpV2.subVectors(_tmpV1, f.pos).dot(f.up);
        const fwdCheck = _tmpV2.dot(f.tangent);
        if (upCheck > 3.0 && fwdCheck > -10.0) {
          _tmpLook.lerp(_tmpV1, 0.45 * smooth(seg(u, 0.0, 0.25)) * (1.0 - 0.35 * smooth(seg(u, 0.85, 1.0))));
        }
      }

      // Align camera up close to train banking for immersive seated-passenger sensation
      _tmpUp.copy(_worldUp).lerp(f.up, 0.72).normalize();
      fov = lerp(66, 61, smooth(u));
      roll = Math.sin(u * Math.PI * 2) * 0.018;
      shakePos = 0.015;
      shakeLook = 0.06;
      lookUpBias = 1.0;

    } else if (tc < 18.80) {
      // ── SHOT 5 (15.50 – 18.80 s): Exterior Plunge Into Volcanic Magma Trench ──
      shotId = 'magma_plunge';
      const u = seg(tc, 15.50, 18.80);
      const eu = easeInOutQuad(u);
      // High-speed swing from front-port high angle whipping across to starboard mid-low
      const fwdM = lerp(34.0, 20.0, eu);
      const rightM = lerp(-23.0, 20.5, smoother(u));
      const upM = lerp(16.0, 5.5, smooth(u)) + Math.sin(u * Math.PI) * 3.0;
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);

      // Look back across the glowing train hull plunging deeper into molten amber mist
      frameOffset(track, s, lerp(-6.0, -2.0, u), lerp(2.0, -3.5, u), lerp(-1.5, 4.0, u), _tmpLook);

      fov = lerp(54, 61, smooth(u));
      roll = lerp(0.085, -0.065, smoother(u));
      shakePos = 0.14;
      shakeLook = 0.24;
      streakMul = 1.30;

    } else if (tc < 21.50) {
      // ── SHOT 6 (18.80 – 21.50 s): Hadal Station Megacity Portal Gantries ──
      shotId = 'megacity_run';
      const u = seg(tc, 18.80, 21.50);
      // Stay cleanly inside the central clear corridor (outside 8.0m ribs, well inside >=18m domes/subs,
      // and beneath >=24.4m overhead gantry signs) so every city frame is 100% unobstructed!
      const fwdM = lerp(-24.0, -12.0, easeInOutQuad(u));
      const rightM = lerp(-9.0, 9.5, smoother(u));
      const upM = lerp(9.2, 11.8, smoother(u));
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);

      frameOffset(track, s, lerp(34.0, 46.0, u), lerp(1.0, -1.5, u), lerp(5.0, 9.5, u), _tmpLook);

      fov = lerp(57, 63, smooth(u));
      roll = lerp(-0.04, 0.06, smoother(u));
      shakePos = 0.10;
      shakeLook = 0.18;
      streakMul = 1.35;

    } else if (tc < 25.00) {
      // ── SHOT 7 (21.50 – 25.00 s): Low Lava Fissures & Refinery Run Into Darkness ──
      shotId = 'refinery_chase';
      const u = seg(tc, 21.50, 25.00);
      const eu = smoother(u);
      // Skim low on starboard side past glowing fissures & industrial refinery pylons
      const fwdM = lerp(-14.0, -34.0, eu);
      const rightM = lerp(15.2, 22.0, eu);
      const upM = lerp(-2.8, 4.2, smooth(seg(u, 0.2, 1.0)));
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);

      // Frame train shrinking slightly ahead into the looming pitch-black trench mouth
      frameOffset(track, s, lerp(28.0, 50.0, eu), lerp(-3.0, -6.0, u), lerp(3.5, 6.0, u), _tmpLook);

      fov = lerp(57, 48, smooth(u));
      roll = lerp(-0.075, 0.0, eu);
      shakePos = lerp(0.14, 0.04, u);
      shakeLook = lerp(0.20, 0.08, u);
      streakMul = lerp(1.25, 0.65, u);

    } else if (tc < 28.50) {
      // ── SHOT 8 (25.00 – 28.50 s): Wide Terrifying Reveal — Jellyfish Cathedral & Leviathan ──
      shotId = 'leviathan_wide';
      const u = seg(tc, 25.00, 28.50);
      const eu = smoother(u);
      // Grand clean wide reveal tucked inside the Leviathan coil envelope (clears dorsal wing fins!)
      const fwdM = lerp(50.0, 36.0, eu);
      const rightM = lerp(20.0, 14.5, eu);
      const upM = lerp(11.5, 8.8, eu);
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);

      // Frame tunnel, train & monoliths; gently bias toward Leviathan head as it emerges
      frameOffset(track, s, lerp(-12.0, -6.0, u), lerp(-2.0, -4.0, u), lerp(4.0, 9.0, u), _tmpLook);
      if (readAnchorSafe(anchors, 'leviathanHead', f.pos, 260.0, _tmpV1)) {
        _tmpLook.lerp(_tmpV1, 0.30 * smooth(seg(u, 0.15, 0.75)));
      }

      fov = lerp(47, 52, smooth(u));
      roll = lerp(-0.025, 0.025, eu);
      shakePos = 0.03;
      shakeLook = 0.07;
      streakMul = 0.38;

    } else if (tc < 32.50) {
      // ── SHOT 9 (28.50 – 32.50 s): UNFORGETTABLE CABIN-TO-EXTERIOR LEVIATHAN ENCOUNTER ──
      shotId = 'leviathan_pov';
      const whipT = seg(tc, 30.65, 31.35);
      const ew = smoother(whipT);
      whipAmount = Math.sin(whipT * Math.PI); // peaks cleanly mid-whip-exit

      // Compute inside-cabin POV state (port window side clears center dorsal spine!)
      getCabinPovPos(tc, f, anchors, _tmpV3, -1);
      const povU = seg(tc, 28.50, 30.70);
      _tmpV4.copy(_tmpV3)
        .addScaledVector(f.tangent, 18.5)
        .addScaledVector(f.up, lerp(10.0, 16.5, Math.sin(povU * Math.PI * 0.85)))
        .addScaledVector(f.right, lerp(-9.5, -4.5, smooth(povU)));

      // Lock respectfully onto Leviathan's glowing eye (or head) right outside the curved glass dome!
      if (readAnchorSafe(anchors, 'leviathanEye', f.pos, 180.0, _tmpV1)) {
        _tmpV4.lerp(_tmpV1, 0.72);
      } else if (readAnchorSafe(anchors, 'leviathanHead', f.pos, 180.0, _tmpV1)) {
        _tmpV4.lerp(_tmpV1, 0.65);
      }

      if (tc < 30.65) {
        // Pure inside-cabin terror
        isInterior = true;
        near = 0.18;
        streakMul = 0.18;
        _tmpPos.copy(_tmpV3);
        _tmpLook.copy(_tmpV4);
        _tmpUp.copy(_worldUp).lerp(f.up, 0.78).normalize();
        fov = lerp(63, 68, smooth(povU));
        roll = lerp(-0.02, 0.03, povU);
        // Subtle tense heartbeat tremor near 29.4 – 30.6 s
        const hb = Math.exp(-Math.pow((tc - 29.45) / 0.25, 2)) + 0.7 * Math.exp(-Math.pow((tc - 30.15) / 0.22, 2));
        shakePos = 0.02 + hb * 0.05;
        shakeLook = 0.09 + hb * 0.22;
      } else {
        // Continuous exhilarating WHIP-OUT through glass dome into wide exterior ascent turn!
        const extU = seg(tc, 30.65, 32.50);
        const eExt = smoother(extU);
        const fwdM = lerp(-24.0, -32.0, eExt);
        const rightM = lerp(19.0, 24.0, eExt);
        const upM = lerp(13.0, 10.5, eExt);
        frameOffset(track, s, fwdM, rightM, upM, _tmpPos);
        // Blend smoothly out from cabin roof!
        _tmpPos.lerpVectors(_tmpV3, _tmpPos, ew);
        // Arc upward slightly over the roof during whip so we exit dramatically
        _tmpPos.addScaledVector(f.up, Math.sin(whipT * Math.PI) * 5.5);

        frameOffset(track, s, lerp(18.0, 38.0, eExt), lerp(-2.0, -5.0, eExt), lerp(6.0, 13.0, eExt), _tmpLook);
        _tmpLook.lerpVectors(_tmpV4, _tmpLook, ew);

        near = lerp(0.18, 0.35, ew);
        fov = lerp(68, 56, ew) + whipAmount * 4.0;
        roll = lerp(0.03, -0.075, ew) + whipAmount * 0.08;
        streakMul = lerp(0.3, 1.35, ew);
        shakePos = 0.10 + whipAmount * 0.18;
        shakeLook = 0.20 + whipAmount * 0.30;
        _tmpUp.copy(_worldUp).lerp(f.up, lerp(0.75, 0.20, ew)).normalize();
      }

    } else if (tc < 37.20) {
      // ── SHOT 10 (32.50 – 37.20 s): Thrilling Helical Glass Tower Ascent to Surface ──
      shotId = 'spiral_ascent';
      const u = seg(tc, 32.50, 37.20);
      const accel = u * u;
      // Clean sweeping starboard-elevated chase (no cross-over near helical ribs or pylons!)
      // racing upward beside the illuminated glass tower toward the shimmering ocean surface!
      const fwdM = lerp(-28.0, -18.0, smoother(seg(u, 0.0, 0.65))) + 18.0 * smooth(seg(u, 0.65, 1.0));
      const rightSmooth = lerp(24.0, 20.0, smoother(u));
      const upM = lerp(10.5, 16.0, Math.sin(u * Math.PI * 0.85));
      frameOffset(track, s, fwdM, rightSmooth, upM, _tmpPos);
      // Keep camera safely underwater until surface breach cut at 37.20 s
      if (_tmpPos.y > -4.5) _tmpPos.y = -4.5;

      // Aim diagonally across the climbing bullet train straight toward the blazing surface overhead!
      const lookFwd = lerp(28.0, 18.0, smooth(seg(u, 0.50, 1.0)));
      const lookUp = lerp(3.5, 8.5, smooth(u));
      frameOffset(track, s, lookFwd, -2.5, lookUp, _tmpLook);

      fov = lerp(54, 63, easeInOutQuad(u));
      roll = lerp(-0.075, 0.075, smoother(u));
      shakePos = 0.07 + accel * 0.12;
      shakeLook = 0.14 + accel * 0.22;
      streakMul = lerp(1.00, 1.35, accel);

    } else if (tc < 39.80) {
      // ── SHOT 11 (37.20 – 39.80 s): THE EXPLOSIVE OCEAN BREACH (t = 37.50 s) ──
      shotId = 'ocean_breach';
      const u = seg(tc, 37.20, 39.80);
      const eu = smoother(u);

      // Sweeping elevated over-water 3/4-front angle framing the erupting breach crown
      // dead-center so the gleaming bullet train nose bursts straight out toward the camera!
      const sideDist = lerp(46.0, 56.0, eu);
      const fwdDist = lerp(46.0, 58.0, eu);
      const camY = lerp(20.0, 26.0, smoother(seg(u, 0.05, 1.0)));
      _tmpPos.copy(breachFrame.pos)
        .addScaledVector(breachRightHoriz, sideDist)
        .addScaledVector(breachFwdHoriz, fwdDist);
      _tmpPos.y = camY;

      // Keep emerging train nose locked center-frame from breach impact through viaduct launch
      const trackTrain = smooth(seg(tc, 37.20, 38.45));
      _tmpV1.copy(breachFrame.pos).addScaledVector(_worldUp, 6.0);
      _tmpV2.copy(f.pos).addScaledVector(f.tangent, lerp(4.0, 10.0, u)).addScaledVector(_worldUp, 3.5);
      _tmpLook.lerpVectors(_tmpV1, _tmpV2, trackTrain);

      fov = lerp(46, 51, smooth(u));
      roll = lerp(-0.03, 0.015, eu);
      // Single visceral breach shockwave jolt peaking at t = 37.50 s (decays cleanly by 38.2 s)
      const dtB = tc - 37.50;
      const shock = dtB >= -0.06 && dtB < 0.85
        ? Math.exp(-Math.max(0, dtB) * 5.2) * (dtB < 0 ? smooth(seg(dtB, -0.06, 0.0)) : 1.0)
        : 0;
      breachPulse = dtB >= -0.10 && dtB < 0.45
        ? Math.exp(-Math.pow((tc - 37.50) / 0.13, 2))
        : 0;
      shakePos = 0.04 + shock * 0.34;
      shakeLook = 0.08 + shock * 0.65;
      streakMul = 0.0;

    } else {
      // ── SHOT 12 (39.80 – 45.00 s): Golden-Hour Helicopter Pull-Back & ABYSSAL EXPRESS Title ──
      shotId = 'harbor_title';
      const u = seg(tc, 39.80, 45.00);
      const eu = easeInOutQuad(u);
      // Grand wide helicopter pull-back on the port harbor side (~190..235 m clear of stay cables)
      // framing the gleaming bullet train & cable-stayed harp towers cleanly in the lower 65%,
      // leaving the ENTIRE upper third open golden-violet sky for the ABYSSAL EXPRESS title!
      const fwdM = lerp(64.0, 46.0, eu);
      const rightM = lerp(-160.0, -225.0, smooth(u));
      const upM = lerp(28.0, 38.0, smoother(u));
      frameOffset(track, s, fwdM, rightM, upM, _tmpPos);
      const minY = Math.max(48.0, f.pos.y + 24.0);
      if (_tmpPos.y < minY) _tmpPos.y = minY;

      frameOffset(track, s, lerp(-6.0, -14.0, eu), lerp(0.0, 6.0, u), lerp(40.0, 56.0, eu), _tmpLook);

      fov = lerp(52, 55, smooth(u));
      roll = lerp(-0.02, 0.0, smoother(seg(u, 0.0, 0.55)));
      shakePos = 0.02;
      shakeLook = 0.04;
      streakMul = 0.0;
    }

    // Build orthonormal camera basis for clean shake + Dutch roll
    _tmpFwd.subVectors(_tmpLook, _tmpPos).normalize();
    _tmpRight.crossVectors(_tmpFwd, _tmpUp);
    if (_tmpRight.lengthSq() < 1e-6) _tmpRight.set(1, 0, 0);
    else _tmpRight.normalize();
    const orthoUp = _tmpV0.crossVectors(_tmpRight, _tmpFwd).normalize();

    applyKineticShake(tc, shakePos, shakeLook, isInterior ? 1.0 : 1.15, _tmpPos, _tmpLook, _tmpRight, orthoUp);

    // Apply rolled up-vector
    _tmpRollQ.setFromAxisAngle(_tmpFwd, roll);
    orthoUp.applyQuaternion(_tmpRollQ).normalize();

    return {
      shotId,
      isInterior,
      position: _tmpPos,
      target: _tmpLook,
      up: orthoUp,
      fov,
      near,
      roll,
      streakMul,
      whipAmount,
      breachPulse,
      lookUpBias,
      s,
      trainFrame: f
    };
  }

  return { evaluate };
}
