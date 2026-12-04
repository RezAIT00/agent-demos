// Builds the Titan Mech Walk soundtrack from Lumina renders (audio/renders/*.wav) with ffmpeg only.
// Cue times come from the film's own event log (capture/audio-delays.json = getEventLog() film times
// + camera distance), so every impact lands on its frame; world sounds arrive d/340 s late, the same
// propagation rule the renderer uses for the delayed camera shake.
// usage: node capture/build-mix.mjs           -> audio/titan-premix.wav, audio/titan-mix.wav, audio/cue-list.json
import fs from 'fs'; import path from 'path'; import { execFileSync, spawnSync } from 'child_process';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const A = (...p) => path.join(ROOT, 'audio', ...p);
const ev = JSON.parse(fs.readFileSync(path.join(ROOT, 'capture', 'audio-delays.json'), 'utf8'));
const LUMINA = { // render -> Lumina source ids (design layers / remix base)
  'dock-bed': 'wind-through-open-hangar-loop + energy-blade-hum-loop + mobile-crane-hydraulic-tension-hold-loop',
  'welding': 'electrical-arc-loop + spark-shower-across-steel-grating x3',
  'crane-buzzer': 'factory-crane-warning-single-close-buzzer',
  'clamp-slam': 'heavy-metal-door-slam + blacksmith-anvil-strike + truck-air-brake-release',
  'bolt-clunk': 'car-central-lock',
  'couple-lock': 'heavy-metal-door-slam + car-central-lock + truck-air-brake-release',
  'torso-drop': 'steel-tunnel-liner-hard-impact-and-scatter + heavy-metal-door-slam + supersonic-boom-through-a-hangar-wall + train-air-brake-at-a-stop',
  'hydraulic-rise': 'mobile-crane-hydraulic-tension-hold-loop + soft-servo-work-arm-connects',
  'arc-snap': 'electrical-arc-snap',
  'power-up': 'capacitor-charge-up + power-core-spool-up + car-central-lock + energy-blade-hum-loop',
  'vent-steam': 'truck-air-brake-release + plasma-vent-hiss',
  'door-rumble': 'jet-interior-takeoff-rumble + industrial-warning-pulse-loop + chain-pulled-slowly-through-a-ring',
  'ext-wind': 'slow-wind-gusts-loop + rapid-wind-gusts-loop',
  'foot-concrete': 'heavy-metal-door-slam + distant-blast-roll + dust-fallout',
  'foot-near': 'deep-quarry-explosion-rock-slap + cinematic-c4-pressure-front + heavy-metal-door-slam + debris-falling-after-a-distant-blast',
  'rock-spray': 'dust-burst-from-a-broken-wall',
  'foot-rock': 'deep-quarry-explosion-rock-slap + heavy-metal-door-slam + debris-falling-after-a-distant-blast',
  'servo-step': 'soft-servo-work-arm-connects',
  'thunder-roll': 'distant-rolling-thunder',
  'cockpit-bed': 'energy-blade-hum-loop + mobile-crane-hydraulic-tension-hold-loop',
  'cockpit-chirp': 'amber-guidance-console-connects',
  'foot-cabin': 'heavy-metal-door-slam + distant-blast-roll + chain-pulled-slowly-through-a-ring',
  'cockpit-advisory': 'panel-advisory-warning-two-hardware-beeps',
  'thunder-strike-far': 'thunder-isolated-rolling-strike',
  'foot-far': 'distant-blast-roll + deep-quarry-explosion-rock-slap',
  'impact-wrench': 'broken-relay-chatters-then-dies + ratchet-at-workbench-loose-return-stroke + heavy-truck-pneumatic-brake-seat',
  'chain-rattle': 'chain-rattle-short',
  'instrument-ticks': 'interior-indicator-three-ticks',
  'cockpit-switch': 'dashboard-ignition-accessory-click',
  'hero-vent': 'truck-air-brake-release + plasma-vent-hiss + train-air-brake-at-a-stop',
};
const cues = []; // {file, t, db, pan, event, extra:{fadeOut,trim,vol,wide}}
const add = (file, t, db, pan, event, extra = {}) => cues.push({ file, t: +t.toFixed(4), db, pan: +(pan * 0.7).toFixed(3), event, ...extra });
const at = (e) => e.film + e.delay; // arrival time at the camera
// ---- beds ----
add('dock-bed', 0.0, 1, 0, 'dry-dock room tone, transformer hum, crane drives', { fadeOutAt: 5.3, fadeOutDur: 1.5, wide: true });
add('welding', 0.0, -14, 0.15, 'welding arcs + spark showers on the assembly gantries', { wide: true });
add('crane-buzzer', 0.05, -13, -0.3, 'dock crane warning buzzer as the assembly starts');
add('door-rumble', 5.0, -4, 0, 'pocket doors grinding open + door warning pulse');
add('ext-wind', 5.0, -16, 0, 'ash-plain wind (muffled by the canopy 11-13 s)', { fadeInDur: 1.2, wide: true, vol: "if(lt(t,13),1,1+1.6*min((t-13)/1.2,1))" });
add('thunder-roll', 8.3, -13, -0.4, 'distant rolling thunder under the storm ceiling', { vol: "if(between(t,11,13),0.35,1)" });
add('cockpit-bed', 11.0, -6, 0, 'cockpit reactor hum + hydraulic whine', { trim: 2.0 });
add('cockpit-chirp', 11.03, -5, 0.25, 'instrument chirp on the cut into the cockpit');
add('instrument-ticks', 11.45, 0, 0.35, 'instrument relay ticks as the gait display updates');
add('cockpit-switch', 12.0, -2, -0.3, 'panel switch clicks over in the cabin');
add('thunder-strike-far', 13.0, -8, 0.5, 'thunder rolls over the ridge on the cut to the wide hero');
// ---- event-driven cues (film time + d/340) ----
{ const w0 = ev.find(e => e.type === 'clamp' && e.kind === 'waistclamp'); add('impact-wrench', at(w0), 2, w0.pan, `impact wrenches run the waist-ring bolts @${w0.film.toFixed(3)}`); }
const welds = ev.filter(e => e.type === 'weld'); for (const k of [0, 9, 14, 18, 23, 26]) if (welds[k]) add('arc-snap', at(welds[k]), -12, welds[k].pan, `weld arc strike @${welds[k].film.toFixed(2)}`);
for (const e of ev) {
  const ft = e.film.toFixed(3);
  if (e.type === 'slam') add('clamp-slam', at(e), 4, e.pan, `floor clamp jaws slam shut on the feet @${ft}`);
  else if (e.type === 'clamp' && e.kind === 'deckclamp') add('bolt-clunk', at(e), -5, e.pan, `deck clamp bolts home @${ft}`);
  else if (e.type === 'clamp' && e.kind === 'waistclamp') add('bolt-clunk', at(e), -3, e.pan, `waist ring clamp @${ft}`);
  else if (e.type === 'clamp' && e.kind === 'couple') add('couple-lock', at(e), e.film > 1.5 ? -3 : -1, e.pan, `leg/hip coupling locks + steam @${ft}`);
  else if (e.type === 'clamp' && e.kind === 'armlock') add('couple-lock', at(e), 0, e.pan, `arm lock @${ft}`);
  else if (e.type === 'clamp' && e.kind === 'headlock') add('couple-lock', at(e), 1, e.pan, `head lock + steam @${ft}`);
  else if (e.type === 'couple') add('torso-drop', at(e), 2, e.pan, `torso lowered onto hips @${ft}`);
  else if (e.type === 'hydraulic') add('hydraulic-rise', at(e), 5, e.pan, `hip actuators pressurise @${ft}`);
  else if (e.type === 'visor') add('power-up', at(e), -2, e.pan, `visor lights @${ft}, running lights 4.62, floods contactor 4.72`);
  else if (e.type === 'vent' && e.film < 10) add('vent-steam', at(e), -4, e.pan, `exhaust stacks vent @${ft}`);
  else if (e.type === 'vent') add('hero-vent', e.film + 0.08, 0, e.pan, `hero vent blast @${ft} (placed on picture)`);
  else if (e.type === 'footfall') {
    if (e.shot === 'B' || e.shot === 'C') add('chain-rattle', at(e) + 0.08, e.shot === 'B' ? -9 : -16, e.pan, `leg chains and cable looms rattle on impact @${ft}`);
    if (e.shot === 'B' && e.concrete) add('foot-concrete', at(e), 1, e.pan, `footfall on dock apron @${ft}`);
    else if (e.shot === 'B') { add('foot-near', at(e), 7, e.pan, `NEAR footfall: crater + shockwave @${ft}`); add('foot-concrete', at(e), 3, e.pan, `near footfall metal contact @${ft}`); add('rock-spray', at(e) + 0.12, 0, e.pan, `rock spray @${ft}`); }
    else if (e.shot === 'C') add('foot-rock', at(e), 4, e.pan, `footfall on basalt slope @${ft}`);
    else if (e.shot === 'D') { add('foot-cabin', at(e), 3, 0, `footfall heard inside the cockpit @${ft}`); add('cockpit-advisory', at(e) + 0.05, 1, 0.2, `load advisory beeps after impact @${ft}`); }
    else if (e.shot === 'E') add('foot-far', at(e), -4, e.pan, `distant footfall on the ridge @${ft}`);
  } else if (e.type === 'lift') {
    const g = { B: -7, C: -13, D: -9 }[e.shot]; if (e.shot === 'B') add('chain-rattle', at(e) + 0.05, -12, e.pan, `chains swing as the foot lifts @${ft}`); if (g !== undefined) add('servo-step', at(e), g, e.shot === 'D' ? 0 : e.pan, `knee/ankle servos lift foot @${ft}`);
  }
}
cues.sort((a, b) => a.t - b.t);
// ---- filtergraph ----
const inputs = [...new Set(cues.map(c => c.file))];
const args = ['-y', '-hide_banner', '-loglevel', 'error'];
for (const f of inputs) args.push('-i', A('renders', f + '.wav'));
const split = {}; cues.forEach(c => split[c.file] = (split[c.file] || 0) + 1);
let fg = []; const idx = {}; const used = {};
inputs.forEach((f, i) => { const n = split[f]; fg.push(`[${i}:a]aresample=48000,aformat=sample_fmts=fltp${n > 1 ? `,asplit=${n}` + Array.from({ length: n }, (_, k) => `[s${i}_${k}]`).join('') : `[s${i}_0]`}`); idx[f] = i; used[f] = 0; });
cues.forEach((c, j) => {
  const i = idx[c.file], k = used[c.file]++; const th = (c.pan + 1) * Math.PI / 4; const L = Math.cos(th) * Math.SQRT2, R = Math.sin(th) * Math.SQRT2;
  let ch = `[s${i}_${k}]`;
  const f = [];
  if (c.trim) f.push(`atrim=0:${c.trim}`, `afade=t=out:st=${(c.trim - 0.04).toFixed(3)}:d=0.04`);
  if (c.fadeInDur) f.push(`afade=t=in:st=0:d=${c.fadeInDur}`);
  if (c.fadeOutAt !== undefined) f.push(`afade=t=out:st=${c.fadeOutAt - c.t}:d=${c.fadeOutDur}`);
  const stereoIn = c.file === 'thunder-roll';
  if (!stereoIn) f.push(`pan=stereo|c0=${L.toFixed(4)}*c0|c1=${R.toFixed(4)}*c0`);
  if (c.wide) f.push(`adelay=delays=0|14:all=0`);
  f.push(`volume=${c.db}dB`);
  const ms = Math.round(c.t * 1000); f.push(`adelay=delays=${ms}|${ms}`);
  if (c.vol) f.push(`volume=eval=frame:volume='${c.vol}'`);
  fg.push(`${ch}${f.join(',')}[c${j}]`);
});
fg.push(cues.map((c, j) => `[c${j}]`).join('') + `amix=inputs=${cues.length}:normalize=0:dropout_transition=0,atrim=0:15,apad=whole_dur=15,highpass=f=24,afade=t=in:st=0:d=0.03,afade=t=out:st=14.6:d=0.4[mix]`);
const premix = A('titan-premix.wav');
const premixArgs = [...args, '-filter_complex', fg.join(';\n'), '-map', '[mix]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_f32le', premix];
fs.writeFileSync(A('filtergraph.txt'), fg.join(';\n'));
execFileSync('ffmpeg', premixArgs, { stdio: 'inherit' });
// ---- master: gain to -16 LUFS, true-peak safe limiting (4x oversampled), exact 15.000 s ----
function ebur(f) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' });
  const s = r.stderr; const I = +s.match(/I:\s+(-?[\d.]+) LUFS/g).pop().match(/-?[\d.]+/)[0]; const TP = +s.match(/Peak:\s+(-?[\d.]+) dBFS/g).pop().match(/-?[\d.]+/)[0]; const LRA = +(s.match(/LRA:\s+(-?[\d.]+) LU/g) || ['0']).pop().match(/-?[\d.]+/)[0];
  return { I, TP, LRA };
}
const pre = ebur(premix); console.log('premix', pre);
let gain = -16 - pre.I; const out = A('titan-mix.wav'); let res, masterArgs, lim = -1.6;
for (let it = 0; it < 6; it++) {
  const af = `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=${Math.pow(10, lim / 20).toFixed(4)}:attack=1:release=60:level=disabled:asc=1,aresample=48000:resampler=soxr,atrim=0:15,apad=whole_dur=15`;
  masterArgs = ['-y', '-hide_banner', '-loglevel', 'error', '-i', premix, '-af', af, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', out];
  execFileSync('ffmpeg', masterArgs, { stdio: 'inherit' });
  res = ebur(out); console.log('master pass', it, { gain: +gain.toFixed(2), lim }, res);
  if (res.TP > -1.05) { lim -= 0.4; continue; }
  if (Math.abs(res.I + 16) > 0.3) { gain += (-16 - res.I); continue; }
  break;
}
fs.writeFileSync(A('cue-list.json'), JSON.stringify({ cues: cues.map(c => ({ ...c, lumina: LUMINA[c.file] })), premixCommand: ['ffmpeg', ...premixArgs.map(a => a.includes(' ') || a.includes('|') || a.includes(';') ? JSON.stringify(a) : a)].join(' '), masterCommand: ['ffmpeg', ...masterArgs.map(a => /[ |;,'()]/.test(a) ? JSON.stringify(a) : a)].join(' '), premixLoudness: pre, master: res }, null, 1));
console.log('cues', cues.length, 'inputs', inputs.length, '->', out);
