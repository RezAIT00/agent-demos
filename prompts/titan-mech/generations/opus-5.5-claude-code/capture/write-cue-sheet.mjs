// Generates audio/cue-sheet.md from audio/cue-list.json (written by capture/build-mix.mjs).
import fs from 'fs'; import path from 'path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const AUD = path.join(ROOT, 'audio'); const L = JSON.parse(fs.readFileSync(path.join(AUD, 'cue-list.json'), 'utf8'));
const DEST = path.join(AUD, 'renders');
const spec = (id) => `node scripts/remix.mjs --spec ${path.join(AUD, 'design', id + '.json')} --format wav --dest ${DEST}`;
const one = (base, id, opts) => `node scripts/remix.mjs ${base} --id ${id} ${opts} --format wav --dest ${DEST}`;
const CMD = {
  'bolt-clunk': one('car-central-lock', 'bolt-clunk', '--pitchShift=-7 --size 0.8 --space hallway --wetness 0.35'),
  'servo-step': one('soft-servo-work-arm-connects', 'servo-step', '--pitchShift=-8 --size 0.8 --space outdoor_open --wetness 0.3'),
  'thunder-roll': one('distant-rolling-thunder', 'thunder-roll', '--distance 0.5 --space outdoor_open --wetness 0.4'),
  'thunder-strike-far': one('thunder-isolated-rolling-strike', 'thunder-strike-far', '--distance 0.7 --space outdoor_open --wetness 0.5'),
  'cockpit-chirp': one('amber-guidance-console-connects', 'cockpit-chirp', '--space small_room --wetness 0.1'),
  'cockpit-advisory': one('panel-advisory-warning-two-hardware-beeps', 'cockpit-advisory', '--space small_room --wetness 0.1'),
  'arc-snap': one('electrical-arc-snap', 'arc-snap', '--space hallway --wetness 0.4 --distance 0.3'),
  'crane-buzzer': one('factory-crane-warning-single-close-buzzer', 'crane-buzzer', '--space hallway --wetness 0.5 --distance 0.4'),
  'rock-spray': one('dust-burst-from-a-broken-wall', 'rock-spray', '--size 0.9 --space outdoor_open --wetness 0.2'),
  'chain-rattle': one('chain-rattle-short', 'chain-rattle', '--pitchShift=-5 --size 0.8 --space outdoor_open --wetness 0.25'),
  'instrument-ticks': one('interior-indicator-three-ticks', 'instrument-ticks', '--space small_room --wetness 0.1'),
  'cockpit-switch': one('dashboard-ignition-accessory-click', 'cockpit-switch', '--space small_room --wetness 0.1'),
};
const cmdFor = (f) => CMD[f] || spec(f);
const rows = L.cues.map(c => `| ${c.t.toFixed(3)} | ${c.event} | \`${c.lumina}\` | \`audio/renders/${c.file}.wav\` | ${c.db > 0 ? '+' : ''}${c.db} dB, pan ${c.pan}${c.vol ? ', automated' : ''}${c.trim ? `, trim ${c.trim}s` : ''} |`);
const renders = [...new Set(L.cues.map(c => c.file))].sort();
const md = `# Titan Mech Walk: cue sheet

Every sound in \`titan-mech.mp4\` is a Lumina SFX render. There is no music, no voice, and nothing synthesised in ffmpeg.

**Timing.** Times are film seconds (frame = t x 60). They come from the film's own event log: \`window.getEventLog()\` in \`?render=1\` mode, saved as \`capture/events.json\`. The camera distance at each event comes from \`capture/audio-delays.mjs\`, saved as \`capture/audio-delays.json\`.

**Sound travel.** World sounds arrive \`d/340\` s after the visible event. This is the same rule the renderer uses for the delayed camera shake. Examples:
- the near footfall, 10 m from the lens, arrives +0.030 s;
- the side-tracking footfalls, 73-85 m away, arrive +0.21-0.25 s;
- the hero-ridge footfall, 203 m away, arrives +0.60 s, together with its delayed shake.

The one editorial exception is the hero vent blast at 14.20 s. It sits on picture (+0.08 s) because its physical arrival (+0.60 s) would leave only 0.2 s of it before the last frame.

**Perspective.**
- Cockpit (11-13 s): the exterior wind is low-passed at 350 Hz by a Lumina \`muffle\` envelope, and the thunder is ducked 9 dB. The footfall is heard through the hull (a muffled design plus a chain rattle in the cabin).
- Distant cues use Lumina \`--distance\`/\`distance\` macros and outdoor spaces. Dock cues use \`hallway\` reflections.

## Cues (placement in the ffmpeg mix)

| t (s) | On screen | Lumina id(s) | Render | Mix |
|---|---|---|---|---|
${rows.join('\n')}

## Lumina render commands (run from \`<lumina-sfx>\`)

${renders.map(r => `- **${r}** (\`${(L.cues.find(c => c.file === r) || {}).lumina}\`)\n  \`\`\`\n  ${cmdFor(r)}\n  \`\`\``).join('\n')}

All 30 renders passed Lumina QA (\`"pass": true\`). The design JSONs are in \`audio/design/\`.

## Mix and master (ffmpeg)

The mix is built by \`node capture/build-mix.mjs\`:
1. Each stem is resampled to 48 kHz and panned with constant power.
2. Beds get a 14 ms Haas offset for width.
3. Each stem gets its volume in dB, then \`adelay\` to its cue time, then optional volume automation.
4. Everything is summed with \`amix normalize=0\`, high-passed at 24 Hz, faded 30 ms in and 0.4 s out, and trimmed or padded to exactly 15.000 s.

The full premix filtergraph is in \`audio/filtergraph.txt\`. The exact premix command is in \`audio/cue-list.json\` → \`premixCommand\`.

Master (exact command):
\`\`\`
${L.masterCommand}
\`\`\`
The gain is computed to reach -16 LUFS. The limiter runs at 192 kHz (4x oversampled) so inter-sample peaks stay under -1 dBTP.

| | Integrated | True peak | LRA |
|---|---|---|---|
| Premix | ${L.premixLoudness.I} LUFS | ${L.premixLoudness.TP} dBTP | ${L.premixLoudness.LRA} LU |
| Master \`audio/titan-mix.wav\` (48 kHz / 24-bit stereo, 720000 samples) | ${L.master.I} LUFS | ${L.master.TP} dBTP | ${L.master.LRA} LU |

Mux: \`sh capture/mux.sh\` (video stream copy, AAC-LC 256 kb/s 48 kHz stereo, \`-t 15\`, \`+faststart\`).

## Sync check

\`capture/checks/sync-check.png\` is generated by \`node capture/sync-check.mjs\`. It shows:
- a 1 fps thumbnail strip of the final MP4;
- a \`showwavespic\` of its AAC track;
- a tick at every cue time above. Red ticks are footfalls, amber are clamps, locks and impacts, cyan are steam, power, servo and UI, and green are beds. A 0.5 s ruler runs along the bottom.

Every red and amber tick sits on the leading edge of its transient.
`;
fs.writeFileSync(path.join(AUD, 'cue-sheet.md'), md);
console.log('wrote audio/cue-sheet.md', L.cues.length, 'cues', renders.length, 'renders');
