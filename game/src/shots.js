// Mothlight Garden — screenshot staging. One job: play the real rules forward
// from a fresh season so each screenshot is a frame a real game reaches.
// Same seed, same script, same frame, every time.

import { CROP_BY_ID } from './config.js';
import { applyTool, createGame, endDay, isMature, startSeason } from './state.js';

const SEED = 20261201;

/** Water every plot, then end the day. */
function waterAllAndSleep(game) {
  game.tool = 'water';
  for (let i = 0; i < 16; i += 1) applyTool(game, i);
  endDay(game);
  if (game.screen === 'day') game.screen = 'play';
}

/** Plant `cropId` on the given plot indexes (silently ignoring failures). */
function plantOn(game, cropId, indexes) {
  game.selectedSeed = cropId;
  game.tool = 'plant';
  for (const i of indexes) applyTool(game, i);
}

/** Harvest every ripe plot. */
function harvestRipe(game) {
  game.tool = 'harvest';
  for (let i = 0; i < 16; i += 1) {
    if (isMature(game.plots[i])) applyTool(game, i);
  }
}

/** Harvest only the listed plots, when ripe — the slow backbone stays put. */
function harvestOnly(game, indexes) {
  game.tool = 'harvest';
  for (const i of indexes) {
    if (isMature(game.plots[i])) applyTool(game, i);
  }
}

// Day 6: beds at every stage — sprouts, young plants, grown plants and ripe
// crops side by side, the watering can in hand, the season well under way.
function stageCover(game) {
  startSeason(game);
  plantOn(game, 'sunpetal', [0, 1, 4, 5]);
  plantOn(game, 'moonberry', [2, 6]);
  waterAllAndSleep(game); // → day 2
  plantOn(game, 'embercarrot', [8, 9, 12]);
  plantOn(game, 'starmelon', [3, 7]);
  waterAllAndSleep(game); // → day 3: sunpetals ripe
  harvestRipe(game);
  plantOn(game, 'sunpetal', [0, 4]);
  plantOn(game, 'glowpumpkin', [10, 14]);
  waterAllAndSleep(game); // → day 4
  plantOn(game, 'moonberry', [1, 5]);
  waterAllAndSleep(game); // → day 5
  waterAllAndSleep(game); // → day 6
  game.tool = 'water';
  game.hoverPlot = 10;
}

// Day 2: fresh sprouts, the gardener mid-water, the season just begun.
function stagePlant(game) {
  startSeason(game);
  plantOn(game, 'sunpetal', [0, 1, 2, 4, 5, 6]);
  plantOn(game, 'moonberry', [8, 9]);
  plantOn(game, 'embercarrot', [12]);
  waterAllAndSleep(game); // → day 2
  game.tool = 'water';
  game.hoverPlot = 2;
}

// Day 12: the garden at its richest — ripe crops everywhere, a full basket,
// the festival one day away. Slow crops planted on day 1 are left standing
// to ripen; fast ones were sown late so everything peaks together.
function stageHarvest(game) {
  startSeason(game);
  // Day 1: the slow backbone, plus a few fast starters.
  plantOn(game, 'glowpumpkin', [10, 14]);
  plantOn(game, 'starmelon', [3, 7]);
  plantOn(game, 'embercarrot', [8, 9]);
  plantOn(game, 'moonberry', [2, 6]);
  plantOn(game, 'sunpetal', [0, 1]);
  waterAllAndSleep(game); // → 2
  waterAllAndSleep(game); // → 3: sunpetals ripe
  harvestOnly(game, [0, 1]);
  plantOn(game, 'sunpetal', [0, 1]);
  waterAllAndSleep(game); // → 4: moonberries ripe
  harvestOnly(game, [2, 6]);
  plantOn(game, 'moonberry', [2, 6]);
  waterAllAndSleep(game); // → 5: carrots + sunpetals ripe
  harvestOnly(game, [8, 9, 0, 1]);
  plantOn(game, 'embercarrot', [8, 9]);
  plantOn(game, 'sunpetal', [0, 1]);
  waterAllAndSleep(game); // → 6
  waterAllAndSleep(game); // → 7: melons, moonberries, sunpetals ripe
  harvestOnly(game, [3, 7, 2, 6, 0, 1]);
  plantOn(game, 'starmelon', [3, 7]);
  plantOn(game, 'moonberry', [2, 6]);
  plantOn(game, 'sunpetal', [0, 1]);
  waterAllAndSleep(game); // → 8: pumpkins ripe — leave them standing
  waterAllAndSleep(game); // → 9: sunpetals + carrots ripe
  // Day 9: fill the spare plots with late crops timed to peak on day 12.
  plantOn(game, 'sunpetal', [4, 5]);
  plantOn(game, 'moonberry', [11, 12]);
  plantOn(game, 'embercarrot', [13, 15]);
  waterAllAndSleep(game); // → 10: moonberries ripe
  waterAllAndSleep(game); // → 11: late sunpetals ripe
  waterAllAndSleep(game); // → 12: late moonberries ripe, melons one day off
  game.tool = 'harvest';
  game.hoverPlot = 10;
}

// Day 14, the Harvest Moon festival: everything ripe at once, sales doubled.
function stageFestival(game) {
  stageHarvest(game);
  waterAllAndSleep(game); // → 13: late carrots + melons ripe
  waterAllAndSleep(game); // → 14, festival
  game.tool = 'harvest';
  game.hoverPlot = 14;
}

const STAGES = {
  cover: stageCover,
  plant: stagePlant,
  harvest: stageHarvest,
  festival: stageFestival,
};

/** Build a fresh game staged for the named screenshot, or null to play live. */
export function stageShot(name) {
  const stage = STAGES[name];
  if (!stage) return null;
  const game = createGame(SEED);
  // Staging plays with a full pouch, so every scene shows a full garden.
  game.seeds = { sunpetal: 20, moonberry: 20, embercarrot: 20, starmelon: 20, glowpumpkin: 20 };
  game.coins = 200;
  stage(game);
  game.screen = 'play';
  return game;
}

export { CROP_BY_ID };
