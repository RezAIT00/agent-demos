// Contact sheets, rendered by the same code as the film. No lettering on any of them.

// one figure on a plain card: {who, style, pose, az, el, dist, y, fov}
function figureCard(spec) {
  const keep = SCENE.children.map((c) => c.visible);
  SCENE.children.forEach((c) => { if (c !== FIG.A.group && c !== FIG.B.group) c.visible = false; });
  const pose = pose3(spec.who, Object.assign({}, spec.pose, { x: 0, z: 0 }));
  const yaw = yawOf(spec.who, pose);
  const az = ((spec.az || 0) * Math.PI) / 180, el = ((spec.el || 0) * Math.PI) / 180;
  // az 0 looks the fighter in the face
  const dirL = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
  const gy = groundY3(0, 0);
  const look = [spec.lx || 0, gy + spec.y, 0];
  const cam = { pos: V.mad(look, rotY(dirL, yaw), spec.dist), look, fov: spec.fov || 28, roll: 0 };
  setCamera(CAMW, cam);
  const rt = target('S0');
  const bg = { paint: '#e9dcc0', saku: '#bfd8f6', ink: '#faf8f3', toon: '#ffe7a8', dead: '#f6f1e6', grim: '#4c3a40', wood: '#e6d6ae' }[spec.style];
  // light the card from the viewer's side whichever way the figure turns
  renderStyle({
    scene: SCENE, camera: CAMW, phase: 'gold', style: spec.style, time: 2.3, bg: null, bgFlat: bg,
    shadow: { centre: [0, 1, 0], size: 2.2 },
    build: () => {
      const away = pose3(spec.who === 'A' ? 'B' : 'A', { x: 40, hidden: 1 });
      drawFighter(spec.who, pose, spec.style, 2.3, null);
      drawFighter(spec.who === 'A' ? 'B' : 'A', away, spec.style, 2.3, null);
      for (const k of Object.keys(POOL)) POOL[k].mesh.visible = false;
      setTrail('A', null); setTrail('B', null);
    },
  }, rt);
  SCENE.children.forEach((c, i) => { c.visible = keep[i]; });
  for (const k of Object.keys(POOL)) POOL[k].mesh.visible = true;
  const tmp = cached('cardTmp', () => mkCanvas(W, H));
  present(rt, null, tmp.getContext('2d'));
  return tmp;
}

const STYLE_ORDER = ['paint', 'saku', 'ink', 'toon', 'dead', 'grim', 'wood'];
function characterSheet() {
  const cw = 480, ch = 720, hh = 420;
  const cv = mkCanvas(cw * 7, ch * 4 + hh * 2);
  const g = cv.getContext('2d');
  const put = (tmp, col, y, h) => {
    const sw = (H * cw) / h;
    g.drawImage(tmp, (W - sw) / 2, 0, sw, H, col * cw, y, cw, h);
    line(g, [[col * cw, y], [col * cw + cw, y], [col * cw + cw, y + h], [col * cw, y + h]], 4, '#17131c', true);
  };
  const stand = {
    A: { hy: 0.06, lean: 0.05, fR: [0.16, 0, 0.14], fL: [-0.14, 0, -0.13], hand: [0.22, 0.8, 0.2], a: 0.75, bz: 0.25, eyes: 1, brow: -0.3, twist: 0.18 },
    B: { hand: [0.12, 1.5, 0.24], a: -2.74, bz: 0.3, eyes: 0.55, brow: 0, twist: 0.12 },
  };
  // both fighters, each in all seven hands (the six styles, with deadpan and serious side by side)
  ['A', 'B'].forEach((who, row) => {
    STYLE_ORDER.forEach((style, i) => {
      put(figureCard({ who, style, pose: stand[who], az: 32, el: 4, dist: who === 'A' ? 4.0 : 4.7, y: who === 'A' ? 0.92 : 1.08 }), i, row * ch, ch);
    });
  });
  // turnarounds, then three key poses each in the home hand
  [0, 90, 180, 270].forEach((az, i) => put(figureCard({ who: 'A', style: 'saku', pose: stand.A, az, el: 5, dist: 4.1, y: 0.92 }), i, 2 * ch, ch));
  const posesA = [
    [conv('A', { hy: 74, lean: 0.4, fnx: 92, ffx: -80, sx: 0, sy: -146, blade: 2.5, bz: -0.7, hz: 0.28, brow: -1, twist: 0.65, two: 1, flare: 0.7, mouth: 'g' }), 52, -8, 3.9],
    [conv('A', { hy: 50, lean: 0.34, fnx: 104, ffx: -92, sx: 96, sy: -210, blade: -0.12, bz: -0.5, flare: 0.8, brow: -1, mouth: 'g', two: 1 }), 18, 14, 4.2],
    [AP.mie({}), -26, -10, 4.4],
  ];
  posesA.forEach(([p, az, el, dist], i) => put(figureCard({ who: 'A', style: 'paint', pose: p, az, el, dist, y: 0.95 }), 4 + i, 2 * ch, ch));
  [0, 90, 180, 270].forEach((az, i) => put(figureCard({ who: 'B', style: 'saku', pose: stand.B, az, el: 5, dist: 5.0, y: 1.12 }), i, 3 * ch, ch));
  const posesB = [
    [BP.yawn({}), 24, -4, 4.8, 'dead'],
    [BP.over({}), 40, -16, 5.4, 'grim'],
    [conv('B', { hy: 62, lean: 0.44, fnx: 112, ffx: -96, sx: 70, sy: -230, blade: 0.1, bz: -0.2, two: 1, brow: -1, mouth: 'g', eyes: 1, flare: 0.8 }), -30, 10, 5.4, 'grim'],
  ];
  posesB.forEach(([p, az, el, dist, style], i) => put(figureCard({ who: 'B', style, pose: p, az, el, dist, y: 1.1 }), 4 + i, 3 * ch, ch));
  // faces
  ['A', 'B'].forEach((who, row) => {
    STYLE_ORDER.forEach((style, i) => {
      const y = who === 'A' ? 1.43 : 1.82;
      put(figureCard({ who, style, pose: Object.assign({}, stand[who], { eyes: 1, brow: -0.35 }), az: 26, el: 2, dist: 1.35, y, fov: 28 }), i, 4 * ch + row * hh, hh);
    });
  });
  return cv.toDataURL('image/png');
}

// a grid of film frames: groups of frame numbers, each group starting a new row
function frameSheet(groups, cols, cw) {
  const chh = Math.round((cw * 9) / 16), gap = 4, bar = 18;
  const rows = groups.reduce((s, gr) => s + Math.ceil(gr.length / cols), 0);
  const cv = mkCanvas(cols * (cw + gap) + gap, rows * (chh + gap) + groups.length * bar + gap);
  const g = cv.getContext('2d');
  g.fillStyle = '#121016';
  g.fillRect(0, 0, cv.width, cv.height);
  g.imageSmoothingQuality = 'high';
  let y = gap;
  groups.forEach((gr, gi) => {
    gr.forEach((f, i) => {
      drawFrame(f);
      g.drawImage(VIEW, gap + (i % cols) * (cw + gap), y + Math.floor(i / cols) * (chh + gap), cw, chh);
    });
    y += Math.ceil(gr.length / cols) * (chh + gap);
    // a coloured rule closes each group
    g.fillStyle = ['#c8402a', '#e8a23c', '#4f9cf2', '#7cd848', '#b98ae0'][gi % 5];
    g.fillRect(gap, y + 5, cv.width - gap * 2, 6);
    y += bar;
  });
  return cv.toDataURL('image/png');
}
const range = (a, b, step = 1) => { const o = []; for (let f = a; f <= b; f += step) o.push(f); return o; };
window.characterSheet = characterSheet;
window.eyesSheet = () => frameSheet([[0, 12, 22, ...range(27, 48), 52, 58, 64, 70], [...range(441, 452), 471, 475, 482, 486, 491], [672, ...range(675, 696), 700, 704, 712], [...range(862, 874), ...range(883, 893)], [896, 904, ...range(910, 934, 2)], [1200, 1208, ...range(1210, 1228), 1232, 1238, 1243, 1247]], 10, 384);
window.impactSheet = () => frameSheet([range(544, 568), range(940, 964), range(1264, 1288)], 5, 512);
window.switchSheet = () => frameSheet([range(46, 70), range(266, 282), range(338, 353), range(444, 470), range(556, 574), range(683, 704), range(770, 786), range(918, 934), range(954, 976), range(1105, 1120), range(1129, 1144), range(1147, 1160), range(1161, 1201)], 12, 320);
