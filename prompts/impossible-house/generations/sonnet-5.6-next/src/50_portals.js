// ---------------------------------------------------------------- portals: stencil recursion
// A portal is a doorway in one cell that shows (and leads to) another through a similarity transform M
// (cell coords -> destination coords). Frame convention: +z of the doorway frame points to the side you
// approach from; walking through means moving along -z.
const FLIP_Y = M4().makeRotationY(Math.PI);

function makePortal(from, to, frame, M, shape, opts) {
  const o = V3().setFromMatrixPosition(frame);
  const n = V3().setFromMatrixColumn(frame, 2).normalize();
  const pts = shape.map(([x, y]) => V3(x, y, 0).applyMatrix4(frame));
  const dstFrame = M.clone().multiply(frame);
  const dstO = V3().setFromMatrixPosition(dstFrame);
  const dstN = V3().setFromMatrixColumn(dstFrame, 2).normalize();
  const p = {
    from, to, frame, M, Minv: M.clone().invert(), shape, pts, origin: o, normal: n,
    scale: matScale(M),
    clip: new THREE.Vector4(-dstN.x, -dstN.y, -dstN.z, dstN.dot(dstO)),   // keep what lies beyond the exit
    name: opts.name || `${from.name}>${to.name}`, fallback: opts.fallback || new THREE.Color(0.3, 0.22, 0.16),
    twin: null,
  };
  const geo = new THREE.ShapeGeometry(new THREE.Shape(shape.map(([x, y]) => V2(x, y))));
  geo.applyMatrix4(frame);
  p.mesh = new THREE.Mesh(geo);
  p.mesh.frustumCulled = false;
  p.scene = new THREE.Scene(); p.scene.add(p.mesh);
  from.portals.push(p);
  return p;
}

function linkPortals(cellA, frameA, cellB, frameB, shape, opts = {}) {
  const MAB = frameB.clone().multiply(frameA.clone().invert());
  const a = makePortal(cellA, cellB, frameA, MAB, shape, opts);
  const mirrored = shape.map(([x, y]) => [-x, y]).reverse();
  const b = makePortal(cellB, cellA, frameB.clone().multiply(FLIP_Y), MAB.clone().invert(), mirrored, opts);
  a.twin = b; b.twin = a;
  return [a, b];
}

// Does the straight step p0 -> p1 go through the portal opening (from its approach side)?
function portalCrossed(p, p0, p1, slack = 0) {
  const d0 = p0.clone().sub(p.origin).dot(p.normal), d1 = p1.clone().sub(p.origin).dot(p.normal);
  if (!(d0 > 0 && d1 <= 0)) return false;
  const q = p0.clone().lerp(p1, d0 / (d0 - d1)).applyMatrix4(p.frame.clone().invert());
  return pointInPoly(q.x, q.y, p.shape, slack);
}
function pointInPoly(x, y, poly, slack = 0) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  if (inside || !slack) return inside;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    const dx = xj - xi, dy = yj - yi, t = clamp(((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1));
    if (Math.hypot(x - xi - dx * t, y - yi - dy * t) < slack) return true;
  }
  return false;
}

const MASK_VS = /* glsl */`
varying vec3 vWP;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const MASK_FS = /* glsl */`
precision highp float;
uniform vec4 uClip; uniform float uBoxOn; uniform vec3 uBoxMin, uBoxMax;
varying vec3 vWP;
void main(){
  if (dot(vec4(vWP, 1.0), uClip) < -0.002) discard;
  gl_FragColor = vec4(0.0);
}
`;
const CLEAR_FS = /* glsl */`
precision highp float;
uniform vec3 uFill;
varying vec3 vWP;
void main(){ gl_FragDepth = 1.0; gl_FragColor = vec4(uFill, 400.0); }
`;
const FILL_FS = /* glsl */`
precision highp float;
uniform vec3 uFill; uniform vec4 uClip;
varying vec3 vWP;
void main(){
  if (dot(vec4(vWP, 1.0), uClip) < -0.002) discard;
  gl_FragColor = vec4(uFill, 60.0);
}
`;
// Restores the doorway's own depth and adds the near cell's haze and sunbeams in front of the opening.
const RESTORE_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHAFT}
varying vec3 vWP;
void main(){
  vec3 v = vWP - cameraPosition; float dist = length(v); vec3 rd = v / dist;
  float t0 = entryT(cameraPosition, rd);
  float f = uHaze.a > 0.0 ? 1.0 - exp(-(max(dist - 27.0, 0.0) - max(t0 - 27.0, 0.0)) * uHaze.a) : 0.0;
  vec3 add = uShaftN > 0 ? inscatter(cameraPosition, rd, t0, dist, ign(gl_FragCoord.xy + 17.0)) : vec3(0.0);
  gl_FragColor = vec4(uHaze.rgb * f + add, f);
}
`;

class PortalRenderer {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.PerspectiveCamera();
    this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false;
    this.maxDepth = 12;
    const mk = (fs, extra) => {
      const m = new THREE.ShaderMaterial(Object.assign({ vertexShader: MASK_VS, fragmentShader: fs, side: THREE.DoubleSide, uniforms: Object.assign({ uFill: { value: new THREE.Color() } }, GU) }, extra));
      m.blending = THREE.NoBlending; m.stencilWrite = true;
      return m;
    };
    this.mask = mk(MASK_FS, { colorWrite: false, depthWrite: false });
    this.clearMat = mk(CLEAR_FS, { depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.fillMat = mk(FILL_FS, { depthWrite: true });
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.tri = tri;
    this.empty = new THREE.Scene();
    this.stats = { views: 0, maxLevel: 0, portalsDrawn: 0 };
    this.debugLog = null;
  }
  // drone: the lens's own craft (never drawn at depth 0). droneAhead: the copy one room further on, which
  // while the craft is still following the lens through the window lies in this very room.
  showDrone(cell, chain) {
    if (!cell.drone) return;
    const only = this.droneOnly;
    cell.drone.visible = !!cell.droneOn && chain > 0 && (only == null || chain === only);
    cell.droneAhead.visible = !!cell.droneOn && !!cell.aheadOn && (only == null || chain + 1 === only);
    // the translucent rotor blur is drawn after the doorways, and by only one of the two at a time
    cell.blurs[0].visible = cell.drone.visible && !cell.aheadBehind;
    cell.blurs[1].visible = cell.droneAhead.visible && cell.aheadBehind;
  }
  prepareCell(cell) {
    const sky = cell.makeMat(SKY_VS, SKY_FS, { depthWrite: false });
    sky.depthTest = true; sky.depthFunc = THREE.LessEqualDepth;
    const mesh = new THREE.Mesh(this.tri, sky); mesh.frustumCulled = false;
    cell.skyScene = new THREE.Scene(); cell.skyScene.add(mesh);
    const rm = cell.makeMat(MASK_VS, RESTORE_FS, { side: THREE.DoubleSide });
    rm.blending = THREE.CustomBlending; rm.blendSrc = THREE.OneFactor; rm.blendDst = THREE.OneMinusSrcAlphaFactor;
    rm.blendSrcAlpha = THREE.ZeroFactor; rm.blendDstAlpha = THREE.OneFactor;
    rm.depthWrite = true; rm.depthFunc = THREE.AlwaysDepth;
    cell.restoreMat = rm;
  }
  stencil(mat, ref, pass = THREE.KeepStencilOp) {
    mat.stencilWrite = true; mat.stencilFunc = THREE.EqualStencilFunc; mat.stencilRef = ref;
    mat.stencilFuncMask = 0xff; mat.stencilWriteMask = 0xff;
    mat.stencilFail = THREE.KeepStencilOp; mat.stencilZFail = THREE.KeepStencilOp; mat.stencilZPass = pass;
  }
  setScissor(rc) { this.r.state.scissor(new THREE.Vector4(rc[0], rc[1], rc[2] - rc[0], rc[3] - rc[1])); this.r.state.setScissorTest(true); }
  useView(view, proj) {
    const c = this.cam;
    c.matrixWorldInverse.copy(view); c.matrixWorld.copy(view).invert();
    c.projectionMatrix.copy(proj); c.projectionMatrixInverse.copy(proj).invert();
  }
  useClip(clip, box) {
    GU.uClip.value.copy(clip);
    GU.uBoxOn.value = box ? 1 : 0;
    if (box) { GU.uBoxMin.value.copy(box.min); GU.uBoxMax.value.copy(box.max); }
  }
  // screen-space rectangle of a portal polygon, clipped by the near plane and the current portal plane
  rectOf(p, vp, clip, parent) {
    let poly = p.pts;
    const clipPoly = (pts, f) => {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], da = f(a), db = f(b);
        if (da >= 0) out.push(a);
        if ((da >= 0) !== (db >= 0)) out.push(a.clone().lerp(b, da / (da - db)));
      }
      return out;
    };
    poly = clipPoly(poly, (v) => v.x * clip.x + v.y * clip.y + v.z * clip.z + clip.w + 0.001);
    if (poly.length < 3) return null;
    const h = poly.map((v) => new THREE.Vector4(v.x, v.y, v.z, 1).applyMatrix4(vp));
    const hc = clipPoly(h, (q) => q.z + q.w);
    if (hc.length < 3) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of hc) {
      const w = Math.max(q.w, 1e-6), x = q.x / w, y = q.y / w;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const W = this.W, H = this.H;
    const rc = [
      Math.max(parent[0], Math.floor((x0 * 0.5 + 0.5) * W) - 2), Math.max(parent[1], Math.floor((y0 * 0.5 + 0.5) * H) - 2),
      Math.min(parent[2], Math.ceil((x1 * 0.5 + 0.5) * W) + 2), Math.min(parent[3], Math.ceil((y1 * 0.5 + 0.5) * H) + 2),
    ];
    return rc[2] > rc[0] && rc[3] > rc[1] ? rc : null;
  }

  // view: cell->view matrix. Draws into the currently bound target where stencil == level.
  view(cell, view, proj, level, clip, ignore, rc, box, isMini, chain, used = null) {
    const r = this.r;
    // the camera's drone only exists in the copies: at depth zero the lens is looking out of it
    this.showDrone(cell, chain);
    this.stats.views++;
    this.stats.maxLevel = Math.max(this.stats.maxLevel, level);
    const camPos = V3().setFromMatrixPosition(view.clone().invert());
    const begin = () => { this.useView(view, proj); this.useClip(clip, box); this.setScissor(rc); };
    // opaque
    begin();
    for (const m of cell.materials) this.stencil(m, level);
    // A copy of the model that is only a few pixels tall is drawn as a cheap stand-in. The test is its
    // size on screen, which is the same whichever side of a doorway we count from.
    const miniShown = cell.minis.map((m) => this.heightOnScreen(m, view, proj) > 30 * (this.H / 1080));
    cell.minis.forEach((m, i) => { m.holder.visible = !miniShown[i]; });
    r.render(cell.solid, this.cam);
    // miniatures: a real cell, shrunk into a box, depth-composited into this one
    for (const [i, m] of cell.minis.entries()) {
      if (!miniShown[i]) continue;
      const mv = view.clone().multiply(m.Minv);                // dest cell -> view
      const mt = m.M.clone().invert().transpose();             // plane transform
      const mclip = clip.x || clip.y || clip.z ? clip.clone().applyMatrix4(mt) : clip.clone();
      const rect = this.rectOfBox(m, view, proj, rc);
      if (!rect) continue;
      const len = Math.hypot(mclip.x, mclip.y, mclip.z);
      if (len > 0) mclip.divideScalar(len);
      this.view(m.cell, mv, proj, level, mclip, null, rect, m.box, true, chain, used);
    }
    // sky behind everything
    if (cell.skyEnabled && !isMini) {
      begin();
      for (const m of cell.materials) this.stencil(m, level);   // a miniature may have re-used this cell
      r.render(cell.skyScene, this.cam);
    }
    // portals, nearest first
    const vp = proj.clone().multiply(view);
    const list = cell.portals.filter((p) => p !== ignore && p.enabled !== false && !(used && used.has(p)))
      .map((p) => ({ p, d: camPos.clone().sub(p.origin).dot(p.normal), dist: camPos.distanceTo(p.origin) }))
      .filter((e) => e.d > 0.0005 * e.p.mesh.scale.x)
      .sort((a, b) => a.dist - b.dist);
    for (const { p } of list) {
      if (isMini && p.noMini) continue;
      const rect = this.rectOf(p, vp, clip, rc);
      if (!rect) continue;
      if (this.debugLog) this.debugLog.push([level, p.name, rect.join(',')]);
      begin(); this.setScissor(rect);
      if (level >= this.maxDepth || chain >= (p.maxChain ?? 99)) {
        this.fillMat.uniforms.uFill.value.copy(p.fallback);
        this.stencil(this.fillMat, level);
        p.mesh.material = this.fillMat; r.render(p.scene, this.cam);
        continue;
      }
      this.stats.portalsDrawn++;
      // 1. mark the visible part of the opening
      this.stencil(this.mask, level, THREE.IncrementStencilOp);
      p.mesh.material = this.mask; r.render(p.scene, this.cam);
      // 2. clear depth inside it
      this.clearMat.uniforms.uFill.value.set(0, 0, 0);
      this.stencil(this.clearMat, level + 1);
      p.mesh.material = this.clearMat; r.render(p.scene, this.cam);
      // 3. draw the destination through it
      const destView = view.clone().multiply(p.Minv);
      const nextUsed = p.once ? new Set(used || []).add(p) : used;
      this.view(p.to, destView, proj, level + 1, p.clip, p.twin, rect, null, false, chain + 1, nextUsed);
      this.showDrone(cell, chain);
      // 4. seal the doorway again
      begin(); this.setScissor(rect);
      this.stencil(cell.restoreMat, level + 1, THREE.DecrementStencilOp);
      p.mesh.material = cell.restoreMat; r.render(p.scene, this.cam);
    }
    // transparent effects of this cell
    begin();
    for (const m of cell.materials) this.stencil(m, level);
    if (cell.fx.children.length) r.render(cell.fx, this.cam);
  }
  heightOnScreen(m, view, proj) {
    const b = m.box, centre = V3().addVectors(b.min, b.max).multiplyScalar(0.5).applyMatrix4(m.Minv);
    const radius = b.getSize(V3()).length() * 0.5 / matScale(m.M);
    const scale = Math.cbrt(Math.abs(view.determinant()));
    const dist = centre.applyMatrix4(view).length();
    return (radius * scale * proj.elements[5] * this.H) / Math.max(dist, 1e-3);
  }
  rectOfBox(m, view, proj, parent) {
    const b = m.box, vp = proj.clone().multiply(view).multiply(m.Minv);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = 0;
    for (let i = 0; i < 8; i++) {
      const q = new THREE.Vector4(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z, 1).applyMatrix4(vp);
      if (q.w <= 0.01) { behind++; continue; }
      x0 = Math.min(x0, q.x / q.w); y0 = Math.min(y0, q.y / q.w); x1 = Math.max(x1, q.x / q.w); y1 = Math.max(y1, q.y / q.w);
    }
    if (behind === 8) return null;
    if (behind) return parent.slice();
    const W = this.W, H = this.H;
    const rc = [
      Math.max(parent[0], Math.floor((x0 * 0.5 + 0.5) * W) - 2), Math.max(parent[1], Math.floor((y0 * 0.5 + 0.5) * H) - 2),
      Math.min(parent[2], Math.ceil((x1 * 0.5 + 0.5) * W) + 2), Math.min(parent[3], Math.ceil((y1 * 0.5 + 0.5) * H) + 2),
    ];
    return rc[2] > rc[0] && rc[3] > rc[1] ? rc : null;
  }

  render(target, cell, view, proj) {
    const r = this.r;
    this.W = target.width; this.H = target.height;
    this.stats = { views: 0, maxLevel: 0, portalsDrawn: 0 };
    const samples = target.samples;
    r.setRenderTarget(target);
    r.state.setScissorTest(false);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, true);
    target.samples = 0;                      // skip three's per-call MSAA resolve; resolve once at the end
    GU.uViewH.value = this.H;
    this.view(cell, view, proj, 0, new THREE.Vector4(0, 0, 0, 1), null, [0, 0, this.W, this.H], null, false, 0);
    r.state.setScissorTest(false);
    target.samples = samples;
    this.useClip(new THREE.Vector4(0, 0, 0, 1), null);
    r.render(this.empty, this.cam);          // triggers the resolve
  }
}
