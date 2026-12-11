// Use the actual producer entry point and stubs under the same file:// constraints.
export async function load(config) {
  window.LANTERN_CONFIG = {...config, stubs:'all', strict:false};
  await import('../../src/main.js');
  await window.ready;
  return window.lantern;
}
