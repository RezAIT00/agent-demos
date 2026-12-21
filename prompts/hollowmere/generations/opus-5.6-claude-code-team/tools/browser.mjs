// Headless Chrome driver over raw CDP, no dependencies. Starts its own static server and its own Chrome, closes both.
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { startServer } from '../server.mjs';
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
export async function openBrowser({ width = 1920, height = 1080, quiet = false, uncapped = false } = {}) {
  const LIVE = path.resolve(import.meta.dirname, '..'), GOOD = path.join(LIVE, 'test/good'), STAGE = path.join(LIVE, 'test/stage', String(process.pid)), staged = !!process.env.VX_STAGE; const { srv, port } = await startServer(0, staged ? STAGE : null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vx-'));
  const child = spawn(CHROME, ['--headless=new','--remote-debugging-port=0','--user-data-dir=' + dir,'--no-first-run','--no-default-browser-check',...(process.env.VX_NOFLAG ? [] : ['--enable-unsafe-webgpu','--enable-dawn-features=allow_unsafe_apis']),'--force-high-performance-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--hide-scrollbars',...(uncapped ? ['--disable-frame-rate-limit','--disable-gpu-vsync'] : []),'--force-device-scale-factor=1',`--window-size=${width},${height}`,'about:blank'], { stdio: ['ignore','ignore','pipe'] });
  const wsUrl = await new Promise((ok, no) => { let b = ''; const t = setTimeout(() => no(new Error('chrome start timeout ' + b)), 50000); child.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) { clearTimeout(t); ok(m[0]); } }); });
  const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map(), logs = [], errors = []; let sid;
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.id) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.j(new Error(JSON.stringify(m.error))) : p.r(m.result); return; }
    let line, bad = false;
    if (m.method === 'Runtime.consoleAPICalled') { line = `[${m.params.type}] ` + m.params.args.map(a => a.value !== undefined ? (typeof a.value === 'object' ? JSON.stringify(a.value) : a.value) : a.description || a.unserializableValue || a.type).join(' '); bad = ['error','warning'].includes(m.params.type); }
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; line = '[exception] ' + (d.exception?.description || d.text) + ' @' + (d.url || '') + ':' + d.lineNumber; bad = true; }
    if (m.method === 'Log.entryAdded') { line = `[log:${m.params.entry.level}] ` + m.params.entry.text + ' ' + (m.params.entry.url || ''); bad = m.params.entry.level !== 'info' && m.params.entry.level !== 'verbose'; if (/favicon/.test(line)) return; }
    if (line) { logs.push(line); if (bad) errors.push(line); if (!quiet) console.log(line.slice(0, 700)); } };
  const send = (method, params = {}, s = sid) => new Promise((r, j) => { const i = ++id; pend.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params, sessionId: s })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, undefined);
  sid = (await send('Target.attachToTarget', { targetId, flatten: true }, undefined)).sessionId;
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await size(width, height);
  const page = {
    logs, errors, send, size, port,
    goto: async u => { if (staged && !fs.existsSync(path.join(STAGE, 'src', 'main.js'))) fs.cpSync(path.join(LIVE, 'src'), path.join(STAGE, 'src'), { recursive: true }); await send('Page.navigate', { url: `http://127.0.0.1:${port}/${u.replace(/^\//, '')}` }); },
    // boot from a frozen copy of src; if a module is broken because its owner is mid-edit, fall back to the last good copy of that folder
    boot: async (u, ms = 45000) => { const cond = 'window.__vx && window.__vx.booted'; const go = async () => { await page.goto(u); await page.waitFor(cond, ms); }; if (!staged) return go(); fs.rmSync(STAGE, { recursive: true, force: true }); fs.cpSync(path.join(LIVE, 'src'), path.join(STAGE, 'src'), { recursive: true }); const dirs = ['sky', 'world', 'game']; const lint = () => { const r = spawnSync(process.execPath, ['--no-warnings', path.join(LIVE, 'tools/lint.mjs'), STAGE], { encoding: 'utf8', timeout: 30000 }); return r.status === 0 ? '' : (r.stdout + r.stderr).split('\n').filter(l => /^(BAD|WGSL)/.test(l)).join(' | ').slice(0, 400) || 'lint did not run'; };
      let L = lint(); if (L) { console.log('LINT ' + L); for (const d of ['sky', 'world', 'game', 'render', 'gpu']) { const g = path.join(GOOD, 'src', d); if (!fs.existsSync(g)) continue; fs.rmSync(path.join(STAGE, 'src', d), { recursive: true, force: true }); fs.cpSync(path.join(GOOD, 'src', d), path.join(STAGE, 'src', d), { recursive: true }); L = lint(); console.log('LINT with last good ' + d + ': ' + (L || 'ok')); if (!L) break; } }
      for (let i = -1; i < dirs.length; i++) { if (i >= 0) { const g = path.join(GOOD, 'src', dirs[i]); if (!fs.existsSync(g)) continue; console.log('STAGE retry with last good src/' + dirs[i]); fs.rmSync(path.join(STAGE, 'src', dirs[i]), { recursive: true, force: true }); fs.cpSync(g, path.join(STAGE, 'src', dirs[i]), { recursive: true }); errors.length = 0; }
        try { await go(); await page.sleep(300); const e = errors.find(l => /^\[exception\]|WGSL |BOOT |Invalid/.test(l)); if (e) throw new Error(e.slice(0, 200)); if (i < 0) { fs.rmSync(GOOD, { recursive: true, force: true }); fs.cpSync(path.join(STAGE, 'src'), path.join(GOOD, 'src'), { recursive: true }); } return; } catch (e) { if (i === dirs.length - 1) throw e; } } throw new Error('no working stage'); },
    eval: async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    waitFor: async (expr, ms = 45000) => { const t0 = Date.now(); for (;;) { let v; try { v = await page.eval(expr); } catch {} if (v) return v; const bad = errors.find(l => /^\[exception\]|WGSL |parsing WGSL|BOOT |DEVICE LOST/.test(l)); if (bad && page.failFast !== false) { await new Promise(r => setTimeout(r, 600)); throw new Error('page error: ' + bad.slice(0, 200)); } if (Date.now() - t0 > ms) throw new Error('waitFor timeout: ' + expr); await new Promise(r => setTimeout(r, 100)); } },
    png: async f => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); console.log('saved', path.resolve(f)); },
    jpg: async (f, q = 92) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: q }); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); console.log('saved', path.resolve(f)); },
    key: async (type, code, key = code, vk = 0) => send('Input.dispatchKeyEvent', { type: type === 'down' ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }),
    mouse: async (type, x, y, button = 'left', extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: type === 'mouseMoved' ? 0 : 1, ...extra }),
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    close: async () => { try { await Promise.race([send('Browser.close', {}, undefined), new Promise(r => setTimeout(r, 1500))]); } catch {} try { ws.close(); } catch {} srv.close(); srv.closeAllConnections?.(); await new Promise(r => setTimeout(r, 400)); try { child.kill(); } catch {} try { if (staged) fs.rmSync(STAGE, { recursive: true, force: true }); } catch {} try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 }); } catch {} },
  };
  return page;
}
