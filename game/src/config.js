// Every tuning number, colour and layout rect in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size. Sunpetal Hollow is an original
// garden: four beds, six invented crops, four seasons of seven days each.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A season lasts this many days; the year is four seasons, 28 days in all. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { name: 'Spring', color: '#7bc96f', sky: '#aee3f5' },
  { name: 'Summer', color: '#f2b134', sky: '#bfe8ff' },
  { name: 'Autumn', color: '#e07b39', sky: '#f6d9a8' },
  { name: 'Winter', color: '#7fb3d5', sky: '#dde9f2' },
];

export const WEATHERS = ['sunny', 'cloudy', 'rain'];
export const WEATHER_LABEL = { sunny: 'Sunny', cloudy: 'Cloudy', rain: 'Rain' };

/** Tools, in belt order. */
export const TOOL_HOE = 'hoe';
export const TOOL_SEED = 'seed';
export const TOOL_CAN = 'can';
export const TOOL_HANDS = 'hands';
export const TOOLS = [TOOL_HOE, TOOL_SEED, TOOL_CAN, TOOL_HANDS];
export const TOOL_LABEL = { hoe: 'Hoe', seed: 'Seeds', can: 'Watering can', hands: 'Hands' };
export const TOOL_KEY = { hoe: '1', seed: '2', can: '3', hands: '4' };

/**
 * The six crops. `stages` is how many growth stages a plant passes through
 * (0 seed .. stages ripe); `growSeconds` is the watered growing time from
 * seed to ripe; `season` is the season that doubles its sell value.
 * `seedCost` / `sell` are in coins.
 */
export const CROPS = [
  { id: 'sunpetal', name: 'Sunpetal', seedCost: 2, sell: 5, stages: 4, growSeconds: 26, season: 0, leaf: '#3f9e4d', fruit: '#ffd23f', shape: 'flower' },
  { id: 'moonbean', name: 'Moonbean', seedCost: 3, sell: 8, stages: 4, growSeconds: 38, season: 0, leaf: '#2e7d5b', fruit: '#7fb7ff', shape: 'pods' },
  { id: 'emberpepper', name: 'Ember Pepper', seedCost: 4, sell: 11, stages: 4, growSeconds: 48, season: 1, leaf: '#2f7d43', fruit: '#e84a2f', shape: 'peppers' },
  { id: 'cloudberry', name: 'Cloudberry', seedCost: 5, sell: 14, stages: 4, growSeconds: 58, season: 1, leaf: '#4a7d3a', fruit: '#9b6bd3', shape: 'berries' },
  { id: 'goldpumpkin', name: 'Golden Pumpkin', seedCost: 8, sell: 24, stages: 4, growSeconds: 78, season: 2, leaf: '#3d8b4f', fruit: '#f28c1e', shape: 'pumpkin' },
  { id: 'frostmint', name: 'Frost Mint', seedCost: 3, sell: 7, stages: 4, growSeconds: 32, season: 3, leaf: '#3fae9c', fruit: '#c8f2e8', shape: 'sprigs' },
];
export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

export const BEDS = 4;
export const PLOTS_PER_BED = 6;
export const COLS_PER_BED = 2;
export const ROWS_PER_BED = 3;

export const START_COINS = 20;
export const CAN_CAPACITY = 10;
export const START_SEEDS = { sunpetal: 4, moonbean: 3, emberpepper: 2, cloudberry: 2, goldpumpkin: 1, frostmint: 3 };
export const DAY_LENGTH_SECONDS = 95;
export const GOAL_COINS = 500;

export const GARDENER = { width: 34, height: 52, speed: 260 };

/** Fixed layout rects shared by the renderer and the click hit-tests. */
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 64 },
  beds: [
    { x: 16, y: 76, w: 288, h: 372 },
    { x: 320, y: 76, w: 288, h: 372 },
    { x: 624, y: 76, w: 288, h: 372 },
    { x: 928, y: 76, w: 288, h: 372 },
  ],
  plot: { w: 128, h: 108, gapX: 8, gapY: 8, pad: 12 },
  path: { x: 0, y: 448, w: 1280, h: 52 },
  panel: { x: 0, y: 508, w: 1280, h: 212 },
  toolsCard: { x: 16, y: 516, w: 544, h: 188 },
  marketCard: { x: 576, y: 516, w: 352, h: 188 },
  calendarCard: { x: 944, y: 516, w: 320, h: 188 },
  pond: { x: 1168, y: 452, w: 96, h: 48 },
};

export function plotRect(bedIndex, plotIndex) {
  const bed = LAYOUT.beds[bedIndex];
  const col = plotIndex % COLS_PER_BED;
  const row = Math.floor(plotIndex / COLS_PER_BED);
  const p = LAYOUT.plot;
  return {
    x: bed.x + p.pad + col * (p.w + p.gapX),
    y: bed.y + p.pad + row * (p.h + p.gapY),
    w: p.w,
    h: p.h,
  };
}

export const PALETTE = {
  grass: '#6fae56',
  grassDark: '#5d9c48',
  path: '#d9b878',
  pathEdge: '#b8955a',
  soil: '#7a5230',
  soilWet: '#54371f',
  tilled: '#8a5f38',
  bedWood: '#9c6b3f',
  bedWoodDark: '#7d542f',
  panel: '#fff8e7',
  panelEdge: '#c9a86a',
  ink: '#3a2c1c',
  muted: '#8a7a5e',
  water: '#4aa8e0',
  waterDark: '#2f7fb8',
  toast: '#2f4a26',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpetal-hollow.best';
