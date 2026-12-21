// Builds model meshes on a background thread and hands the finished arrays back. OWNER: agent C.
onmessage = async e => { try { const out = {}, move = []; const put = (k, m) => { const p = m.pack(); out[k] = p; move.push(p.verts.buffer, p.idx.buffer); };
  if (e.data === 'models') { const { buildModels } = await import('./modelset.js'); const R = buildModels(); for (const k in R) if (typeof R[k] !== 'function') put(k, R[k]); }
  else { const { bodyOf } = await import('./creatures.js'); put(e.data, bodyOf(e.data)); } postMessage({ out }, move); } catch (x) { postMessage({ err: String(x?.message || x) }); } };
