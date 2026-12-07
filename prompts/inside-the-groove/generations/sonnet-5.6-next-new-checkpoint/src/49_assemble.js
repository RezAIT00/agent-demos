// ============================================================================
// Every flame has been registered: upload the lights and the halos.
// ============================================================================
MODULES.push({
  name: 'lighting the lanterns',
  build(stage) {
    stage.lights.finalize(stage, stage.lightRec);
    stage.lightScatters.push(stage.lights);
    stage.world.lightMats.push(stage.lights.opt.mat);
    const mesh = stage.glows.build();
    stage.fwdRec.add(mesh);
    stage.world.fwdMats.push(mesh.material);
    stage.glowMat = mesh.material;
  },
});
