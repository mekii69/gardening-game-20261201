// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Flat canvas
// shapes only — no images, no fonts loaded over the network. The beds stay
// the hero: the interface is a top bar and one bottom panel, both opaque.

import {
  CAN_CAPACITY, CROP_BY_ID, CROPS, DAY_LENGTH_SECONDS, DAYS_PER_SEASON, FIELD, FONT, GOAL_COINS,
  GARDENER, LAYOUT, PALETTE, SEASONS, TOOL_CAN, TOOL_HANDS, TOOL_HOE,
  TOOL_LABEL, TOOL_SEED, TOOLS, WEATHER_LABEL, plotRect,
} from './config.js';
import { isRipe, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DAY = 'day';
export const SCREEN_FESTIVAL = 'festival';
export const SCREEN_OVER = 'over';

const TOOL_ORDER = [TOOL_HOE, TOOL_SEED, TOOL_CAN, TOOL_HANDS];

/** Hit-test rects for the clickable HUD, shared with main.js. */
export function hitAreas() {
  const card = LAYOUT.toolsCard;
  const tools = TOOL_ORDER.map((tool, i) => ({
    tool,
    rect: { x: card.x + 12 + i * 128, y: card.y + 30, w: 118, h: 44 },
  }));
  const pouches = CROPS.map((crop, i) => ({
    crop: crop.id,
    rect: { x: card.x + 12 + i * 88, y: card.y + 88, w: 80, h: 62 },
  }));
  const canRect = { x: card.x + 12, y: card.y + 160, w: 300, h: 20 };
  return { tools, pouches, canRect, pond: LAYOUT.pond, sell: LAYOUT.marketCard };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  let walkPhase = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(value), x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---- crops ----
  function drawCrop(plot, rect, time) {
    const crop = CROP_BY_ID[plot.crop];
    const stage = stageOf(plot);
    const cx = rect.x + rect.w / 2;
    const base = rect.y + rect.h - 18;
    const sway = Math.sin(time * 1.4 + rect.x) * (stage >= 2 ? 2 : 0);
    ctx.strokeStyle = crop.leaf;
    ctx.fillStyle = crop.leaf;
    ctx.lineWidth = 4;
    if (stage === 0) {
      ctx.fillStyle = '#e8dcc0';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(cx - 18 + i * 18, base - 6, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    const h = [26, 44, 58, 66][stage - 1] || 26;
    // Stem.
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx + sway, base - h / 2, cx + sway, base - h);
    ctx.stroke();
    // Leaves.
    for (let i = 0; i < Math.min(stage + 1, 4); i += 1) {
      const ly = base - 10 - i * ((h - 12) / 3);
      const side = i % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.ellipse(cx + sway * 0.5 + side * 12, ly, 13, 6, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage < 3) return;
    ctx.fillStyle = crop.fruit;
    if (crop.shape === 'flower') {
      const fy = base - h - 6;
      for (let p = 0; p < 6; p += 1) {
        const a = (p / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + sway + Math.cos(a) * 11, fy + Math.sin(a) * 11, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(cx + sway, fy, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.shape === 'pods') {
      for (let i = 0; i < 3; i += 1) {
        rr(ctx, cx + sway - 20 + i * 16, base - h + 4, 10, 26, 5);
        ctx.fill();
      }
    } else if (crop.shape === 'peppers') {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(cx + sway - 18 + i * 18, base - h + 14, 8, 15, (i - 1) * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.shape === 'berries') {
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(cx + sway - 20 + (i % 3) * 18, base - h + 6 + Math.floor(i / 3) * 16, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.shape === 'pumpkin') {
      ctx.beginPath();
      ctx.ellipse(cx + sway, base - 16, 30, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c96a12';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.ellipse(cx + sway, base - 16, 12 * Math.abs(i) + 6, 20, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 4;
    } else if (crop.shape === 'sprigs') {
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.ellipse(cx + sway - 22 + i * 14, base - h + 10, 7, 16, (i - 1.5) * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (stage === 4) {
      // Ripe glow ring so ripe crops read at a glance; kept clear of the label.
      ctx.strokeStyle = '#fff7ae';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, base - h / 2, 40, h / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPest(rect) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + 22;
    ctx.fillStyle = '#22242a';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2a93b';
    ctx.beginPath();
    ctx.moveTo(cx + 18, cy - 9);
    ctx.lineTo(cx + 27, cy - 6);
    ctx.lineTo(cx + 18, cy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e5534b';
    ctx.beginPath();
    ctx.arc(cx + 30, cy - 26, 11, 0, Math.PI * 2);
    ctx.fill();
    text('!', cx + 30, cy - 19, 16, '#ffffff', 'center', true);
  }

  function drawPlot(bedIndex, plotIndex, plot, time) {
    const rect = plotRect(bedIndex, plotIndex);
    if (!plot.tilled) {
      ctx.fillStyle = (bedIndex + plotIndex) % 2 === 0 ? PALETTE.grass : PALETTE.grassDark;
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      // Grass tufts.
      ctx.strokeStyle = PALETTE.grassDark;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const gx = rect.x + 18 + i * 28;
        ctx.beginPath();
        ctx.moveTo(gx, rect.y + rect.h - 14);
        ctx.lineTo(gx - 3, rect.y + rect.h - 26);
        ctx.moveTo(gx, rect.y + rect.h - 14);
        ctx.lineTo(gx + 3, rect.y + rect.h - 26);
        ctx.stroke();
      }
      return;
    }
    ctx.fillStyle = plot.watered ? PALETTE.soilWet : PALETTE.tilled;
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(rect.x + 8, rect.y + (rect.h / 4) * i);
      ctx.lineTo(rect.x + rect.w - 8, rect.y + (rect.h / 4) * i);
      ctx.stroke();
    }
    if (plot.watered) {
      ctx.fillStyle = 'rgba(74,168,224,0.25)';
      rr(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 6);
      ctx.fill();
    }
    if (plot.crop) drawCrop(plot, rect, time);
    if (plot.pest) drawPest(rect);
    // Stage label under the plant.
    if (plot.crop) {
      const names = ['Seed', 'Sprout', 'Growing', 'Budding', 'RIPE!'];
      text(names[stageOf(plot)], rect.x + rect.w / 2, rect.y + rect.h - 4, 13, plot.watered ? '#d8ecff' : '#fff8e7', 'center', stageOf(plot) === 4);
    }
  }

  function drawGardener(g, tool, time) {
    if (g.walking) walkPhase += 0.22;
    const bob = g.walking ? Math.abs(Math.sin(walkPhase)) * 3 : 0;
    const x = g.x + GARDENER.width / 2;
    const y = g.y + GARDENER.height - bob;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, g.y + GARDENER.height + 2, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Boots.
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x - 13, y - 8, 11, 8);
    ctx.fillRect(x + 2, y - 8, 11, 8);
    // Overalls + shirt.
    ctx.fillStyle = '#4a7ec2';
    ctx.fillRect(x - 14, y - 34, 28, 26);
    ctx.fillStyle = '#e8604c';
    ctx.fillRect(x - 14, y - 34, 28, 10);
    // Arms.
    ctx.fillStyle = '#e8604c';
    ctx.fillRect(x - 19, y - 32, 6, 20);
    ctx.fillRect(x + 13, y - 32, 6, 20);
    // Head.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(x, y - 42, 11, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath();
    ctx.ellipse(x, y - 48, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 50, 10, Math.PI, 0);
    ctx.fill();
    // The watering can, in hand: always drawn beside the gardener, tilted
    // and dripping while watering so the screenshots show it unmistakably.
    const tilt = g.waterAnim > 0 ? -0.5 : -0.08;
    const hx = x + 22 * g.face;
    const hy = y - 22;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(tilt * g.face);
    ctx.fillStyle = '#5b8fa8';
    rr(ctx, -12, -10, 26, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#3f6d88';
    ctx.fillRect(-14, -14, 8, 6);
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.lineTo(24, -14);
    ctx.lineTo(26, -10);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3f6d88';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-4, -12, 8, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
    if (g.waterAnim > 0) {
      ctx.fillStyle = '#4aa8e0';
      for (let i = 0; i < 5; i += 1) {
        const dy = ((time * 160 + i * 18) % 46);
        ctx.beginPath();
        ctx.arc(hx + 26 * g.face, hy + 6 + dy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Other tools, held instead of the can's front hand.
    if (tool === TOOL_HOE) {
      ctx.strokeStyle = '#8a5f38';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 20 * g.face, y - 30);
      ctx.lineTo(x - 34 * g.face, y - 52);
      ctx.stroke();
      ctx.fillStyle = '#9aa3ad';
      ctx.fillRect(x - 40 * g.face - 5, y - 58, 12, 8);
    } else if (tool === TOOL_SEED) {
      ctx.fillStyle = '#d9b878';
      rr(ctx, x - 26 * g.face - 7, y - 34, 14, 12, 3);
      ctx.fill();
    }
    // Name tag.
    text('MIRA', x, y - 58, 12, '#3a2c1c', 'center', true);
  }

  // ---- HUD ----
  function drawTopBar(state, time) {
    ctx.fillStyle = '#2f4a26';
    ctx.fillRect(0, 0, FIELD.width, 64);
    text('SUNPETAL HOLLOW', 18, 40, 26, '#fff8e7', 'left', true);
    // Calendar strip: season pill + day pips + weather.
    const season = SEASONS[state.season];
    ctx.fillStyle = season.color;
    rr(ctx, 330, 12, 120, 40, 20);
    ctx.fill();
    text(season.name.toUpperCase(), 390, 39, 17, '#ffffff', 'center', true);
    text(`Day ${state.day} of ${DAYS_PER_SEASON}`, 470, 39, 18, '#fff8e7', 'left', true);
    for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
      ctx.fillStyle = d < state.day ? '#ffd23f' : 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(610 + d * 26, 32, 9, 0, Math.PI * 2);
      ctx.fill();
      if (d === state.day - 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(610 + d * 26, 32, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    text(WEATHER_LABEL[state.weather], 810, 39, 18, '#fff8e7', 'left');
    // Day progress.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(950, 46, 130, 6);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(950, 46, 130 * Math.min(1, state.dayTime / DAY_LENGTH_SECONDS), 6);
    text('Day ends →', 950, 40, 13, '#d8ecb0', 'left');
    text(`Coins ${state.coins}`, 1100, 32, 19, '#ffd23f', 'left', true);
    text(`Score ${state.score} · Goal ${GOAL_COINS}`, 1100, 54, 14, '#fff8e7', 'left');
  }

const SHORT_NAME = { sunpetal: 'Sunpetal', moonbean: 'Moonbean', emberpepper: 'Ember Pep.', cloudberry: 'Cloudberry', goldpumpkin: 'Gold Pump.', frostmint: 'Frost Mint' };

  function drawToolsCard(state) {
    const card = LAYOUT.toolsCard;
    panel(card.x, card.y, card.w, card.h);
    text('TOOLS & SEEDS', card.x + 12, card.y + 22, 15, PALETTE.muted, 'left', true);
    const hits = hitAreas();
    for (const entry of hits.tools) {
      const selected = state.tool === entry.tool;
      ctx.fillStyle = selected ? '#2f4a26' : '#efe3c8';
      rr(ctx, entry.rect.x, entry.rect.y, entry.rect.w, entry.rect.h, 8);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        rr(ctx, entry.rect.x, entry.rect.y, entry.rect.w, entry.rect.h, 8);
        ctx.stroke();
      }
      text(`${TOOL_LABEL[entry.tool]}`, entry.rect.x + entry.rect.w / 2, entry.rect.y + 19, 14, selected ? '#fff8e7' : PALETTE.ink, 'center', true);
      text(`key ${entry.tool === TOOL_HOE ? '1' : entry.tool === TOOL_SEED ? '2' : entry.tool === TOOL_CAN ? '3' : '4'}`, entry.rect.x + entry.rect.w / 2, entry.rect.y + 36, 12, selected ? '#d8ecb0' : PALETTE.muted, 'center');
    }
    for (const entry of hits.pouches) {
      const crop = CROP_BY_ID[entry.crop];
      const selected = state.selectedCrop === entry.crop;
      ctx.fillStyle = selected ? '#fff3c4' : '#fbf6ea';
      rr(ctx, entry.rect.x, entry.rect.y, entry.rect.w, entry.rect.h, 8);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#2f4a26';
        ctx.lineWidth = 3;
        rr(ctx, entry.rect.x, entry.rect.y, entry.rect.w, entry.rect.h, 8);
        ctx.stroke();
      }
      const cx = entry.rect.x + entry.rect.w / 2;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(cx, entry.rect.y + 14, 8, 0, Math.PI * 2);
      ctx.fill();
      text(SHORT_NAME[entry.crop], cx, entry.rect.y + 34, 12, PALETTE.ink, 'center', true);
      text(`×${state.seeds[entry.crop]} · ${crop.seedCost}c`, cx, entry.rect.y + 52, 12, PALETTE.muted, 'center');
    }
    // Watering-can gauge, clear of the pouches above it.
    const g = hits.canRect;
    text('Watering can', g.x, g.y + 13, 13, PALETTE.ink, 'left', true);
    ctx.fillStyle = '#dbe9f2';
    ctx.fillRect(g.x + 100, g.y + 2, 160, 10);
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(g.x + 100, g.y + 2, 160 * (state.canWater / CAN_CAPACITY), 10);
    text(`${state.canWater}/${CAN_CAPACITY} · R refill at pond`, g.x + 268, g.y + 13, 12, PALETTE.muted, 'left');
    text('Click a plot to use the tool · WASD walk · Q cycle seeds · B buy · E end day', card.x + 12, card.y + 184, 12, PALETTE.muted, 'left');
  }

  function drawMarketCard(state) {
    const card = LAYOUT.marketCard;
    panel(card.x, card.y, card.w, card.h);
    text('HARVEST BASKET & MARKET', card.x + 12, card.y + 22, 15, PALETTE.muted, 'left', true);
    CROPS.forEach((crop, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = card.x + 12 + col * 108;
      const y = card.y + 34 + row * 30;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(x + 7, y + 5, 6, 0, Math.PI * 2);
      ctx.fill();
      text(`${SHORT_NAME[crop.id]} ×${state.harvest[crop.id]}`, x + 18, y + 10, 13, PALETTE.ink, 'left');
    });
    const order = state.order;
    ctx.fillStyle = '#eef6df';
    rr(ctx, card.x + 12, card.y + 100, card.w - 24, 44, 8);
    ctx.fill();
    if (order) {
      const crop = CROP_BY_ID[order.crop];
      text(`Order: ${order.have}/${order.want} ${crop.name} → +${order.bonus} coins`, card.x + 24, card.y + 118, 14, '#2f4a26', 'left', true);
      text('Harvest the crop to fill the order automatically.', card.x + 24, card.y + 136, 12, PALETTE.muted, 'left');
    }
    text(`H — sell all harvest (in-season crops pay double)`, card.x + 12, card.y + 164, 13, PALETTE.ink, 'left');
    text(`Sold ${state.soldTotal} · Orders done ${state.ordersDone}`, card.x + 12, card.y + 182, 12, PALETTE.muted, 'left');
  }

  function drawCalendarCard(state) {
    const card = LAYOUT.calendarCard;
    panel(card.x, card.y, card.w, card.h);
    text("SEASON'S CALENDAR", card.x + 12, card.y + 22, 15, PALETTE.muted, 'left', true);
    const cellW = 30;
    const cellH = 26;
    const x0 = card.x + 62;
    const y0 = card.y + 32;
    SEASONS.forEach((season, s) => {
      text(season.name.slice(0, 3), card.x + 12, y0 + s * (cellH + 4) + 18, 13, season.color === '#f2b134' ? '#b07d10' : season.color, 'left', true);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const x = x0 + d * (cellW + 3);
        const y = y0 + s * (cellH + 4);
        const isToday = s === state.season && d === state.day - 1;
        const isPast = s < state.season || (s === state.season && d < state.day - 1);
        ctx.fillStyle = isToday ? season.color : isPast ? '#e6dcc4' : '#fbf6ea';
        rr(ctx, x, y, cellW, cellH, 5);
        ctx.fill();
        if (isToday) {
          ctx.strokeStyle = '#2f4a26';
          ctx.lineWidth = 2;
          rr(ctx, x, y, cellW, cellH, 5);
          ctx.stroke();
        }
        text(String(d + 1), x + cellW / 2, y + 18, 13, isToday ? '#ffffff' : PALETTE.ink, 'center', isToday);
      }
    });
    const season = SEASONS[state.season];
    text(`${season.name}, day ${state.day} of ${DAYS_PER_SEASON} — year day ${state.season * DAYS_PER_SEASON + state.day} of 28`, card.x + 12, card.y + 168, 12, PALETTE.ink, 'left');
    text('Festival: Winter day 7 · in-season crops pay double', card.x + 12, card.y + 184, 11, PALETTE.muted, 'left');
  }

  function drawPond(state) {
    const p = LAYOUT.pond;
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2 - 14, p.y + p.h / 2 - 6, 22, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    text('POND · R', p.x + p.w / 2, p.y + p.h / 2 + 5, 12, '#ffffff', 'center', true);
  }

  function overlay(title, lines, prompt) {
    ctx.fillStyle = 'rgba(24,32,20,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 640;
    const h = 120 + lines.length * 30 + 50;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h);
    text(title, FIELD.width / 2, y + 52, 34, PALETTE.ink, 'center', true);
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 92 + i * 30, 18, PALETTE.ink, 'center'));
    text(prompt, FIELD.width / 2, y + h - 22, 16, PALETTE.muted, 'center');
  }

  function draw(state, screen, best, time) {
    const season = SEASONS[state.season];
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Backdrop + sky tint by season.
    ctx.fillStyle = '#2f4a26';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = season.sky;
    ctx.fillRect(0, 64, FIELD.width, 444);
    // Sun / cloud / rain dressing.
    if (state.weather === 'sunny') {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(1180, 120, 30, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.weather === 'cloudy' || state.weather === 'rain') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const cx of [180, 640, 1080]) {
        ctx.beginPath();
        ctx.arc(cx, 110, 26, 0, Math.PI * 2);
        ctx.arc(cx + 30, 104, 20, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (state.weather === 'rain') {
      ctx.strokeStyle = 'rgba(74,168,224,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 24; i += 1) {
        const rx = (i * 53 + 20) % FIELD.width;
        const ry = 70 + ((time * 300 + i * 37) % 380);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 14);
        ctx.stroke();
      }
    }
    // Beds.
    state.beds.forEach((bed, bi) => {
      const b = LAYOUT.beds[bi];
      ctx.fillStyle = PALETTE.bedWood;
      rr(ctx, b.x - 6, b.y - 6, b.w + 12, b.h + 12, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.bedWoodDark;
      ctx.fillRect(b.x - 6, b.y - 6, b.w + 12, 8);
      bed.plots.forEach((plot, pi) => drawPlot(bi, pi, plot, time));
    });
    // Path + pond + gardener.
    ctx.fillStyle = PALETTE.path;
    ctx.fillRect(LAYOUT.path.x, LAYOUT.path.y, LAYOUT.path.w, LAYOUT.path.h);
    ctx.fillStyle = PALETTE.pathEdge;
    ctx.fillRect(LAYOUT.path.x, LAYOUT.path.y, LAYOUT.path.w, 4);
    drawPond(state);
    drawGardener(state.gardener, state.tool, time);
    // Bottom panel + top bar.
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(0, LAYOUT.panel.y, FIELD.width, LAYOUT.panel.h);
    drawToolsCard(state);
    drawMarketCard(state);
    drawCalendarCard(state);
    drawTopBar(state, time);
    // Toast.
    if (state.toast) {
      ctx.fillStyle = PALETTE.toast;
      rr(ctx, FIELD.width / 2 - 320, 74, 640, 32, 16);
      ctx.fill();
      text(state.toast, FIELD.width / 2, 96, 16, '#fff8e7', 'center');
    }
    if (screen === SCREEN_TITLE) {
      overlay('SUNPETAL HOLLOW', [
        'Mira’s little garden, four beds under four seasons.',
        'Till, plant, water and harvest. Fill orders, mind the pests,',
        'and reach 500 coins before the Winter festival.',
        'WASD / arrows walk · Click plots to use the tool · 1–4 tools · Q seeds · E end day',
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The garden waits. Nothing grows while paused.'], 'Press P or Space to keep gardening');
    } else if (screen === SCREEN_DAY) {
      overlay(`${season.name}, day ${state.day}`, [
        state.weather === 'rain' ? 'Rain fell overnight — every bed is watered.' : 'A new morning in the hollow.',
        `Coins ${state.coins} · Harvested ${state.harvestedTotal} · Score ${state.score}`,
      ], 'Press Space or click to start the day');
    } else if (screen === SCREEN_FESTIVAL) {
      overlay('WINTER FESTIVAL!', [
        `The year is done. Coins ${state.coins} · Harvested ${state.harvestedTotal} · Orders ${state.ordersDone}`,
        state.coins >= GOAL_COINS ? 'Goal reached — the hollow celebrates Mira!' : 'Under the goal — the garden keeps growing. Play on!',
        `Best score ${best}`,
      ], 'Press Space or click to keep playing');
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw, resize };
}
