import { chromium } from '../node_modules/playwright-core/index.mjs';
export async function launch(w = 1920, h = 1080, extra = []) {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
    args: ['--headless=new', '--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--enable-unsafe-swiftshader=false', ...extra],
    env: { ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' } });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', m => { const t = m.text(); if (!/GPU stall|THREE.WebGLRenderer: Texture marked/.test(t)) console.log('[page]', m.type(), (m.type()==='error'? t.slice(0,20000) : t.slice(0, 600))); });
  page.on('pageerror', e => console.log('[pageerror]', e.message, e.stack?.slice(0, 800)));
  return { b, page };
}
