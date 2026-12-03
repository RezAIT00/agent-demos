// Concatenates src/ modules into the single self-contained blockworld.html
import fs from 'fs';
const S = p => fs.readFileSync(new URL('./src/' + p, import.meta.url), 'utf8');
const shared = S('shared.js');
const worker = shared + '\n' + S('noise.js') + '\n' + S('worldgen.js') + '\n' + S('mesher.js') + '\n' + S('worker.js');
const mainFiles = fs.readFileSync(new URL('./src/order.txt', import.meta.url), 'utf8').split(/\s+/).filter(Boolean);
let main = `const WORKER_SRC = ${JSON.stringify(worker)};\n` + shared + '\n' + S('noise.js') + '\n' + S('worldgen.js') + '\n';
for (const f of mainFiles) main += `\n// ===================== ${f} =====================\n` + S(f) + '\n';
let html = S('index.html').replace('/*@@MAIN@@*/', () => main);
fs.writeFileSync(new URL('./blockworld.html', import.meta.url), html);
console.log('built blockworld.html', (html.length / 1024).toFixed(0) + ' KB');
