// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between title, play, paused, day
// summary and festival screens. Mouse clicks hit plots and HUD controls in
// the shared layout; keyboard drives the gardener and every action.
//
// ?seed=N fixes the weather and pest pattern. ?shot=garden|growth|water|
// harvest (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, CROPS, DAY_LENGTH_SECONDS, STEP, TOOLS, plotRect } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_ORDER, EVENT_PEST, EVENT_PLANT,
  EVENT_REFILL, EVENT_SEASON, EVENT_SELL, EVENT_SHOO, EVENT_WATER, createWorld,
} from './world.js';
import {
  ACTION_BUY_SEED, ACTION_CONFIRM, ACTION_CYCLE_SEED, ACTION_END_DAY,
  ACTION_MUTE, ACTION_PAUSE, ACTION_REFILL, ACTION_SELL, ACTION_TOOL_CAN,
  ACTION_TOOL_HANDS, ACTION_TOOL_HOE, ACTION_TOOL_SEED, createInput,
} from './input.js';
import { ambient, isMuted, playSound, setMuted, unlockAudio } from './audio.js';
import {
  SCREEN_DAY, SCREEN_FESTIVAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer, hitAreas,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const hits = hitAreas();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function soundFor(events) {
  if (events & EVENT_ERROR) playSound('error');
  else if (events & EVENT_HARVEST) playSound('harvest');
  else if (events & EVENT_SELL) playSound('coin');
  else if (events & EVENT_WATER) playSound('water');
  else if (events & EVENT_PLANT) playSound('plant');
  else if (events & EVENT_SHOO) playSound('shoo');
  else if (events & EVENT_REFILL) playSound('refill');
  else if (events & EVENT_DAY) playSound('day');
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startDay() {
    screen = SCREEN_PLAY;
    announce(`Playing. ${world.seasonName()}, day ${world.state.day}.`);
  }

  function bankBest() {
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  function handlePointer(x, y) {
    unlockAudio();
    if (screen === SCREEN_TITLE || screen === SCREEN_DAY || screen === SCREEN_FESTIVAL) {
      startDay();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    for (const entry of hits.tools) {
      if (inside(entry.rect, x, y)) {
        world.state.tool = entry.tool;
        playSound('click');
        announce(`Tool: ${entry.tool}.`);
        return;
      }
    }
    for (const entry of hits.pouches) {
      if (inside(entry.rect, x, y)) {
        world.state.selectedCrop = entry.crop;
        world.state.tool = 'seed';
        playSound('click');
        announce(`Seeds: ${entry.crop}.`);
        return;
      }
    }
    if (inside(hits.pond, x, y)) {
      const events = world.refill();
      soundFor(events);
      announce(world.state.toast);
      return;
    }
    if (inside(hits.sell, x, y)) {
      const events = world.sellAll();
      soundFor(events);
      bankBest();
      announce(world.state.toast);
      return;
    }
    for (let b = 0; b < world.state.beds.length; b += 1) {
      for (let p = 0; p < world.state.beds[b].plots.length; p += 1) {
        if (inside(plotRect(b, p), x, y)) {
          const events = world.applyTool(b, p);
          soundFor(events);
          bankBest();
          announce(world.state.toast);
          return;
        }
      }
    }
  }

  const input = createInput(canvas, handlePointer);

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      setMuted(!isMuted());
      announce(isMuted() ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_DAY || screen === SCREEN_FESTIVAL) {
      if (actions & ACTION_CONFIRM) startDay();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_CONFIRM && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    if (actions & ACTION_TOOL_HOE) world.state.tool = TOOLS[0];
    if (actions & ACTION_TOOL_SEED) world.state.tool = TOOLS[1];
    if (actions & ACTION_TOOL_CAN) world.state.tool = TOOLS[2];
    if (actions & ACTION_TOOL_HANDS) world.state.tool = TOOLS[3];
    if (actions & ACTION_CYCLE_SEED) {
      const i = CROPS.findIndex((c) => c.id === world.state.selectedCrop);
      world.state.selectedCrop = CROPS[(i + 1) % CROPS.length].id;
      world.state.tool = TOOLS[1];
      playSound('click');
    }
    if (actions & ACTION_BUY_SEED) {
      const events = world.buySeed(world.state.selectedCrop);
      soundFor(events);
      announce(world.state.toast);
    }
    if (actions & ACTION_REFILL) {
      const events = world.refill();
      soundFor(events);
      announce(world.state.toast);
    }
    if (actions & ACTION_SELL) {
      const events = world.sellAll();
      soundFor(events);
      bankBest();
      announce(world.state.toast);
    }
    if (actions & ACTION_END_DAY) {
      const events = world.endDay();
      soundFor(events);
      bankBest();
      screen = world.state.festival ? SCREEN_FESTIVAL : SCREEN_DAY;
      if (world.state.festival) world.state.festival = false;
      announce(world.state.toast);
    }
  }

  function step() {
    const events = world.step(STEP, input.move());
    if (events & EVENT_DAY) {
      soundFor(events);
      bankBest();
      screen = world.state.festival ? SCREEN_FESTIVAL : SCREEN_DAY;
      if (world.state.festival) world.state.festival = false;
      announce(world.state.toast);
    }
    if (events & EVENT_PEST) announce('A pest appeared in a bed!');
    if (events & EVENT_ORDER) announce(world.state.toast);
    if (events & EVENT_SEASON) announce(`A new season: ${world.seasonName()}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    handleActions();
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) { accumulator = 0; break; }
      }
      ambient(dt);
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, elapsed);
    // Day progress is also visible in the top bar; the loop above is the clock.
    void DAY_LENGTH_SECONDS;
  }

  // Leaving the tab pauses a running game rather than letting a day end unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpetal Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
