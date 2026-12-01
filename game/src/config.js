// Mothlight Garden — configuration: crops, season, weather, layout, palette.
// One job: every number the rest of the game agrees on lives here.

export const VIEW = { width: 1280, height: 720 };

export const SEASON = {
  name: 'Emberfall',
  days: 14,
  festivalDay: 14,
  goalCoins: 150, // coins earned by the end of the season for a three-star harvest
  startCoins: 25,
};

// Crops pay off on different schedules: fast and cheap versus slow and rich.
// sell is what one harvest pays; festivalDay doubles it.
export const CROPS = [
  {
    id: 'sunpetal', name: 'Sunpetal', days: 2, seedCost: 2, sell: 5,
    leaf: '#5da24a', bloom: '#f6c945', stem: '#3f7a34',
    blurb: 'Quick gold. Plant today, pick tomorrow.',
  },
  {
    id: 'moonberry', name: 'Moonberry', days: 3, seedCost: 4, sell: 9,
    leaf: '#4a7a5d', bloom: '#9b7ede', stem: '#355c40',
    blurb: 'Sweet violet berries, steady earner.',
  },
  {
    id: 'embercarrot', name: 'Ember Carrot', days: 4, seedCost: 5, sell: 12,
    leaf: '#3e8f4f', bloom: '#ff7a2f', stem: '#2f6b3a',
    blurb: 'Roots that glow faintly at dusk.',
  },
  {
    id: 'starmelon', name: 'Star Melon', days: 6, seedCost: 9, sell: 22,
    leaf: '#2f7d4f', bloom: '#b8e986', stem: '#256b40',
    blurb: 'Slow, heavy, worth the wait.',
  },
  {
    id: 'glowpumpkin', name: 'Glow Pumpkin', days: 7, seedCost: 12, sell: 30,
    leaf: '#4a8a3f', bloom: '#ff9e2c', stem: '#3a6b2f',
    blurb: 'The season prize. Time it for the festival.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// Weather is rolled once per season from the game's seed, so a season is
// deterministic and a screenshot can be reproduced exactly.
export const WEATHER = {
  sunny: { label: 'Sunny', icon: '☀', decay: 35, tint: '#ffd76a' },
  cloudy: { label: 'Cloudy', icon: '☁', decay: 25, tint: '#b8c4d4' },
  rain: { label: 'Rain', icon: '☂', decay: -100, tint: '#7fb2e5' },
  windy: { label: 'Windy', icon: '≋', decay: 55, tint: '#cfe3c0' },
};
export const WEATHER_ORDER = ['sunny', 'cloudy', 'rain', 'windy'];
export const WEATHER_WEIGHTS = [0.5, 0.25, 0.15, 0.1];

export const TOOLS = [
  { id: 'plant', name: 'Plant', key: 'P', hint: 'plant the selected seed' },
  { id: 'water', name: 'Water', key: 'W', hint: 'soak a plot to full' },
  { id: 'harvest', name: 'Harvest', key: 'H', hint: 'pick ripe crops' },
  { id: 'compost', name: 'Compost', key: 'C', hint: 'feed tired soil · 3c' },
];

export const COMPOST_COST = 3;
export const FERTILITY_LOSS_ON_HARVEST = 25;
export const FERTILITY_GAIN_ON_COMPOST = 50;
export const WITHER_AFTER_DRY_DAYS = 2; // two dry days in a row and a crop withers

// ---- layout (canvas pixels, 1280 x 720) ----
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 60 },
  garden: { x: 24, y: 76, w: 776, h: 556 },
  beds: {
    cols: 2, rows: 2, w: 372, h: 252, gapX: 32, gapY: 16,
    names: ['Sun Bed', 'Moon Bed', 'Ember Bed', 'Star Bed'],
  },
  plot: { w: 164, h: 96, gapX: 12, gapY: 10, padX: 12, padY: 28 },
  gardener: { x: 44, y: 606, w: 92, h: 76 },
  side: { x: 824, y: 76, w: 432, h: 556 },
  calendar: { x: 824, y: 76, w: 432, h: 112 },
  seeds: { x: 824, y: 200, w: 432, h: 168 },
  harvest: { x: 824, y: 380, w: 432, h: 116 },
  tools: { x: 824, y: 508, w: 432, h: 52 },
  endDay: { x: 824, y: 572, w: 432, h: 60 },
  bottomBar: { x: 0, y: 676, w: 1280, h: 44 },
};

// ---- palette: dusk garden, warm lamps against deep green ----
export const PALETTE = {
  skyTop: '#2c3a5e',
  skyBottom: '#7a6a8a',
  grass: '#3d6b35',
  grassDark: '#33592d',
  soil: '#6b4a2f',
  soilDark: '#54371f',
  soilWet: '#4a2f1a',
  bedWood: '#8a6a42',
  panel: '#f7efdd',
  panelDark: '#e9dcbf',
  ink: '#2e2a22',
  inkSoft: '#6b5f4c',
  gold: '#f6c945',
  accent: '#ff9e2c',
  danger: '#c0392b',
  good: '#2e7d32',
  water: '#4a90d9',
};
