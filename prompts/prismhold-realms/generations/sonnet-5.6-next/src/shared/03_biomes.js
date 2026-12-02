// ---------------------------------------------------------------------------------------------
// BIOMES and the climate fields of the Overworld.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';
  const list = PH.BIOMES = [];
  const BI = PH.BI = {};
  // precip: 0 none, 1 rain, 2 snow
  function biome(name, label, grass, foliage, water, o = {}) {
    BI[name] = list.length;
    list.push(Object.assign({ id: list.length, name, label, grass, foliage, water, precip: 1, ground: 'grass', dim: 0 }, o));
  }
  biome('plains', 'Plains', '#8cc34a', '#6faf35', '#3b7ad6');
  biome('flower_meadow', 'Flower Meadow', '#92d052', '#7abf3c', '#3f86dc');
  biome('oak_forest', 'Oak Forest', '#6fae3c', '#559a2b', '#3a74cc');
  biome('birch_forest', 'Silver Birch Forest', '#90bc5c', '#86b24a', '#3d7ace');
  biome('gloamwood', 'Gloamwood', '#4f6e4a', '#3c5a44', '#2b4a66');
  biome('redwood_taiga', 'Redwood Taiga', '#78a056', '#5c8a46', '#33689a', { precip: 1 });
  biome('snowy_tundra', 'Snowy Tundra', '#9cbc9c', '#7ca88a', '#3a64b0', { precip: 2 });
  biome('ice_fields', 'Ice Fields', '#a8c4b4', '#86ac9c', '#3858a8', { precip: 2 });
  biome('alpine_peaks', 'Alpine Peaks', '#86b074', '#6a9a60', '#3a6cc0', { precip: 2 });
  biome('desert', 'Dune Desert', '#c2b66a', '#b0a854', '#38a0c8', { precip: 0 });
  biome('badlands', 'Badlands Mesa', '#b89a52', '#a6903e', '#4a8ab0', { precip: 0 });
  biome('savanna', 'Savanna', '#c0b44e', '#a8a432', '#3c8ac8', { precip: 0 });
  biome('jungle', 'Jungle', '#52c22a', '#34ac14', '#2a9ac0');
  biome('mangrove_swamp', 'Mangrove Swamp', '#6c8c3c', '#5a8230', '#4a6a4c');
  biome('cherry_hills', 'Cherry-Blossom Hills', '#a4d268', '#e89ab8', '#4a94e0');
  biome('warm_ocean', 'Coral Ocean', '#8cc34a', '#6faf35', '#14a8c8');
  biome('cold_ocean', 'Cold Ocean', '#8aaa7a', '#6c926a', '#2c4e96', { precip: 2 });
  biome('deep_ocean', 'Deep Ocean', '#7aa25a', '#5c8a4a', '#1c3a86');
  biome('beach', 'Beach', '#9cc058', '#7cac42', '#3488d0');
  biome('river', 'River', '#8cc34a', '#6faf35', '#3b82d6');
  biome('lush_caves', 'Lush Caves', '#6ac83a', '#48b024', '#2a9ab8', { underground: true });
  biome('geode_caverns', 'Crystal Geode Caverns', '#8cc34a', '#6faf35', '#4a6ae0', { underground: true });
  biome('dripstone_caves', 'Dripstone Caves', '#8cc34a', '#6faf35', '#3b7ad6', { underground: true });
  biome('magma_depths', 'Magma Depths', '#8cc34a', '#6faf35', '#3b7ad6', { underground: true });
  biome('ash_plains', 'Ash Plains', '#8a8078', '#8a8078', '#3b7ad6', { dim: 1, precip: 0 });
  biome('basalt_forest', 'Basalt Pillar Forest', '#8a8078', '#8a8078', '#3b7ad6', { dim: 1, precip: 0 });
  biome('fungus_forest', 'Glowing Fungus Forest', '#2aa89c', '#2aa89c', '#3b7ad6', { dim: 1, precip: 0 });
  biome('lava_sea', 'Lava Sea', '#8a8078', '#8a8078', '#3b7ad6', { dim: 1, precip: 0 });
  biome('pale_isles', 'Pale Isles', '#a8b8d8', '#a8b8d8', '#6a7ae0', { dim: 2, precip: 0 });
  biome('pale_void', 'The Starlit Void', '#a8b8d8', '#a8b8d8', '#6a7ae0', { dim: 2, precip: 0 });

  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  PH.hexRGB = hexRGB;
  PH.TINT_GRASS = list.map(b => hexRGB(b.grass));
  PH.TINT_FOLIAGE = list.map(b => hexRGB(b.foliage));
  PH.TINT_WATER = list.map(b => hexRGB(b.water));
})();
