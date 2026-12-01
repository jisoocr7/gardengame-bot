// Mothlight Garden — input. One job: turn mouse and keyboard into game actions.
// Hit-testing reuses render.js geometry, so a click lands where the eye sees it.

import { CROPS } from './config.js';
import { applyTool, endDay, startSeason } from './state.js';
import { geometry } from './render.js';

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function canvasPos(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * (canvas.width / box.width),
    y: (event.clientY - box.top) * (canvas.height / box.height),
  };
}

export function bindInput(canvas, game, ui, audio, onRestart) {
  const g = geometry();

  function plotAt(pos) {
    for (let b = 0; b < 4; b += 1) {
      for (let p = 0; p < 4; p += 1) {
        if (inside(g.beds[b].plots[p], pos.x, pos.y)) return b * 4 + p;
      }
    }
    return -1;
  }

  canvas.addEventListener('mousemove', (event) => {
    const pos = canvasPos(canvas, event);
    ui.mouse = pos;
    game.hoverPlot = game.screen === 'play' ? plotAt(pos) : -1;
  });

  canvas.addEventListener('mouseleave', () => {
    ui.mouse = null;
    game.hoverPlot = -1;
  });

  canvas.addEventListener('click', (event) => {
    audio.unlock();
    const pos = canvasPos(canvas, event);
    if (game.screen === 'title') {
      if (inside(g.start, pos.x, pos.y) || true) {
        startSeason(game);
        audio.play('day');
      }
      return;
    }
    if (game.screen === 'day') {
      if (inside(g.dayContinue, pos.x, pos.y)) {
        game.screen = 'play';
        audio.play('click');
      }
      return;
    }
    if (game.screen === 'over') {
      if (inside(g.restart, pos.x, pos.y)) onRestart();
      return;
    }
    // play screen
    if (inside(g.mute, pos.x, pos.y)) {
      ui.muted = audio.toggleMute();
      return;
    }
    const seedRow = g.seedRows.find((row) => inside(row, pos.x, pos.y));
    if (seedRow) {
      game.selectedSeed = seedRow.id;
      game.tool = 'plant';
      audio.play('click');
      return;
    }
    const toolBtn = g.toolButtons.find((btn) => inside(btn, pos.x, pos.y));
    if (toolBtn) {
      game.tool = toolBtn.id;
      audio.play('click');
      return;
    }
    if (inside(g.endDay, pos.x, pos.y)) {
      endDay(game);
      audio.play(game.over ? 'festival' : 'day');
      return;
    }
    const plot = plotAt(pos);
    if (plot >= 0) {
      const result = applyTool(game, plot);
      if (result.sound) audio.play(result.sound);
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (game.screen === 'title' && (key === 'enter' || key === ' ')) {
      audio.unlock();
      startSeason(game);
      audio.play('day');
      return;
    }
    if (game.screen === 'day' && (key === ' ' || key === 'enter')) {
      game.screen = 'play';
      audio.play('click');
      return;
    }
    if (game.screen === 'over' && key === 'r') {
      onRestart();
      return;
    }
    if (game.screen !== 'play') return;
    const seedIndex = ['1', '2', '3', '4', '5'].indexOf(key);
    if (seedIndex >= 0) {
      game.selectedSeed = CROPS[seedIndex].id;
      game.tool = 'plant';
      audio.play('click');
      return;
    }
    if (key === 'p') { game.tool = 'plant'; audio.play('click'); }
    else if (key === 'w') { game.tool = 'water'; audio.play('click'); }
    else if (key === 'h') { game.tool = 'harvest'; audio.play('click'); }
    else if (key === 'c') { game.tool = 'compost'; audio.play('click'); }
    else if (key === 'm') { ui.muted = audio.toggleMute(); }
    else if (key === ' ') {
      event.preventDefault();
      endDay(game);
      audio.play(game.over ? 'festival' : 'day');
    }
  });
}
