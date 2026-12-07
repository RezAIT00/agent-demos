// Effects, each drawn the way its style would draw it. Everything is a pure function of age.

const INKC = '#0b0909';

function jagStar(c, n, r0, r1, seed, rot0 = 0) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot0 + (i / (n * 2)) * TAU + (hash2(seed, i) - 0.5) * (0.8 / n);
    const r = i % 2 ? r0 * (0.75 + 0.5 * hash2(seed + 1, i)) : r1 * (0.55 + 0.75 * hash2(seed + 2, i));
    pts.push(at(c, a, r));
  }
  return pts;
}

function starGlint(g, c, r, color = '#ffffff', a = 1) {
  const pts = [];
  for (let i = 0; i < 8; i++) pts.push(at(c, (i / 8) * TAU, i % 2 ? r * 0.13 : r));
  fill(g, pts, color, a);
}

// The burst where steel meets steel. age in seconds, s = size multiplier, dir = angle of the force.
function impactBurst(g, style, c, age, s, seed, dir = 0) {
  if (age < 0) return;
  const k = E.out3(clamp(age / 0.18));
  const fade = clamp(1 - (age - 0.12) / 0.34);
  if (fade <= 0) return;
  g.save();
  if (style === 'saku') {
    glow(g, c, 330 * s * (0.6 + k * 0.6), '#ff9a3c', 0.75 * fade);
    glow(g, c, 160 * s, '#fff6d8', fade);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = dir + Math.PI / 2 + (i * Math.PI) / 2 + 0.22;
      const L = (i % 2 ? 330 : 620) * s * (0.4 + k);
      brush(g, [c, at(c, a, L)], (u) => (1 - u) * 30 * s * fade, '#fff2c8', fade);
    }
    g.globalCompositeOperation = 'source-over';
    fill(g, jagStar(c, 9, 34 * s, 150 * s * (0.5 + k), seed), '#fffdf0', fade);
    brush(g, [at(c, dir + 0.22, -520 * s * k), at(c, dir + 0.22, 520 * s * k)], swell(14 * s * fade), '#ffffff', fade);
  } else if (style === 'paint') {
    glow(g, c, 290 * s * (0.5 + k), '#ffd890', 0.8 * fade);
    fill(g, jagStar(c, 10, 40 * s, 185 * s * (0.45 + k * 0.6), seed), '#d4601c', 0.92 * fade);
    fill(g, jagStar(c, 10, 30 * s, 142 * s * (0.45 + k * 0.6), seed), '#ffd878', fade);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.3;
      brush(g, [at(c, a, 30 * s), at(c, a, (130 + (i % 2) * 150) * s * (0.4 + k))], swell(15 * s * fade), '#fff6d4', fade);
    }
    circle(g, c, 44 * s * fade, '#fffbe8');
  } else if (style === 'ink') {
    const rr = 190 * s * (0.45 + k * 0.7);
    fill(g, jagStar(c, 17, rr * 0.45, rr * 1.7, seed), INKC, fade);
    fill(g, jagStar(c, 13, rr * 0.3, rr * 0.95, seed + 5, 0.2), '#fbf9f4', fade);
    starGlint(g, c, rr * 1.3, '#fbf9f4', fade);
    starGlint(g, c, rr * 0.5, INKC, fade * 0.9);
    circle(g, c, rr * 0.12, '#fbf9f4', fade);
  } else if (style === 'toon') {
    const pop = E.back(clamp(age / 0.16));
    const rr = 165 * s * pop;
    for (const [col, m] of [['#ff5a2a', 1], ['#ffe437', 0.72], ['#ffffff', 0.4]]) {
      const p = jagStar(c, 11, rr * 0.62 * m, rr * 1.25 * m, 5, age * 1.4);
      fill(g, p, col, fade > 0.35 ? 1 : fade * 2.8);
      line(g, p, 7, '#17101c', true, fade > 0.35 ? 1 : fade * 2.8);
    }
    for (let i = 0; i < 5; i++) {
      const p = at(c, i * 1.26 + 0.5 + age * 3, rr * (1.4 + age * 2.2));
      const st = [];
      for (let j = 0; j < 10; j++) st.push(at(p, (j / 10) * TAU + age * 8, (j % 2 ? 11 : 27) * s));
      fill(g, st, '#ffe437', fade);
      line(g, st, 5, '#17101c', true, fade);
    }
  } else if (style === 'dead') {
    for (let i = 0; i < 3; i++) {
      const a = i * 1.05 + 0.2;
      line(g, boil([at(c, a, -30 * s), at(c, a, 30 * s)], seed + i, 3, 0.1, false), 3.4, '#34323a', false, fade);
    }
  } else if (style === 'grim') {
    glow(g, c, 260 * s * (0.5 + k), '#ffc888', 0.55 * fade);
    const rr = 160 * s * (0.5 + k);
    fill(g, jagStar(c, 15, rr * 0.4, rr * 1.8, seed), '#0a0508', fade);
    fill(g, jagStar(c, 12, rr * 0.3, rr * 1.1, seed + 3, 0.3), '#ffe9c8', fade);
    fill(g, jagStar(c, 8, rr * 0.14, rr * 0.55, seed + 8), '#ffffff', fade);
    for (let i = 0; i < 40; i++) {
      const a = hash2(seed, i) * TAU, d = rr * (0.9 + hash2(seed + 4, i) * 1.4);
      brush(g, [at(c, a, d * 0.5), at(c, a, d)], taper(9 * s, 0.9, 0.05), '#0a0508', fade * 0.9);
    }
  } else if (style === 'wood') {
    const rr = 150 * s * (0.55 + E.out2(clamp(age / 0.2)) * 0.5);
    const flame = (col, m, rot0, line_ = true) => {
      const pts = [];
      for (let i = 0; i < 12; i++) {
        const a = rot0 + (i / 12) * TAU;
        pts.push(at(c, a, rr * 0.46 * m), at(c, a + 0.16, rr * 0.98 * m), [...at(c, a + 0.42, rr * 1.4 * m), 1], at(c, a + 0.4, rr * 0.86 * m));
      }
      const p = spline(pts, true, 6);
      fill(g, p, col, fade > 0.4 ? 1 : fade * 2.5);
      if (line_) line(g, p, 3, '#171210', true, fade > 0.4 ? 1 : fade * 2.5);
    };
    flame('#c8402a', 1, 0.1);
    flame('#e8a23c', 0.68, 0.4);
    flame('#f6ecd0', 0.4, 0.2);
    for (const m of [1.65, 1.82]) line(g, ellipsePts(c, rr * m, rr * m, 0, 60), 4, '#f6ecd0', true, fade * 0.9);
  }
  g.restore();
}

// Sparks and chips thrown from the contact.
function sparks(g, style, c, age, s, seed, dir = 0, count = 60) {
  if (age < 0 || age > 0.9) return;
  const r = RNG(seed);
  g.save();
  if (style === 'saku' || style === 'grim') g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const side = r() < 0.5 ? 1 : -1;
    const a = dir + (side > 0 ? 0 : Math.PI) + (r() - 0.5) * 2.1;
    const v = (500 + r() * 2100) * s;
    const life = 0.22 + r() * 0.55;
    if (age > life) { r(); continue; }
    const dec = 4.2;
    const pos = (t) => {
      const d = (v * (1 - Math.exp(-dec * t))) / dec;
      return [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d + 900 * t * t * s];
    };
    const p = pos(age), q = pos(Math.max(0, age - 0.035));
    const f = 1 - age / life;
    const w = (1.5 + r() * 4.5) * s * f;
    if (style === 'saku') brush(g, [q, p], (u) => w * 1.3 * u + 0.4, r() < 0.4 ? '#ffffff' : r() < 0.6 ? '#ffd25a' : '#ff7a2a');
    else if (style === 'grim') brush(g, [q, p], (u) => w * u + 0.4, r() < 0.5 ? '#fff4dc' : '#ffb060');
    else if (style === 'paint') circle(g, p, w * 0.8, r() < 0.5 ? '#fff2c0' : '#ffc870', f);
    else if (style === 'ink') brush(g, [q, p], (u) => w * 1.2 * u + 0.4, INKC);
    else if (style === 'toon') {
      if (i % 4) continue;
      circle(g, p, w * 1.7 + 2.5, '#17101c');
      circle(g, p, w * 1.7, '#ffe437');
    } else if (style === 'wood') {
      if (i % 2) continue;
      circle(g, p, w * 1.3, r() < 0.5 ? '#f6ecd0' : '#c8402a');
    } else if (style === 'dead') {
      if (i % 12) continue;
      line(g, [q, p], 2.4, '#34323a');
    }
  }
  g.restore();
}

// Radial ring lines of a shockwave (the bending itself happens in the post pass).
function shockLines(g, style, c, age, s) {
  if (age < 0 || age > 0.55) return;
  const R2 = 90 + E.out3(age / 0.55) * 1500 * s;
  const f = 1 - age / 0.55;
  const ring = ellipsePts(c, R2, R2 * 0.82, 0, 90);
  if (style === 'saku' || style === 'paint' || style === 'grim') {
    line(g, ring, 3 + 10 * f * s, '#ffffff', true, f * (style === 'paint' ? 0.45 : 0.8));
    if (style !== 'paint') line(g, ellipsePts(c, R2 * 0.86, R2 * 0.7, 0, 80), 2 + 4 * f, style === 'grim' ? '#0a0508' : '#ffd890', true, f * 0.7);
  } else if (style === 'ink' || style === 'toon') {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      brush(g, ellipsePts(c, R2, R2 * 0.82, 0, 6, a, a + (TAU / n) * 0.62), swell((style === 'toon' ? 12 : 16) * f * s + 1), style === 'toon' ? '#17101c' : INKC, f);
    }
  } else if (style === 'wood') {
    line(g, ring, 3, '#f6ecd0', true, f);
    line(g, ellipsePts(c, R2 * 0.93, R2 * 0.76, 0, 80), 2, '#c8402a', true, f);
  }
}

// Directional speed lines streaming across the frame.
function speedLines(g, style, angle, strength, seed, c = [W / 2, H / 2]) {
  if (strength <= 0) return;
  const col = style === 'ink' || style === 'toon' || style === 'dead' ? INKC : style === 'wood' ? '#f6ecd0' : '#ffffff';
  const r = RNG(seed);
  const d = [Math.cos(angle), Math.sin(angle)], n = [-d[1], d[0]];
  const count = style === 'ink' ? 150 : style === 'dead' ? 6 : style === 'toon' ? 26 : 80;
  for (let i = 0; i < count; i++) {
    const off = (r() - 0.5) * 1500, along = (r() - 0.5) * 2400;
    // keep the middle readable
    if (Math.abs(off) < 150 && r() < 0.7) continue;
    const p = [c[0] + n[0] * off + d[0] * along, c[1] + n[1] * off + d[1] * along];
    const L = (180 + r() * 800) * (0.5 + strength * 0.5);
    brush(g, [p, [p[0] + d[0] * L, p[1] + d[1] * L]], swell((1.5 + r() * (style === 'ink' ? 9 : 6)) * (style === 'dead' ? 0.5 : 1)), col, strength * (style === 'ink' || style === 'toon' ? 1 : 0.35 + r() * 0.4));
  }
}
// Focus lines rushing in toward a point.
function focusLines(g, style, c, strength, seed, inner = 330, color) {
  if (strength <= 0) return;
  const col = color || (style === 'ink' || style === 'toon' || style === 'dead' ? INKC : style === 'wood' ? '#171210' : style === 'grim' ? '#0a0508' : '#ffffff');
  const r = RNG(seed);
  const count = style === 'ink' ? 230 : style === 'dead' ? 10 : 120;
  for (let i = 0; i < count; i++) {
    const a = r() * TAU;
    const r0 = inner * (1 + r() * 0.8), r1 = 1600;
    brush(g, [at(c, a, r1), at(c, a, r0)], taper((3 + r() * 17) * (style === 'dead' ? 0.4 : 1), 0.02, 0.98), col, strength * (style === 'ink' ? 1 : 0.55 + r() * 0.4));
  }
}

// Cracked glass radiating from a point.
function glassCracks(g, c, amount, seed, color = '#ffffff', shadow = '#000000') {
  const r = RNG(seed);
  const spokes = 17;
  const rays = [];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU + (r() - 0.5) * 0.28;
    const pts = [c];
    let d = 0;
    while (d < 1500 * amount) {
      d += 60 + r() * 150;
      pts.push(at(c, a + (r() - 0.5) * 0.11, d));
    }
    rays.push(pts);
  }
  const draw = (p, w) => {
    brush(g, p.map((q) => [q[0] + 3, q[1] + 3]), taper(w, 0.02, 0.9), shadow, 0.65);
    brush(g, p, taper(w, 0.02, 0.9), color);
  };
  for (const ray of rays) draw(ray, 4 + r() * 8);
  for (let ring = 1; ring <= 3; ring++) {
    for (let i = 0; i < spokes; i++) {
      if (r() < 0.3) continue;
      const a = rays[i][Math.min(rays[i].length - 1, ring + ((r() * 2) | 0))];
      const b = rays[(i + 1) % spokes][Math.min(rays[(i + 1) % spokes].length - 1, ring + ((r() * 2) | 0))];
      if (dist(a, b) < 600) draw([a, mix(a, b, 0.5), b], 3 + r() * 3);
    }
  }
}
