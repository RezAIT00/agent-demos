// Prints the cue sheet as a Markdown table (identical sounds grouped on one row).   node audio/cue-table.mjs
import fs from 'node:fs';
const sheet = JSON.parse(fs.readFileSync(new URL('./cue-sheet.json', import.meta.url), 'utf8'));
const rows = new Map();
for (const s of sheet) {
  const label = s.label.replace(/ \(hop \d\)/, '');
  if (!rows.has(label)) rows.set(label, { first: s.frame, frames: [], bed: s.bus === 'bed' });
  const r = rows.get(label);
  if (!r.frames.includes(s.frame)) r.frames.push(s.frame);
}
console.log('| time (s) | frame(s) | sound |\n|---|---|---|');
for (const [label, r] of [...rows].sort((a, b) => a[1].first - b[1].first)) {
  const times = r.frames.length > 4 ? `${(r.first / 30).toFixed(3)} to ${(r.frames.at(-1) / 30).toFixed(3)}` : r.frames.map(f => (f / 30).toFixed(3)).join(', ');
  console.log(`| ${times} | ${r.frames.join(', ')} | ${label}${r.bed ? ' *(continuous layer; time is its start or marker)*' : ''} |`);
}
