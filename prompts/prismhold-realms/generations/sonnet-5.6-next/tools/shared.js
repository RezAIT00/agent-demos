// load the shared engine modules into Node for fast offline checks
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '../src/shared');
const ctx = { console, Math, Uint8Array, Uint16Array, Int16Array, Int32Array, Float32Array, Map, Set, document: {}, performance };
vm.createContext(ctx);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
vm.runInContext('this.PH = PH', ctx);
module.exports = ctx.PH;
