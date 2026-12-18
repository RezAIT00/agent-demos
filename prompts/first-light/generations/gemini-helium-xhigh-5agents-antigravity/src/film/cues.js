// src/film/cues.js
// Single source of truth for timing, deterministic PRNG, kinematics, and sound sync cues.
// Pure functions of t — zero mutable frame state.

export const DURATION = 40.0;

// Master sunrise vector (unit vector pointing FROM origin TOWARD the sun).
// Positioned low behind the planet's limb on the +X / -Y / -Z diagonal so the ship
// receives heroic grazing golden rim light and launches straight across the sunrise.
// Tuned further once Shipyard & Planet publishes exact planet position/radius.
export const DEFAULT_SUN_DIR = { x: 0.72, y: -0.14, z: -0.68 };

// Shot boundaries (seconds)
export const SHOTS = [
  { id: 'macro',    start: 0.0,  end: 5.0  }, // 0-5: macro weld torch on seam -> exponential pull-back
  { id: 'reveal1',  start: 5.0,  end: 9.2  }, // 5-9.2: low under-bow reveal across planetary sunrise limb
  { id: 'reveal2',  start: 9.2,  end: 13.0 }, // 9.2-13: high gantry shoulder sweeping yard tableau
  { id: 'assembly', start: 13.0, end: 17.6 }, // 13-17.6: parallel midship plate-lock tracking shot
  { id: 'gantry',   start: 17.6, end: 23.0 }, // 17.6-23: sweeping flight through interior gantry arches
  { id: 'power',    start: 23.0, end: 26.6 }, // 23-26.6: bow-to-stern power ripple sprint along spine
  { id: 'clamps',   start: 26.6, end: 30.0 }, // 26.6-30: stern engine spool + clamp release tension hold
  { id: 'ignition', start: 30.0, end: 32.8 }, // 30-32.8: gantry-mounted ignition roar & yard shudder
  { id: 'passby',   start: 32.8, end: 35.0 }, // 32.8-35: forward rim thunderous pass-by exit
  { id: 'wide',     start: 35.0, end: 40.0 }, // 35-40: wide departure across sunrise + FIRST LIGHT title
];

// Lock events during assembly beat (13-23 s) — tucked flush onto the real Starship hull flank (beam +-44m)
export const LOCK_EVENTS = [
  { t: 13.85, strength: 0.62, side:  1, xFrac:  0.42, yOff:   4, zOff:  42 },
  { t: 15.10, strength: 0.72, side:  1, xFrac:  0.14, yOff:   6, zOff:  43 },
  { t: 16.45, strength: 0.80, side: -1, xFrac: -0.18, yOff:   5, zOff:  42 },
  { t: 17.90, strength: 0.68, side:  1, xFrac:  0.28, yOff:  -6, zOff:  42 },
  { t: 19.35, strength: 0.78, side: -1, xFrac: -0.06, yOff:   8, zOff:  42 },
  { t: 20.80, strength: 0.84, side:  1, xFrac:  0.52, yOff:   4, zOff:  40 },
  { t: 22.15, strength: 0.95, side:  1, xFrac:  0.00, yOff:  12, zOff:  38 },
];

// Clamp release events (26.4-29.9 s) — snapped to real broadside clamp hardpoints (138, 12, -162)!
export const CLAMP_EVENTS = [
  { t: 26.65, strength: 0.75, xOffset:  138, side:  1 },
  { t: 27.60, strength: 0.82, xOffset:   12, side: -1 },
  { t: 28.55, strength: 0.90, xOffset: -162, side:  1 },
  { t: 29.25, strength: 0.65, xOffset: -162, side: -1 },
];

// Timed cues exported for Sound & Score (src/audio/) — sorted chronologically
export const cues = [
  // Beat 1: Macro welding
  { t: 0.00,  type: 'weld',      strength: 1.00 }, // active torch already roaring on frame 0
  { t: 0.75,  type: 'weld',      strength: 0.85 }, // arc crackle surge
  { t: 1.65,  type: 'weld',      strength: 0.92 }, // final heavy tack before pull-back
  { t: 2.85,  type: 'weld_end',  strength: 0.55 }, // torch tapers off, molten bead cools

  // Beat 2: Reveal
  { t: 5.00,  type: 'reveal',    strength: 0.90 }, // hard cut to low under-bow sunrise limb reveal
  { t: 9.20,  type: 'reveal',    strength: 0.65 }, // high gantry shoulder wide drydock tableau

  // Beat 3: Assembly locks & gantry fly-through
  { t: 13.00, type: 'whoosh',    strength: 0.55 }, // cut into plate-lock tracking run
  { t: 13.85, type: 'lock',      strength: 0.62 },
  { t: 15.10, type: 'lock',      strength: 0.72 },
  { t: 16.45, type: 'lock',      strength: 0.80 },
  { t: 17.60, type: 'whoosh',    strength: 0.75 }, // dive into cavernous gantry arches
  { t: 17.90, type: 'lock',      strength: 0.68 },
  { t: 19.35, type: 'lock',      strength: 0.78 },
  { t: 20.80, type: 'lock',      strength: 0.84 },
  { t: 22.15, type: 'lock',      strength: 0.95 }, // final heavy spine/armor seal lock

  // Beat 4: Power up & clamps
  { t: 23.20, type: 'power',     strength: 0.75 }, // bow wakes up — ripple starts +X -> -X
  { t: 24.40, type: 'power',     strength: 0.82 }, // midship reactor conduits energize
  { t: 25.60, type: 'power',     strength: 0.90 }, // stern power bus locks online
  { t: 26.65, type: 'clamp',     strength: 0.75 }, // forward clamp unlatches + cryo vent
  { t: 27.15, type: 'spool',     strength: 0.70 }, // main engine pre-heat spool begins
  { t: 27.60, type: 'clamp',     strength: 0.82 }, // mid clamp opens
  { t: 28.55, type: 'clamp',     strength: 0.90 }, // aft primary clamp releases
  { t: 29.25, type: 'clamp',     strength: 0.65 }, // umbilical retract + tension vent
  { t: 29.72, type: 'breath',    strength: 0.40 }, // brief taut silence / intake before hammer drop

  // Beat 5: Launch, shudder & pass-by
  { t: 30.00, type: 'ignition',  strength: 1.00 }, // thunderous main engine ignition
  { t: 30.18, type: 'shudder',   strength: 1.00 }, // peak shipyard gantry recoil & shockwave
  { t: 31.10, type: 'shudder',   strength: 0.62 }, // secondary structural groan / blast echo
  { t: 32.80, type: 'passby',    strength: 0.80 }, // cut to forward rim camera
  { t: 33.85, type: 'passby',    strength: 1.00 }, // ship roars past camera lens

  // Beat 6: Wide departure & title
  { t: 35.00, type: 'departure', strength: 0.85 }, // wide sweeping sunrise departure
  { t: 35.65, type: 'title',     strength: 0.70 }, // FIRST LIGHT title emerges
  { t: 39.20, type: 'tail',      strength: 0.40 }, // serene resolve, keep gliding to 40.0
];

// --- Pure math & deterministic PRNG helpers ---

export function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const u = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return u * u * (3 - 2 * u);
}

export function smootherstep(edge0, edge1, x) {
  const u = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

export function easeOutCubic(u) {
  const x = 1 - clamp(u, 0, 1);
  return 1 - x * x * x;
}

export function easeInOutCubic(u) {
  const x = clamp(u, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutExpo(u) {
  const x = clamp(u, 0, 1);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeInCubic(u) {
  const x = clamp(u, 0, 1);
  return x * x * x;
}

// Fast deterministic hash -> [0, 1)
export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function hash2(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1D smooth value noise for deterministic flicker / camera drift
export function noise1(x) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1(i), hash1(i + 1), u);
}

export function fbm1(x, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise1(x * freq + i * 17.31);
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  return sum / norm;
}

// Damped impulse returning [0..1] peaking sharply right after t0
export function dampedImpulse(t, t0, attack = 0.03, decay = 0.28) {
  const dt = t - t0;
  if (dt < 0) return 0;
  const up = smoothstep(0, attack, dt);
  const dn = Math.exp(-dt / decay);
  return up * dn;
}

export function getActiveShot(t) {
  const tc = clamp(t, 0, DURATION);
  for (let i = 0; i < SHOTS.length; i++) {
    const s = SHOTS[i];
    if (tc < s.end || i === SHOTS.length - 1) {
      const u = clamp((tc - s.start) / (s.end - s.start), 0, 1);
      return { shot: s, index: i, u, localT: tc - s.start };
    }
  }
  return { shot: SHOTS[0], index: 0, u: 0, localT: 0 };
}

// --- Beat-driven world progress curves ---

// Assembly: begins slightly before cut so motion is alive entering Beat 3, seals tight by 22.7 s
export function getAssemblyProgress(t) {
  if (t <= 12.2) return 0;
  if (t >= 22.7) return 1;
  // Slightly stepped acceleration curve so major plate waves coincide with LOCK_EVENTS
  const base = smootherstep(12.2, 22.7, t);
  let wave = 0;
  for (const ev of LOCK_EVENTS) {
    wave += 0.012 * Math.sin(clamp((t - (ev.t - 0.8)) / 0.8, 0, 1) * Math.PI);
  }
  return clamp(base + wave * 0.25, 0, 1);
}

// Power ripple: bow (+X) to stern (-X), smooth cascade across 23.1 -> 29.5 s
export function getPowerProgress(t) {
  if (t <= 23.1) return 0;
  if (t >= 29.5) return 1;
  // Fast confident wake-up in 23.1-27.0, finishing engine bus charge by 29.5
  const u = (t - 23.1) / (29.5 - 23.1);
  return clamp(0.18 * smoothstep(0, 0.22, u) + 0.82 * Math.pow(u, 0.92), 0, 1);
}

// Clamps: release smoothly starting at 26.4 s, fully clear by 29.85 s
export function getClampProgress(t) {
  if (t <= 26.4) return 0;
  if (t >= 29.85) return 1;
  return smootherstep(26.4, 29.85, t);
}

// Weld torch intensity (0..1+) — hot and active immediately at t=0, tapers off 2.65..3.55
export function getWeldIntensity(t) {
  if (t > 4.2) return 0;
  const fadeOut = 1.0 - smoothstep(2.65, 3.55, t);
  if (fadeOut <= 0.001) return 0;
  // Deterministic crackly electric-arc modulation (high frequency local only, never full-screen)
  const flicker =
    0.76 +
    0.24 * Math.sin(t * 47.0 + fbm1(t * 14.0, 2) * 5.0) * 0.5 +
    0.30 * (fbm1(t * 28.0 + 3.7, 3) - 0.35);
  const pulse =
    1.0 +
    0.32 * dampedImpulse(t, 0.75, 0.04, 0.22) +
    0.38 * dampedImpulse(t, 1.65, 0.04, 0.25);
  return Math.max(0, fadeOut * clamp(flicker, 0.45, 1.25) * pulse);
}

// Main engine thrust (0..1+): pre-heat spool 27.1-29.95, brief held breath 29.75-29.98,
// thunderous ignition spike at 30.00 settling into full sustained burn 30.4-40.0
export function getEngineThrust(t) {
  if (t < 27.0) return 0;
  if (t < 30.0) {
    const spool = smootherstep(27.0, 29.72, t);
    const breathDip = 1.0 - 0.22 * smoothstep(29.70, 29.94, t);
    return 0.22 * spool * breathDip;
  }
  const ignite = smoothstep(29.98, 30.09, t);
  const peak = 0.48 * dampedImpulse(t, 30.00, 0.04, 0.55);
  return clamp(ignite * (1.0 + peak), 0, 1.55);
}

// Ship world-space +X displacement (meters) during launch.
// Monumental real-mass inertia: locked until 30.0, heavy initial breakaway 30.0-31.0,
// surging smoothly out of the cradle by ~34.5 s, soaring across sunrise in 35-40 s.
export function getShipOffsetX(t) {
  if (t <= 30.0) return 0;
  const dt = t - 30.0;
  // Integrate smooth acceleration: sluggish titanic groan early, powerful rising thrust later.
  // At dt=1: ~5 m; dt=2: ~30 m; dt=3: ~92 m; dt=4: ~205 m; dt=5: ~375 m; dt=10: ~1680 m
  const early = 2.6 * Math.pow(dt, 3.0) * smoothstep(0.0, 1.2, dt) * (1.0 - 0.65 * smoothstep(2.0, 5.5, dt));
  const cruise = 18.5 * Math.pow(Math.max(0, dt - 0.35), 2.15) * smoothstep(0.2, 1.8, dt);
  // Subtle ignition recoil snap forward of 0.6 m in first 0.5 s against gantry mass
  const heave = 0.85 * smoothstep(0.02, 0.55, dt) * Math.sin(clamp(dt / 0.55, 0, 1) * Math.PI * 0.5);
  return heave + Math.min(early, 110) * 0.35 + cruise;
}

// Instantaneous ship speed estimate (m/s) for plume stretch / exhaust trail
export function getShipSpeed(t) {
  if (t <= 30.0) return 0;
  const eps = 0.02;
  return (getShipOffsetX(t + eps) - getShipOffsetX(Math.max(0, t - eps))) / (2 * eps);
}

// Yard structural shudder intensity (0..1) from ignition shock and exhaust blast
export function getYardShudder(t) {
  if (t < 27.6) return 0;
  if (t < 30.0) {
    // Rising pre-ignition sub-bass rumble transmitted through cradle clamps
    return 0.14 * Math.pow(smoothstep(27.6, 29.85, t), 1.8) * (1.0 - 0.35 * smoothstep(29.75, 29.96, t));
  }
  const dt = t - 30.0;
  // Massive hammer kick at 30.0-30.25, rolling resonant vibration decaying cleanly by ~34.5
  const kick = dampedImpulse(t, 30.00, 0.03, 0.55);
  const echo = 0.55 * dampedImpulse(t, 30.95, 0.08, 0.85);
  const exhaustWash = 0.38 * smoothstep(0.1, 0.6, dt) * Math.exp(-Math.max(0, dt - 0.6) / 2.2);
  return clamp(kick * 0.95 + echo + exhaustWash, 0, 1.1);
}

// Title card opacity (FIRST LIGHT during 35.6 - 39.65 s, ends gently on open sunlit frame)
export function getTitleAlpha(t) {
  if (t < 35.5 || t > 39.75) return 0;
  const fadeIn = smoothstep(35.55, 36.45, t);
  const fadeOut = 1.0 - smoothstep(38.95, 39.70, t);
  return fadeIn * fadeOut;
}

// Full-screen flash budget: strictly <= 1 gentle ignition pulse at t=30.00 (well under 3/sec max!)
export function getIgnitionFlash(t) {
  if (t < 29.98 || t > 31.0) return 0;
  return dampedImpulse(t, 30.00, 0.035, 0.20);
}
