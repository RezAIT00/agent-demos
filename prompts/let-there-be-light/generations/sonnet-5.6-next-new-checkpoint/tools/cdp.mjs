// Minimal Chrome DevTools Protocol driver (no libraries). Used only for rendering and checks.
import { spawn } from 'node:child_process';
import { rmSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

export async function launch(opts = {}) {
  const exe = BROWSERS.find(existsSync);
  const profile = path.join(ROOT, 'work', 'chrome-' + process.pid + '-' + Math.floor(Math.random() * 1e6));
  mkdirSync(profile, { recursive: true });
  const args = [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-component-update',
    '--disable-background-networking', '--disable-sync', '--metrics-recording-only', '--disable-default-apps',
    '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu',
    '--disable-gpu-watchdog', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--allow-file-access-from-files', '--mute-audio',
    '--window-size=1920,1080', '--hide-scrollbars', 'about:blank',
  ];
  const proc = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const to = setTimeout(() => reject(new Error('browser did not start: ' + buf.slice(-2000))), 30000);
    proc.stderr.on('data', d => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(to); resolve(m[1]); }
      if (buf.length > 20000) buf = buf.slice(-4000);
    });
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Runtime.enable', {}, sessionId);
  await send('Page.enable', {}, sessionId);
  await send('Log.enable', {}, sessionId);
  const logs = [];
  listeners.push(msg => {
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map(a => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' ');
      logs.push(`[${msg.params.type}] ${text}`);
      if (opts.echo !== false) console.log(`  page ${msg.params.type}: ${text.slice(0, 3000)}`);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      const text = (d.exception && d.exception.description) || d.text;
      logs.push('[exception] ' + text);
      console.log('  page exception: ' + String(text).slice(0, 3000));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level !== 'verbose') {
      logs.push(`[log ${msg.params.entry.level}] ${msg.params.entry.text}`);
      if (opts.echo !== false) console.log(`  page log ${msg.params.entry.level}: ${msg.params.entry.text.slice(0, 2000)}`);
    }
  });
  const evaluate = async (expression, timeoutMs = 600000) => {
    // the timer is cleared: a pending timeout would keep every result (4 MB per frame) alive until it fired
    let timer;
    const r = await Promise.race([
      send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('evaluate timeout')), timeoutMs); timer.unref(); }),
    ]).finally(() => clearTimeout(timer));
    if (r.exceptionDetails) {
      throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    }
    return r.result.value;
  };
  const goto = async (file, query = '') => {
    const url = pathToFileURL(file).href + query;
    const loaded = new Promise(res => {
      const l = msg => { if (msg.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(l), 1); res(); } };
      listeners.push(l);
    });
    await send('Page.navigate', { url }, sessionId);
    await loaded;
  };
  const close = async () => {
    try { await Promise.race([send('Browser.close'), new Promise(r => setTimeout(r, 3000))]); } catch {}
    try { ws.close(); } catch {}
    await new Promise(r => { if (proc.exitCode !== null) r(); else { proc.once('exit', r); setTimeout(() => { try { proc.kill(); } catch {} r(); }, 4000); } });
    for (let i = 0; i < 10; i++) {
      try { rmSync(profile, { recursive: true, force: true }); break; } catch { await new Promise(r => setTimeout(r, 300)); }
    }
  };
  return { send, evaluate, goto, close, logs, sessionId, proc };
}
