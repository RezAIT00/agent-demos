/* the flat stages: noticing, and the first look inward */
const FlatShow = (() => {
  const C = { brand: U.hex('#5457e5'), violet: U.hex('#8b5cf6'), coral: U.hex('#ff7a59'), amber: U.hex('#ffb938'), teal: U.hex('#10b9a6'), pink: U.hex('#f45ba0') };

  function create(core, story) {
    const { model, flat } = core;
    const S = flat.S;
    const body = story.body;
    const primaries = model.parts.filter(p => p.kind === 'box' && p.el.matches('.btn-primary'));
    const groupIndex = p => flat.groups.findIndex(g => g && g.el === p.el.closest('.btn,.card,.pill,.shot-frame,.cookie'));
    const primaryGroups = primaries.map(groupIndex);
    const boxes = model.parts.filter(p => p.kind === 'box' && p.w > 20 && p.h > 14 && !p.el.matches('.blob,.sbar,.sbar i,.ii-shadow,body,main,.hero-bg'));
    const hoverPartMap = body.hovers.map(h => model.parts[h.id]);
    const NAV = Math.max(...model.parts.filter(p => p.layer === 1 && p.kind === 'box').map(p => p.y + p.h));

    // o: {t, snap, gain, boxModel, rest, cursor, scroll, cookieHide, pointer}
    function render(t, renderer, target = null, o = {}) {
      flat.reset();
      const rest = o.rest;
      const s = rest ? null : story.sample(t);
      // before the page opens into depth, everything settles to the pose its solid copy starts from
      const settle = rest ? 0 : o.settle || 0;
      if (settle > 0) {
        for (let i = 10; i < s.length; i++) s[i] *= 1 - settle;
        for (const i of [0, 1, 2]) s[i] += (o.snap0[i] - s[i]) * settle;
        s[3] *= 1 - settle; s[6] *= 1 - settle;
      }
      const gain = rest ? 0 : U.smooth(0, 0.9, t - story.T[0]);
      let scroll = 0, banner = 0, bannerX = 0, hk = [], att = null;
      if (!rest) {
        const r = body.pose(s, o.scroll !== undefined ? { scroll: o.scroll } : {});
        scroll = r.scroll; hk = r.hk; bannerX = s[1]; banner = s[0]; att = [s[4], s[5], s[6]];
        // hovered buttons rise a pixel, as the stylesheet says
        hoverPartMap.forEach((p, i) => {
          const k = hk[i]; if (k < 0.01) return;
          if (p.el.matches('.btn-primary')) { const g = groupIndex(p); if (g > 0) flat.groupA[g].y -= k * S; }
          if (p.el.matches('.feature')) { const g = groupIndex(p); if (g > 0) flat.groupA[g].y -= 3 * k * S; }
        });
      }
      if (o.cookieHide !== undefined) { flat.uniforms.uCookie.value.set(0, Math.round(o.cookieHide * S)); banner = o.cookieHide; }
      flat.uniforms.uScroll.value = Math.round((o.scroll !== undefined ? o.scroll : scroll) * S);

      if (!rest && gain > 0) {
        // buttons cast real light onto the paper
        primaries.forEach((p, i) => {
          const g = primaryGroups[i];
          const a = g > 0 ? flat.groupA[g] : { x: 0, y: 0 };
          const hi = body.hovers.findIndex(h => h.id === p.id);
          const h = hi >= 0 ? hk[hi] : 0;
          const x = p.x * S + a.x, y = p.y * S + a.y + (p.layer === 2 ? banner * S : 0) + 7 * S;
          const pulse = 0.85 + 0.15 * Math.sin(t * 2.4 + i * 1.7);
          flat.under.push(x, y, p.w * S, p.h * S, C.violet, gain * (0.20 + 0.34 * h) * pulse, 0, (46 + 30 * h) * S, 12 * S, p.layer === 0 ? 0 : 1);
        });
        hoverPartMap.forEach((p, i) => {
          const k = hk[i]; if (k < 0.02 || p.el.matches('.btn-primary')) return;
          flat.under.push(p.x * S + (p.layer === 2 ? bannerX * S : 0), p.y * S + (p.layer === 2 ? banner * S : 0), p.w * S, p.h * S, C.brand, 0.24 * k * gain, 0, 54 * S, 16 * S, p.layer === 0 ? 0 : 1);
        });
        // the warm light of attention
        if (att) {
          const breathe = 1 + 0.05 * Math.sin(t * 3.1);
          const w = 620 * S * breathe, h = 470 * S * breathe;
          flat.under.push(att[0] * S - w / 2, att[1] * S - h / 2, w, h, C.amber, gain * 0.27 * att[2], 1, 0, 0, 1);
          flat.under.push(att[0] * S - w / 4, att[1] * S - h / 4, w / 2, h / 2, C.coral, gain * 0.12 * att[2], 1, 0, 0, 1);
        }
        // the scrollbar wakes as a spine
        const th = flat.thumbAt(scroll);
        const spine = Math.max(0, Math.min(1, s[3] * 1.25)) * gain;
        const stretch = 1 + spine * 1.5;
        const top = U.clamp(th.y - th.h * (stretch - 1) * 0.35, 2, V.h - 2 - th.h * stretch);
        flat.spineU.uThumb.value.set((V.w - 13 + 3) * S, top * S, 8 * S, th.h * stretch * S);
        flat.spineU.uSpine.value = spine;
        flat.spineU.uTime.value = t;
      } else {
        const th = flat.thumbAt(scroll);
        flat.spineU.uThumb.value.set((V.w - 13 + 3) * S, th.y * S, 8 * S, th.h * S);
      }

      // box model: margins, padding and content light up, spreading out from the visitor
      if (o.boxModel > 0 && o.cursor) {
        const cx = o.cursor.x, cy = o.cursor.y + scroll;
        const age = t - story.T[1];
        let n = 0;
        const ck = story.body.anchors.cookie;
        const underCookie = r => r.layer === 0 && r.y - scroll + r.h > ck.cy - ck.h / 2 + banner && r.y - scroll < ck.cy + ck.h / 2 + banner && r.x < ck.cx + ck.w / 2 && r.x + r.w > ck.cx - ck.w / 2 && r.w < 900;
        for (const p of boxes) {
          const sy = p.layer === 0 ? scroll : 0;
          const y = p.y - sy;
          if (y > V.h + 20 || y + p.h < -20) continue;
          const d = Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - (p.layer === 0 ? cy : o.cursor.y));
          const k = U.smooth(0, 0.35, age - d / 1700) * o.boxModel;
          if (k <= 0.01 || underCookie(p)) continue;
          const fixed = p.layer === 0 ? 0 : 1;
          const oy = p.layer === 2 ? banner : 0, ox = p.layer === 2 ? bannerX : 0;
          // nothing glows through the header that covers it
          if (p.layer === 0 && y < NAV) continue;
          const r = parseFloat(p.style.radius[0]) || 0;
          const m = p.margin, pd = p.padding;
          if (m.some(v => v > 4)) flat.over.push((p.x + ox - Math.max(0, m[3])) * S, (p.y + oy - Math.max(0, m[0])) * S, (p.w + Math.max(0, m[1]) + Math.max(0, m[3])) * S, (p.h + Math.max(0, m[0]) + Math.max(0, m[2])) * S, C.coral, 0.9 * k, 2, 14 * S, 2 * S, fixed);
          flat.over.push((p.x + ox) * S, (p.y + oy) * S, p.w * S, p.h * S, C.amber, 1.0 * k, 2, 14 * S, Math.min(r, p.h / 2) * S, fixed);
          if (pd.some(v => v > 4)) {
            const big = p.w * p.h > 200000;
            flat.over.push((p.x + ox + pd[3]) * S, (p.y + oy + pd[0]) * S, Math.max(2, p.w - pd[1] - pd[3]) * S, Math.max(2, p.h - pd[0] - pd[2]) * S, C.teal, (big ? 0.55 : 1.0) * k, big ? 2 : 3, 14 * S, 3 * S, fixed);
          }
          if (++n > 280) break;
        }
        // content boxes of text lines
        const lines = o.lines || [];
        for (const L of lines) {
          if (n > 640) break;
          const y = L.y - (L.layer === 0 ? scroll : 0);
          if (y > V.h + 20 || y + L.h < -20) continue;
          const d = Math.hypot(L.x + L.w / 2 - cx, L.y + L.h / 2 - (L.layer === 0 ? cy : o.cursor.y));
          const k = U.smooth(0, 0.35, age - 0.25 - d / 1700) * o.boxModel;
          if (k <= 0.01 || underCookie(L) || (L.layer === 0 && y < NAV)) continue;
          flat.over.push((L.x - 2 + (L.layer === 2 ? bannerX : 0)) * S, (L.y + (L.layer === 2 ? banner : 0)) * S, (L.w + 4) * S, L.h * S, C.brand, 0.85 * k, 2, 12 * S, 3 * S, L.layer === 0 ? 0 : 1);
          n++;
        }
      }

      const c = o.cursor;
      if (c && o.pointer !== false && c.present) flat.setPointer(c.x, c.y, c.press);
      else flat.setPointer(-100, -100, 0, false);
      flat.commit();
      flat.render(renderer, target);
    }

    return { render };
  }

  // one box per rendered line of text
  function textLines(model) {
    const lines = [];
    let cur = null;
    for (const g of model.glyphs) {
      if (cur && cur.node === g.node && Math.abs(cur.baseline - g.baseline) < 2) { cur.w = g.x + g.w - cur.x; continue; }
      cur = { node: g.node, baseline: g.baseline, x: g.x, y: g.y, w: g.w, h: g.h, layer: g.layer };
      lines.push(cur);
    }
    return lines;
  }

  return { create, textLines };
})();
