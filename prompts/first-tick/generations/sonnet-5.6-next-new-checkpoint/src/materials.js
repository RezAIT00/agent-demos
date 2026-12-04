// ---- materials.js : optical constants (linear reflectance / albedo) -----------
// kind: 0 metal, 1 ruby, 2 dielectric, 3 tempered (blued) steel
export const MATERIALS = {
  ger: { color: [0.55, 0.532, 0.490], kind: 0 },          // rhodium-grey German silver
  gilt: { color: [0.80, 0.585, 0.275], kind: 0 },        // gilt brass
  gold: { color: [0.92, 0.66, 0.30], kind: 0 },          // 18k gold
  steel: { color: [0.55, 0.56, 0.575], kind: 0 },
  blued: { color: [0.045, 0.140, 0.56], kind: 3 },       // cornflower heat blue
  ruby: { color: [0.62, 0.008, 0.055], kind: 1 },
  mspring: { color: [0.36, 0.37, 0.40], kind: 0 },
  bronze: { color: [0.72, 0.47, 0.24], kind: 0 },
  escgold: { color: [0.88, 0.64, 0.28], kind: 0 },
  balgold: { color: [0.93, 0.70, 0.37], kind: 0 },
  hspring: { color: [0.13, 0.23, 0.60], kind: 3 },
  bridgegold: { color: [0.88, 0.63, 0.285], kind: 0 },
  dial: { color: [0.74, 0.73, 0.70], kind: 0 },
  casegold: { color: [0.90, 0.64, 0.42], kind: 0 },      // rose gold case
  gasket: { color: [0.012, 0.012, 0.012], kind: 2, rough: 0.6 },
  leather: { color: [0.036, 0.016, 0.008], kind: 2, rough: 0.42 },
  thread: { color: [0.42, 0.30, 0.17], kind: 2, rough: 0.65 },
  table: { color: [0.0075, 0.0075, 0.0085], kind: 2, rough: 0.55 },
  wood: { color: [0.36, 0.20, 0.085], kind: 2, rough: 0.55 },
  ebony: { color: [0.016, 0.011, 0.008], kind: 2, rough: 0.28 },
};
