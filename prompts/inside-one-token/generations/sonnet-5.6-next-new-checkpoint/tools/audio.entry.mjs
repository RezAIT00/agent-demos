// Render the soundtrack in Node (the same code the page runs) and write a WAV.
import fs from 'node:fs';
import { renderScore, toWav, loudness } from '../src/audio/score.js';
import { passData } from '../src/model/passdata.js';
import { decodeWeights, Pass, Tokenizer, normaliseText } from '../src/model/engine.js';

const meta = JSON.parse(fs.readFileSync('model/weights_meta.json'));
const bin = fs.readFileSync('model/weights.bin');
const W = decodeWeights(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const tok = new Tokenizer(JSON.parse(fs.readFileSync('model/tokenizer.json')).merges);
const text = JSON.parse(fs.readFileSync('model/sentence.json')).text;
const pass = new Pass(W);
pass.run(tok.encode(normaliseText(text)));
const t0 = performance.now();
const out = renderScore(passData(pass, tok));
console.log(`synth ${((performance.now() - t0) / 1000).toFixed(1)} s, integrated ${loudness(out.left, out.right).toFixed(2)} LUFS`);
fs.mkdirSync('.cache', { recursive: true });
fs.writeFileSync(process.argv[2] ?? '.cache/score.wav', Buffer.from(toWav(out)));
