// ---------------------------------------------------------------- the world's shared materials
function windowColor(out, env) {
  // the glass concentrates what light there is, so the shafts stay rich at every hour
  if (env.isSun) return out.copy(env.sunLight).multiplyScalar(5.6).add(env.horSun.clone().multiplyScalar(1.2));
  return out.copy(env.lightColor).multiplyScalar(9.0);
}
function createWorld() {
  const W = new World();
  W.glassMat = glassMaterial();
  W.glassMat.userData.isGlass = true;
  W.windowGlow = glowMaterial(2.3, 1.02, 0.30, 0.3);
  W.ivyMat = foliageMaterial(false);
  W.grassMat = foliageMaterial(true);
  W.clothMat = clothMaterial();
  W.coalLit = glowMaterial(5.2, 1.35, 0.2, 0.9);
  W.coalDead = glowMaterial(0.012, 0.006, 0.004, 0.0);
  W.coalMat = () => W.coalLit;
  W.lampGlass = glowMaterial(2.6, 1.2, 0.34, 0.35);
  W.swingers = [];
  W.mech = new Mechanisms(W);
  W.windows = [];
  W.perches = [];
  W.stillWater = waterMaterial(0, 0, 0.02);
  W.channelWater = waterMaterial(-0.9, 0.0, 0.05);
  W.waterfalls = [];
  W.leafEmitters = [];
  W.minimap.graves = [];
  return W;
}
