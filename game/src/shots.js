// The screenshot scenes behind ?shot=garden|growth|water|harvest. Each one
// builds its frame through the world's own rules — tilling, planting and
// watering with applyTool, growth set through the world's growth values,
// then a few real fixed steps — so every frame is what a real game looks
// like, and the same seed always gives the same frame.

import { CROPS, START_SEEDS, TOOL_CAN, TOOL_HANDS, TOOL_HOE, TOOL_SEED } from './config.js';
import { SCREEN_PLAY } from './render.js';

function tillAll(world) {
  world.state.tool = TOOL_HOE;
  for (let b = 0; b < 4; b += 1) {
    for (let p = 0; p < 6; p += 1) world.applyTool(b, p);
  }
}

function plantRow(world, bed, crops, growthFracs, watered) {
  for (let p = 0; p < 6; p += 1) {
    world.state.selectedCrop = crops[p];
    world.state.tool = TOOL_SEED;
    world.applyTool(bed, p);
    const plot = world.state.beds[bed].plots[p];
    if (plot.crop) {
      const crop = CROPS.find((c) => c.id === plot.crop);
      plot.growth = crop.growSeconds * growthFracs[p];
      plot.watered = watered[p];
    }
  }
}

function setScene(world, { season, day, weather, coins, score, canWater, harvest, gardener }) {
  world.state.season = season;
  world.state.day = day;
  world.state.weather = weather;
  world.state.coins = coins;
  world.state.score = score;
  world.state.canWater = canWater;
  Object.assign(world.state.harvest, harvest);
  world.state.gardener.x = gardener.x;
  world.state.gardener.y = gardener.y;
  world.state.gardener.face = gardener.face;
  world.state.dayTime = 30;
  world.state.toast = '';
  world.state.tool = TOOL_CAN;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the cover garden.
 */
export function stageShot(name, world) {
  world.reset();
  // Staging uses the same seed pouch the player does: stock it full first
  // so all 24 plots can be planted through the real planting rule.
  for (const crop of CROPS) world.state.seeds[crop.id] = 99;
  if (name === 'growth') {
    setScene(world, { season: 1, day: 2, weather: 'sunny', coins: 31, score: 60, canWater: 8, harvest: {}, gardener: { x: 300, y: 452, face: 1 } });
    tillAll(world);
    plantRow(world, 0, ['sunpetal', 'sunpetal', 'moonbean', 'moonbean', 'frostmint', 'frostmint'], [0.1, 0.2, 0.15, 0.3, 0.08, 0.25], [true, true, true, false, true, true]);
    plantRow(world, 1, ['emberpepper', 'emberpepper', 'sunpetal', 'moonbean', 'cloudberry', 'cloudberry'], [0.2, 0.35, 0.1, 0.45, 0.3, 0.15], [true, true, false, true, true, true]);
    plantRow(world, 2, ['frostmint', 'sunpetal', 'moonbean', 'emberpepper', 'frostmint', 'sunpetal'], [0.05, 0.18, 0.28, 0.4, 0.12, 0.22], [true, false, true, true, true, false]);
    plantRow(world, 3, ['cloudberry', 'goldpumpkin', 'goldpumpkin', 'emberpepper', 'moonbean', 'sunpetal'], [0.25, 0.12, 0.2, 0.33, 0.08, 0.3], [true, true, true, false, true, true]);
    world.state.selectedCrop = 'moonbean';
    world.state.toast = 'Summer, day 2: every bed planted, first sprouts showing.';
  } else if (name === 'water') {
    setScene(world, { season: 0, day: 2, weather: 'sunny', coins: 24, score: 35, canWater: 4, harvest: {}, gardener: { x: 620, y: 440, face: 1 } });
    tillAll(world);
    plantRow(world, 0, ['sunpetal', 'moonbean', 'sunpetal', 'moonbean', 'frostmint', 'frostmint'], [0.3, 0.45, 0.25, 0.55, 0.2, 0.4], [true, true, true, true, true, true]);
    plantRow(world, 1, ['emberpepper', 'sunpetal', 'moonbean', 'emberpepper', 'cloudberry', 'sunpetal'], [0.35, 0.3, 0.5, 0.25, 0.45, 0.3], [true, true, true, true, true, true]);
    plantRow(world, 2, ['moonbean', 'frostmint', 'sunpetal', 'moonbean', 'emberpepper', 'frostmint'], [0.2, 0.4, 0.3, 0.5, 0.35, 0.25], [true, true, false, true, true, true]);
    plantRow(world, 3, ['sunpetal', 'moonbean', 'cloudberry', 'goldpumpkin', 'sunpetal', 'moonbean'], [0.3, 0.4, 0.2, 0.15, 0.45, 0.35], [false, true, true, true, true, true]);
    world.state.gardener.waterAnim = 0.6;
    world.state.toast = 'Watering can in hand — wet soil keeps crops growing.';
  } else if (name === 'harvest') {
    setScene(world, { season: 2, day: 5, weather: 'cloudy', coins: 320, score: 410, canWater: 7, harvest: { sunpetal: 4, moonbean: 3, emberpepper: 2, cloudberry: 2, goldpumpkin: 1, frostmint: 3 }, gardener: { x: 980, y: 452, face: -1 } });
    tillAll(world);
    plantRow(world, 0, ['sunpetal', 'moonbean', 'emberpepper', 'cloudberry', 'goldpumpkin', 'frostmint'], [1, 1, 0.85, 1, 1, 0.7], [false, false, true, false, false, true]);
    plantRow(world, 1, ['goldpumpkin', 'goldpumpkin', 'emberpepper', 'sunpetal', 'moonbean', 'cloudberry'], [1, 0.9, 1, 1, 0.8, 1], [true, false, false, false, true, false]);
    plantRow(world, 2, ['cloudberry', 'emberpepper', 'frostmint', 'sunpetal', 'goldpumpkin', 'moonbean'], [1, 1, 0.75, 1, 0.9, 1], [false, true, false, false, true, false]);
    plantRow(world, 3, ['frostmint', 'sunpetal', 'moonbean', 'emberpepper', 'cloudberry', 'goldpumpkin'], [0.8, 1, 1, 0.9, 1, 1], [true, false, false, true, false, false]);
    world.state.tool = TOOL_HANDS;
    world.state.order = { crop: 'moonbean', want: 3, have: 3, bonus: 36 };
    world.state.ordersDone = 4;
    world.state.soldTotal = 18;
    world.state.harvestedTotal = 33;
    world.state.toast = 'Autumn harvest! Ripe crops glow — pick them with Hands.';
  } else {
    // Cover garden: every bed full, crops at several stages, can in hand.
    setScene(world, { season: 0, day: 3, weather: 'sunny', coins: 47, score: 120, canWater: 6, harvest: { sunpetal: 2, moonbean: 1 }, gardener: { x: 620, y: 455, face: 1 } });
    tillAll(world);
    plantRow(world, 0, ['sunpetal', 'moonbean', 'emberpepper', 'sunpetal', 'frostmint', 'moonbean'], [0.1, 0.45, 0.7, 1, 0.3, 0.85], [true, true, true, false, true, true]);
    plantRow(world, 1, ['goldpumpkin', 'cloudberry', 'sunpetal', 'moonbean', 'emberpepper', 'frostmint'], [0.25, 0.55, 0.15, 0.9, 0.65, 0.35], [true, true, false, true, true, true]);
    plantRow(world, 2, ['moonbean', 'frostmint', 'goldpumpkin', 'cloudberry', 'sunpetal', 'emberpepper'], [0.5, 0.2, 0.8, 0.4, 1, 0.6], [true, true, true, true, false, true]);
    plantRow(world, 3, ['emberpepper', 'sunpetal', 'frostmint', 'goldpumpkin', 'moonbean', 'cloudberry'], [0.9, 0.3, 0.55, 0.15, 0.75, 1], [false, true, true, true, true, false]);
    world.state.beds[1].plots[2].pest = true;
    world.state.selectedCrop = 'sunpetal';
    world.state.order = { crop: 'sunpetal', want: 3, have: 1, bonus: 27 };
    world.state.toast = 'Spring, day 3: beds at every stage of growth.';
  }
  // A few real steps so sway, droplets and timers settle as in play.
  for (let i = 0; i < 30; i += 1) world.step(1 / 60, { x: 0, y: 0 });
  // Planting above leaves the seed tool active: the staged scenes show the
  // watering can in hand (harvest shows Hands), as the brief requires.
  world.state.tool = name === 'harvest' ? TOOL_HANDS : TOOL_CAN;
  // Pouches show ordinary counts again, not the staging stock.
  world.state.seeds = { ...START_SEEDS };
  if (name === 'water') world.state.gardener.waterAnim = 0.6;
  world.state.toastTime = 3;
  return { screen: SCREEN_PLAY, best: 120 };
}
