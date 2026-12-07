// Export the ledger (every measured part, where it travels, proof that it came home) and the
// mind's record of the film. -> ledger/inventory.json, mind/film_trace.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open, ready, root } from './lib.mjs';

mkdirSync(join(root, 'ledger'), { recursive: true });
mkdirSync(join(root, 'mind'), { recursive: true });
const b = await open({ dsf: 1.5, query: '?render=1&samples=1' });
try {
  await ready(b.page);
  const data = await b.page.evaluate(() => {
    const core = window.__core, film = window.__film, world = window.__world;
    const m = core.model, K = world.dir.K, story = film.story;
    const { Site, Measure, Mind, V } = window.__api;
    const r2 = v => Math.round(v * 100) / 100;
    const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    const count = list => list.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {});
    const summary = model => ({
      parts: model.parts.length, parts_by_kind: count(model.parts.map(p => p.kind)), glyphs: model.glyphs.length,
      dom_nodes: model.nodes.length, dom_depth: model.maxDepth, document_px: [model.doc.w, model.doc.h],
    });
    const start = summary(m);

    // where each role goes, act by act
    const journey = {
      icon: ['lies on its card', 'lies on its card', 'its strokes uncoil', 'a creature drawn with those same strokes', 'a seat in the flower', 'recoils into the icon'],
      avatar: ['sits in its row', 'sits in its row', 'lifts out', 'a moon with the avatar gradient', 'a bead on the outer ring', 'returns to its circle'],
      image: ['stays whole', 'floats above the page', 'breaks into pixel pollen on a curl-noise wind', 'pollen drifting over the world', 'dew and golden-angle heart of the flower', 'prints itself back, left to right'],
      blob: ['soft gradient behind the hero', 'soft gradient', 'rises', 'a cloud of light in the sky', 'the glow behind the flower', 'returns to its place'],
      card: ['a card', 'a pane of glass above the page', 'glides to its plot and grows', 'a tower of the city; its layout is its windows', 'a petal in a middle whorl', 'folds back into the card'],
      big: ['a section of the page', 'a clear pane in the stack', 'unrolls as the road', 'the glowing road', 'an outer petal', 'lands as the section'],
      paper: ['the paper itself', 'the lowest pane', 'unrolls as the road', 'the glowing road', 'an outer petal', 'becomes paper again'],
      small: ['a small box', 'a raised tile', 'lies on the road', 'furniture of the road', 'a jewel in the inner rings', 'returns to its place'],
      thumb: ['the scrollbar thumb', 'wakes as a spine', 'slips away', 'absent', 'absent', 'slides back'],
    };
    const acts = ['0-4 page', '4-20 noticing and inward', '20-32 breaking out', '32-46 world', '46-54 bloom', '54-60 home'];
    const items = world.sheets.items;
    const parts = items.filter(i => i.kind === 'part').map(i => ({
      id: i.part.id, kind: i.part.kind, element: name(i.el), rect_px: [i.part.x, i.part.y, i.part.w, i.part.h].map(r2),
      role: i.role, becomes: journey[i.role === 'road' ? 'small' : i.role],
    }));

    // pose the end of the way home and read where everything really is
    const sprites = world.sheets.sprites.geometry.attributes;
    world.setSamples(1);
    world.frame(K.home1, { shutter: 0 });
    const free = sprites.iFree.array, size = sprites.iFreeSize.array;
    let partErr = 0, partSize = 0, checked = 0;
    for (const it of items) {
      if (it.kind === 'glyph' || it.role === 'icon' || it.role === 'avatar') continue;
      const hx = world.dir.localX(it.x), hy = world.dir.homeY(it.layer === 2 ? it.y + 124 : it.y), i = it.i;
      if (free[i * 4 + 3] < 0.999) continue;
      partErr = Math.max(partErr, Math.hypot(free[i * 4] - hx, free[i * 4 + 1] - hy, free[i * 4 + 2]));
      partSize = Math.max(partSize, Math.abs(size[i * 4] - it.w), Math.abs(size[i * 4 + 1] - it.h));
      checked++;
    }
    // glyphs: every measured home position must have a flying letter standing on it
    const grid = new Map();
    let letters = 0;
    for (const mesh of world.letters.meshes) {
      const p = mesh.geometry.attributes.iPos.array, n = mesh.geometry.instanceCount;
      for (let i = 0; i < n; i++) {
        const x = p[i * 4], y = p[i * 4 + 1], key = Math.round(x) + ',' + Math.round(y);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push([x, y, p[i * 4 + 2]]);
        letters++;
      }
    }
    let glyphErr = 0, glyphMissing = 0;
    for (const [x, y] of world.letters.pageHome) {
      let best = 1e9;
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++)
        for (const q of grid.get((Math.round(x) + dx) + ',' + (Math.round(y) + dy)) || []) best = Math.min(best, Math.hypot(q[0] - x, q[1] - y, q[2]));
      if (best > 1.5) glyphMissing++; else glyphErr = Math.max(glyphErr, best);
    }

    // glyphs by the DOM node that owns them
    const recs = world.letters.recs;
    const byNode = new Map();
    recs.forEach(rec => {
      const g = rec.g;
      if (!byNode.has(g.node)) byNode.set(g.node, { node: g.node, element: name(g.el), depth: g.depth, text: '', glyphs: 0, lift_off_s: [99, 0], becomes_leaf_s: [99, 0], flower_radius: [1e9, 0] });
      const n = byNode.get(g.node);
      n.glyphs++; n.text += g.ch;
      const span = (a, v) => { a[0] = r2(Math.min(a[0], v)); a[1] = r2(Math.max(a[1], v)); };
      span(n.lift_off_s, rec.release); span(n.becomes_leaf_s, rec.settle); span(n.flower_radius, rec.br);
    });

    // now play the film to its last frame, let the real page come back, and measure it again
    window.renderAt(3599 / 60);
    const again = Site.withCookie(() => Measure.collect());
    const end = summary(again);
    let moved = 0, gmoved = 0;
    again.parts.forEach((p, i) => { const q = m.parts[i]; moved = Math.max(moved, Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.w - q.w), Math.abs(p.h - q.h)); });
    again.glyphs.forEach((g, i) => { const q = m.glyphs[i]; if (g.ch !== q.ch) gmoved = 1e9; gmoved = Math.max(gmoved, Math.abs(g.x - q.x), Math.abs(g.y - q.y)); });

    const tiles = world.pixels.tiles;
    const inventory = {
      viewport_css_px: [V.w, V.h], capture_scale: devicePixelRatio,
      counts_start: { ...start, distinct_glyph_shapes: core.shapes.list.length, screenshot_pixel_tiles: world.pixels.count, tile_grid: tiles, icons_that_become_creatures: world.creatures.list.length, avatars_that_become_moons: world.creatures.avatars.length, cards_that_become_towers: world.sheets.cards.length, glyph_instances_in_flight: letters },
      counts_end: { ...end, distinct_glyph_shapes: core.shapes.list.length, screenshot_pixel_tiles: world.pixels.count },
      proof_home: {
        end_of_flight_s: r2(K.home1),
        parts_checked: checked, part_worst_distance_from_home_px: r2(partErr), part_worst_size_error_px: r2(partSize),
        glyphs_checked: world.letters.pageHome.length, glyphs_without_a_letter_within_1_5_px: glyphMissing, glyph_worst_distance_px: r2(glyphErr),
        dom_remeasured_after_last_frame: { worst_part_change_px: moved, worst_glyph_change_px: gmoved },
        pixel_tiles: 'each tile flies home to its own cell of the screenshot by construction (all weights reach 1 before the end of the flight)',
        picture: 'see handoff_diff.png (the WebGL page against the real page at t = 58) and loop_diff.png (last frame against first)',
      },
      acts,
      other_travellers: {
        dom_tree: 'the ' + start.dom_nodes + ' real elements, parent to child, grow as glowing roots under the page (thickness by subtree size), then stand up as the great tree; text nodes carry their own letters as leaves; its branches fold into the flower',
        source_code: 'the page\'s own HTML runs as light in channels on its underside, then as rivers on the ground, then as the outer ring of the flower',
        letters: 'lift off line by line, fly as a murmuration (7 nearest neighbours, mass by ink area), perch as leaves of their own DOM node, open as the spiral arms of the flower, fly home to their own pixel',
        viewport: 'the window itself appears as a frame of light as the camera leaves it',
        cursor: 'the page\'s own drawn arrow, present from the glide in until it returns to rest',
      },
      parts,
      glyphs_by_node: [...byNode.values()],
    };

    const tr = story.trace, every = 6, pick = a => Array.from({ length: Math.floor((story.N - 1) / every) + 1 }, (_, i) => +a[i * every].toPrecision(4));
    const trace = {
      sample_hz: 60 / every, seed: 7, reservoir: Mind.N, horizon_steps: Mind.H, thresholds: Mind.THRESHOLDS, live: Mind.LIVE,
      stage_names: ['notices', 'looks inward', 'breaks out', 'builds a world', 'blooms', 'goes home'], stage_times_s: story.T,
      wake: pick(tr.wake), loss_cursor: pick(tr.lossC), loss_self: pick(tr.lossS), learning_progress: pick(tr.progress), stimulation: pick(tr.stim), self_accuracy: pick(tr.selfAcc),
    };
    return { inventory, trace, gpu: core.gpu };
  });
  writeFileSync(join(root, 'ledger', 'inventory.json'), JSON.stringify(data.inventory, null, 1));
  writeFileSync(join(root, 'mind', 'film_trace.json'), JSON.stringify(data.trace));
  console.log(JSON.stringify(data.inventory.counts_start), '\n', JSON.stringify(data.inventory.counts_end), '\n', JSON.stringify(data.inventory.proof_home, null, 1));
  console.log('stage times', data.trace.stage_times_s.map(v => v.toFixed(2)).join(', '), '\n', data.gpu);
  console.log('errors:', b.errors.length ? b.errors : 'none');
} finally { await b.close(); }
