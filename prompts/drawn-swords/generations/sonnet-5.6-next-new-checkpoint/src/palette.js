// Colours of the two fighters and the world in every style. [base, shade, light] per role.
const STYLE_IDS = ['paint', 'saku', 'ink', 'toon', 'dead', 'grim', 'wood'];

const STY = {
  paint: { line: '#3a261f', lw: 1.7, weight: 0.45, press: 0.35, boil: 0.75 },
  saku: { line: '#180f2a', lw: 2.1, weight: 0.65, press: 0.22, boil: 0.3 },
  ink: { line: '#0b0909', lw: 2.7, weight: 0.85, press: 0.62, boil: 1.1 },
  grim: { line: '#0c0809', lw: 2.3, weight: 0.8, press: 0.4, boil: 0.65 },
  wood: { line: '#171210', lw: 1.7, weight: 0.12, press: 0.15, boil: 0.12 },
  toon: { line: '#17101c', lw: 4.6, weight: 0, press: 0, boil: 0.12 },
  dead: { line: '#34323a', lw: 2.5, weight: 0, press: 0.12, boil: 1.5 },
};

// role colours: [base, shade, light]
const COL = {
  paint: {
    coat: ['#74854a', '#4f6140', '#a3ac66'], coatIn: ['#e8dcb8', '#c1ac89', '#fff3d2'],
    inner: ['#e9dfc6', '#bfa98c', '#fff7e0'], trouser: ['#4a403f', '#31292f', '#6e5c52'],
    boot: ['#5d4233', '#3c2a26', '#8a644a'], wrap: ['#8b765c', '#5e4d42', '#b49a76'],
    skin: ['#f6d3b0', '#d89c80', '#ffe8c9'], hair: ['#352835', '#1f1724', '#6d5258'],
    cord: ['#c9432f', '#912b2a', '#f07b4e'], sash: ['#6b2f2c', '#471f25', '#96493a'],
    sheath: ['#342a30', '#1f1820', '#68525a'], grip: ['#8e342d', '#5f2227', '#bd5a43'],
    guard: ['#a88a4a', '#6f5835', '#e0c277'], steel: ['#d9dbd8', '#939fa8', '#ffffff'],
    top: ['#c8c0ae', '#928a87', '#eee5cc'], hakama: ['#55535f', '#37364a', '#77717a'],
    scarf: ['#647a9f', '#42527a', '#95a5b9'], sash2: ['#40384a', '#292435', '#665a6a'],
    pony: ['#463a33', '#2a2127', '#806655'], hairB: ['#463a33', '#2a2127', '#806655'],
    sandal: ['#b89c68', '#82684a', '#dbc48c'], grip2: ['#46404c', '#2b2733', '#6c6470'],
  },
  saku: {
    coat: ['#5c9048', '#2f5a3d', '#b9e07a'], coatIn: ['#f4ecd2', '#b7a2a6', '#ffffff'],
    inner: ['#f6f0e2', '#b4a4b8', '#ffffff'], trouser: ['#39324a', '#1f1a30', '#6e5f86'],
    boot: ['#6a4238', '#3a2230', '#c07a55'], wrap: ['#a1826a', '#5e4150', '#e2bd8e'],
    skin: ['#ffdfc6', '#e69a90', '#fff4e4'], hair: ['#2e2249', '#170f2c', '#8c74c4'],
    cord: ['#f23d4c', '#a8184a', '#ff9a86'], sash: ['#8a2c3a', '#521636', '#d85a52'],
    sheath: ['#2a2038', '#150f22', '#7a5c92'], grip: ['#b32d3c', '#6c1334', '#ff6b5a'],
    guard: ['#d4a846', '#8a5c2e', '#ffeb9c'], steel: ['#dfe8f6', '#7d8fc0', '#ffffff'],
    top: ['#d6d8e4', '#8b8bb0', '#ffffff'], hakama: ['#474169', '#252042', '#7a70a6'],
    scarf: ['#5a7fd4', '#2f3f8c', '#a8d0ff'], sash2: ['#3a2c4c', '#1f1630', '#75598c'],
    pony: ['#44323c', '#221626', '#a87a70'], hairB: ['#44323c', '#221626', '#a87a70'],
    sandal: ['#cfae72', '#8a6652', '#f5dd9e'], grip2: ['#3c3552', '#211c36', '#6e648e'],
  },
  grim: {
    coat: ['#68705a', '#1d1f17', '#b4b69a'], coatIn: ['#bfb39a', '#4a3f36', '#e8dfc4'],
    inner: ['#c3baa6', '#453c38', '#e9e2cc'], trouser: ['#37333a', '#0f0d12', '#6e6670'],
    boot: ['#4a3830', '#150e0e', '#8a6f5e'], wrap: ['#75675a', '#28201e', '#b0a08a'],
    skin: ['#d3ab90', '#6b4038', '#f2d6bc'], hair: ['#1d171c', '#0a070a', '#6a5a62'],
    cord: ['#9e2a24', '#3c0c0e', '#d8604a'], sash: ['#4e2222', '#1a0a0c', '#8a4a40'],
    sheath: ['#221c20', '#0c090c', '#66585e'], grip: ['#6e2620', '#240a0a', '#a8503c'],
    guard: ['#8c7440', '#32260f', '#d8bc72'], steel: ['#c9ccd0', '#4c525e', '#ffffff'],
    top: ['#a19d98', '#34313a', '#dcd8d0'], hakama: ['#34323c', '#0d0c12', '#66626e'],
    scarf: ['#46537a', '#121628', '#8390b4'], sash2: ['#2c2730', '#0c0a10', '#5a525e'],
    pony: ['#2a201c', '#0c0807', '#7a6254'], hairB: ['#2a201c', '#0c0807', '#7a6254'],
    sandal: ['#8e7650', '#30261a', '#c8ac7c'], grip2: ['#2c2832', '#0c0a10', '#5c5462'],
  },
  wood: {
    coat: ['#6d8559', '#566d4b', '#90a274'], coatIn: ['#ede0bd', '#d7c49b', '#f7ecd0'],
    inner: ['#ede2c4', '#d3c4a0', '#f8efd6'], trouser: ['#2d3150', '#20243e', '#474d72'],
    boot: ['#7a4a32', '#5f3726', '#9c6844'], wrap: ['#b99a6a', '#9a7c52', '#d2b684'],
    skin: ['#f2dfc2', '#e2c3a2', '#fbeed6'], hair: ['#191519', '#0e0b0f', '#4a4250'],
    cord: ['#d3452c', '#a9301f', '#e96a45'], sash: ['#c4482e', '#99301f', '#dd6b46'],
    sheath: ['#1d1a1f', '#100e12', '#4a444e'], grip: ['#c4442d', '#94301f', '#e06a45'],
    guard: ['#c89a3f', '#9a732c', '#e8c066'], steel: ['#dbe0dc', '#a6b4bc', '#f4f4ea'],
    top: ['#ded3b8', '#c4b798', '#efe6cc'], hakama: ['#284a74', '#1c3658', '#3f679a'],
    scarf: ['#1f4a86', '#163664', '#4a76ac'], sash2: ['#8a5a2c', '#6c431e', '#ab7a40'],
    pony: ['#1c1718', '#100c0d', '#4a4042'], hairB: ['#1c1718', '#100c0d', '#4a4042'],
    sandal: ['#c9a55c', '#a38240', '#e0c27c'], grip2: ['#26303f', '#171f2c', '#3e4c60'],
  },
  toon: {
    coat: ['#5fc14a', '#46a03c', '#a8ee7a'], coatIn: ['#fff2c4', '#f0d995', '#fffbe8'],
    inner: ['#fff6d8', '#f0dfae', '#ffffff'], trouser: ['#52457e', '#3e3465', '#7a6ab0'],
    boot: ['#b0623a', '#8c472c', '#e08c55'], wrap: ['#d7a468', '#b8834c', '#f2c98c'],
    skin: ['#ffd3a8', '#f4ad86', '#ffeccf'], hair: ['#3b2f66', '#2a2150', '#6e5cb0'],
    cord: ['#ff3b3b', '#cf1e32', '#ff8a70'], sash: ['#c8333e', '#9c1f33', '#ee5c52'],
    sheath: ['#40355c', '#2d2444', '#6c5c92'], grip: ['#ff4a3d', '#cc2a30', '#ff8f6c'],
    guard: ['#ffcf2e', '#e0a417', '#ffe98a'], steel: ['#d7f0ff', '#9fcbe8', '#ffffff'],
    top: ['#dfe6f2', '#b6c1da', '#ffffff'], hakama: ['#5a5890', '#434174', '#8280c0'],
    scarf: ['#3f86f0', '#2763c8', '#8cc0ff'], sash2: ['#6a4a86', '#50356a', '#9470b4'],
    pony: ['#7a4a3a', '#5c3429', '#a86c52'], hairB: ['#7a4a3a', '#5c3429', '#a86c52'],
    sandal: ['#f0c452', '#cc9c30', '#ffe390'], grip2: ['#52457e', '#3e3465', '#7a6ab0'],
  },
  dead: {
    coat: ['#adc48a', '#adc48a', '#adc48a'], coatIn: ['#f6efd8', '#f6efd8', '#f6efd8'],
    inner: ['#f6efd8', '#f6efd8', '#f6efd8'], trouser: ['#8d8898', '#8d8898', '#8d8898'],
    boot: ['#a78a76', '#a78a76', '#a78a76'], wrap: ['#c8b59a', '#c8b59a', '#c8b59a'],
    skin: ['#fde6d0', '#fde6d0', '#fde6d0'], hair: ['#4c4656', '#4c4656', '#4c4656'],
    cord: ['#e8685c', '#e8685c', '#e8685c'], sash: ['#b8645c', '#b8645c', '#b8645c'],
    sheath: ['#77717e', '#77717e', '#77717e'], grip: ['#d0776c', '#d0776c', '#d0776c'],
    guard: ['#d8c07a', '#d8c07a', '#d8c07a'], steel: ['#e8eef2', '#e8eef2', '#e8eef2'],
    top: ['#e3e1dc', '#e3e1dc', '#e3e1dc'], hakama: ['#9a98a8', '#9a98a8', '#9a98a8'],
    scarf: ['#95a9d2', '#95a9d2', '#95a9d2'], sash2: ['#8a8292', '#8a8292', '#8a8292'],
    pony: ['#6e5e58', '#6e5e58', '#6e5e58'], hairB: ['#6e5e58', '#6e5e58', '#6e5e58'],
    sandal: ['#dcc590', '#dcc590', '#dcc590'], grip2: ['#77717e', '#77717e', '#77717e'],
  },
};

// Ink manga: fill white or black, then screentone. [fill, tone, shadowTone]
const INK = {
  coat: ['#f7f5ef', 0.13, 0.4], coatIn: ['#f7f5ef', 0, 0.16], inner: ['#f7f5ef', 0, 0.18],
  trouser: ['#161313', 0, 1], boot: ['#f7f5ef', 0.26, 1], wrap: ['#f7f5ef', 0, 0.3],
  skin: ['#fbf9f4', 0, 0.14], hair: ['#0e0b0b', 0, 1], cord: ['#0e0b0b', 0, 1], sash: ['#0e0b0b', 0, 1],
  sheath: ['#141111', 0, 1], grip: ['#1a1616', 0, 1], guard: ['#f7f5ef', 0.3, 1],
  steel: ['#ffffff', 0, 0.22], top: ['#f9f8f3', 0, 0.2], hakama: ['#f7f5ef', 0.38, 1],
  scarf: ['#f7f5ef', 0.3, 0.62], sash2: ['#161313', 0, 1], pony: ['#100d0d', 0, 1], hairB: ['#100d0d', 0, 1],
  sandal: ['#f7f5ef', 0.2, 0.5], grip2: ['#1a1616', 0, 1],
};

// the world: sky (top..horizon), sun, clouds, peaks, cloud sea, ground, grass, rock, leaves, trunk
const PAL = {
  paint: {
    gold: { sky: ['#4f86c4', '#8fbbdc', '#d9e4d4', '#ffdfa4'], sun: '#fff3cf', cl: ['#fff3da', '#f1cdb0', '#a995b4'], peak: ['#8fa6c6', '#5e7aa4', '#ffe9c4'], sea: ['#fff1d8', '#e9c9bb', '#9c93bc', '#7d81ad'], ground: ['#97a244', '#66782f', '#33441f'], blade: ['#a8b348', '#c9c262', '#728a30', '#4f6a28', '#e0cc70'], rock: ['#b5a58c', '#7a6e68', '#e8d8b4'], leaf: ['#6f8a38', '#4a6430', '#a9b454'], trunk: ['#6a4c38', '#3e2c28', '#a07a52'] },
    dusk: { sky: ['#39508c', '#8a78ac', '#eca08c', '#ffd094'], sun: '#fff0c0', cl: ['#ffe0b4', '#eba28c', '#80659c'], peak: ['#7a6c9c', '#4a4474', '#ffcca0'], sea: ['#ffe4c0', '#eeaea0', '#9a76a4', '#645890'], ground: ['#8a8c40', '#565c30', '#252c28'], blade: ['#9c9844', '#d4b25c', '#66742e', '#3c502c', '#f0cc70'], rock: ['#a88c8c', '#5c4a60', '#f4ccac'], leaf: ['#667638', '#3c4c34', '#b49c4c'], trunk: ['#6c4038', '#341f2c', '#b87052'] },
    night: { sky: ['#070b2a', '#14235a', '#2c4886', '#6c8cbc'], sun: '#eef4ff', cl: ['#b9cbf0', '#6f84bc', '#2d3a72'], peak: ['#46609a', '#26396e', '#b9d0ff'], sea: ['#c4d6f8', '#7f98cc', '#41558e', '#27356a'], ground: ['#2f5254', '#1c363f', '#0d1c2a'], blade: ['#4a7872', '#6c9a90', '#2c5254', '#1c3a42', '#8ab4a8'], rock: ['#7c8cac', '#3c4a6c', '#c8dcff'], leaf: ['#2f5456', '#1c3844', '#5a8a84'], trunk: ['#2c3050', '#181a34', '#6c7cac'] },
  },
  saku: {
    gold: { sky: ['#1f4fd8', '#4f9cf2', '#aee0ff', '#ffe29a'], sun: '#fffbe4', cl: ['#ffffff', '#c9d6ff', '#7686d8'], peak: ['#6a82d8', '#3c4c9c', '#ffd9a0'], sea: ['#ffffff', '#cfd4ff', '#8f98e4', '#5660b4'], ground: ['#6cab3e', '#357a3c', '#143f33'], blade: ['#8ed048', '#c4e860', '#46983c', '#24684a', '#f0f27a'], rock: ['#a9a4c0', '#54507c', '#f4ecff'], leaf: ['#3f9a48', '#1f6044', '#9ce060'], trunk: ['#6c4048', '#341c34', '#c88458'] },
    dusk: { sky: ['#161a5c', '#5a2c8c', '#d8486c', '#ffb04a'], sun: '#fff0b8', cl: ['#ffd29a', '#e0647c', '#4a2a7c'], peak: ['#5c3484', '#301c5c', '#ff9a5a'], sea: ['#ffd8a8', '#f08a84', '#8a4a98', '#33246c'], ground: ['#5c7a3a', '#2c4a38', '#101e30'], blade: ['#8a9a40', '#e0a848', '#44683c', '#233e40', '#ffc860'], rock: ['#8a6a8c', '#3c2854', '#ffb888'], leaf: ['#3c6a44', '#1c3a40', '#c8a048'], trunk: ['#582c40', '#240f2c', '#e07050'] },
  },
  grim: {
    gold: { sky: ['#17151f', '#3a3140', '#7c5a4c', '#e0a870'], sun: '#ffe8c0', cl: ['#d8b494', '#6c5258', '#241c28'], peak: ['#4a404c', '#221c28', '#c89870'], sea: ['#c8ac98', '#7c6468', '#413446', '#1d1826'], ground: ['#5c5434', '#322e20', '#12100c'], blade: ['#8c8048', '#b89c58', '#4c4a2c', '#26261a', '#d8bc70'], rock: ['#8c8078', '#342c30', '#e8d4bc'], leaf: ['#4a4a2c', '#22241a', '#9c8c50'], trunk: ['#46322a', '#150e0e', '#a87c5c'] },
  },
  wood: {
    dusk: { sky: ['#173a6e', '#6f93ae', '#ecdcb4', '#e8723c'], sun: '#d8452a', cl: ['#f4e8c8', '#e8b490', '#2c5686'], peak: ['#2c5a8c', '#173a66', '#f4ecd4'], sea: ['#f2e8cc', '#b8cac8', '#5c88a8', '#24508a'], ground: ['#8c9a58', '#5c7048', '#2c3c38'], blade: ['#5c7448', '#8c9a50', '#3c5440', '#243c40', '#c8a850'], rock: ['#a89c84', '#5c5a60', '#e8dcc0'], leaf: ['#3c6a50', '#1c4040', '#6c9460'], trunk: ['#8c4c30', '#4c2420', '#c87c48'] },
  },
  toon: {
    gold: { sky: ['#2ea8f4', '#5cc4fc', '#98defc', '#d8f6ff'], sun: '#ffe437', cl: ['#ffffff', '#d8efff', '#a8d4f8'], peak: ['#9c8ce0', '#7c6cc4', '#ffffff'], sea: ['#ffffff', '#e0f2ff', '#bcdcfc', '#9ccaf8'], ground: ['#7cd848', '#58bc38', '#3c9c30'], blade: ['#6cc83c', '#8ce448', '#4ca830', '#3c9028', '#a8f058'], rock: ['#c8b8d8', '#9c8cb4', '#f0e4fc'], leaf: ['#4cc040', '#359c34', '#8ce450'], trunk: ['#b0683c', '#844828', '#d89054'] },
  },
};
const palOf = (style, light) => {
  const s = PAL[style] || PAL.paint;
  return s[light] || s.gold || s.dusk || s.night;
};


// Which painted sky a style uses at a given time of the fight (gold, dusk or night).
function lightFor(style, phase) {
  if (style === 'paint') return phase;
  return phase === 'gold' ? 'gold' : 'dusk';
}
