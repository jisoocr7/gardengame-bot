// Mothlight Garden — entry point. One job: boot the game, run its loop, and
// render one fixed frame when asked for a screenshot (?shot=cover|plant|
// harvest|festival). No network, no storage, no build step.

import { createGame } from './state.js';
import { drawGame, geometry } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';
import { GardenAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 20261201;

const ui = { mouse: null, muted: false };

// Exposed for play-testing in the browser console; harmless in the game.
window.__garden = null;

if (shotName) {
  // Screenshot mode: one deterministic frame, no loop, no sound.
  const game = stageShot(shotName) ?? createGame(seed);
  window.__garden = game;
  if (game.hoverPlot >= 0) {
    const g = geometry();
    const bed = Math.floor(game.hoverPlot / 4);
    const plot = game.hoverPlot % 4;
    const r = g.beds[bed].plots[plot];
    ui.mouse = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
  drawGame(ctx, game, ui, 2.4);
} else {
  const audio = new GardenAudio();
  const game = createGame(seed);
  window.__garden = game;
  bindInput(canvas, game, ui, audio, () => {
    // Restart in place so the input handlers keep the same game object.
    const fresh = createGame((Date.now() % 2147483646) + 1);
    for (const key of Object.keys(fresh)) game[key] = fresh[key];
  });
  function frame(now) {
    drawGame(ctx, game, ui, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
