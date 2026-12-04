import { execFileSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LUMINA_DIR = '<lumina-sfx>';
const STEMS_DIR = path.join(__dirname, 'stems');
fs.mkdirSync(STEMS_DIR, { recursive: true });

// Every single audio stem is rendered offline via Lumina SFX (scripts/remix.mjs).
// Stem IDs must be lowercase hyphenated kebab-case for Lumina CLI validation.
export const STEMS = [
  // --- AMBIENCE & BEDS ---
  { id: 'bed-hangar-wind',     cat: 'wind-through-open-hangar-loop', args: ['--space', 'hallway', '--wetness', '0.35', '--size', '0.75'] },
  { id: 'bed-dock-hydraulic',  cat: 'mobile-crane-hydraulic-tension-hold-loop', args: ['--space', 'hallway', '--wetness', '0.3', '--pitchShift', '-5', '--size', '0.85'] },
  { id: 'bed-canyon-wind',     cat: 'narrow-sandstone-canyon-by-day-loop', args: ['--space', 'outdoor_open', '--wetness', '0.25', '--pitchShift', '-3', '--size', '0.8'] },
  { id: 'bed-cockpit-reactor', cat: 'energy-blade-hum-loop', args: ['--space', 'small_room', '--wetness', '0.22', '--pitchShift', '-14', '--size', '0.95', '--distance', '0.35'] },
  { id: 'bed-cockpit-turbine', cat: 'light-jet-taxi-thrust-loop', args: ['--space', 'small_room', '--wetness', '0.2', '--pitchShift', '-10', '--distance', '0.62', '--size', '0.9'] },

  // --- ACT 1: DRY DOCK ASSEMBLY ---
  { id: 'crane-lower-foot',    cat: 'tractor-hydraulic-lift-lowering', args: ['--space', 'hallway', '--wetness', '0.4', '--pitchShift', '-6', '--size', '0.9'] },
  { id: 'slam-foot-deck',      cat: 'heavy-metal-door-slam', args: ['--space', 'hallway', '--wetness', '0.38', '--pitchShift', '-10', '--size', '1.0', '--punch', '0.95'] },
  { id: 'sub-dock-impact',     cat: 'deep-industrial-blast', args: ['--space', 'hallway', '--wetness', '0.35', '--pitchShift', '-5', '--size', '1.0', '--punch', '0.9'] },
  { id: 'clamp-latch-heavy',   cat: 'heavy-cabinet-closes-on-a-latch', args: ['--space', 'hallway', '--wetness', '0.22', '--punch', '0.92', '--grit', '0.4'] },
  { id: 'sparks-grating',      cat: 'spark-shower-across-steel-grating', args: ['--space', 'hallway', '--wetness', '0.28', '--punch', '0.75'] },
  { id: 'steam-dock-burst',    cat: 'truck-air-brake-release', args: ['--space', 'hallway', '--wetness', '0.35', '--pitchShift', '-4', '--size', '0.85'] },
  { id: 'hyd-legs-rise',       cat: 'tractor-hydraulic-lift-raising', args: ['--space', 'hallway', '--wetness', '0.35', '--pitchShift', '-7', '--size', '0.9'] },
  { id: 'pump-whine-connect',  cat: 'coolant-pump-bank-connects', args: ['--space', 'hallway', '--wetness', '0.3', '--pitchShift', '-4'] },
  { id: 'bolt-clamp-lock',     cat: 'habitat-airlock-bolt-retracting', args: ['--space', 'hallway', '--wetness', '0.32', '--pitchShift', '-6', '--punch', '0.88'] },
  { id: 'weld-arc-snap',       cat: 'electrical-arc-snap', args: ['--space', 'hallway', '--wetness', '0.25', '--punch', '0.85'] },
  { id: 'weld-arc-cascade',    cat: 'electrical-arc-loop', args: ['--space', 'hallway', '--wetness', '0.3', '--grit', '0.5'] },
  { id: 'steam-vent-hiss',     cat: 'plasma-vent-hiss', args: ['--space', 'hallway', '--wetness', '0.32', '--pitchShift', '-4', '--size', '0.82'] },
  { id: 'servo-arm-move',      cat: 'soft-servo-work-arm-connects', args: ['--space', 'hallway', '--wetness', '0.32', '--pitchShift', '-7', '--size', '0.85'] },
  { id: 'impact-wrench-bolt',  cat: 'arcade-kill-confirm-ratchet-double-click', args: ['--space', 'hallway', '--wetness', '0.28', '--pitchShift', '-11', '--punch', '0.95', '--grit', '0.45'] },
  { id: 'slam-arm-l',          cat: 'heavy-metal-door-slam', args: ['--space', 'hallway', '--wetness', '0.38', '--pitchShift', '-8', '--size', '0.95', '--punch', '0.92'] },
  { id: 'slam-arm-r',          cat: 'heavy-metal-door-slam', args: ['--space', 'hallway', '--wetness', '0.38', '--pitchShift', '-7', '--size', '0.95', '--punch', '0.92'] },
  { id: 'visor-turbine-up',    cat: 'interceptor-turbofan-turbine-spool-to-takeoff', args: ['--space', 'hallway', '--wetness', '0.35', '--pitchShift', '-6', '--size', '0.9'] },
  { id: 'blast-doors-open',    cat: 'electric-metro-door-slides-open', args: ['--space', 'hallway', '--wetness', '0.45', '--pitchShift', '-14', '--size', '1.0', '--grit', '0.65'] },

  // --- ACT 2 & 3: COLOSSAL FOOTFALLS, ROCK CRACKING, DEBRIS RAIN, CHAINS ---
  { id: 'step-dock-exit',      cat: 'heavy-metal-door-slam', args: ['--space', 'hallway', '--wetness', '0.42', '--pitchShift', '-11', '--size', '1.0', '--distance', '0.32'] },
  { id: 'hyd-leg-swing-close', cat: 'tractor-hydraulic-lift-lowering', args: ['--space', 'outdoor_open', '--wetness', '0.2', '--pitchShift', '-9', '--size', '0.95'] },
  { id: 'chain-drag-close',    cat: 'chain-pulled-slowly-through-a-ring', args: ['--space', 'outdoor_open', '--wetness', '0.18', '--pitchShift', '-6', '--size', '0.85'] },
  { id: 'chain-rattle-close',  cat: 'chain-rattle-short', args: ['--space', 'outdoor_open', '--wetness', '0.2', '--pitchShift', '-7', '--size', '0.85'] },
  { id: 'chain-rattle-mid',    cat: 'chain-rattle-short', args: ['--space', 'canyon_echo', '--wetness', '0.3', '--pitchShift', '-7', '--distance', '0.42', '--size', '0.85'] },
  { id: 'step-close-boom',     cat: 'cinematic-c4-pressure-front', args: ['--space', 'outdoor_open', '--wetness', '0.22', '--pitchShift', '-6', '--size', '1.0', '--punch', '1.0', '--distance', '0.05'] },
  { id: 'step-close-rock',     cat: 'deep-quarry-explosion-rock-slap', args: ['--space', 'outdoor_open', '--wetness', '0.25', '--pitchShift', '-3', '--size', '0.95', '--punch', '0.95', '--distance', '0.08'] },
  { id: 'debris-rain-close',   cat: 'concrete-stair-tower-blast-followed-by-falling-debris', args: ['--space', 'outdoor_open', '--wetness', '0.22', '--pitchShift', '-2', '--distance', '0.12'] },
  { id: 'dirt-fall-close',     cat: 'soft-earth-explosion-heavy-dirt-fall', args: ['--space', 'outdoor_open', '--wetness', '0.2', '--pitchShift', '-4', '--distance', '0.1'] },
  { id: 'shockwave-gust',      cat: 'narrow-sandstone-canyon-gust-peaks-over-camera', args: ['--space', 'outdoor_open', '--wetness', '0.18', '--pitchShift', '-3', '--size', '0.85'] },
  { id: 'step-mid-rock-1',     cat: 'deep-quarry-explosion-rock-slap', args: ['--space', 'canyon_echo', '--wetness', '0.35', '--pitchShift', '-5', '--size', '1.0', '--distance', '0.42'] },
  { id: 'step-mid-rock-2',     cat: 'soft-earth-explosion-heavy-dirt-fall', args: ['--space', 'canyon_echo', '--wetness', '0.35', '--pitchShift', '-5', '--size', '1.0', '--distance', '0.44'] },
  { id: 'debris-rain-mid',     cat: 'debris-falling-after-a-distant-blast', args: ['--space', 'canyon_echo', '--wetness', '0.32', '--pitchShift', '-2', '--distance', '0.42'] },
  { id: 'rock-crunch-slope',   cat: 'concrete-fountain-rim-hard-impact-and-scatter', args: ['--space', 'canyon_echo', '--wetness', '0.3', '--pitchShift', '-5', '--distance', '0.38', '--size', '0.9'] },

  // --- ACT 4: COCKPIT INTERIOR (MUFFLED HULL THUD, TICKS, NON-VOCAL CHIMES) ---
  { id: 'hull-footstep-1',     cat: 'distant-impact-through-a-floor', args: ['--space', 'small_room', '--wetness', '0.28', '--pitchShift', '-8', '--size', '1.0', '--punch', '0.85'] },
  { id: 'hull-footstep-2',     cat: 'distant-impact-through-a-floor', args: ['--space', 'small_room', '--wetness', '0.28', '--pitchShift', '-9', '--size', '1.0', '--punch', '0.85'] },
  { id: 'cockpit-tick-1',      cat: 'settings-slider-knurled-index', args: ['--space', 'dry', '--wetness', '0', '--pitchShift', '-2'] },
  { id: 'cockpit-tick-2',      cat: 'soft-touch-acknowledgement', args: ['--space', 'dry', '--wetness', '0', '--pitchShift', '2'] },
  { id: 'cockpit-warn-1',      cat: 'ceiling-detector-alert-isolated-pulse', args: ['--space', 'small_room', '--wetness', '0.18', '--pitchShift', '-5'] },
  { id: 'cockpit-warn-2',      cat: 'garage-door-ajar-panel-chime', args: ['--space', 'small_room', '--wetness', '0.18', '--pitchShift', '-4'] },

  // --- ACT 5: WIDE RIDGE HERO SHOT (DISTANT DELAYED SUB RUMBLE + ROARING STEAM VENTS) ---
  { id: 'distant-sub-rumble',  cat: 'thunder-isolated-rolling-strike', args: ['--space', 'canyon_echo', '--wetness', '0.45', '--pitchShift', '-7', '--size', '1.0', '--distance', '0.62'] },
  { id: 'distant-tail-roll',   cat: 'distant-rolling-thunder', args: ['--space', 'canyon_echo', '--wetness', '0.42', '--pitchShift', '-4', '--size', '0.95', '--distance', '0.58'] },
  { id: 'ridge-steam-geyser',  cat: 'geyser-lifts-then-rains-back', args: ['--space', 'canyon_echo', '--wetness', '0.32', '--pitchShift', '-3', '--size', '0.9', '--distance', '0.46'] },
  { id: 'ridge-steam-valve',   cat: 'truck-air-brake-release', args: ['--space', 'canyon_echo', '--wetness', '0.35', '--pitchShift', '-5', '--size', '0.9', '--distance', '0.42'] },
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmds = [];
  const failures = [];
  for (const s of STEMS) {
    const outPath = path.join(STEMS_DIR, `${s.id}.wav`);
    const normalizedArgs = [];
    for (let i = 0; i < s.args.length; i++) {
      const a = s.args[i];
      if (a.startsWith('--') && i + 1 < s.args.length && s.args[i + 1].startsWith('-')) {
        normalizedArgs.push(`${a}=${s.args[i + 1]}`);
        i++;
      } else {
        normalizedArgs.push(a);
      }
    }
    const cliArgs = ['scripts/remix.mjs', s.cat, '--id', s.id, '--format', 'wav', '--dest', STEMS_DIR, ...normalizedArgs];
    const cmdStr = `node ${cliArgs.map(a => a.includes(' ') ? `"${a}"` : a).join(' ')}`;
    cmds.push({ id: s.id, cat: s.cat, cmd: cmdStr });
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 2000) {
      console.log(`Cached: ${s.id}.wav`);
      continue;
    }
    console.log(`Rendering Lumina: ${s.id} <- ${s.cat}`);
    try {
      execFileSync('node', cliArgs, { cwd: LUMINA_DIR, stdio: 'pipe' });
    } catch (err) {
      const out = (err.stdout?.toString() || '') + (err.stderr?.toString() || '');
      failures.push({ id: s.id, cat: s.cat, detail: out.slice(0, 600) });
      console.error(`  FAILED: ${s.id}`);
    }
  }
  fs.writeFileSync(path.join(__dirname, 'stem-commands.json'), JSON.stringify(cmds, null, 2));
  if (failures.length > 0) {
    console.error(`\n${failures.length} stems failed:`);
    for (const f of failures) console.error(`- ${f.id} (${f.cat}): ${f.detail.replace(/\s+/g, ' ').slice(0, 320)}`);
    process.exit(1);
  }
  console.log(`All ${STEMS.length} Lumina SFX WAV stems rendered to ${STEMS_DIR}!`);
}
