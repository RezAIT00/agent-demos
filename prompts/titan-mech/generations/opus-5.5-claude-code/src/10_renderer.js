// ===================================================================================
// 10 RENDERER — deferred PBR pipeline with cascaded PCSS shadows, SSAO, SSR, volumetrics,
//               analytic particles, sub-frame accumulation (motion blur + SSAA), post
// ===================================================================================
class Renderer {
  constructor(outW, outH, ss) {
    this.outW = outW; this.outH = outH; this.ss = ss; this.W = Math.round(outW * ss); this.H = Math.round(outH * ss);
    this.frame = 0; this.maxBones = 512; this.dbg = {};
    this.progs = {
      mesh: new Program('mesh', VS_MESH, FS_MESH), terrain: new Program('terrain', VS_TERRAIN, FS_TERRAIN), rock: new Program('rock', VS_ROCK, FS_ROCK),
      meshS: new Program('meshS', VS_MESH_SHADOW, FS_MESH_SHADOW), terrainS: new Program('terrainS', VS_TERRAIN_SHADOW, FS_EMPTY), rockS: new Program('rockS', VS_ROCK_SHADOW, FS_EMPTY),
      light: new Program('light', VS_FSQ, FS_LIGHT), ssao: new Program('ssao', VS_FSQ, FS_SSAO), blur: new Program('blur', VS_FSQ, FS_BLUR_AO), ssr: new Program('ssr', VS_FSQ, FS_SSR),
      fog: new Program('fog', VS_FSQ, FS_FOG), fogApply: new Program('fogApply', VS_FSQ, FS_FOG_APPLY), downDepth: new Program('downDepth', VS_FSQ, FS_DOWN_DEPTH),
      part: new Program('part', VS_PART, FS_PART), glass: new Program('glass', VS_GLASS, FS_GLASS), copy: new Program('copy', VS_FSQ, FS_COPY), haze: new Program('haze', VS_FSQ, FS_HAZE_APPLY),
      bloomDown: new Program('bloomDown', VS_FSQ, FS_BLOOM_DOWN), bloomUp: new Program('bloomUp', VS_FSQ, FS_BLOOM_UP), coc: new Program('coc', VS_FSQ, FS_COC), dof: new Program('dof', VS_FSQ, FS_DOF),
      final: new Program('final', VS_FSQ, FS_FINAL), line: new Program('line', VS_LINE, FS_LINE),
    };
    this.allocTargets();
    this.boneTex = makeTex(this.maxBones * 4, 1, FMT.rgba32f, { filter: gl.NEAREST }); this.boneData = new Float32Array(this.maxBones * 16);
    this.shadow = [0, 1].map(() => { const d = makeTex(4096, 4096, FMT.depth32, { filter: gl.NEAREST }); return { tex: d, fbo: makeFBO([], d), m: M.id(), R: 60, depthRange: 1000 }; });
    // particle quad
    this.quad = makeVAO({ aPos: { data: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), size: 3 } }, new Uint16Array([0, 1, 2, 0, 2, 3]));
    this.partCap = 260000; this.partCount = 0;
    const pz = new Float32Array(this.partCap * 4);
    this.partVAO = gl.createVertexArray(); gl.bindVertexArray(this.partVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad.bufs.aPos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.partBufs = {};
    for (const [nm, loc] of [['p', 6], ['v', 7], ['s', 8], ['e', 9]]) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, pz, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(loc, 1); this.partBufs[nm] = b; }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quad.ib); gl.bindVertexArray(null);
    this.lineBuf = null;
  }
  allocTargets() {
    const W = this.W, H = this.H, hw = Math.ceil(W / 2), hh = Math.ceil(H / 2);
    const lin = { filter: gl.LINEAR }, nea = { filter: gl.NEAREST };
    this.gAlb = makeTex(W, H, FMT.rgba8, nea); this.gNrm = makeTex(W, H, FMT.rgba16f, nea); this.gEmi = makeTex(W, H, FMT.rgba16f, nea); this.gDep = makeTex(W, H, FMT.rgba32f, nea);
    this.depth = makeTex(W, H, FMT.depth32, nea);
    this.gbuf = makeFBO([this.gAlb, this.gNrm, this.gEmi, this.gDep], this.depth);
    this.litA = makeTex(W, H, FMT.rgba16f, lin); this.litB = makeTex(W, H, FMT.rgba16f, lin);
    this.fLitA = makeFBO([this.litA]); this.fLitB = makeFBO([this.litB]);
    this.fLitAD = makeFBO([this.litA], this.depth); this.fLitBD = makeFBO([this.litB], this.depth);
    this.ao0 = makeTex(hw, hh, FMT.r16f, lin); this.ao1 = makeTex(hw, hh, FMT.r16f, lin); this.fAo0 = makeFBO([this.ao0]); this.fAo1 = makeFBO([this.ao1]);
    this.hDep = makeTex(hw, hh, FMT.r32f, nea); this.fHDep = makeFBO([this.hDep]);
    this.fogT = makeTex(hw, hh, FMT.rgba16f, lin); this.fFog = makeFBO([this.fogT]);
    this.hazeT = makeTex(hw, hh, FMT.rgba16f, lin); this.fHaze = makeFBO([this.hazeT]);
    this.accum = makeTex(W, H, FMT.rgba32f, lin); this.fAccum = makeFBO([this.accum]);
    this.blendFloat = !!gl.getExtension('EXT_float_blend');
    if (!this.blendFloat) { this.accum = makeTex(W, H, FMT.rgba16f, lin); this.fAccum = makeFBO([this.accum]); }
    this.bloom = []; let bw = hw, bh = hh; for (let i = 0; i < 7; i++) { const t = makeTex(bw, bh, FMT.rgba16f, lin); this.bloom.push({ t, f: makeFBO([t]), w: bw, h: bh }); bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1); }
    this.cocT = makeTex(hw, hh, FMT.rgba16f, lin); this.fCoc = makeFBO([this.cocT]); this.dofT = makeTex(hw, hh, FMT.rgba16f, lin); this.fDof = makeFBO([this.dofT]);
  }
  uploadBones(pose) {
    const d = this.boneData; const m = new Float32Array(16);
    for (let i = 0; i < pose.length; i++) { const b = pose[i]; M.trs(b.p, b.q, b.s || [1, 1, 1], m); d.set(m, i * 16); }
    gl.bindTexture(gl.TEXTURE_2D, this.boneTex.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pose.length * 4, 1, gl.RGBA, gl.FLOAT, d, 0);
  }
  uploadParticles(parts) {
    const n0 = this.partCount, n1 = Math.min(parts.length, this.partCap); if (n1 <= n0) return;
    const cnt = n1 - n0; const P = new Float32Array(cnt * 4), Vv = new Float32Array(cnt * 4), S = new Float32Array(cnt * 4), E = new Float32Array(cnt * 4);
    for (let i = 0; i < cnt; i++) { const p = parts[n0 + i]; P.set([p.o[0], p.o[1], p.o[2], p.t0], i * 4); Vv.set([p.v[0], p.v[1], p.v[2], 0], i * 4); S.set([p.size, p.life, p.type, p.seed], i * 4); E.set(p.ex, i * 4); }
    for (const [k, arr] of [['p', P], ['v', Vv], ['s', S], ['e', E]]) { gl.bindBuffer(gl.ARRAY_BUFFER, this.partBufs[k]); gl.bufferSubData(gl.ARRAY_BUFFER, n0 * 16, arr); }
    this.partCount = n1;
  }
  resetParticles() { this.partCount = 0; }
  // ---------- shadows ----------
  fitCascade(c, center, R, sunDir, back) {
    const sd = sunDir; const up = Math.abs(sd[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let view = M.lookAt(V.add(center, V.mul(sd, back)), center, up);
    // snap to texel grid
    const texel = 2 * R / 4096; const cl = M.xformP(view, center);
    const sx = Math.round(cl[0] / texel) * texel - cl[0], sy = Math.round(cl[1] / texel) * texel - cl[1];
    view[12] += sx; view[13] += sy;
    const proj = M.ortho(-R, R, -R, R, 1, back * 2);
    c.m = M.mul(proj, view); c.R = R; c.depthRange = back * 2 - 1; c.texel = texel;
  }
  // ---------- main scene render (one sub-frame) ----------
  renderScene(S) {
    // S: {cam:{view,proj,viewProj,pos,fwd,right,up,tanHalf,near,far}, world, uniforms}
    const P = this.progs; const cam = S.cam; const U = S.u;
    this.uploadBones(S.pose);
    // ---- shadows ----
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    this.fitCascade(this.shadow[0], S.shadowFocus, S.shadowR0, U.sunDir, 700);
    this.fitCascade(this.shadow[1], V.add(cam.pos, V.mul(cam.fwd, S.shadowR1 * 0.7)), S.shadowR1, U.sunDir, 2600);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    for (let ci = 0; ci < 2; ci++) {
      const sh = this.shadow[ci]; bindFBO(sh.fbo); gl.clear(gl.DEPTH_BUFFER_BIT); gl.polygonOffset(1.5, 2.0 + ci * 2);
      gl.disable(gl.CULL_FACE);
      this.drawGeometry(S, sh.m, null, true, ci);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // ---- G-buffer ----
    bindFBO(this.gbuf); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 1, 0, 1]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 3, [1e6, 1, 0, 1]); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    this.drawGeometry(S, cam.viewProj, cam.view, false, 0);
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    const shadowU = { uShadow0: this.shadow[0].tex, uShadow1: this.shadow[1].tex, uShadowM0: this.shadow[0].m, uShadowM1: this.shadow[1].m, uShadowP: [this.shadow[0].texel, this.shadow[1].texel, this.shadow[0].depthRange, this.shadow[1].depthRange] };
    // ---- SSAO ----
    if (this.dbg.noao) { bindFBO(this.fAo0); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 0); } else {
    bindFBO(this.fAo0); P.ssao.use().setAll({ gNrm: this.gNrm, gDep: this.gDep, uView: cam.view, uProj: cam.proj, uRes: [this.W, this.H], uFrame: this.frame, uTanHalf: cam.tanHalf }); drawFSQ();
    bindFBO(this.fAo1); P.blur.use().setAll({ uSrc: this.ao0, gDep: this.gDep, uDir: [1 / this.ao0.w, 0] }); drawFSQ();
    bindFBO(this.fAo0); P.blur.use().setAll({ uSrc: this.ao1, gDep: this.gDep, uDir: [0, 1 / this.ao0.h] }); drawFSQ(); }
    // ---- lighting ----
    const lightU = { uL0: S.lights.l0, uL1: S.lights.l1, uL2: S.lights.l2, uNL: S.lights.n, uDockBox: [DOCK.x0, DOCK.z0, DOCK.x1 + 2, DOCK.z1], uDoorOpen: U.doorOpen, uInteriorAmb: U.interiorAmb };
    const skyU = { uSunDir: U.sunDir, uSunCol: U.sunCol, uSkyTime: U.time, uVolc: U.volc };
    bindFBO(this.fLitA);
    P.light.use().setAll(skyU).setAll(shadowU).setAll(lightU).setAll({ gAlb: this.gAlb, gNrm: this.gNrm, gEmi: this.gEmi, gDep: this.gDep, uDepth: this.depth, uAO: this.ao0,
      uEnvSpec: S.env.skySpec, uEnvDiff: S.env.skyDiff, uDockSpec: S.env.dockSpec, uDockDiff: S.env.dockDiff, uBRDF: S.env.brdf,
      uInvVP: cam.invViewProj, uCamPos: cam.pos, uSunI: U.sunI, uRes: [this.W, this.H], uFrame: this.frame, uEnvI: U.envI, uSkyI: U.skyI });
    drawFSQ();
    // ---- SSR ----
    bindFBO(this.fLitB);
    if (this.dbg.nossr) { P.copy.use().setAll({ uSrc: this.litA, uScale: 1 }); drawFSQ(); } else
    P.ssr.use().setAll({ uLit: this.litA, gAlb: this.gAlb, gNrm: this.gNrm, gEmi: this.gEmi, gDep: this.gDep, uBRDF: S.env.brdf, uEnvSpec: S.env.skySpec, uDockSpec: S.env.dockSpec,
      uView: cam.view, uProj: cam.proj, uInvVP: cam.invViewProj, uTanHalf: cam.tanHalf, uRes: [this.W, this.H], uCamPos: cam.pos, uFrame: this.frame, uDockBox: lightU.uDockBox, uDoorOpen: U.doorOpen, uEnvI: U.envI, uInteriorAmb: U.interiorAmb });
    drawFSQ();
    // ---- volumetric fog (half res) ----
    bindFBO(this.fHDep); P.downDepth.use().setAll({ gDep: this.gDep, uSrcTexel: [1 / this.W, 1 / this.H] }); drawFSQ();
    bindFBO(this.fFog);
    if (this.dbg.nofog) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 0); } else {
    P.fog.use().setAll(skyU).setAll(shadowU).setAll(lightU).setAll({ gDep: this.hDep, uNoise3: S.tex.noise3, uInvVP: cam.invViewProj, uCamPos: cam.pos, uFrame: this.frame, uSunI: U.sunI, uTime: U.time,
      uFog: U.fog, uDustA: S.dust.a, uDustB: S.dust.b, uNDust: S.dust.n, uAmbFog: U.ambFog, uDockHaze: U.dockHaze, uDustK: U.dustK === undefined ? 1 : U.dustK, uViewInv: cam.viewInv, uTanHalf: cam.tanHalf });
    drawFSQ(); }
    bindFBO(this.fLitAD);
    P.fogApply.use().setAll({ uSrc: this.litB, uFogT: this.fogT, gDep: this.gDep, uFogDepth: this.hDep, uLowRes: [this.fogT.w, this.fogT.h] }); drawFSQ();
    // ---- particles (premultiplied, depth tested) ----
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const partU = { uViewProj: cam.viewProj, uView: cam.view, uCamPos: cam.pos, uCamRight: cam.right, uCamUp: cam.up, uTime: U.time, uSunI: U.sunI, uShutter: U.shutterSub, uSunDir: U.sunDir, uSunCol: U.sunCol,
      uAmb: U.ambPart, uDepthLin: this.gDep, uNoise: S.tex.noise, uRes: [this.W, this.H], uWind: [1.2, 0.0, 0.6] };
    if (this.partCount && !this.dbg.nopart) { P.part.use().setAll(partU).setAll(shadowU).setAll(lightU).set('uPass', 0); gl.bindVertexArray(this.partVAO); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, this.partCount); }
    // ---- canopy glass ----
    if (S.glass && !this.dbg.noglass) { P.glass.use().setAll({ uBones: this.boneTex, uViewProj: cam.viewProj, uEnvSpec: S.env.skySpec, uNoise: S.tex.noise, uCamPos: cam.pos, uSunDir: U.sunDir, uSunCol: U.sunCol, uSunI: U.sunI, uEnvI: U.envI, uTime: U.time, uInterior: [0.6, 0.75, 1.0, U.cabin] }); drawMesh(S.glass); }
    gl.disable(gl.DEPTH_TEST);
    // ---- heat haze distortion ----
    bindFBO(this.fHaze); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE);
    if (this.partCount) { P.part.use().setAll(partU).setAll(shadowU).setAll(lightU).set('uPass', 1); gl.bindVertexArray(this.partVAO); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, this.partCount); }
    gl.disable(gl.BLEND);
    bindFBO(this.fLitB); P.haze.use().setAll({ uSrc: this.litA, uHaze: this.hazeT, uAmt: this.dbg.nohaze ? 0 : 0.012 }); drawFSQ();
    this.frame++;
    return this.litB;
  }
  drawGeometry(S, vp, view, shadow, cascade) {
    const P = this.progs; const U = S.u;
    const terrU = { uHNear: S.terrainTex.hNear, uHFar: S.terrainTex.hFar, uNearXf: S.terrainTex.nearXf, uFarXf: S.terrainTex.farXf, uCrA: S.craters.a, uCrB: S.craters.b, uNCr: S.craters.n, uTime: U.time, uShock: S.shocks };
    // meshes (mech, dock, cables)
    const mp = shadow ? P.meshS : P.mesh; mp.use().setAll({ uBones: this.boneTex, uViewProj: vp });
    if (!shadow) mp.setAll({ uView: view, uNoise: S.tex.noise, uDecals: S.tex.decals, uInstr: S.tex.instr, uEmitG: S.emitG, uTime: U.time, uDust: 0.0 });
    for (const m of S.meshes) { if (!shadow) mp.set('uDust', m.dust || 0); if (m.mesh.count) drawMesh(m.mesh); }
    // terrain
    const tp = shadow ? P.terrainS : P.terrain; tp.use().setAll(terrU).set('uViewProj', vp);
    if (!shadow) tp.setAll({ uView: view, uNNear: S.terrainTex.nNear, uNFar: S.terrainTex.nFar, uNoise: S.tex.noise, uCamPos: S.cam.pos });
    for (const tm of S.terrainMeshes) {
      if (shadow && cascade === 0 && tm.far) continue;
      tp.set('uGrid', tm.grid); if (!shadow) { tp.set('uHole', tm.hole || [0, 0, 0, 0]); tp.set('uHole2', tm.hole2 || [0, 0, 0, 0]); }
      drawMesh(tm.mesh);
    }
    // rocks & debris
    const rp = shadow ? P.rockS : P.rock; rp.use().set('uViewProj', vp); if (!shadow) rp.setAll({ uView: view, uNoise: S.tex.noise });
    for (const r of S.rocks) if (r.count > 0 && (!shadow || r.castShadow)) drawMesh(r.mesh, r.mesh.count, r.count);
  }
  // ---------- accumulation & post ----------
  accumulate(src, weight, first) {
    bindFBO(this.fAccum); if (first) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.progs.copy.use().setAll({ uSrc: src, uScale: weight }); drawFSQ(); gl.disable(gl.BLEND);
  }
  post(src, PP) {
    const P = this.progs;
    // bloom chain
    let prev = src, pw = this.W, ph = this.H;
    for (let i = 0; i < this.bloom.length; i++) { const b = this.bloom[i]; bindFBO(b.f); P.bloomDown.use().setAll({ uSrc: prev, uTexel: [1 / pw, 1 / ph], uFirst: i === 0 ? 1 : 0, uThresh: PP.bloomThresh }); drawFSQ(); prev = b.t; pw = b.w; ph = b.h; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.bloom.length - 1; i > 0; i--) { const src2 = this.bloom[i], dst = this.bloom[i - 1]; bindFBO(dst.f); P.bloomUp.use().setAll({ uSrc: src2.t, uTexel: [1 / src2.w, 1 / src2.h], uRadius: 1.0 }); drawFSQ(); }
    gl.disable(gl.BLEND);
    // DOF
    const dofOn = PP.dof && PP.maxCoC > 0.5;
    if (dofOn) {
      bindFBO(this.fCoc); P.coc.use().setAll({ uSrc: src, gDep: this.gDep, uLens: [PP.focus, PP.cocScale, PP.maxCoC, 0] }); drawFSQ();
      bindFBO(this.fDof); P.dof.use().setAll({ uSrc: this.cocT, uTexel: [1 / this.cocT.w, 1 / this.cocT.h], uMaxCoC: PP.maxCoC }); drawFSQ();
    }
    bindFBO(null, [0, 0, this.outW, this.outH]); gl.viewport(0, 0, this.outW, this.outH);
    P.final.use().setAll({ uSrc: src, uBloom: this.bloom[0].t, uDof: this.dofT, uSrcTexel: [1 / this.W, 1 / this.H], uExposure: PP.exposure, uBloomI: PP.bloom, uFrame: PP.frameIndex, uGrain: PP.grain,
      uVignette: PP.vignette, uCA: PP.ca, uDofOn: dofOn ? 1 : 0, uMaxCoC: PP.maxCoC, uGrade: PP.grade, uLift: PP.lift, uGain: PP.gain, uFlash: PP.flash || 0 });
    drawFSQ();
  }
  drawLines(verts, cols, vp) {
    if (!verts.length) return; const n = verts.length / 3;
    if (!this.lineVAO) { this.lineVAO = gl.createVertexArray(); this.lineVB = gl.createBuffer(); this.lineCB = gl.createBuffer(); }
    gl.bindVertexArray(this.lineVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineCB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cols), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    this.progs.line.use().set('uViewProj', vp); gl.drawArrays(gl.LINES, 0, n);
  }
}
