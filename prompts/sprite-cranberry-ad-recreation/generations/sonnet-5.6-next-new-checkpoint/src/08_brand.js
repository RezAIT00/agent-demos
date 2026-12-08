// ===================== brand artwork as hand-built vector paths =====================
const P_S = 'M687,75 L655,248 C620,205 560,178 505,180 C440,183 400,215 400,265 C400,320 450,350 505,395 C550,435 580,480 578,560 C575,700 500,820 420,885 C340,945 230,970 130,960 L48,952 L108,742 C150,775 195,790 250,785 C330,775 395,710 397,650 C398,590 365,565 315,525 C250,475 212,440 212,370 C212,230 330,120 440,85 C520,58 610,60 687,75 Z';
const P_P = 'M585,322 L770,262 C830,235 880,220 930,222 C1010,230 1048,290 1048,370 C1045,520 960,650 860,715 C810,750 770,765 730,775 L698,928 L520,1055 L625,365 Z M730,772 C760,600 780,430 810,370 C825,330 850,315 865,318 C890,322 897,345 893,400 C885,540 820,690 730,772 Z';
const P_R = 'M0,1162 L62,640 L40,600 L130,570 L200,640 C245,560 305,495 400,472 L372,640 C310,640 262,668 235,745 L180,1105 Z';
const P_I = 'M432,468 L615,378 L535,930 L350,995 Z';
const P_T = 'M908,22 L892,252 L1050,205 C1030,260 975,310 880,345 L825,840 L640,892 L706,415 L632,435 L640,360 C700,340 750,270 790,190 C825,110 860,60 908,22 Z';
const P_E = 'M1295,542 L1314,562 C1240,700 1135,808 1020,808 C945,808 892,745 892,645 C892,450 1040,242 1195,242 C1272,242 1316,285 1316,345 C1316,450 1210,552 1072,578 C1070,640 1092,690 1140,690 C1192,690 1250,620 1295,542 Z M1072,575 C1160,520 1205,420 1198,335 C1195,312 1170,305 1150,330 C1110,380 1075,480 1072,575 Z';
const P_CRAN = [
  'M198,140 C175,128 150,124 125,124 C65,124 30,165 30,222 C30,280 68,318 125,318 C155,318 180,310 200,298 L192,268 C175,282 158,288 135,288 C98,288 80,262 80,220 C80,182 100,155 135,155 C155,155 172,162 188,175 Z',
  'M218,128 L262,128 L262,160 C280,135 305,122 345,125 L345,172 C305,165 270,180 270,225 L270,315 L222,315 L222,160 Z',
  'M390,135 C410,126 430,124 450,124 C510,124 528,160 528,210 L528,260 C530,290 538,300 550,315 L495,315 C488,308 484,300 482,292 C465,308 445,318 420,318 C375,318 350,285 350,248 C350,200 390,185 440,185 L482,185 C482,160 470,152 445,152 C425,152 408,158 392,168 Z M482,212 L450,212 C415,212 398,225 398,250 C398,275 412,290 434,290 C452,290 470,280 482,265 Z',
  'M575,128 L620,128 L622,160 C645,135 668,124 692,124 C735,124 750,155 750,200 L750,315 L702,315 L702,205 C702,178 692,162 670,162 C650,162 632,175 624,195 L624,315 L578,315 Z',
  'M768,52 L822,52 C830,70 822,110 822,150 C840,132 865,124 895,124 C940,124 968,165 968,220 C968,280 930,318 875,318 C845,318 820,310 800,298 C780,285 775,265 775,240 L775,110 C775,85 772,65 768,52 Z M822,185 L822,240 C822,270 840,290 870,290 C900,290 918,262 918,218 C918,182 908,155 878,155 C855,155 838,165 822,185 Z',
  'M1150,270 C1130,305 1100,318 1065,318 C1015,318 985,280 985,225 C985,165 1025,124 1078,124 C1125,124 1152,150 1152,180 C1152,215 1110,240 1035,240 C1040,270 1055,290 1085,290 C1110,290 1130,278 1140,262 Z M1035,212 C1080,212 1108,198 1108,175 C1108,163 1100,152 1080,152 C1055,152 1038,175 1035,212 Z',
  'M1172,128 L1218,128 L1220,160 C1238,135 1262,122 1302,125 L1300,172 C1262,165 1228,180 1228,225 L1228,315 L1180,315 L1180,160 Z',
  'M1322,128 L1368,128 L1370,160 C1388,135 1412,122 1452,125 L1450,172 C1412,165 1378,180 1378,225 L1378,315 L1330,315 L1330,160 Z',
  'M1455,128 L1510,128 L1560,250 L1608,128 L1665,128 L1560,340 C1545,370 1530,385 1508,390 C1500,370 1505,360 1520,345 C1530,335 1538,322 1542,312 Z',
];
const P_BADGE = 'M663,306 C780,350 850,366 905,362 C1000,355 1090,280 1162,165 C1175,240 1230,285 1332,267 C1295,330 1280,450 1332,552 C1180,540 960,560 776,718 C720,680 650,640 580,620 C640,520 668,420 663,306 Z M691,345 C692,440 668,530 622,613 C680,630 735,665 778,695 C960,545 1140,525 1288,525 C1265,440 1277,350 1303,287 C1230,300 1175,268 1150,215 C1095,300 1010,372 912,380 C860,385 790,372 691,345 Z';

// "Sprite" in the coordinate space of the 1080p end card
function fillSprite(g) {
  g.save();
  g.translate(570, 270);
  g.scale(0.5, 0.5);
  g.save(); g.translate(180, 220); g.scale(0.5, 0.5);
  g.fill(new Path2D(P_S));
  g.fill(new Path2D(P_P), 'evenodd');
  g.restore();
  g.save(); g.translate(690, 0); g.scale(0.5, 0.5);
  g.fill(new Path2D(P_R));
  g.fill(new Path2D(P_I));
  g.fill(new Path2D(P_T));
  g.fill(new Path2D(P_E), 'evenodd');
  g.restore();
  g.restore();
}
function fillCranberry(g) {
  g.save();
  g.translate(570, 270);
  g.scale(0.5, 0.5);
  g.translate(680, 640);
  g.scale(0.5, 0.5);
  for (const d of P_CRAN) g.fill(new Path2D(d), 'evenodd');
  g.restore();
}
// wordmark of width w with its left edge at x and centre line at y (for labels and the TV badge)
function drawWordmark(g, x, y, w, color = '#fff', outline) {
  g.save();
  g.translate(x, y);
  g.scale(w / 575, w / 575);
  g.translate(-672, -482);
  if (outline) {
    for (let i = 0; i < 16; i++) {
      g.save();
      g.translate(Math.cos((i / 16) * 6.283) * 13, Math.sin((i / 16) * 6.283) * 13 + 5);
      g.fillStyle = outline;
      fillSprite(g);
      g.restore();
    }
  }
  g.fillStyle = color;
  fillSprite(g);
  g.restore();
}
function drawCranberryWord(g, x, y, w, color = '#fff') {
  g.save();
  g.translate(x, y);
  g.scale(w / 408, w / 408);
  g.translate(-918, -644);
  g.fillStyle = color;
  fillCranberry(g);
  g.restore();
}

// the end-card lockup, centred on (958, 442) in a 1920x1080 frame
function drawLockup(g, scale) {
  g.save();
  g.translate(958, 442);
  g.scale(scale, scale);
  g.translate(-958, -442);
  g.shadowColor = 'rgba(20,0,0,0.55)';
  g.shadowBlur = 30 * scale;
  g.shadowOffsetY = 8 * scale;
  g.fillStyle = '#fff';
  g.fill(new Path2D(P_BADGE), 'evenodd');
  fillSprite(g);
  fillCranberry(g);
  // registered mark
  g.strokeStyle = '#fff';
  g.lineWidth = 3.4;
  g.beginPath();
  g.arc(1233, 480, 10.5, 0, Math.PI * 2);
  g.stroke();
  g.font = 'italic 700 15px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('R', 1233, 481);
  g.restore();
}
function logoCanvas(scale) {
  const [c, g] = canvas(1920, 1080);
  drawLockup(g, scale);
  g.font = '400 22.5px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(226,220,218,0.88)';
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 6;
  // the original ends on a rights notice; this one says plainly what it is
  const text = 'Fan recreation made in code.  Not affiliated with the brand owner.';
  const wanted = 640;
  const have = g.measureText(text).width;
  g.save();
  g.translate(950, 963);
  g.scale(wanted / have, 1);
  g.fillText(text, 0, 0);
  g.restore();
  return c;
}

// ---------- can labels ----------
function citrusSwoosh(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#f6d915';
  g.beginPath();
  g.moveTo(-95, 22);
  g.bezierCurveTo(-60, -60, 40, -80, 88, -30);
  g.bezierCurveTo(60, -8, -10, 14, -95, 22);
  g.fill();
  g.fillStyle = '#35a53a';
  g.beginPath();
  g.moveTo(-95, 22);
  g.bezierCurveTo(-10, 14, 60, -8, 88, -30);
  g.bezierCurveTo(92, 20, 40, 52, -20, 44);
  g.bezierCurveTo(-48, 40, -70, 30, -95, 22);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(-200, 34);
  g.bezierCurveTo(-120, 20, -20, 18, 96, -34);
  g.stroke();
  g.restore();
}
function canLabelTex(variant = 'cran') {
  return cached('can' + variant, () => {
    const [c, g] = canvas(1024, 512);
    const pal = {
      cran: ['#d11d4e', '#a50c38', '#6d0524'],
      green: ['#4fbf3a', '#138a35', '#075a28'],
      silver: ['#eef0f4', '#c6c9d2', '#9a9eaa'],
    }[variant];
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, pal[0]);
    gr.addColorStop(0.55, pal[1]);
    gr.addColorStop(1, pal[2]);
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 512);
    const r = rng(variant.length);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.1})`;
      g.beginPath();
      g.arc(r() * 1024, r() * 512, 1 + r() * 7, 0, Math.PI * 2);
      g.fill();
    }
    if (variant === 'cran') {
      g.fillStyle = 'rgba(60,0,20,0.28)';
      for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(r() * 1024, 300 + r() * 120, 14 + r() * 22, 0, Math.PI * 2); g.fill(); }
    }
    const ink = variant === 'silver' ? '#1d8a3c' : '#ffffff';
    const outline = variant === 'silver' ? undefined : variant === 'green' ? '#06451e' : '#1c2a78';
    for (const cx of [512, 0, 1024]) {
      citrusSwoosh(g, cx + 54, 130, 0.95);
      drawWordmark(g, cx - 200, 232, 400, ink, outline);
      g.strokeStyle = variant === 'silver' ? '#9aa' : '#fff';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(cx - 205, 362);
      g.bezierCurveTo(cx - 80, 300, cx + 60, 282, cx + 205, 306);
      g.stroke();
      if (variant === 'cran') drawCranberryWord(g, cx - 110, 358, 300);
      else if (variant === 'silver') {
        g.fillStyle = '#c8142e';
        g.font = 'italic 900 96px Arial, sans-serif';
        g.textAlign = 'center';
        g.fillText('zero', cx + 40, 396);
      }
      g.fillStyle = variant === 'silver' ? '#333' : '#f4e8ec';
      g.font = '700 24px Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText('12 FL OZ (355 mL)', cx + 40, 448);
    }
    const t = toTex(c);
    return t;
  });
}
