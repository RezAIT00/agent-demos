/* boot */
Site.init();
if (new URLSearchParams(location.search).has('render')) {
  document.documentElement.classList.add('render');
  let film = null, core = null;
  window.ready = (async () => {
    core = await Core.load({ scale: devicePixelRatio });
    film = await Film.build(core);
    const samples = +(new URLSearchParams(location.search).get('samples') || 24);
    const world = await World.create(core, film.story, { samples });
    film.setWorld(world);
    window.__core = core; window.__film = film; window.__world = world;
    window.__info = () => ({ gpu: core.gpu, parts: core.model.parts.length, glyphs: core.model.glyphs.length, nodes: core.model.nodes.length, depth: core.model.maxDepth, pages: core.painted.atlas.pages.length, shapes: core.shapes.list.length, T: film.story.T, raw: film.story.raw });
    window.__calibrate = () => Story.calibrate(core.model, core.flat);
    window.__api = { Site, Measure, Mind, V };
    return true;
  })();
  window.renderAt = t => film.renderAt(t);
  window.renderAudio = async () => {
    await window.ready;
    const a = await Voice.render(Voice.facts(core, film, window.__world));
    window.__audio = { lufs: a.lufs, truePeak: a.truePeak };
    return Voice.wav(a);
  };
} else Live.start();
