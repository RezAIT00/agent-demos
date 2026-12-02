import { CreatureKind, RaceId } from '../types';

function hashSeed(seed: number): number {
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function createSeededRng(seed: number): () => number {
  let s = hashSeed(seed) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

const WORLD_PREFIXES = [
  'Aethel', 'Val', 'Eld', 'Sol', 'Myth', 'Drak', 'Cinder', 'Oster',
  'Vyr', 'Kael', 'Thal', 'Nyr', 'Brim', 'Frost', 'Sun', 'Star',
  'Storm', 'Gald', 'Orin', 'Vel', 'Syr', 'Riven', 'Morn', 'Aure',
  'Zeph', 'Tarn', 'Glim', 'Hald', 'Khor', 'Lumi',
] as const;

const WORLD_SUFFIXES = [
  'gard', 'oria', 'heim', 'mere', 'reach', 'fall', 'crown', 'vale',
  'land', 'spire', 'shore', 'isles', 'crest', 'haven', 'hold', 'mar',
  'thia', 'dor', 'wyn', 'terra', 'rift', 'wood', 'mark', 'sea',
] as const;

const WORLD_EPITHETS = [
  'Realms of', 'Isles of', 'Shores of', 'Lands of', 'Crown of', 'Expanse of',
] as const;

export function generateWorldName(seed: number): string {
  const rng = createSeededRng(seed);
  const root = pick(WORLD_PREFIXES, rng) + pick(WORLD_SUFFIXES, rng);
  const roll = rng();
  if (roll < 0.62) {
    return root;
  }
  if (roll < 0.85) {
    return `${pick(WORLD_EPITHETS, rng)} ${root}`;
  }
  const second = pick(WORLD_PREFIXES, rng) + pick(WORLD_SUFFIXES, rng);
  if (second === root) return root;
  return `${root} & ${second}`;
}

interface RaceNameBank {
  kingdomTitles: readonly string[];
  kingdomRoots: readonly string[];
  kingdomSuffixes: readonly string[];
  mottos: readonly string[];
  villagePrefixes: readonly string[];
  villageSuffixes: readonly string[];
  firstNames: readonly string[];
  surnames: readonly string[];
}

const RACE_NAME_BANKS: Record<RaceId, RaceNameBank> = {
  human: {
    kingdomTitles: [
      'Kingdom of', 'Crown of', 'Grand Duchy of', 'Realm of', 'Empire of',
      'Dominion of', 'Highland of', 'Principality of',
    ],
    kingdomRoots: [
      'Valen', 'Aurelia', 'Alder', 'Solgard', 'Caledor', 'Westmarch', 'Oakhart',
      'Lionsgate', 'Bramwell', 'Vanguard', 'Stormwatch', 'Corvus', 'Arden', 'Belmont',
      'Haldor', 'Sunspire', 'Crestfall', 'Rivenhall',
    ],
    kingdomSuffixes: ['ia', 'land', 'mark', 'reach', 'vale', 'stead'],
    mottos: [
      'Honor, Crown, and Hearth',
      'By Steel and Sun We Endure',
      'Ever Forward Through the Dawn',
      'One Banner, Unbroken',
      'Justice Forged in Gold',
      'From Humble Earth to High Towers',
      'Stand Firm Against the Tempest',
      'Light Guides the Faithful',
    ],
    villagePrefixes: [
      'Oak', 'Bright', 'Mill', 'River', 'Stone', 'Fair', 'Red', 'Gold',
      'Green', 'High', 'King', 'Alder', 'Meadow', 'Clear', 'Sun', 'Ash',
      'Wheat', 'Cross', 'Bell', 'Wind',
    ],
    villageSuffixes: [
      'haven', 'ford', 'brook', 'stead', 'shire', 'bridge', 'ton', 'field',
      'wick', 'vale', 'crest', 'watch', 'port', 'hollow', 'dale', 'moor',
    ],
    firstNames: [
      'Alaric', 'Rowan', 'Elena', 'Cedric', 'Clara', 'Garrick', 'Freya', 'Alden',
      'Maren', 'Arthur', 'Sera', 'Leofric', 'Bram', 'Isolde', 'Marcus', 'Evelyn',
      'Julian', 'Tessa', 'Godwin', 'Lyra', 'Roland', 'Nora', 'Hector', 'Willem',
      'Beatrice', 'Edric', 'Camille', 'Oswin', 'Helena', 'Tristan',
    ],
    surnames: [
      'Ashford', 'Blackwood', 'Crest', 'Dawnbreaker', 'Fairwind', 'Hawthorne',
      'Ironhelm', 'Mercer', 'Oakenshield', 'Sterling', 'Vane', 'Whitmore',
    ],
  },
  elf: {
    kingdomTitles: [
      'Sylvan Court of', 'Glade of', 'Starleaf Enclave of', 'Sanctum of',
      'Silverwood of', 'Moonbough Realm of', 'Eternal Vale of', 'Covenant of',
    ],
    kingdomRoots: [
      'Elenwe', 'Lorithien', 'Thaloriel', 'Aelindra', 'Sylvania', 'Calenmir',
      'Vaelorin', 'Faelith', 'Mirandel', 'Eryndor', 'Nimloth', 'Lothir',
      'Auralis', 'Serenel', 'Galaen', 'Yavanna',
    ],
    kingdomSuffixes: ['ien', 'iel', 'ora', 'wen', 'mir', 'lith'],
    mottos: [
      'Beneath the Eternal Boughs',
      'Swift as Wind, True as Starlight',
      'The Forest Remembers All',
      'Grace Unyielding, Roots Unbroken',
      'Song of Leaf and Silver Bow',
      'Guardians of the Living Light',
      'In Harmony, Immortality',
      'Silent Steps, Certain Arrows',
    ],
    villagePrefixes: [
      'Star', 'Moon', 'Leaf', 'Silver', 'Dew', 'Glade', 'Willow', 'Fern',
      'Mist', 'Dawn', 'Petal', 'Lumi', 'Bough', 'Ael', 'Syl', 'Thal',
      'Moss', 'Glimmer', 'Whisper', 'Crystal',
    ],
    villageSuffixes: [
      'whisper', 'brook', 'glade', 'spire', 'bloom', 'shade', 'song', 'vale',
      'haven', 'dell', 'bough', 'water', 'mere', 'grove', 'light', 'rest',
    ],
    firstNames: [
      'Aelar', 'Lyriel', 'Theren', 'Sylvara', 'Caelum', 'Faelar', 'Elara', 'Orin',
      'Nuala', 'Vaelis', 'Elowen', 'Soren', 'Arwen', 'Tali', 'Riven', 'Iliana',
      'Luthien', 'Mireille', 'Fenris', 'Aerin', 'Calen', 'Naeris', 'Zephira', 'Olorin',
    ],
    surnames: [
      'Starbreeze', 'Leafsong', 'Moonwhisper', 'Silverbow', 'Dawnstrider',
      'Dewshadow', 'Greenmantle', 'Sunweaver', 'Windrunner', 'Brightleaf',
    ],
  },
  orc: {
    kingdomTitles: [
      'Horde of', 'Warband of', 'Bloodclan of', 'Iron Throng of', 'Tribe of',
      'Warchiefdom of', 'Raiders of', 'Fury of',
    ],
    kingdomRoots: [
      'Bloodfang', 'Ironjaw', 'Skullcrusher', 'Ashfang', 'Redtusk', 'Grommash',
      'Kragmar', 'Blackmaw', 'Bonegrinder', 'Wargut', 'Grimaxe', 'Dreadhorn',
      'Shatterrock', 'Firetusk', 'Ragetooth', 'Doomfist',
    ],
    kingdomSuffixes: ['ak', 'gor', 'krog', 'mok', 'zul', 'rak'],
    mottos: [
      'Strength Breaks All Chains',
      'Blood, Iron, and Victory',
      'Only the Fierce Survive',
      'Crush the Weak, Claim the Earth',
      'Our Axes Sing Louder Than Kings',
      'Born in Ash, Crowned in Battle',
      'No Mercy, No Retreat',
      'The Strong Take What They Will',
    ],
    villagePrefixes: [
      'Grim', 'Gore', 'Krag', 'Ash', 'Skull', 'Iron', 'Bone', 'Tusk',
      'Black', 'Red', 'Snarl', 'Ruk', 'Morg', 'Brak', 'Gash', 'Fang',
      'Dread', 'Smog', 'Crag', 'War',
    ],
    villageSuffixes: [
      'rock', 'pit', 'mar', 'hold', 'camp', 'jaw', 'fang', 'scar',
      'maw', 'spike', 'den', 'kraal', 'gate', 'fist', 'slag', 'gulch',
    ],
    firstNames: [
      'Grom', 'Urzog', 'Karga', 'Thokk', 'Morgash', 'Zug', 'Brog', 'Shakra',
      'Drak', 'Krag', 'Vorka', 'Ruk', 'Grish', 'Narg', 'Skar', 'Bolg',
      'Mazog', 'Gash', 'Torga', 'Hruk', 'Durok', 'Yagra', 'Vexg', 'Korg',
    ],
    surnames: [
      'Skullsplitter', 'Ironhide', 'Bloodaxe', 'Bonecrusher', 'Firescar',
      'Wolfbane', 'Redfang', 'Stonefist', 'Warbringer', 'Grimjaw',
    ],
  },
  dwarf: {
    kingdomTitles: [
      'Mountain Hold of', 'Freehold of', 'Bastion of', 'Kingdom of', 'Clan of',
      'Citadel of', 'Deepdelve of', 'Hall of',
    ],
    kingdomRoots: [
      'Khazad', 'Ironforge', 'Hammerfall', 'Stonehearth', 'Deepdelve', 'Anvilpeak',
      'Grimdelve', 'Goldvein', 'Frostbeard', 'Barak-Varr', 'Coppercrest', 'Granitehold',
      'Runestone', 'Thundermountain', 'Mithrilhall', 'Durinheim',
    ],
    kingdomSuffixes: ['dum', 'hold', 'forge', 'deep', 'helm', 'crag'],
    mottos: [
      'Carved in Stone, Tempered in Fire',
      'Deep Roots, Unyielding Steel',
      'Gold in the Vault, Iron in the Hand',
      'By Hammer and Hearth',
      'Mountains Bow to None',
      'Oaths Etched in Bedrock',
      'Strike True, Forge Forever',
      'Stone Remembers Every Debt',
    ],
    villagePrefixes: [
      'Anvil', 'Copper', 'Boulder', 'Iron', 'Gold', 'Flint', 'Granite', 'Forge',
      'Deep', 'Crag', 'Hammer', 'Slate', 'Rune', 'Ember', 'Pick', 'Ore',
      'Mithril', 'Keg', 'Shield', 'Frost',
    ],
    villageSuffixes: [
      'deep', 'vein', 'gate', 'delve', 'forge', 'hold', 'hearth', 'hall',
      'crag', 'shaft', 'peak', 'vault', 'quarry', 'burrow', 'stone', 'ridge',
    ],
    firstNames: [
      'Thorin', 'Bardin', 'Helga', 'Dain', 'Gimli', 'Brokk', 'Astrid', 'Thrain',
      'Balin', 'Kraggi', 'Freydis', 'Orsik', 'Tordek', 'Brynja', 'Durin', 'Nori',
      'Hilda', 'Flint', 'Rurik', 'Sigrid', 'Bofur', 'Ulfgar', 'Maren', 'Kazador',
    ],
    surnames: [
      'Ironfoot', 'Stonehammer', 'Goldbeard', 'Deepminer', 'Oakenshield',
      'Runesmith', 'Flintlock', 'Fireforge', 'Granitebrow', 'Anvilborn',
    ],
  },
};

const DRAGON_NAMES = [
  'Ignis the Scorcher', 'Vermithrax', 'Cinderwing', 'Pyreclaw', 'Balerion',
  'Ashmaw', 'Rathalos', 'Emberfang', 'Valkor the Red', 'Smaugor',
  'Crimson Wyrm', 'Obsidian Maw', 'Sunbane', 'Drakonis',
] as const;

const SHEEP_NAMES = [
  'Woolly', 'Cloud', 'Bramble', 'Cotton', 'Puff', 'Clover',
  'Mallow', 'Pip', 'Snowball', 'Meadow', 'Nibble', 'Baa-rnaby',
] as const;

const WOLF_NAMES = [
  'Timber Wolf', 'Ashfang', 'Greycoat', 'Shadowpaw', 'Frostfang',
  'Dire Howler', 'Moonstalker', 'Ironfang', 'Pack Runner', 'Nightjaw',
] as const;

const ZOMBIE_NAMES = [
  'Risen Husk', 'Shambler', 'Rotwalker', 'Plaguebearer', 'Gravebound',
  'Hollow Dead', 'Blighted Corpse', 'Ashen Ghoul',
] as const;

const SKELETON_NAMES = [
  'Boneguard', 'Rattleblade', 'Crypt Archer', 'Skull Knight', 'Dread Ossuary',
] as const;

const DEMON_NAMES = [
  'Pyre Fiend', 'Hellspawn', 'Cinder Lord', 'Brimstone Reaver', 'Malakor', 'Ash Demon',
] as const;

export function generateKingdomName(
  race: RaceId,
  existingNames?: Set<string>,
  rng: () => number = Math.random,
): string {
  const bank = RACE_NAME_BANKS[race];
  for (let attempt = 0; attempt < 16; attempt++) {
    const useTitle = rng() < 0.72;
    const root = pick(bank.kingdomRoots, rng);
    const candidate = useTitle
      ? `${pick(bank.kingdomTitles, rng)} ${root}`
      : `${root}${rng() < 0.4 ? '' : ` ${pick(bank.kingdomTitles, rng).replace(/ of$/i, '')}`}`;
    if (!existingNames || !existingNames.has(candidate)) {
      return candidate;
    }
  }
  const fallback = `${pick(bank.kingdomRoots, rng)}${pick(bank.kingdomSuffixes, rng)}`;
  return existingNames && existingNames.has(fallback)
    ? `${fallback} ${Math.floor(rng() * 9) + 2}`
    : fallback;
}

export function generateKingdomMotto(race: RaceId, rng: () => number = Math.random): string {
  return pick(RACE_NAME_BANKS[race].mottos, rng);
}

export function generateVillageName(
  race: RaceId,
  existingNames?: Set<string>,
  rng: () => number = Math.random,
): string {
  const bank = RACE_NAME_BANKS[race];
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = pick(bank.villagePrefixes, rng) + pick(bank.villageSuffixes, rng);
    if (!existingNames || !existingNames.has(candidate)) {
      return candidate;
    }
  }
  return `${pick(bank.villagePrefixes, rng)}${pick(bank.villageSuffixes, rng)}`;
}

export function generateUnitName(
  kind: CreatureKind,
  withSurname = false,
  rng: () => number = Math.random,
): string {
  switch (kind) {
    case 'human':
    case 'elf':
    case 'orc':
    case 'dwarf': {
      const bank = RACE_NAME_BANKS[kind];
      const first = pick(bank.firstNames, rng);
      if (withSurname || rng() < 0.35) {
        return `${first} ${pick(bank.surnames, rng)}`;
      }
      return first;
    }
    case 'sheep':
      return pick(SHEEP_NAMES, rng);
    case 'wolf':
      return pick(WOLF_NAMES, rng);
    case 'dragon':
      return pick(DRAGON_NAMES, rng);
    case 'zombie':
      return pick(ZOMBIE_NAMES, rng);
    case 'skeleton':
      return pick(SKELETON_NAMES, rng);
    case 'demon':
      return pick(DEMON_NAMES, rng);
  }
}
