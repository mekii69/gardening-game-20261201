// The garden's rules and state, with no drawing and no browser in it: beds and
// plots, tilling, planting, watering, growth, pests, harvest, the market,
// orders, the season calendar and the day cycle. step() advances one fixed
// step and returns what happened as bit flags, so the caller can play sounds
// and announcements without the world knowing about screens or sound.
//
// A plot is: { tilled, crop (crop id or null), growth (seconds of watered
// growth banked), watered, pest }. Growth stage is derived from growth, so a
// plot's look always follows the rules. Water carries between days only as
// the watered flag: a watered plot keeps growing overnight, a dry one stalls.

import {
  BEDS, CAN_CAPACITY, CROP_BY_ID, CROPS, DAY_LENGTH_SECONDS, DAYS_PER_SEASON,
  GARDENER, PLOTS_PER_BED, SEASONS, START_COINS, START_SEEDS, TOOL_CAN,
  TOOL_HANDS, TOOL_HOE, TOOL_SEED, WEATHERS,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_ERROR = 32;
export const EVENT_PEST = 64;
export const EVENT_ORDER = 128;
export const EVENT_REFILL = 256;
export const EVENT_SHOO = 512;
export const EVENT_SEASON = 1024;

export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_BUDDING = 3;
export const STAGE_RIPE = 4;

function makePlot() {
  return { tilled: false, crop: null, growth: 0, watered: false, pest: false };
}

export function stageOf(plot) {
  if (!plot.crop) return -1;
  const crop = CROP_BY_ID[plot.crop];
  const frac = Math.min(1, plot.growth / crop.growSeconds);
  return Math.min(crop.stages, Math.floor(frac * (crop.stages + 1)));
}

export function isRipe(plot) {
  return plot.crop !== null && stageOf(plot) >= CROP_BY_ID[plot.crop].stages;
}

export function createWorld(random) {
  const beds = [];
  for (let b = 0; b < BEDS; b += 1) {
    const plots = [];
    for (let p = 0; p < PLOTS_PER_BED; p += 1) plots.push(makePlot());
    beds.push({ plots });
  }
  const state = {
    beds,
    gardener: { x: 620, y: 460, face: 1, walking: 0, waterAnim: 0 },
    tool: TOOL_CAN,
    selectedCrop: 'sunpetal',
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    harvest: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    harvestedTotal: 0,
    soldTotal: 0,
    canWater: CAN_CAPACITY,
    season: 0,
    day: 1,
    dayTime: 0,
    weather: 'sunny',
    order: null,
    ordersDone: 0,
    score: 0,
    toast: '',
    toastTime: 0,
    festival: false,
    started: false,
  };

  function seasonName() { return SEASONS[state.season].name; }
  function dayOfYear() { return state.season * DAYS_PER_SEASON + state.day; }

  function newOrder() {
    const crop = CROPS[Math.floor(random() * CROPS.length)];
    const want = 2 + Math.floor(random() * 3);
    const bonus = want * (crop.sell + 4);
    state.order = { crop: crop.id, want, have: 0, bonus };
  }

  function reset() {
    for (const bed of beds) for (const plot of bed.plots) Object.assign(plot, makePlot());
    state.gardener.x = 620; state.gardener.y = 460; state.gardener.face = 1;
    state.tool = TOOL_CAN;
    state.selectedCrop = 'sunpetal';
    state.coins = START_COINS;
    state.seeds = { ...START_SEEDS };
    state.harvest = Object.fromEntries(CROPS.map((c) => [c.id, 0]));
    state.harvestedTotal = 0; state.soldTotal = 0;
    state.canWater = CAN_CAPACITY;
    state.season = 0; state.day = 1; state.dayTime = 0;
    state.weather = WEATHERS[Math.floor(random() * WEATHERS.length)];
    state.ordersDone = 0; state.score = 0;
    state.toast = ''; state.toastTime = 0; state.festival = false;
    state.started = true;
    newOrder();
    if (state.weather === 'rain') {
      for (const bed of beds) for (const plot of bed.plots) if (plot.tilled) plot.watered = true;
    }
  }

  function say(message) {
    state.toast = message;
    state.toastTime = 3;
  }

  function sellValue(crop) {
    return crop.sell * (crop.season === state.season ? 2 : 1);
  }

  /** Apply the current tool to one plot. Returns event flags. */
  function applyTool(bedIndex, plotIndex) {
    const plot = beds[bedIndex].plots[plotIndex];
    let events = 0;
    if (state.tool === TOOL_HOE) {
      if (plot.crop) { say('Already planted — harvest it first.'); return EVENT_ERROR; }
      if (plot.tilled) { say('Already tilled soil.'); return EVENT_ERROR; }
      plot.tilled = true;
      say('Soil tilled. Ready for seeds.');
      return EVENT_PLANT;
    }
    if (state.tool === TOOL_SEED) {
      if (!plot.tilled) { say('Till the grass first (Hoe, key 1).'); return EVENT_ERROR; }
      if (plot.crop) { say('Something already grows here.'); return EVENT_ERROR; }
      const crop = CROP_BY_ID[state.selectedCrop];
      if (state.seeds[crop.id] <= 0) { say(`No ${crop.name} seeds left — buy more with B, or wait for the morning restock.`); return EVENT_ERROR; }
      state.seeds[crop.id] -= 1;
      plot.crop = crop.id; plot.growth = 0; plot.watered = false; plot.pest = false;
      say(`${crop.name} planted. Water it!`);
      return EVENT_PLANT;
    }
    if (state.tool === TOOL_CAN) {
      if (!plot.tilled) { say('Nothing to water here yet.'); return EVENT_ERROR; }
      if (plot.watered) { say('Already watered.'); return EVENT_ERROR; }
      if (state.canWater <= 0) { say('Can is empty — refill at the pond (R).'); return EVENT_ERROR; }
      state.canWater -= 1;
      plot.watered = true;
      state.gardener.waterAnim = 0.6;
      say('Watered. Growth resumes.');
      return EVENT_WATER;
    }
    // Hands: shoo pests, harvest ripe crops, pull weeds (clear a tilled empty plot back to grass).
    if (plot.pest) {
      plot.pest = false;
      say('Pest shooed away!');
      return EVENT_SHOO;
    }
    if (isRipe(plot)) {
      const crop = CROP_BY_ID[plot.crop];
      state.harvest[crop.id] += 1;
      state.harvestedTotal += 1;
      state.score += 10;
      plot.crop = null; plot.growth = 0; plot.watered = false;
      say(`${crop.name} harvested! Sell with H.`);
      if (state.order && state.order.crop === crop.id && state.order.have < state.order.want) {
        state.order.have += 1;
        if (state.order.have >= state.order.want) {
          state.coins += state.order.bonus;
          state.score += 50;
          state.ordersDone += 1;
          say(`Order complete! +${state.order.bonus} coins.`);
          events |= EVENT_ORDER;
          newOrder();
        }
      }
      return events | EVENT_HARVEST;
    }
    if (plot.crop) { say('Not ripe yet — keep it watered.'); return EVENT_ERROR; }
    if (plot.tilled) {
      plot.tilled = false; plot.watered = false;
      say('Plot cleared back to grass.');
      return EVENT_PLANT;
    }
    say('Nothing to pick up here.');
    return EVENT_ERROR;
  }

  function buySeed(cropId) {
    const crop = CROP_BY_ID[cropId];
    if (state.coins < crop.seedCost) { say(`Need ${crop.seedCost} coins for ${crop.name} seeds.`); return EVENT_ERROR; }
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    say(`Bought 1 ${crop.name} seed.`);
    return EVENT_PLANT;
  }

  function sellAll() {
    let total = 0;
    let count = 0;
    for (const crop of CROPS) {
      const n = state.harvest[crop.id];
      if (n > 0) {
        total += n * sellValue(crop);
        count += n;
        state.harvest[crop.id] = 0;
      }
    }
    if (count === 0) { say('Harvest basket is empty — pick ripe crops first.'); return EVENT_ERROR; }
    state.coins += total;
    state.soldTotal += count;
    state.score += count * 5;
    say(`Sold ${count} crops for ${total} coins${state.season === 0 ? '' : ' (season bonus applied where due)'}.`);
    return EVENT_SELL;
  }

  function refill() {
    if (state.canWater >= CAN_CAPACITY) { say('Can is already full.'); return EVENT_ERROR; }
    state.canWater = CAN_CAPACITY;
    say('Can refilled at the pond.');
    return EVENT_REFILL;
  }

  function rollWeather() {
    const roll = random();
    state.weather = roll < 0.45 ? 'sunny' : roll < 0.75 ? 'cloudy' : 'rain';
    if (state.weather === 'rain') {
      for (const bed of beds) for (const plot of bed.plots) if (plot.tilled) plot.watered = true;
    }
  }

  /** End the day: overnight growth, new weather, possible pests, fresh seeds. */
  function endDay() {
    let events = EVENT_DAY;
    for (const bed of beds) {
      for (const plot of bed.plots) {
        if (plot.crop && !plot.pest && plot.watered) {
          plot.growth = Math.min(CROP_BY_ID[plot.crop].growSeconds, plot.growth + CROP_BY_ID[plot.crop].growSeconds * 0.34);
        }
        plot.watered = false;
        if (plot.crop && !plot.pest && random() < 0.08) {
          plot.pest = true;
          events |= EVENT_PEST;
        }
      }
    }
    state.day += 1;
    state.dayTime = 0;
    if (state.day > DAYS_PER_SEASON) {
      state.day = 1;
      state.season = (state.season + 1) % SEASONS.length;
      events |= EVENT_SEASON;
      if (state.season === 0) state.festival = true;
    }
    rollWeather();
    // The seed stall restocks a little every morning.
    for (const crop of CROPS) state.seeds[crop.id] += 1;
    newOrder();
    say(`${seasonName()}, day ${state.day}: ${state.weather === 'rain' ? 'Rain watered every bed!' : 'A new morning in the hollow.'}`);
    return events;
  }

  /** One fixed step. `move` is {x, y} in -1..1; growth runs only while playing. */
  function step(dt, move) {
    let events = 0;
    const g = state.gardener;
    const nx = Math.min(1264 - GARDENER.width, Math.max(16, g.x + move.x * GARDENER.speed * dt));
    const ny = Math.min(496 - GARDENER.height, Math.max(76, g.y + move.y * GARDENER.speed * dt));
    g.walking = (nx !== g.x || ny !== g.y) ? 1 : 0;
    if (move.x !== 0) g.face = move.x > 0 ? 1 : -1;
    g.x = nx; g.y = ny;
    if (g.waterAnim > 0) g.waterAnim = Math.max(0, g.waterAnim - dt);
    if (state.toastTime > 0) {
      state.toastTime -= dt;
      if (state.toastTime <= 0) state.toast = '';
    }
    // Watered crops grow in real time; dry or pest-struck ones stall.
    for (const bed of beds) {
      for (const plot of bed.plots) {
        if (plot.crop && plot.watered && !plot.pest) {
          plot.growth = Math.min(CROP_BY_ID[plot.crop].growSeconds, plot.growth + dt);
        }
      }
    }
    state.dayTime += dt;
    if (state.dayTime >= DAY_LENGTH_SECONDS) {
      events |= endDay();
    }
    return events;
  }

  reset();
  return { state, reset, step, applyTool, buySeed, sellAll, refill, endDay, stageOf, isRipe, sellValue, seasonName, dayOfYear };
}
