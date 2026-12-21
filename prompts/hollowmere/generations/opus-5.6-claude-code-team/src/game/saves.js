// Worlds in IndexedDB. OWNER: agent C.
let dbp; const open = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open('hollowmere', 1); r.onupgradeneeded = () => { r.result.createObjectStore('worlds', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('worlds', mode), q = fn(t.objectStore('worlds')); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
export const Saves = {
  list: async () => { try { return (await run('readonly', s => s.getAll())).sort((a, b) => b.played - a.played); } catch { return []; } },
  get: id => run('readonly', s => s.get(id)), put: w => run('readwrite', s => s.put(w)), del: id => run('readwrite', s => s.delete(id)),
};
export function seedFrom(text) { const t = String(text).trim(); if (/^\d{1,9}$/.test(t)) return +t; let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0) % 1000000000; }
// main.js may call this before it creates the World, so that Continue needs no reload: {seed, id} of the last played world or null
export async function bootInfo() { const q = new URLSearchParams(location.search), id = q.get('world'); const all = await Saves.list(); const w = id ? all.find(a => a.id === id) : all[0]; return w ? { seed: w.seed, id: w.id } : null; }
