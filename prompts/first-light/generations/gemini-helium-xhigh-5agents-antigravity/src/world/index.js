async function loadManifest() {
  try {
    const res = await fetch('/__manifest.json', { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch {
    // Plain static server fallback
  }
  return null;
}

function getQueryFlags() {
  const params = new URLSearchParams(window.location.search);
  const forceStubs = new Set(
    (params.get('stub') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const realOnly = params.get('realOnly') === '1';
  return { forceStubs, realOnly };
}

export async function createWorld({ renderer, seed = 42 } = {}) {
  const THREE = await import('three');
  const manifest = await loadManifest();
  const { forceStubs, realOnly } = getQueryFlags();

  let shipMod = null;
  let shipSource = 'stub';
  const hasRealShip = !forceStubs.has('ship') && (manifest ? Boolean(manifest.ship) : true);
  if (hasRealShip) {
    try {
      const m = await import('./ship/index.js');
      if (typeof m.createShip === 'function') {
        shipMod = m;
        shipSource = 'real';
      }
    } catch (err) {
      if (realOnly) throw new Error(`Failed to load real ship module: ${err.message}`);
      console.warn('[world] Falling back to stub ship:', err);
    }
  }
  if (!shipMod) {
    if (realOnly) throw new Error('realOnly=1 set, but src/world/ship/index.js is unavailable');
    shipMod = await import('../stubs/ship.js');
    shipSource = 'stub';
  }

  let yardMod = null;
  let yardSource = 'stub';
  const hasRealYard = !forceStubs.has('yard') && (manifest ? Boolean(manifest.yard) : true);
  if (hasRealYard) {
    try {
      const m = await import('./yard/index.js');
      if (typeof m.createYard === 'function') {
        yardMod = m;
        yardSource = 'real';
      }
    } catch (err) {
      if (realOnly) throw new Error(`Failed to load real yard module: ${err.message}`);
      console.warn('[world] Falling back to stub yard:', err);
    }
  }
  if (!yardMod) {
    if (realOnly) throw new Error('realOnly=1 set, but src/world/yard/index.js is unavailable');
    yardMod = await import('../stubs/yard.js');
    yardSource = 'stub';
  }

  const root = new THREE.Group();
  root.name = 'FirstLightWorld';

  let shipResult;
  try {
    shipResult = await shipMod.createShip({ renderer, seed });
  } catch (err) {
    if (realOnly || shipSource === 'stub') throw err;
    console.warn('[world] createShip() failed, falling back to stub ship:', err);
    const fallback = await import('../stubs/ship.js');
    shipResult = await fallback.createShip({ renderer, seed });
    shipSource = 'stub';
  }

  // Ensure ship is in the world tree before yard queries shipAnchors
  root.add(shipResult.ship);
  root.updateMatrixWorld(true);

  let yardResult;
  try {
    yardResult = await yardMod.createYard({
      renderer,
      seed: seed + 100,
      shipAnchors: shipResult.anchors
    });
  } catch (err) {
    if (realOnly || yardSource === 'stub') throw err;
    console.warn('[world] createYard() failed, falling back to stub yard:', err);
    const fallback = await import('../stubs/yard.js');
    yardResult = await fallback.createYard({
      renderer,
      seed: seed + 100,
      shipAnchors: shipResult.anchors
    });
    yardSource = 'stub';
  }

  root.add(yardResult.root);

  const anchors = {
    weld: shipResult.anchors?.weld,
    shipCenter: shipResult.anchors?.shipCenter,
    bow: shipResult.anchors?.bow,
    stern: shipResult.anchors?.stern,
    engines: shipResult.anchors?.engines || [],
    dock: yardResult.anchors?.dock,
    planet: yardResult.anchors?.planet
  };

  function setAssembly(p) {
    if (typeof shipResult.setAssembly === 'function') shipResult.setAssembly(p);
  }

  function setPower(p) {
    if (typeof shipResult.setPower === 'function') shipResult.setPower(p);
  }

  function setClamps(p) {
    if (typeof yardResult.setClamps === 'function') yardResult.setClamps(p);
  }

  function update(t) {
    if (typeof shipResult.update === 'function') shipResult.update(t);
    if (typeof yardResult.update === 'function') yardResult.update(t);
  }

  return {
    root,
    ship: shipResult.ship,
    anchors,
    setAssembly,
    setPower,
    setClamps,
    update,
    _sources: { ship: shipSource, yard: yardSource }
  };
}
