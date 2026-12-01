// Mothlight Garden — game state and rules. One job: what a garden is, and what
// planting, watering, harvesting, composting and ending a day do to it.
// Water and soil carry between days: moisture only decays, never resets, and
// fertility only returns when you pay for compost.

import {
  COMPOST_COST, CROPS, CROP_BY_ID, FERTILITY_GAIN_ON_COMPOST,
  FERTILITY_LOSS_ON_HARVEST, SEASON, WEATHER, WEATHER_ORDER,
  WEATHER_WEIGHTS, WITHER_AFTER_DRY_DAYS,
} from './config.js';
import { mulberry32, weightedIndex } from './random.js';

export const PLOTS_PER_BED = 4;
export const BED_COUNT = 4;
export const PLOT_COUNT = PLOTS_PER_BED * BED_COUNT;

function rollWeather(rng) {
  const days = [];
  for (let d = 0; d < SEASON.days; d += 1) {
    days.push(WEATHER_ORDER[weightedIndex(rng, WEATHER_WEIGHTS)]);
  }
  // The festival always ends under a clear, moth-lit sky.
  days[SEASON.festivalDay - 1] = 'sunny';
  return days;
}

export function createGame(seed) {
  const rng = mulberry32(seed);
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    plots.push({
      crop: null, // { id, growth } — growth counts watered days so far
      moisture: 55 + Math.floor(rng() * 20), // the season starts on damp soil
      fertility: 100,
      dryStreak: 0,
      withered: false,
    });
  }
  return {
    seed,
    day: 1,
    coins: SEASON.startCoins,
    earned: 0,
    screen: 'title', // title | play | day | over
    dayEvents: null,
    over: false,
    stars: 0,
    weather: rollWeather(rng),
    plots,
    seeds: { sunpetal: 4, moonberry: 3, embercarrot: 2, starmelon: 1, glowpumpkin: 1 },
    harvests: { sunpetal: 0, moonberry: 0, embercarrot: 0, starmelon: 0, glowpumpkin: 0 },
    selectedSeed: 'sunpetal',
    tool: 'plant',
    hoverPlot: -1,
    toast: 'Welcome to Mothlight Garden — plant something!',
    toastUntil: 0,
    stats: { planted: 0, watered: 0, harvested: 0, composted: 0 },
  };
}

export function isFestival(game) {
  return game.day === SEASON.festivalDay;
}

export function sellPrice(game, cropId) {
  return CROP_BY_ID[cropId].sell * (isFestival(game) ? 2 : 1);
}

export function plotCrop(plot) {
  return plot.crop ? CROP_BY_ID[plot.crop.id] : null;
}

export function isMature(plot) {
  if (!plot.crop) return false;
  return plot.crop.growth >= CROP_BY_ID[plot.crop.id].days;
}

/** Growth stage 0..3 for drawing: sprout, young, grown, ripe. */
export function growthStage(plot) {
  if (!plot.crop) return -1;
  const crop = CROP_BY_ID[plot.crop.id];
  const frac = Math.min(1, plot.crop.growth / crop.days);
  if (frac >= 1) return 3;
  if (frac >= 0.66) return 2;
  if (frac >= 0.33) return 1;
  return 0;
}

function say(game, text) {
  game.toast = text;
  game.toastUntil = Date.now() + 2600;
}

export function plantSeed(game, plotIndex) {
  const plot = game.plots[plotIndex];
  if (plot.withered) {
    plot.withered = false;
    say(game, 'Cleared the withered stems. The plot is ready again.');
    return { ok: true, sound: 'clear' };
  }
  if (plot.crop) {
    say(game, 'Something is already growing here.');
    return { ok: false, sound: 'deny' };
  }
  const crop = CROP_BY_ID[game.selectedSeed];
  if (game.seeds[crop.id] <= 0) {
    say(game, `No ${crop.name} seeds left — harvest more coins first.`);
    return { ok: false, sound: 'deny' };
  }
  if (game.coins < crop.seedCost) {
    say(game, `A ${crop.name} seed costs ${crop.seedCost}c — you have ${game.coins}c.`);
    return { ok: false, sound: 'deny' };
  }
  game.coins -= crop.seedCost;
  game.seeds[crop.id] -= 1;
  plot.crop = { id: crop.id, growth: 0 };
  plot.dryStreak = 0;
  game.stats.planted += 1;
  say(game, `Planted ${crop.name} — ripe in ${crop.days} watered days.`);
  return { ok: true, sound: 'plant' };
}

export function waterPlot(game, plotIndex) {
  const plot = game.plots[plotIndex];
  if (plot.moisture >= 100) {
    say(game, 'This plot is already soaked.');
    return { ok: false, sound: 'deny' };
  }
  plot.moisture = 100;
  plot.dryStreak = 0;
  game.stats.watered += 1;
  say(game, 'Watered to the roots. It will drink overnight.');
  return { ok: true, sound: 'water' };
}

export function harvestPlot(game, plotIndex) {
  const plot = game.plots[plotIndex];
  if (!plot.crop) {
    say(game, 'Nothing to pick here yet.');
    return { ok: false, sound: 'deny' };
  }
  if (!isMature(plot)) {
    const crop = CROP_BY_ID[plot.crop.id];
    say(game, `${crop.name} is still growing — ${crop.days - plot.crop.growth} watered day(s) to go.`);
    return { ok: false, sound: 'deny' };
  }
  const crop = CROP_BY_ID[plot.crop.id];
  const price = sellPrice(game, crop.id);
  game.coins += price;
  game.earned += price;
  game.harvests[crop.id] += 1;
  plot.crop = null;
  plot.fertility = Math.max(0, plot.fertility - FERTILITY_LOSS_ON_HARVEST);
  game.stats.harvested += 1;
  say(game, isFestival(game)
    ? `Festival harvest! ${crop.name} sold for ${price}c (×2).`
    : `Harvested ${crop.name} for ${price}c.`);
  return { ok: true, sound: 'harvest' };
}

export function compostPlot(game, plotIndex) {
  const plot = game.plots[plotIndex];
  if (plot.fertility >= 100) {
    say(game, 'This soil is already rich.');
    return { ok: false, sound: 'deny' };
  }
  if (game.coins < COMPOST_COST) {
    say(game, `Compost costs ${COMPOST_COST}c — you have ${game.coins}c.`);
    return { ok: false, sound: 'deny' };
  }
  game.coins -= COMPOST_COST;
  plot.fertility = Math.min(100, plot.fertility + FERTILITY_GAIN_ON_COMPOST);
  game.stats.composted += 1;
  say(game, 'Compost worked in — the soil is rich again.');
  return { ok: true, sound: 'compost' };
}

/** Apply the selected tool to a plot. Returns the action result. */
export function applyTool(game, plotIndex) {
  if (game.tool === 'plant') return plantSeed(game, plotIndex);
  if (game.tool === 'water') return waterPlot(game, plotIndex);
  if (game.tool === 'harvest') return harvestPlot(game, plotIndex);
  return compostPlot(game, plotIndex);
}

/** End the day: weather soaks or dries the soil, watered crops grow, dry ones
 *  stall, and a crop left dry two days running withers. */
export function endDay(game) {
  const weather = WEATHER[game.weather[game.day - 1]];
  let grew = 0;
  let stalled = 0;
  let withered = 0;
  for (const plot of game.plots) {
    if (weather.decay < 0) {
      plot.moisture = 100; // rain soaks every bed
    } else {
      plot.moisture = Math.max(0, plot.moisture - weather.decay);
    }
    if (!plot.crop || plot.withered) continue;
    if (plot.moisture >= 30) {
      // Tired soil grows half as fast — compost matters.
      plot.crop.growth += plot.fertility < 50 ? 0.5 : 1;
      plot.dryStreak = 0;
      grew += 1;
    } else {
      plot.dryStreak += 1;
      stalled += 1;
      if (plot.dryStreak >= WITHER_AFTER_DRY_DAYS) {
        plot.crop = null;
        plot.withered = true;
        withered += 1;
      }
    }
  }
  const finished = game.day >= SEASON.days;
  const nextWeather = finished ? null : WEATHER[game.weather[game.day]];
  game.dayEvents = {
    weather: weather.label,
    grew, stalled, withered,
    nextWeather: nextWeather ? nextWeather.label : null,
    finished,
  };
  if (finished) {
    game.over = true;
    game.stars = game.earned >= SEASON.goalCoins ? 3
      : game.earned >= 100 ? 2
      : game.earned >= 60 ? 1 : 0;
    game.screen = 'over';
  } else {
    game.day += 1;
    game.screen = 'day';
  }
  return game.dayEvents;
}

export function startSeason(game) {
  game.screen = 'play';
  say(game, 'Day 1 — plant fast crops now, or save room for the festival.');
}

export function totalHarvests(game) {
  return Object.values(game.harvests).reduce((a, b) => a + b, 0);
}

export function seedsLeft(game) {
  return CROPS.reduce((sum, c) => sum + game.seeds[c.id], 0);
}
