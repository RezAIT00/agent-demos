/* loading three.js, measuring and repainting the page, and the shared renderer */
const Core = (() => {
  async function load({ scale = Math.min(2, devicePixelRatio || 1), progress = () => {} } = {}) {
    const THREE = await import('three');
    await document.fonts.ready;
    V.w = innerWidth; V.h = innerHeight;
    Site.placeDot();
    const model = Site.withCookie(() => Measure.collect());
    progress(0.1);
    const shapes = await Paint.glyphShapes(THREE, model.glyphs);
    progress(0.35);
    const painted = await Paint.build(model, scale);
    progress(0.55);

    let canvas = document.getElementById('stage');
    if (!canvas) { canvas = document.createElement('canvas'); canvas.id = 'stage'; document.body.appendChild(canvas); }
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setPixelRatio(1);
    renderer.setSize(Math.round(innerWidth * scale), Math.round(innerHeight * scale), false);
    renderer.autoClear = false;
    renderer.sortObjects = true;

    const textures = painted.atlas.pages.map(p => {
      const t = new THREE.CanvasTexture(p.c);
      t.flipY = false; t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      return t;
    });
    const flat = Site.withCookie(() => Flat.create(THREE, model, painted, shapes, textures));
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return { THREE, model, shapes, painted, textures, renderer, canvas, flat, gpu, scale };
  }
  return { load };
})();
