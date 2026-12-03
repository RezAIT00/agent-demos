// node tools/serve.mjs [port]  - plain static server for manual debugging.
import { startServer } from './lib.mjs';
const { base } = await startServer({ port: Number(process.argv[2] || 5177) });
console.log(base + '/index.html');
