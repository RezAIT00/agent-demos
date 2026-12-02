// prints the counts quoted in FEATURES.md / NOTES.md straight from the running game: node tools/counts.js
const { open } = require('./harness');
(async () => {
  const { browser, page } = await open({ width: 1280, height: 720 });
  const out = await page.evaluate(async () => {
    const G = PH_GAME, D = G.debug, o = {};
    const t = (k, f) => { try { o[k] = f(); } catch (e) { o[k] = 'ERR ' + e.message; } };
    t('blocks', () => PH.BLOCKS.length);
    t('textureSpecs', () => PH.SPECS.length);
    t('items', () => Object.keys(D.ITEMS).length);
    t('recipes', () => (Array.isArray(D.RECIPES) ? D.RECIPES.length : Object.keys(D.RECIPES).length));
    t('biomeCount', () => (PH.BIOMES ? (Array.isArray(PH.BIOMES) ? PH.BIOMES.length : Object.keys(PH.BIOMES).length) : null));
    t('lenses', () => D.LENSES.map(l => l.id).join(','));
    t('speciesTotal', () => Object.keys(D.SPECIES).length);
    t('hostile', () => Object.entries(D.SPECIES).filter(([k, v]) => v.hostile || v.kind === 'hostile' || v.mob === 'hostile').map(([k]) => k).join(','));
    t('speciesNames', () => Object.keys(D.SPECIES).join(','));
    t('structures', () => (G.world && G.world.gen && G.world.gen.structureNames) ? G.world.gen.structureNames().join(',') : null);
    t('dyes', () => (PH.DYES || []).length);
    t('flowers', () => PH.BLOCKS.filter(b => /flower|tulip|orchid|daisy|poppy|bloom|allium|lily|rose|bluebell/i.test(b.name)).length);
    t('woodTypes', () => [...new Set(PH.BLOCKS.filter(b => /_planks$/.test(b.name)).map(b => b.name))].join(','));
    t('ores', () => PH.BLOCKS.filter(b => /_ore$/.test(b.name)).map(b => b.name).join(','));
    t('alchemy', () => Object.keys(D.ALCHEMY || {}).join(','));
    return o;
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
