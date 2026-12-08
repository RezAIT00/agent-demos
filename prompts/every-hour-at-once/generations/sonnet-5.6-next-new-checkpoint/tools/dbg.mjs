// evaluate a snippet inside the built page (render mode)
//   node tools/dbg.mjs "<expression>"
import { open } from './browser.mjs';
const { page, close } = await open({ query: '?render=1&w=640&h=360&ss=1', width: 640, height: 360, quiet: true });
try {
  await page.evaluate(() => window.ready.then(() => 1));
  console.log(JSON.stringify(await page.evaluate(process.argv[2])));
} finally { await close(); }
