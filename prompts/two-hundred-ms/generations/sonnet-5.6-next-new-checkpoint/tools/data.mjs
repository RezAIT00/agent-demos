// budget.json and packet/, generated from the page's own budget and packet code, then checked.
//   node tools/data.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = ['00_util.js', '05_budget.js', '06_packet.js'].map((f) => fs.readFileSync(path.join(ROOT, 'src', 'js', f), 'utf8')).join('\n');
const ctx = vm.createContext({ TextEncoder, console, Math });
const P = vm.runInContext(`${src}\n;({ HOPS, TOTAL_MS, ROUTE_KM, TIME_KNOTS, eventAt, T, SEA_KM, US_PER_KM, GROUP_INDEX, PACKET })`, ctx);
const { HOPS, TOTAL_MS, ROUTE_KM, TIME_KNOTS, eventAt, PACKET } = P;
const assert = (ok, what) => { if (!ok) throw new Error(`check failed: ${what}`); };

// ---- the counter against the budget
const FPS = 60;
let sum = 0;
const hops = HOPS.map((h, i) => {
  sum += h.ms;
  const frame = Math.round(h.film * FPS);
  const counter = eventAt(frame / FPS).toFixed(3);
  assert(Math.abs(frame / FPS - h.film) < 1e-9, `${h.id} lands on a frame`);
  assert(counter === h.end.toFixed(3), `counter ${counter} != ${h.end.toFixed(3)} at ${h.id}`);
  assert(Math.abs(sum - h.end) < 5e-4, `running sum at ${h.id}`);
  return {
    n: i + 1, id: h.id, name: h.name, latency_ms: +h.ms.toFixed(3), distance_km: h.km,
    start_ms: h.start, end_ms: h.end, film_time_s: h.film, film_frame: frame, counter_on_that_frame: counter,
    source: h.src[0], url: h.src[1] || null, kind: h.src[1] ? 'published figure' : /^Estimate/.test(h.src[0]) ? 'estimate' : 'physical constant',
  };
});
let prev = -1, steps = 0;
for (let f = 0; f <= 3600; f++) { const v = eventAt(f / FPS); assert(v >= prev - 1e-9, `time map goes backwards at frame ${f}`); if (v > prev) steps++; prev = v; }
assert(eventAt(60).toFixed(3) === TOTAL_MS.toFixed(3), 'frozen total');
assert(TOTAL_MS >= 150 && TOTAL_MS <= 250, 'total in 150-250 ms');

const budget = {
  total_ms: TOTAL_MS,
  route_km: +ROUTE_KM.toFixed(1),
  last_line_in_film: `${TOTAL_MS.toFixed(3)} milliseconds. ${Math.round(ROUTE_KM).toLocaleString('en-US')} kilometres.`,
  light_in_glass: { group_index: P.GROUP_INDEX, us_per_km: +P.US_PER_KM.toFixed(4) },
  hops,
  moments_inside_hops: [
    { film_time_s: P.T.tap, event_ms: 0, what: 'thumb meets glass' },
    { film_time_s: P.T.localRed, event_ms: +eventAt(P.T.localRed).toFixed(3), what: "tapper's own heart turns red, one 120 Hz frame after the touch registers" },
    { film_time_s: 10.2, event_ms: +eventAt(10.2).toFixed(3), what: 'request sealed with TLS 1.3 AES-128-GCM' },
    ...[['continental slope', 25.2, 'slope'], ['abyssal plain', 27.0, 'abyss'], ['repeater', 29.0, 'repeater'], ['Mid-Atlantic Ridge', 31.5, 'ridge']]
      .map(([what, t, k]) => ({ film_time_s: t, event_ms: +eventAt(t).toFixed(3), what: `${what}, ${P.SEA_KM[k]} km along the cable` })),
    { film_time_s: P.T.nandStart, event_ms: +eventAt(P.T.nandStart).toFixed(3), what: 'flash page program begins' },
    { film_time_s: P.T.nandDone, event_ms: +eventAt(P.T.nandDone).toFixed(3), what: 'electrons trapped; like count 41,999 -> 42,000' },
  ],
  time_map: { interpolation: 'monotone piecewise cubic Hermite (PCHIP) through these knots', counter: 'eventAt(t).toFixed(3)', knots_film_s_to_event_ms: TIME_KNOTS },
  checks: { counter_equals_budget_at_every_hop: true, time_map_monotonic_over_all_3600_frames: true, frames_on_which_counter_advances: steps, total_within_150_250_ms: true },
};
fs.writeFileSync(path.join(ROOT, 'budget.json'), `${JSON.stringify(budget, null, 2)}\n`);

// ---- the packet, checked against Node's own AES-GCM
const buf = (b) => Buffer.from(b);
const cipher = crypto.createCipheriv('aes-128-gcm', buf(PACKET.key), buf(PACKET.nonce));
cipher.setAAD(buf(PACKET.header));
const ct = Buffer.concat([cipher.update(buf(PACKET.inner)), cipher.final()]);
const tag = cipher.getAuthTag();
assert(ct.equals(buf(PACKET.ciphertext)), 'ciphertext matches node:crypto');
assert(tag.equals(buf(PACKET.tag)), 'tag matches node:crypto');
const dec = crypto.createDecipheriv('aes-128-gcm', buf(PACKET.key), buf(PACKET.nonce));
dec.setAAD(buf(PACKET.header)); dec.setAuthTag(tag);
const back = Buffer.concat([dec.update(ct), dec.final()]);
assert(back.subarray(0, -1).toString('utf8') === PACKET.request && back[back.length - 1] === 0x17, 'decrypts back to the request');

const dir = path.join(ROOT, 'packet');
fs.mkdirSync(dir, { recursive: true });
const lines = (hex) => hex.match(/.{1,64}/g).join('\n');
fs.writeFileSync(path.join(dir, 'request.http'), PACKET.request);
fs.writeFileSync(path.join(dir, 'key_iv.json'), `${JSON.stringify({
  cipher: 'TLS_AES_128_GCM_SHA256 record protection (AES-128-GCM)', key_hex: PACKET.hex.key, iv_hex: PACKET.hex.iv, record_sequence_number: PACKET.seq,
  nonce_hex: PACKET.hex.nonce, additional_data_hex: PACKET.hex.header, auth_tag_hex: PACKET.hex.tag,
  note: 'Fixed demonstration values. Nonce = IV XOR sequence number (RFC 8446 5.3); inner plaintext = request || 0x17 (RFC 8446 5.2).',
}, null, 2)}\n`);
fs.writeFileSync(path.join(dir, 'ciphertext.hex'), `${lines(PACKET.hex.ciphertext)}\n`);
fs.writeFileSync(path.join(dir, 'ciphertext.bin'), buf(PACKET.ciphertext));
fs.writeFileSync(path.join(dir, 'tls_record.hex'), `${lines(PACKET.hex.record)}\n`);
fs.writeFileSync(path.join(dir, 'like_count.json'), `${JSON.stringify({ before: PACKET.countBefore, before_bytes_be32: PACKET.countBefore.toString(16).padStart(8, '0'), after: PACKET.countAfter, after_bytes_be32: PACKET.countAfter.toString(16).padStart(8, '0') }, null, 2)}\n`);
fs.writeFileSync(path.join(dir, 'verify.mjs'), `// Decrypts tls_record.hex with key_iv.json using Node's built-in AES-GCM:  node verify.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
const here = new URL('.', import.meta.url);
const k = JSON.parse(fs.readFileSync(new URL('key_iv.json', here)));
const rec = Buffer.from(fs.readFileSync(new URL('tls_record.hex', here), 'utf8').replace(/\\s/g, ''), 'hex');
const d = crypto.createDecipheriv('aes-128-gcm', Buffer.from(k.key_hex, 'hex'), Buffer.from(k.nonce_hex, 'hex'));
d.setAAD(rec.subarray(0, 5));
d.setAuthTag(rec.subarray(-16));
const inner = Buffer.concat([d.update(rec.subarray(5, -16)), d.final()]);
console.log(inner.subarray(0, -1).toString('utf8'));
console.log('authentic; content type 0x' + inner[inner.length - 1].toString(16));
`);
fs.writeFileSync(path.join(dir, 'README.md'), `# The like, as bytes

The request the film follows, sealed as one TLS 1.3 application-data record. The page computes it in
JavaScript (src/js/06_packet.js); the ciphertext bytes below are the ones drawn as charge in the chip,
radio symbols and light in the fibre.

| file | contents |
| --- | --- |
| request.http | plaintext request (${Buffer.byteLength(PACKET.request)} bytes) |
| key_iv.json | key, IV, nonce, additional data, tag |
| ciphertext.hex / .bin | ${PACKET.ciphertext.length} bytes of ciphertext |
| tls_record.hex | header + ciphertext + tag (${PACKET.record.length} bytes) |
| like_count.json | the count that turns over, 41,999 to 42,000 |
| verify.mjs | \`node verify.mjs\` decrypts the record |

Checked at build time against Node's AES-GCM: ciphertext and tag match, and the record decrypts to the request.
`);
console.log(`budget.json: ${hops.length} hops, ${TOTAL_MS.toFixed(3)} ms, ${ROUTE_KM.toFixed(1)} km; counter exact at every hop`);
console.log(`packet/: ${PACKET.ciphertext.length}-byte ciphertext, matches node:crypto, decrypts to the request`);
