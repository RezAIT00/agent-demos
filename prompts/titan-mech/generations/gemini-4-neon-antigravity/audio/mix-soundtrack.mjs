import { execFileSync, spawnSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STEMS_DIR = path.join(__dirname, 'stems');
const PREMIX_WAV = path.join(__dirname, 'titan-mech-premix.wav');
const FINAL_WAV = path.join(__dirname, 'titan-mech-mix.wav');
const CUE_SHEET_MD = path.join(__dirname, 'cue-sheet.md');
const DURATION = 15.0;

// Helper to compute stereo pan gains from pan in [-1, 1] (constant-power law)
function panFilter(pan = 0, isStereo = false) {
  if (isStereo) return 'aformat=channel_layouts=stereo';
  const theta = (pan + 1) * Math.PI * 0.25;
  const gL = Math.cos(theta).toFixed(4);
  const gR = Math.sin(theta).toFixed(4);
  return `pan=stereo|c0=${gL}*c0|c1=${gR}*c0`;
}

// Complete timeline of cues — every single cue uses exclusively a Lumina SFX rendered WAV stem.
// Fields:
//   stem: stem id in audio/stems/<stem>.wav
//   visT: on-screen visual event time (seconds)
//   t:    acoustic arrival time on timeline (seconds; >= visT when speed-of-sound delayed)
//   dur:  optional max active duration before trim/fadeout (seconds)
//   db:   relative mix gain (dB)
//   pan:  stereo position [-1..+1] (0 = center)
//   fi:   fade-in seconds
//   fo:   fade-out seconds
//   lp:   optional lowpass Hz
//   hp:   optional highpass Hz
//   loop: boolean (loop bed seamlessly to fill dur)
//   event: human-readable on-screen action for cue-sheet.md
const CUES = [
  // =========================================================================
  // CONTINUOUS SCENE-DRIVEN AMBIENCE BEDS
  // =========================================================================
  {
    stem: 'bed-hangar-wind', visT: 0.000, t: 0.000, dur: 6.200, db: -11, pan: 0, fi: 0.05, fo: 1.20, lp: 4500, loop: true,
    event: 'Act 1–2 Dry dock cavernous wind & hangar room tone (fades out as mech exits doors)'
  },
  {
    stem: 'bed-dock-hydraulic', visT: 0.000, t: 0.000, dur: 5.400, db: -14, pan: -0.15, fi: 0.10, fo: 0.90, lp: 3200, loop: true,
    event: 'Act 1 Overhead gantry crane & assembly-bay hydraulic hold tension'
  },
  {
    stem: 'bed-canyon-wind', visT: 4.700, t: 4.700, dur: 6.380, db: -9, pan: 0, fi: 0.85, fo: 0.12, hp: 60, loop: true,
    event: 'Act 2–3 Volcanic plain exterior wind rushing in through parting blast doors'
  },
  {
    stem: 'bed-canyon-wind', visT: 11.000, t: 10.980, dur: 2.040, db: -24, pan: 0, fi: 0.08, fo: 0.08, lp: 280, loop: true,
    event: 'Act 4 Exterior volcanic wind heavily muffled through armored cockpit glass'
  },
  {
    stem: 'bed-cockpit-reactor', visT: 11.000, t: 10.970, dur: 2.060, db: -9, pan: 0, fi: 0.06, fo: 0.06, lp: 950, loop: true,
    event: 'Act 4 Pressurized cockpit interior: deep reactor core hum'
  },
  {
    stem: 'bed-cockpit-turbine', visT: 11.000, t: 10.970, dur: 2.060, db: -15, pan: 0.12, fi: 0.06, fo: 0.06, lp: 1500, loop: true,
    event: 'Act 4 Cockpit interior: avionics ventilation & distant dorsal turbine drone'
  },
  {
    stem: 'bed-canyon-wind', visT: 13.000, t: 12.970, dur: 2.030, db: -8, pan: 0, fi: 0.08, fo: 0.06, hp: 60, loop: true,
    event: 'Act 5 Exterior volcanic ridge wind across open basalt basin'
  },

  // =========================================================================
  // ACT 1: DRY DOCK ASSEMBLY (0.000s - 5.000s)
  // =========================================================================
  {
    stem: 'crane-lower-foot', visT: 0.000, t: 0.000, dur: 0.560, db: -3, pan: -0.22, fi: 0.03, fo: 0.14,
    event: 'Gantry crane lowers 4-toed left foot onto wet steel assembly pad'
  },
  {
    stem: 'slam-foot-deck', visT: 0.417, t: 0.417, dur: 1.35, db: +2, pan: -0.22, fi: 0.0, fo: 0.20,
    event: 'Left foot slams onto dry-dock steel deck (asm_foot_slam)'
  },
  {
    stem: 'sub-dock-impact', visT: 0.417, t: 0.417, dur: 1.50, db: -3, pan: 0, fi: 0.0, fo: 0.35, lp: 500,
    event: 'Sub-bass deck shockwave reverberating through dry-dock concrete'
  },
  {
    stem: 'sparks-grating', visT: 0.420, t: 0.430, dur: 0.95, db: -6, pan: -0.28, fi: 0.0, fo: 0.25,
    event: 'Steel contact spark shower spraying across wet dock grating'
  },
  {
    stem: 'clamp-latch-heavy', visT: 0.420, t: 0.455, dur: 0.90, db: -3, pan: -0.18, fi: 0.0, fo: 0.15,
    event: 'Ankle deck-lock clamps snap shut over left foot'
  },
  {
    stem: 'steam-dock-burst', visT: 0.420, t: 0.470, dur: 1.05, db: -6, pan: -0.15, fi: 0.01, fo: 0.30,
    event: 'Pneumatic brake & steam purge around newly seated left foot'
  },
  {
    stem: 'hyd-legs-rise', visT: 0.620, t: 0.620, dur: 1.05, db: -4, pan: 0, fi: 0.06, fo: 0.22,
    event: 'Hydraulic leg pistons pressurize and lift lower-leg frames into alignment'
  },
  {
    stem: 'bolt-clamp-lock', visT: 0.850, t: 0.850, dur: 0.70, db: -1, pan: -0.32, fi: 0.0, fo: 0.15,
    event: 'Lower leg armor collar bolts drive home (asm_leg_clamps)'
  },
  {
    stem: 'impact-wrench-bolt', visT: 0.850, t: 0.880, dur: 0.55, db: -2, pan: -0.25, fi: 0.0, fo: 0.10,
    event: 'Pneumatic torque-ratchet double-click securing left shin armor'
  },
  {
    stem: 'bolt-clamp-lock', visT: 1.150, t: 1.150, dur: 0.70, db: -1, pan: +0.32, fi: 0.0, fo: 0.15,
    event: 'Upper thigh armor clamps lock onto right leg frame'
  },
  {
    stem: 'clamp-latch-heavy', visT: 1.150, t: 1.180, dur: 0.75, db: -4, pan: +0.28, fi: 0.0, fo: 0.15,
    event: 'Secondary knee armor latch snaps closed'
  },
  {
    stem: 'slam-foot-deck', visT: 1.450, t: 1.450, dur: 1.20, db: +1, pan: 0, fi: 0.0, fo: 0.25,
    event: 'Pelvis block drops onto hip trunnions (asm_pelvis_lock)'
  },
  {
    stem: 'sub-dock-impact', visT: 1.450, t: 1.450, dur: 1.25, db: -4, pan: 0, fi: 0.0, fo: 0.30, lp: 450,
    event: 'Deep structural thud as pelvis seats on twin leg frames'
  },
  {
    stem: 'pump-whine-connect', visT: 1.450, t: 1.500, dur: 0.95, db: -2, pan: 0, fi: 0.02, fo: 0.20,
    event: 'Hip hydraulic manifold couples and pressurizes'
  },
  {
    stem: 'steam-vent-hiss', visT: 1.450, t: 1.520, dur: 0.85, db: -5, pan: +0.18, fi: 0.01, fo: 0.25,
    event: 'Pressurized steam hiss venting from waist ring'
  },
  {
    stem: 'sub-dock-impact', visT: 2.250, t: 2.250, dur: 1.50, db: +0, pan: 0, fi: 0.0, fo: 0.40,
    event: 'Torso hull slams onto waist slewing ring (asm_torso_lock)'
  },
  {
    stem: 'slam-foot-deck', visT: 2.250, t: 2.250, dur: 1.20, db: +2, pan: 0, fi: 0.0, fo: 0.25,
    event: 'Massive steel-on-steel waist ring impact'
  },
  {
    stem: 'weld-arc-snap', visT: 2.250, t: 2.265, dur: 0.65, db: -5, pan: -0.35, fi: 0.0, fo: 0.15,
    event: 'Perimeter welder arc ignition around waist clamps'
  },
  {
    stem: 'weld-arc-cascade', visT: 2.250, t: 2.280, dur: 0.85, db: -7, pan: +0.30, fi: 0.02, fo: 0.25,
    event: 'Sustained welding spark shower cascading down torso glacis'
  },
  {
    stem: 'steam-dock-burst', visT: 2.250, t: 2.310, dur: 1.05, db: -6, pan: 0, fi: 0.02, fo: 0.30,
    event: 'Dorsal manifold steam blast on torso seating'
  },
  {
    stem: 'bolt-clamp-lock', visT: 2.380, t: 2.380, dur: 0.65, db: -1, pan: -0.32, fi: 0.0, fo: 0.15,
    event: 'Waist slewing-ring clamp cascade (left bank locking)'
  },
  {
    stem: 'impact-wrench-bolt', visT: 2.520, t: 2.520, dur: 0.55, db: -1, pan: +0.32, fi: 0.0, fo: 0.10,
    event: 'Waist slewing-ring clamp cascade (right bank torque-lock)'
  },
  {
    stem: 'servo-arm-move', visT: 2.680, t: 2.680, dur: 0.65, db: -3, pan: -0.45, fi: 0.04, fo: 0.15,
    event: 'Motorized left assembly rail swings 3-claw left arm into shoulder mount'
  },
  {
    stem: 'slam-arm-l', visT: 2.950, t: 2.950, dur: 1.10, db: +1, pan: -0.48, fi: 0.0, fo: 0.25,
    event: 'Left arm locks into shoulder trunnion (asm_arm_L_lock)'
  },
  {
    stem: 'sparks-grating', visT: 2.950, t: 2.965, dur: 0.70, db: -8, pan: -0.45, fi: 0.0, fo: 0.20,
    event: 'Shoulder lock spark burst (left arm)'
  },
  {
    stem: 'impact-wrench-bolt', visT: 2.950, t: 2.990, dur: 0.52, db: -3, pan: -0.45, fi: 0.0, fo: 0.10,
    event: 'Left shoulder locking pin ratchet confirmation'
  },
  {
    stem: 'servo-arm-move', visT: 3.000, t: 3.000, dur: 0.65, db: -3, pan: +0.45, fi: 0.04, fo: 0.15,
    event: 'Motorized right assembly rail drives right arm into shoulder socket'
  },
  {
    stem: 'slam-arm-r', visT: 3.250, t: 3.250, dur: 1.10, db: +1, pan: +0.48, fi: 0.0, fo: 0.25,
    event: 'Right arm locks into shoulder trunnion (asm_arm_R_lock)'
  },
  {
    stem: 'weld-arc-snap', visT: 3.250, t: 3.265, dur: 0.55, db: -6, pan: +0.45, fi: 0.0, fo: 0.15,
    event: 'Right shoulder arc-weld tack & spark flash'
  },
  {
    stem: 'bolt-clamp-lock', visT: 3.250, t: 3.290, dur: 0.65, db: -2, pan: +0.45, fi: 0.0, fo: 0.15,
    event: 'Right shoulder collar locking bolt engagement'
  },
  {
    stem: 'pump-whine-connect', visT: 3.680, t: 3.680, dur: 0.65, db: -4, pan: 0, fi: 0.04, fo: 0.15,
    event: 'Overhead gantry lowers armored cockpit head module toward neck collar'
  },
  {
    stem: 'clamp-latch-heavy', visT: 3.950, t: 3.950, dur: 0.90, db: +0, pan: 0, fi: 0.0, fo: 0.20,
    event: 'Sensor head & cockpit module seats into neck collar (asm_head_lock)'
  },
  {
    stem: 'bolt-clamp-lock', visT: 3.950, t: 3.980, dur: 0.65, db: -1, pan: 0, fi: 0.0, fo: 0.15,
    event: 'Neck gimbal security bolts engage'
  },
  {
    stem: 'steam-vent-hiss', visT: 3.950, t: 4.010, dur: 0.80, db: -5, pan: 0, fi: 0.01, fo: 0.25,
    event: 'Collar seal pressure equalization hiss'
  },
  {
    stem: 'visor-turbine-up', visT: 4.350, t: 4.350, dur: 1.90, db: -2, pan: 0, fi: 0.04, fo: 0.45,
    event: 'Visor ignites cyan & dorsal fusion-turbine spools up to idle power (visor_ignite)'
  },
  {
    stem: 'weld-arc-snap', visT: 4.350, t: 4.352, dur: 0.30, db: -8, pan: 0, fi: 0.0, fo: 0.10,
    event: 'High-voltage relay snap as cockpit optics power on'
  },
  {
    stem: 'clamp-latch-heavy', visT: 4.550, t: 4.550, dur: 0.55, db: -4, pan: -0.35, fi: 0.0, fo: 0.12,
    event: 'Left chest floodlight pod contactor snaps on (floodlights_doors_open)'
  },
  {
    stem: 'clamp-latch-heavy', visT: 4.680, t: 4.680, dur: 0.55, db: -4, pan: +0.35, fi: 0.0, fo: 0.12,
    event: 'Right chest floodlight pod contactor snaps on'
  },
  {
    stem: 'blast-doors-open', visT: 4.550, t: 4.560, dur: 2.02, db: +2, pan: 0, fi: 0.06, fo: 0.40,
    event: 'Colossal dry-dock steel blast doors groan & slide apart into concrete pockets'
  },

  // =========================================================================
  // ACT 2: FIRST STEPS & GROUND-LEVEL MONEY SHOT (5.000s - 8.500s)
  // =========================================================================
  {
    stem: 'hyd-leg-swing-close', visT: 5.380, t: 5.380, dur: 0.72, db: -5, pan: +0.20, fi: 0.06, fo: 0.18,
    event: 'Right leg hydraulic stride lifting across dry-dock threshold'
  },
  {
    stem: 'step-dock-exit', visT: 5.800, t: 5.905, dur: 1.30, db: +1, pan: +0.22, fi: 0.0, fo: 0.30,
    event: 'First stride foot_R plants at dock exit (~36m -> +105ms acoustic arrival)'
  },
  {
    stem: 'sub-dock-impact', visT: 5.800, t: 5.905, dur: 1.20, db: -5, pan: +0.10, fi: 0.0, fo: 0.35, lp: 420,
    event: 'Dock-threshold low-frequency concrete resonance on foot_R strike'
  },
  {
    stem: 'chain-rattle-close', visT: 5.800, t: 5.930, dur: 0.85, db: -9, pan: +0.25, fi: 0.0, fo: 0.25,
    event: 'Braided leg hoses & armor rattle plates clanking on first exit step'
  },
  {
    stem: 'hyd-leg-swing-close', visT: 6.200, t: 6.200, dur: 0.75, db: -2, pan: -0.25, fi: 0.05, fo: 0.18,
    event: 'Colossal left leg swings downward right above ground-level camera'
  },
  {
    stem: 'chain-drag-close', visT: 6.250, t: 6.250, dur: 0.70, db: -10, pan: -0.30, fi: 0.05, fo: 0.20,
    event: 'Heavy hydraulic hoses & anchor chains shifting under left leg weight'
  },
  // --- MONEY SHOT FOOTFALL #1 (foot_L at t=6.758s, ~12m from lens -> arrival 6.793s) ---
  {
    stem: 'step-close-boom', visT: 6.758, t: 6.793, dur: 1.75, db: +3.5, pan: -0.10, fi: 0.0, fo: 0.55,
    event: 'MONEY SHOT foot_L slams basalt ~12m from lens (+35ms arrival): seismic pressure front'
  },
  {
    stem: 'step-close-rock', visT: 6.758, t: 6.793, dur: 1.50, db: +2.0, pan: -0.22, fi: 0.0, fo: 0.45,
    event: 'Volcanic basalt slab fracturing into 4-toe crater beneath foot_L'
  },
  {
    stem: 'chain-rattle-close', visT: 6.758, t: 6.815, dur: 1.00, db: -7, pan: -0.25, fi: 0.0, fo: 0.30,
    event: 'Leg armor rattle plates & hydraulic hoses snapping under 2,000-ton shock'
  },
  {
    stem: 'shockwave-gust', visT: 6.758, t: 6.795, dur: 1.20, db: -4, pan: 0, fi: 0.02, fo: 0.40,
    event: 'Radial dust & gravel shockwave gust sweeping straight past camera lens'
  },
  {
    stem: 'debris-rain-close', visT: 6.758, t: 6.830, dur: 1.65, db: -2, pan: -0.10, fi: 0.02, fo: 0.50,
    event: 'Ejected basalt boulders & gravel raining onto volcanic plain around lens'
  },
  {
    stem: 'dirt-fall-close', visT: 6.758, t: 6.920, dur: 1.35, db: -4, pan: +0.18, fi: 0.04, fo: 0.45,
    event: 'Pulverized volcanic ash & rock grit settling after foot_L blast'
  },
  // --- MONEY SHOT FOOTFALL #2 (foot_R at t=7.858s, ~11m from lens -> arrival 7.890s) ---
  {
    stem: 'hyd-leg-swing-close', visT: 7.340, t: 7.340, dur: 0.72, db: -3, pan: +0.25, fi: 0.05, fo: 0.18,
    event: 'Right leg massive pistons cycling forward for second exterior stride'
  },
  {
    stem: 'chain-drag-close', visT: 7.400, t: 7.400, dur: 0.65, db: -11, pan: +0.30, fi: 0.05, fo: 0.18,
    event: 'Right leg braided cable & armor tension drag'
  },
  {
    stem: 'step-close-boom', visT: 7.858, t: 7.890, dur: 1.70, db: +3.0, pan: +0.12, fi: 0.0, fo: 0.55,
    event: 'Second close foot_R slam ~11m from lens (+32ms arrival): seismic pressure front'
  },
  {
    stem: 'step-close-rock', visT: 7.858, t: 7.890, dur: 1.45, db: +1.5, pan: +0.24, fi: 0.0, fo: 0.45,
    event: 'Volcanic crust shattering under foot_R claw pads'
  },
  {
    stem: 'chain-rattle-close', visT: 7.858, t: 7.915, dur: 0.95, db: -8, pan: +0.28, fi: 0.0, fo: 0.30,
    event: 'Heavy steel leg linkage clatter on right foot shock absorption'
  },
  {
    stem: 'debris-rain-close', visT: 7.858, t: 7.930, dur: 1.50, db: -3, pan: +0.12, fi: 0.02, fo: 0.45,
    event: 'Ballistic rock chunks cascading down behind camera'
  },
  {
    stem: 'dirt-fall-close', visT: 7.858, t: 8.010, dur: 1.25, db: -5, pan: -0.15, fi: 0.04, fo: 0.40,
    event: 'Secondary ash & scree scatter following foot_R impact'
  },

  // =========================================================================
  // ACT 3: SIDE TRACKING FULL-HEIGHT STRIDE (8.500s - 11.000s, ~66m -> +192ms delay)
  // =========================================================================
  {
    stem: 'hyd-leg-swing-close', visT: 8.560, t: 8.750, dur: 0.65, db: -7, pan: -0.15, fi: 0.05, fo: 0.18, lp: 2200,
    event: 'Distant left leg hydraulic stroke across side-tracking frame (~66m)'
  },
  {
    stem: 'step-mid-rock-1', visT: 8.958, t: 9.150, dur: 1.50, db: +8.5, pan: -0.15, fi: 0.0, fo: 0.45,
    event: 'Mid-distance foot_L stride (~66m -> +192ms speed-of-sound arrival) with canyon echo'
  },
  {
    stem: 'chain-rattle-mid', visT: 8.958, t: 9.170, dur: 1.00, db: -7, pan: -0.18, fi: 0.0, fo: 0.30,
    event: 'Canyon-reverbed leg armor & hose clank on foot_L stride'
  },
  {
    stem: 'debris-rain-mid', visT: 8.958, t: 9.210, dur: 1.25, db: +1.0, pan: -0.12, fi: 0.02, fo: 0.40,
    event: 'Distant volcanic rubble cascading down crag after foot_L impact'
  },
  {
    stem: 'hyd-leg-swing-close', visT: 9.650, t: 9.840, dur: 0.65, db: -7, pan: +0.15, fi: 0.05, fo: 0.18, lp: 2200,
    event: 'Right leg climbing onto 18-degree sloped basalt ridge shelf'
  },
  {
    stem: 'rock-crunch-slope', visT: 10.058, t: 10.220, dur: 1.05, db: +0.5, pan: +0.20, fi: 0.0, fo: 0.35,
    event: 'Sloped volcanic shelf crushing beneath articulating 4-toe right foot (+162..192ms)'
  },
  {
    stem: 'step-mid-rock-2', visT: 10.058, t: 10.250, dur: 1.30, db: +9.0, pan: +0.15, fi: 0.0, fo: 0.45,
    event: 'Mid-distance foot_R plant on sloped rock (~66m -> +192ms arrival) with canyon slap'
  },
  {
    stem: 'debris-rain-mid', visT: 10.058, t: 10.300, dur: 0.90, db: +0.0, pan: +0.18, fi: 0.02, fo: 0.28,
    event: 'Sloped ridge boulders tumbling down basalt scree (cuts cleanly into Act 4 cockpit)'
  },

  // =========================================================================
  // ACT 4: COCKPIT INTERIOR (11.000s - 13.000s — muffled hull, ticks, non-vocal chimes)
  // =========================================================================
  {
    stem: 'cockpit-tick-1', visT: 11.060, t: 11.060, dur: 0.049, db: +4.0, pan: -0.30, fi: 0.0, fo: 0.01,
    event: 'Cockpit lidar terrain scanner stepping tick'
  },
  {
    stem: 'hull-footstep-1', visT: 11.158, t: 11.165, dur: 0.78, db: +9.5, pan: 0, fi: 0.0, fo: 0.20, lp: 420,
    event: 'Muffled structural foot_L thump conducted up 50m chassis into cockpit seat'
  },
  {
    stem: 'cockpit-warn-1', visT: 11.158, t: 11.210, dur: 0.42, db: +8.5, pan: -0.25, fi: 0.0, fo: 0.12,
    event: 'Non-vocal cockpit SHOCK LOAD annunciator pulse'
  },
  {
    stem: 'cockpit-tick-2', visT: 11.580, t: 11.580, dur: 0.072, db: +5.0, pan: +0.25, fi: 0.0, fo: 0.01,
    event: 'Gyro balance horizon & foot-load telemetry relay click'
  },
  {
    stem: 'cockpit-tick-1', visT: 12.020, t: 12.020, dur: 0.049, db: +4.0, pan: -0.20, fi: 0.0, fo: 0.01,
    event: 'Cockpit reactor thermal gauge index click'
  },
  {
    stem: 'hull-footstep-2', visT: 12.258, t: 12.265, dur: 0.78, db: +9.5, pan: 0, fi: 0.0, fo: 0.20, lp: 420,
    event: 'Muffled structural foot_R impact felt inside armored cockpit'
  },
  {
    stem: 'cockpit-warn-2', visT: 12.258, t: 12.310, dur: 0.50, db: +7.5, pan: +0.28, fi: 0.0, fo: 0.15,
    event: 'Non-vocal cockpit HYD PEAK / TERR SLOPE panel chime'
  },
  {
    stem: 'cockpit-tick-2', visT: 12.760, t: 12.760, dur: 0.072, db: +4.5, pan: +0.18, fi: 0.0, fo: 0.01,
    event: 'Pre-ridge vent-purge valve arming relay click'
  },

  // =========================================================================
  // ACT 5: WIDE RIDGE HERO SILHOUETTE (13.000s - 15.000s, ~82m -> +240ms delay!)
  // =========================================================================
  {
    stem: 'ridge-steam-valve', visT: 13.350, t: 13.590, dur: 1.41, db: -1.5, pan: 0, fi: 0.01, fo: 0.30,
    event: 'Dorsal steam purge valves snap open atop ridge (~82m -> +240ms acoustic arrival)'
  },
  {
    stem: 'distant-sub-rumble', visT: 13.358, t: 13.600, dur: 1.40, db: +2.5, pan: 0, fi: 0.01, fo: 0.25,
    event: 'Final stopping foot_L atop volcanic ridge (~82m -> +242ms delayed sub-bass shockwave!)'
  },
  {
    stem: 'ridge-steam-geyser', visT: 13.350, t: 13.600, dur: 1.40, db: -2.0, pan: 0, fi: 0.08, fo: 0.18,
    event: 'Twin roaring dorsal steam exhaust plumes backlit by low volcanic sun (+250ms arrival)'
  },
  {
    stem: 'distant-tail-roll', visT: 13.358, t: 13.680, dur: 1.32, db: +0.5, pan: 0, fi: 0.05, fo: 0.16, stereo: true,
    event: 'Wide stereo canyon rumble tail rolling across volcanic basin to final frame'
  }
];

function buildFilterGraph() {
  const inputs = [];
  const chains = [];
  const mixLabels = [];

  CUES.forEach((c, idx) => {
    const wavPath = path.join(STEMS_DIR, `${c.stem}.wav`);
    if (!fs.existsSync(wavPath)) throw new Error(`Missing Lumina stem: ${wavPath}`);
    inputs.push('-i', wavPath);

    const parts = [];
    // Ensure 48kHz stereo with controlled spatial pan
    parts.push('aresample=48000');
    parts.push(panFilter(c.pan || 0, !!c.stereo));

    // Loop beds cleanly if needed
    if (c.loop) {
      parts.push('aloop=loop=-1:size=2000000');
    }

    // Acoustic distance / interior EQ filtering
    if (c.hp) parts.push(`highpass=f=${c.hp}`);
    if (c.lp) parts.push(`lowpass=f=${c.lp}`);

    // Trim cleanly so stems never bleed past their intended window or 15.000s
    const maxAllowed = Math.max(0.02, DURATION - c.t);
    const activeDur = c.dur ? Math.min(c.dur, maxAllowed) : maxAllowed;
    parts.push(`atrim=0:${activeDur.toFixed(4)}`);
    parts.push('asetpts=PTS-STARTPTS');

    // Smooth fade-in and fade-out
    if (c.fi && c.fi > 0) {
      parts.push(`afade=t=in:st=0:d=${Math.min(c.fi, activeDur * 0.4).toFixed(4)}`);
    }
    if (c.fo && c.fo > 0) {
      const foD = Math.min(c.fo, activeDur * 0.5);
      const foSt = Math.max(0, activeDur - foD);
      parts.push(`afade=t=out:st=${foSt.toFixed(4)}:d=${foD.toFixed(4)}`);
    }

    // Relative level in dB
    parts.push(`volume=${c.db.toFixed(2)}dB`);

    // Exact millisecond delay on timeline (all=1 delays both L & R channels identically)
    const delayMs = Math.round(c.t * 1000);
    if (delayMs > 0) {
      parts.push(`adelay=${delayMs}|${delayMs}`);
    }

    // Pad with silence to full 15s and hard-trim at 15.000s
    parts.push(`apad=whole_dur=${DURATION.toFixed(3)}`);
    parts.push(`atrim=0:${DURATION.toFixed(3)}`);

    const lbl = `c${idx}`;
    chains.push(`[${idx}:a]${parts.join(',')}[${lbl}]`);
    mixLabels.push(`[${lbl}]`);
  });

  // Sum all stems with normalize=0 (preserving deliberate dynamic contrast between acts!),
  // apply gentle master headroom scaling (-4dB pre-loudnorm), subtle 28Hz DC/subsonic filter,
  // and tiny 40ms tail fade-out at 14.96s to prevent any end click.
  const mixChain = `${mixLabels.join('')}amix=inputs=${CUES.length}:duration=first:dropout_transition=0:normalize=0,` +
    `highpass=f=24,volume=-4dB,afade=t=out:st=14.955:d=0.045,atrim=0:${DURATION.toFixed(3)}[out]`;

  return { inputs, filterComplex: [...chains, mixChain].join(';\n') };
}

function runAll() {
  console.log(`Mixing ${CUES.length} Lumina SFX cue placements into ${DURATION.toFixed(3)}s 48kHz stereo WAV...`);
  const { inputs, filterComplex } = buildFilterGraph();
  const filterScriptPath = path.join(__dirname, 'mix-filtergraph.txt');
  fs.writeFileSync(filterScriptPath, filterComplex, 'utf8');

  // Pass 0: Render 32-bit float premix WAV
  const p0 = spawnSync('ffmpeg', [
    '-y',
    ...inputs,
    '-/filter_complex', filterScriptPath,
    '-map', '[out]',
    '-ar', '48000',
    '-ac', '2',
    '-c:a', 'pcm_f32le',
    '-t', DURATION.toFixed(3),
    PREMIX_WAV
  ], { encoding: 'utf8' });
  if (p0.status !== 0) {
    console.error('Premix failed:', p0.stderr);
    process.exit(1);
  }
  console.log(`Premix written: ${PREMIX_WAV}`);

  // Pass 1: Measure loudness stats for linear 2-pass loudnorm
  const p1 = spawnSync('ffmpeg', [
    '-i', PREMIX_WAV,
    '-af', 'loudnorm=I=-16.0:TP=-1.8:LRA=12:print_format=json',
    '-f', 'null', '-'
  ], { encoding: 'utf8' });
  const m1 = p1.stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m1) {
    console.error('Could not parse loudnorm pass 1 JSON:', p1.stderr);
    process.exit(1);
  }
  const stats = JSON.parse(m1[0]);
  console.log('Pass 1 measured:', {
    input_i: stats.input_i,
    input_tp: stats.input_tp,
    input_lra: stats.input_lra,
    input_thresh: stats.input_thresh,
    target_offset: stats.target_offset
  });

  // Pass 2: Apply exact linear 2-pass loudnorm targeting -16.0 LUFS, -1.8 dBTP (leaving safe headroom for AAC-LC <= -1.0 dBTP)
  const lnFilter = `loudnorm=I=-16.0:TP=-1.8:LRA=12:measured_I=${stats.input_i}:measured_LRA=${stats.input_lra}:measured_TP=${stats.input_tp}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset}:linear=true:print_format=json,aresample=48000,atrim=0:${DURATION.toFixed(3)}`;
  const p2 = spawnSync('ffmpeg', [
    '-y',
    '-i', PREMIX_WAV,
    '-af', lnFilter,
    '-ar', '48000',
    '-ac', '2',
    '-c:a', 'pcm_s24le',
    '-t', DURATION.toFixed(3),
    FINAL_WAV
  ], { encoding: 'utf8' });
  if (p2.status !== 0) {
    console.error('Loudnorm pass 2 failed:', p2.stderr);
    process.exit(1);
  }

  // Verify final WAV loudness & duration
  const pv = spawnSync('ffmpeg', [
    '-i', FINAL_WAV,
    '-af', 'loudnorm=I=-16.0:TP=-1.5:LRA=12:print_format=json',
    '-f', 'null', '-'
  ], { encoding: 'utf8' });
  const mv = pv.stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  const vStats = mv ? JSON.parse(mv[0]) : {};
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', FINAL_WAV], { encoding: 'utf8' }));
  console.log('FINAL WAV VERIFIED:', {
    duration: probe.format.duration,
    sample_rate: probe.streams[0].sample_rate,
    channels: probe.streams[0].channels,
    integrated_lufs: vStats.input_i,
    true_peak_dbtp: vStats.input_tp,
    lra: vStats.input_lra
  });

  // Write audio/cue-sheet.md with every cue's timestamps, Lumina catalog IDs, and exact CLI commands
  const stemCmds = JSON.parse(fs.readFileSync(path.join(__dirname, 'stem-commands.json'), 'utf8'));
  const cmdMap = new Map(stemCmds.map(x => [x.id, x]));
  const uniqueCats = [...new Set(CUES.map(c => cmdMap.get(c.stem).cat))].sort();

  const md = [];
  md.push('# Titan Mech Walk — Audio Cue Sheet');
  md.push('');
  md.push('Every sound in `titan-mech.mp4` is rendered offline via **Lumina SFX** (`<lumina-sfx>\\scripts\\remix.mjs`, real foley catalog only — zero synthesized tones, zero ffmpeg noise/sine generators, zero music, zero vocals) and mixed to exact `15.000 s` 48 kHz stereo at **-16 LUFS** integrated / **<= -1.0 dBTP** true peak.');
  md.push('');
  md.push(`- **Total cue placements**: ${CUES.length}`);
  md.push(`- **Unique rendered Lumina stems**: ${new Set(CUES.map(c => c.stem)).size}`);
  md.push(`- **Unique Lumina catalog IDs used**: ${uniqueCats.length}`);
  md.push(`- **Final WAV verification**: duration \`${probe.format.duration} s\`, \`${probe.streams[0].sample_rate} Hz\` stereo, integrated \`${vStats.input_i} LUFS\`, true peak \`${vStats.input_tp} dBTP\`, LRA \`${vStats.input_lra} LU\`.`);
  md.push('');
  md.push('## Timeline Cue Table');
  md.push('');
  md.push('| Visual Time (s) | Audio Arrival (s) | Delay (ms) | Stem ID | Lumina Catalog ID | Gain / Pan | On-Screen Event |');
  md.push('|---:|---:|---:|---|---|---|----|');
  for (const c of CUES) {
    const info = cmdMap.get(c.stem);
    const delayMs = Math.round((c.t - c.visT) * 1000);
    const panStr = c.stereo ? 'Stereo' : (c.pan === 0 ? 'C' : (c.pan < 0 ? `L${Math.round(Math.abs(c.pan)*100)}` : `R${Math.round(c.pan*100)}`));
    md.push(`| ${c.visT.toFixed(3)} | ${c.t.toFixed(3)} | ${delayMs > 0 ? `+${delayMs}` : '0'} | \`${c.stem}\` | \`${info.cat}\` | ${c.db >= 0 ? '+' : ''}${c.db.toFixed(1)} dB / ${panStr} | ${c.event} |`);
  }
  md.push('');
  md.push('## Unique Lumina Catalog IDs Used');
  md.push('');
  for (const cat of uniqueCats) {
    md.push(`- \`${cat}\``);
  }
  md.push('');
  md.push('## Exact Lumina CLI Commands Used (Run from `<lumina-sfx>`)');
  md.push('');
  md.push('```powershell');
  const usedStemIds = [...new Set(CUES.map(c => c.stem))];
  for (const id of usedStemIds) {
    const info = cmdMap.get(id);
    md.push(info.cmd);
  }
  md.push('```');
  md.push('');

  fs.writeFileSync(CUE_SHEET_MD, md.join('\n'), 'utf8');
  console.log(`Wrote cue sheet: ${CUE_SHEET_MD}`);
}

runAll();
