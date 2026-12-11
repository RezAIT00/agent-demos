import * as fighters from '../../src/fighters/index.js';
import * as warden from '../../src/warden/index.js';
import * as hollow from '../../src/hollow/index.js';
import * as planets from '../../src/planets/index.js';
import * as atmosphere from '../../src/atmosphere/index.js';
import * as sky from '../../src/sky/index.js';
import * as vfx from '../../src/vfx/index.js';
import * as film from '../../src/stubs/stage.js';
export async function load(config) {
  window.LANTERN_CONFIG = config;
  window.LANTERN_MODULES = {fighters,warden,hollow,planets,atmosphere,sky,vfx,film};
  await import('../../src/main.js');
  await window.ready;
  return window.lantern;
}
