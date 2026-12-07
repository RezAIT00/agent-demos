/* measuring the page: every glyph, box, icon, image and DOM node, from the real layout */
const Measure = (() => {
  const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TITLE', 'HEAD', 'TEMPLATE', 'NOSCRIPT']);
  const HOVERABLE = '.btn,.card.feature,.nav-links a,.signin,.faq-item';

  const fontAscentCache = new Map();
  const mcv = document.createElement('canvas').getContext('2d');
  function fontMetrics(font) {
    let m = fontAscentCache.get(font);
    if (!m) { mcv.font = font; const t = mcv.measureText('Hxg'); m = { a: t.fontBoundingBoxAscent, d: t.fontBoundingBoxDescent }; fontAscentCache.set(font, m); }
    return m;
  }
  const px = v => parseFloat(v) || 0;

  function splitTop(s) {
    const out = []; let d = 0, last = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '(') d++; else if (c === ')') d--;
      else if (c === ',' && d === 0) { out.push(s.slice(last, i).trim()); last = i + 1; }
    }
    out.push(s.slice(last).trim());
    return out.filter(Boolean);
  }

  function boxStyle(cs) {
    const bg = U.parseColor(cs.backgroundColor);
    const images = cs.backgroundImage === 'none' ? [] : splitTop(cs.backgroundImage);
    const borders = ['Top', 'Right', 'Bottom', 'Left'].map(s => ({ w: px(cs['border' + s + 'Width']), c: U.parseColor(cs['border' + s + 'Color']), s: cs['border' + s + 'Style'] }))
      .map(b => (b.s === 'none' || !b.c[3]) ? { w: 0, c: b.c } : b);
    const radius = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(s => cs['border' + s + 'Radius']);
    const shadows = cs.boxShadow === 'none' ? [] : splitTop(cs.boxShadow).map(str => {
      const col = str.match(/rgba?\([^)]*\)/); const nums = str.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) || [];
      return { c: U.parseColor(col ? col[0] : 'black'), x: px(nums[0]), y: px(nums[1]), blur: px(nums[2]), spread: px(nums[3]), inset: str.includes('inset') };
    });
    return { bg, images, borders, radius, shadows };
  }
  const visible = s => s.bg[3] > 0 || s.images.length || s.borders.some(b => b.w > 0) || s.shadows.length;

  function layerOf(el) {
    if (el.closest('#cookie')) return 2;
    if (el.closest('#nav')) return 1;
    if (el.closest('#sbar')) return 3;
    return 0;
  }

  function svgShapes(svg) {
    const vb = (svg.getAttribute('viewBox') || '0 0 24 24').split(/[\s,]+/).map(Number);
    const shapes = [];
    for (const p of svg.querySelectorAll('path')) {
      const cs = getComputedStyle(p);
      shapes.push({
        d: p.getAttribute('d'),
        fill: cs.fill === 'none' ? null : U.parseColor(cs.fill),
        stroke: cs.stroke === 'none' ? null : U.parseColor(cs.stroke),
        width: px(cs.strokeWidth), cap: cs.strokeLinecap, join: cs.strokeLinejoin,
      });
    }
    return { vb, shapes };
  }

  // sample every subpath of an SVG shape into polylines, in viewBox units
  function samplePath(d, step = 0.25) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.appendChild(path); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.appendChild(svg);
    // split into absolute subpaths so relative moves keep their anchor
    const subs = d.match(/[Mm][^Mm]*/g) || [d];
    const lines = [];
    let acc = '';
    for (const s of subs) {
      path.setAttribute('d', acc || 'M0 0');
      const prevLen = acc ? path.getTotalLength() : 0;
      acc += s;
      path.setAttribute('d', acc);
      const len = path.getTotalLength();
      const n = Math.max(2, Math.ceil((len - prevLen) / step) + 1);
      const pts = [];
      for (let i = 0; i < n; i++) { const p = path.getPointAtLength(prevLen + 1e-3 + (len - prevLen - 2e-3) * i / (n - 1)); pts.push([p.x, p.y]); }
      lines.push(pts);
    }
    svg.remove();
    return lines;
  }

  function collect() {
    const sx = scrollX, sy = scrollY;
    const parts = [], glyphs = [], nodes = [];
    let nodeId = 0;
    const rectOf = (r, layer) => layer === 0 ? { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height } : { x: r.left, y: r.top, w: r.width, h: r.height };

    function textGlyphs(tn, el, nid, depth, layer, opacity) {
      const cs = getComputedStyle(el);
      const color = U.parseColor(cs.color);
      const font = `${cs.fontStyle === 'italic' ? 'italic ' : ''}${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const size = px(cs.fontSize), fm = fontMetrics(font);
      const upper = cs.textTransform === 'uppercase';
      const range = document.createRange();
      const s = tn.data;
      let count = 0;
      for (let i = 0; i < s.length;) {
        const cp = s.codePointAt(i), n = cp > 0xffff ? 2 : 1;
        const ch = String.fromCodePoint(cp);
        if (!/\s/.test(ch)) {
          range.setStart(tn, i); range.setEnd(tn, i + n);
          const r = range.getClientRects()[0];
          if (r && r.width > 0) {
            const R = rectOf(r, layer);
            const baseline = R.y + (R.h - (fm.a + fm.d)) / 2 + fm.a;
            const g = { id: glyphs.length, ch: upper ? ch.toUpperCase() : ch, cp: (upper ? ch.toUpperCase() : ch).codePointAt(0), font, size, weight: +cs.fontWeight, color: [color[0], color[1], color[2]], alpha: color[3] * opacity,
              x: R.x, y: R.y, w: R.w, h: R.h, baseline, depth, node: nid, layer, el };
            if (el.classList.contains('ii-dot')) { g.dot = true; g.clipBelow = baseline + (Site.dot.cutFromBaseline || -size * .6); }
            glyphs.push(g); count++;
          }
        }
        i += n;
      }
      return count;
    }

    function walk(el, depth, parentId, opacity, order) {
      if (SKIP.has(el.tagName) || el.id === 'stage' || el.id === 'ptr') return null;
      const isSvg = el instanceof SVGElement;
      const cs = getComputedStyle(el);
      const nid = nodeId++;
      const node = { id: nid, tag: el.tagName.toLowerCase(), cls: typeof el.className === 'string' ? el.className : '', parent: parentId, depth, children: [], text: false, el };
      nodes.push(node);
      const hidden = cs.display === 'none' || cs.visibility === 'hidden';
      const layer = layerOf(el);
      const op = opacity * px(cs.opacity === '' ? 1 : cs.opacity);
      if (!hidden && !isSvg) {
        const r = el.getBoundingClientRect();
        const R = rectOf(r, layer);
        node.rect = R; node.layer = layer;
        if (r.width > 0.5 && r.height > 0.5 && el !== document.body && el !== document.documentElement && !el.classList.contains('sr-only')) {
          if (el.dataset.grid) {
            parts.push({ id: parts.length, kind: 'grid', node: nid, depth, layer, ...R, step: +el.dataset.grid, el, opacity: op });
          } else {
            const st = boxStyle(cs);
            if (visible(st)) {
              const p = { id: parts.length, kind: 'box', node: nid, depth, layer, ...R, style: st, el, opacity: op,
                margin: ['Top', 'Right', 'Bottom', 'Left'].map(d => px(cs['margin' + d])), padding: ['Top', 'Right', 'Bottom', 'Left'].map(d => px(cs['padding' + d])) };
              if (el.matches(HOVERABLE)) p.hoverable = true;
              parts.push(p);
            }
          }
        }
        if (el.tagName === 'CANVAS') {
          parts.push({ id: parts.length, kind: 'image', node: nid, depth, layer, ...R, radius: px(cs.borderTopLeftRadius), source: el, el, opacity: op });
        }
      }
      if (el.tagName.toLowerCase() === 'svg') {
        if (!hidden) {
          const r = el.getBoundingClientRect();
          if (r.width > 0.5) {
            const R = rectOf(r, layer);
            node.rect = R; node.layer = layer;
            const sh = svgShapes(el);
            const creature = el.dataset.creature || (el.classList.contains('mark') ? 'mark' : el.closest('.logo-row') ? 'jelly' : el.closest('.social') ? 'minnow' : null);
            parts.push({ id: parts.length, kind: 'icon', node: nid, depth, layer, ...R, ...sh, creature, el, opacity: op });
          }
        }
      }
      const kids = [];
      for (const c of el.childNodes) {
        if (c.nodeType === 1) {
          if (isSvg || el.tagName.toLowerCase() === 'svg') { // svg children are shapes of the icon
            const cid = nodeId++;
            nodes.push({ id: cid, tag: c.tagName.toLowerCase(), cls: '', parent: nid, depth: depth + 1, children: [], text: false, el: c });
            node.children.push(cid);
            continue;
          }
          const k = walk(c, depth + 1, nid, op);
          if (k !== null) node.children.push(k);
        } else if (c.nodeType === 3 && c.data.trim().length) {
          const tid = nodeId++;
          const tnode = { id: tid, tag: '#text', cls: '', parent: nid, depth: depth + 1, children: [], text: true, chars: c.data.trim(), el: null };
          nodes.push(tnode); node.children.push(tid);
          if (!hidden) {
            const start = glyphs.length;
            textGlyphs(c, el, tid, depth + 1, layer, op);
            tnode.glyphs = [start, glyphs.length];
            if (glyphs.length > start) tnode.rect = { x: glyphs[start].x, y: glyphs[start].y, w: glyphs[glyphs.length - 1].x + glyphs[glyphs.length - 1].w - glyphs[start].x, h: glyphs[start].h };
          }
        }
      }
      return nid;
    }

    // the scrollbar and its thumb are page elements too
    walk(document.body, 0, -1, 1);

    // subtree sizes for the tree's pipe model
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      n.size = 1 + n.children.reduce((a, c) => a + nodes[c].size, 0);
    }
    // paint order: flow, then sticky navigation, cookie banner, scrollbar
    parts.sort((a, b) => a.layer - b.layer || a.id - b.id);
    parts.forEach((p, i) => p.id = i);

    const doc = { w: document.documentElement.clientWidth, h: document.documentElement.scrollHeight, vw: innerWidth, vh: innerHeight };
    return { parts, glyphs, nodes, doc, maxDepth: Math.max(...nodes.map(n => n.depth)) };
  }

  // hover appearance of an element, read from the stylesheet itself
  function hoverStyle(el) {
    el.classList.add('is-hover');
    const st = boxStyle(getComputedStyle(el));
    const r = el.getBoundingClientRect();
    el.classList.remove('is-hover');
    return { style: st, dx: r.left - el.getBoundingClientRect().left, dy: r.top - el.getBoundingClientRect().top };
  }

  // every distinct colour and gradient in the stylesheet, as the page computes them
  function palette() {
    const colors = new Map(), gradients = [];
    const add = s => { const c = U.parseColor(s); if (c[3] > 0.3) colors.set(U.css(c, 1), c.slice(0, 3)); };
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules) {
        const text = rule.cssText;
        for (const m of text.matchAll(/(linear|radial)-gradient\(((?:[^()]|\([^()]*\))*)\)/g)) {
          const stops = [...m[2].matchAll(/#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/g)].map(x => U.parseColor(x[0]));
          if (stops.length >= 2) gradients.push({ kind: m[1], stops, source: m[0] });
        }
        for (const m of text.matchAll(/#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/g)) add(m[0]);
      }
    }
    return { colors: [...colors.values()], gradients };
  }

  return { collect, hoverStyle, boxStyle, samplePath, splitTop, palette, fontMetrics };
})();
