// Vector lettering and flat shapes traced from reference frames (path commands and numbers only).
export let TRACED = {};
const cache = new Map();
export async function loadTraced() {
  TRACED = await (await fetch('./src/text/traced.json')).json();
}
export function path(name) {
  let p = cache.get(name);
  if (!p) {
    if (!TRACED[name]) throw new Error('no traced path ' + name);
    p = new Path2D(TRACED[name].d); cache.set(name, p);
  }
  return p;
}
export const boxOf = (name) => TRACED[name].box;

// transform that maps the traced box onto the target box [x0,y0,x1,y1]
export function fitTo(g, name, box) {
  const b = boxOf(name);
  const sx = (box[2] - box[0]) / (b[2] - b[0]), sy = (box[3] - box[1]) / (b[3] - b[1]);
  g.transform(sx, 0, 0, sy, box[0] - b[0] * sx, box[1] - b[1] * sy);
  return [sx, sy];
}

// draw a traced shape; box = null draws it where it was traced
export function drawTraced(g, name, { box = null, fill = '#000', stroke = null, lineWidth = 1, alpha = 1 } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  let sc = [1, 1];
  if (box) sc = fitTo(g, name, box);
  if (fill) { g.fillStyle = fill; g.fill(path(name), 'evenodd'); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lineWidth / Math.sqrt(Math.abs(sc[0] * sc[1])); g.lineJoin = 'round'; g.stroke(path(name)); }
  g.restore();
}

// motion-blurred draw: average of n poses between boxA and boxB (exact average via additive layer)
export function drawBlurred(E, g, name, boxA, boxB, fill, n = 12, alpha = 1) {
  const { c, g: lg } = E.layer('blurText');
  lg.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    const box = boxA.map((v, k) => v + (boxB[k] - v) * t);
    drawTraced(lg, name, { box, fill, alpha: 1 / n });
  }
  g.save(); g.globalAlpha *= alpha; g.drawImage(c, 0, 0); g.restore();
}
