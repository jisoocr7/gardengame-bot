// Mothlight Garden — rendering. One job: draw the whole game on one canvas.
// Every plant, the gardener, the watering can, the calendar and the panels are
// drawn here from shapes; no images are loaded anywhere.

import { CROPS, CROP_BY_ID, LAYOUT, PALETTE, SEASON, TOOLS, WEATHER } from './config.js';
import { growthStage, isFestival, isMature, sellPrice } from './state.js';
import { mulberry32, range } from './random.js';

// ---- geometry: the same rectangles input.js hit-tests against ----
export function geometry() {
  const g = LAYOUT;
  const beds = [];
  for (let b = 0; b < 4; b += 1) {
    const bx = g.garden.x + (b % 2) * (g.beds.w + g.beds.gapX);
    const by = g.garden.y + Math.floor(b / 2) * (g.beds.h + g.beds.gapY);
    const plots = [];
    for (let p = 0; p < 4; p += 1) {
      plots.push({
        x: bx + g.plot.padX + (p % 2) * (g.plot.w + g.plot.gapX),
        y: by + g.plot.padY + Math.floor(p / 2) * (g.plot.h + g.plot.gapY),
        w: g.plot.w, h: g.plot.h,
      });
    }
    beds.push({ x: bx, y: by, w: g.beds.w, h: g.beds.h, plots });
  }
  const seedRows = CROPS.map((c, i) => ({
    id: c.id, x: g.seeds.x + 10, y: g.seeds.y + 36 + i * 27, w: g.seeds.w - 20, h: 24,
  }));
  const toolButtons = TOOLS.map((t, i) => ({
    id: t.id,
    x: g.tools.x + 8 + i * 106, y: g.tools.y + 6, w: 98, h: 40,
  }));
  return {
    beds,
    plotAt: (bed, plot) => beds[bed].plots[plot],
    seedRows,
    toolButtons,
    endDay: { x: g.endDay.x, y: g.endDay.y, w: g.endDay.w, h: g.endDay.h },
    mute: { x: 1212, y: 12, w: 56, h: 36 },
    dayContinue: { x: 490, y: 520, w: 300, h: 56 },
    restart: { x: 490, y: 540, w: 300, h: 56 },
    start: { x: 440, y: 540, w: 400, h: 60 },
  };
}

// ---- small drawing helpers ----
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 600, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(46,42,34,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (title) {
    text(ctx, title, x + 14, y + 15, 13, PALETTE.inkSoft, 700);
    ctx.fillStyle = 'rgba(46,42,34,0.15)';
    ctx.fillRect(x + 14, y + 28, w - 28, 1);
  }
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A watering can, drawn from shapes. Reused for the gardener, the cursor and
// the tool button, so the can is always the same can.
export function drawWateringCan(ctx, x, y, scale, tilt, color = '#7fb2a0') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(tilt);
  ctx.fillStyle = color;
  rr(ctx, -14, -10, 28, 22, 6); // body
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, -14, -10, 28, 7, 6);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath(); // handle
  ctx.arc(-16, 1, 9, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath(); // spout
  ctx.moveTo(12, -4);
  ctx.lineTo(26, -14);
  ctx.lineTo(30, -10);
  ctx.lineTo(14, 4);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = '#5d8a7c'; // rose head
  ctx.beginPath();
  ctx.arc(29, -13, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function droplets(ctx, x, y, time, color = '#7fbfe8') {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const fall = ((time * 0.9 + i * 0.21) % 1);
    const dx = 26 + i * 7 + Math.sin(i * 2.4) * 3;
    const dy = y + fall * 46;
    ctx.globalAlpha = 0.9 - fall * 0.6;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 2.6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// A mature crop shrunk to fit a seed-packet row.
function drawCropScaled(ctx, crop, x, baseY) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(0.5, 0.5);
  drawCrop(ctx, crop, 3, 0, 0, 0);
  ctx.restore();
}

// ---- crops: five plants, recognisable at every stage ----
function drawCrop(ctx, crop, stage, cx, baseY, time) {
  const sway = Math.sin(time * 1.2 + cx * 0.05) * 2;
  ctx.save();
  ctx.translate(cx + sway, baseY);
  if (stage === 0) {
    leaf(ctx, -4, -6, 14, -2.4, crop.leaf);
    leaf(ctx, 4, -6, 14, -0.7, crop.leaf);
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -8);
    ctx.stroke();
  } else if (stage === 1) {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3, -14, 0, -26);
    ctx.stroke();
    leaf(ctx, -2, -12, 18, -2.5, crop.leaf);
    leaf(ctx, 2, -18, 18, -0.6, crop.leaf);
    leaf(ctx, 0, -24, 14, -1.8, crop.leaf);
  } else if (stage === 2) {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(4, -20, 0, -36);
    ctx.stroke();
    leaf(ctx, -3, -14, 22, -2.5, crop.leaf);
    leaf(ctx, 3, -22, 22, -0.6, crop.leaf);
    leaf(ctx, -1, -30, 18, -2.2, crop.leaf);
    ctx.fillStyle = crop.bloom; // buds
    ctx.beginPath();
    ctx.arc(-6, -36, 4, 0, Math.PI * 2);
    ctx.arc(6, -40, 4, 0, Math.PI * 2);
    ctx.arc(0, -44, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawMatureCrop(ctx, crop, time);
  }
  ctx.restore();
}

function drawMatureCrop(ctx, crop, time) {
  const glow = 0.5 + Math.sin(time * 2) * 0.15;
  if (crop.id === 'sunpetal') {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(4, -22, 0, -42);
    ctx.stroke();
    leaf(ctx, -3, -16, 24, -2.5, crop.leaf);
    leaf(ctx, 3, -26, 24, -0.6, crop.leaf);
    ctx.fillStyle = crop.bloom;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 11, -48 + Math.sin(a) * 11, 7, 4.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8a5a12';
    ctx.beginPath();
    ctx.arc(0, -48, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.id === 'moonberry') {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-4, -30);
    ctx.moveTo(0, 0);
    ctx.lineTo(5, -32);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -38);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(0, -32, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.bloom;
    const berries = [[-12, -28], [-2, -38], [9, -30], [-6, -22], [13, -36]];
    for (const [bx, by] of berries) {
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(bx - 1.5, by - 1.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.bloom;
    }
  } else if (crop.id === 'embercarrot') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(dx, -4);
      ctx.quadraticCurveTo(dx + 3, -22, dx - 2, -34);
      ctx.stroke();
    }
    ctx.fillStyle = crop.bloom; // carrot shoulders in the soil
    ctx.beginPath();
    ctx.ellipse(-7, -2, 6, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(6, -1, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,122,47,${glow})`;
    ctx.beginPath();
    ctx.arc(0, -8, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.id === 'starmelon') {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-16, -12, -22, -4);
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(16, -10, 24, -2);
    ctx.stroke();
    leaf(ctx, -14, -8, 18, -2.2, crop.leaf);
    leaf(ctx, 14, -6, 18, -0.9, crop.leaf);
    ctx.fillStyle = crop.bloom;
    ctx.beginPath();
    ctx.ellipse(0, -6, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f7d4f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -6, 17, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -17);
    ctx.quadraticCurveTo(-4, -6, -8, 5);
    ctx.moveTo(8, -17);
    ctx.quadraticCurveTo(4, -6, 8, 5);
    ctx.stroke();
  } else { // glowpumpkin
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -14, 20, -6);
    ctx.stroke();
    leaf(ctx, 12, -8, 20, -0.9, crop.leaf);
    const grad = ctx.createRadialGradient(0, -10, 4, 0, -10, 30);
    grad.addColorStop(0, `rgba(255,180,80,${0.55 + glow * 0.3})`);
    grad.addColorStop(1, 'rgba(255,158,44,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -10, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.bloom;
    ctx.beginPath();
    ctx.ellipse(0, -8, 20, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c96a12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -8, 11, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5d3a10';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(3, -28, 0, -32);
    ctx.stroke();
  }
}

// ---- the gardener, can in hand ----
function drawGardenerAt(ctx, x, y, tool, time) {
  const bob = Math.sin(time * 1.6) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  // body: green apron over a cream shirt
  ctx.fillStyle = '#f2e7c9';
  rr(ctx, -16, -46, 32, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#4a7a3f';
  rr(ctx, -16, -30, 32, 16, 6);
  ctx.fill();
  // head + straw hat
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(0, -54, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -62, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -63, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2e2a22'; // eyes
  ctx.beginPath();
  ctx.arc(-4, -55, 1.4, 0, Math.PI * 2);
  ctx.arc(4, -55, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // arm + watering can held out in front
  ctx.strokeStyle = '#f2e7c9';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(10, -40);
  ctx.lineTo(26, -28);
  ctx.stroke();
  drawWateringCan(ctx, 40, -26, 0.85, tool === 'water' ? -0.35 : -0.08);
  if (tool === 'water') droplets(ctx, 40, -14, time);
  ctx.restore();
}

// ---- moths: the garden's own fireflies, deterministic from the seed ----
const mothCache = new Map();
function mothsFor(seed) {
  if (mothCache.has(seed)) return mothCache.get(seed);
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const list = [];
  for (let i = 0; i < 14; i += 1) {
    list.push({
      x: range(rng, 40, 780), y: range(rng, 90, 620),
      phase: range(rng, 0, Math.PI * 2), speed: range(rng, 0.3, 0.9),
      size: range(rng, 1.6, 3.2),
    });
  }
  mothCache.set(seed, list);
  return list;
}

function drawMoths(ctx, seed, time) {
  for (const m of mothsFor(seed)) {
    const x = m.x + Math.sin(time * m.speed + m.phase) * 22;
    const y = m.y + Math.cos(time * m.speed * 0.8 + m.phase) * 12;
    const glow = 0.45 + Math.sin(time * 2 + m.phase * 3) * 0.3;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, 10);
    grad.addColorStop(0, `rgba(246,201,69,${glow})`);
    grad.addColorStop(1, 'rgba(246,201,69,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(x, y, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- main draw ----
export function drawGame(ctx, game, ui, time) {
  const g = geometry();
  const W = 1280;
  const H = 720;

  // dusk sky + grass
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.45, PALETTE.skyBottom);
  sky.addColorStop(0.46, PALETTE.grassDark);
  sky.addColorStop(1, PALETTE.grass);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // soft stars over the garden
  ctx.fillStyle = 'rgba(247,239,221,0.5)';
  const starRng = mulberry32(7);
  for (let i = 0; i < 24; i += 1) {
    ctx.fillRect(20 + starRng() * 700, 8 + starRng() * 44, 1.6, 1.6);
  }

  drawMoths(ctx, game.seed, time);
  drawTopBar(ctx, game, ui);
  drawGarden(ctx, game, g, time);
  drawSideBar(ctx, game, g, time);
  drawBottomBar(ctx, game);
  drawWeatherFx(ctx, game, time);

  if (game.screen === 'title') drawTitle(ctx, game, g);
  else if (game.screen === 'day') drawDaySummary(ctx, game, g);
  else if (game.screen === 'over') drawGameOver(ctx, game, g);
  else if (game.screen === 'play') drawCursorTool(ctx, game, ui, time);
}

function drawTopBar(ctx, game, ui) {
  const b = LAYOUT.topBar;
  ctx.fillStyle = 'rgba(30,28,40,0.55)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  text(ctx, '✦ Mothlight Garden', 24, 30, 22, '#f7efdd', 800);
  const weather = WEATHER[game.weather[game.day - 1]];
  const mid = `Day ${game.day} of ${SEASON.days} · ${SEASON.name} · ${weather.icon} ${weather.label}`;
  text(ctx, mid, 640, 30, 16, '#f7efdd', 600, 'center');
  if (isFestival(game) && game.screen === 'play') {
    text(ctx, '🌙 HARVEST MOON — sales ×2!', 640, 50, 12, PALETTE.gold, 700, 'center');
  }
  text(ctx, `◉ ${game.coins}c`, 1196, 24, 18, PALETTE.gold, 800, 'right');
  text(ctx, `earned ${game.earned}c / ${SEASON.goalCoins}c`, 928, 47, 11, '#cfc6ae', 600, 'right');
  // goal progress bar
  const frac = Math.min(1, game.earned / SEASON.goalCoins);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  rr(ctx, 940, 44, 130, 6, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, 940, 44, 130 * frac, 6, 3);
  ctx.fill();
  // mute button
  const m = geometry().mute;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, m.x, m.y, m.w, m.h, 8);
  ctx.fill();
  text(ctx, ui.muted ? '♪ ✕' : '♪ on', m.x + m.w / 2, m.y + m.h / 2 + 1, 13, '#f7efdd', 700, 'center');
}

function drawGarden(ctx, game, g, time) {
  const beds = g.beds;
  for (let b = 0; b < 4; b += 1) {
    const bed = beds[b];
    // wooden bed frame
    ctx.fillStyle = PALETTE.bedWood;
    rr(ctx, bed.x, bed.y, bed.w, bed.h, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    rr(ctx, bed.x + 5, bed.y + 5, bed.w - 10, bed.h - 10, 10);
    ctx.fill();
    text(ctx, LAYOUT.beds.names[b], bed.x + 16, bed.y + 15, 13, '#f7efdd', 700);
    for (let p = 0; p < 4; p += 1) {
      drawPlot(ctx, game, bed.plots[p], b * 4 + p, time);
    }
  }
  // the gardener, can in hand, on the path below the beds
  ctx.save();
  ctx.translate(84, 668);
  ctx.scale(0.8, 0.8);
  drawGardenerAt(ctx, 0, 0, game.tool, time);
  ctx.restore();
  text(ctx, `in hand: ${game.tool === 'water' ? 'Watering Can' : TOOLS.find((t) => t.id === game.tool).name}`,
    140, 652, 12, '#f7efdd', 600);
}

function drawPlot(ctx, game, rect, index, time) {
  const plot = game.plots[index];
  const wet = plot.moisture >= 60;
  ctx.fillStyle = plot.withered ? '#5a4632' : wet ? PALETTE.soilWet : PALETTE.soil;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // tilled rows
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(rect.x + 10, rect.y + (rect.h / 4) * i);
    ctx.lineTo(rect.x + rect.w - 10, rect.y + (rect.h / 4) * i);
    ctx.stroke();
  }
  if (game.hoverPlot === index && game.screen === 'play') {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    rr(ctx, rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4, 12);
    ctx.stroke();
  }
  const cx = rect.x + rect.w / 2;
  const baseY = rect.y + rect.h - 26;
  if (plot.withered) {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 8, baseY);
    ctx.quadraticCurveTo(cx - 12, baseY - 18, cx - 18, baseY - 22);
    ctx.moveTo(cx + 6, baseY);
    ctx.quadraticCurveTo(cx + 10, baseY - 14, cx + 16, baseY - 16);
    ctx.stroke();
    text(ctx, 'withered — click to clear', cx, rect.y + 14, 10, '#e8c9a0', 700, 'center');
  } else if (plot.crop) {
    const crop = CROP_BY_ID[plot.crop.id];
    drawCrop(ctx, crop, growthStage(plot), cx, baseY, time);
    if (isMature(plot)) {
      // ripe crops glow gold, and the label sits on a dark pill so it reads
      // over any bloom
      ctx.fillStyle = `rgba(246,201,69,${0.5 + Math.sin(time * 3) * 0.25})`;
      for (const [sx, sy] of [[-26, -52], [24, -58], [0, -70]]) {
        ctx.beginPath();
        ctx.arc(cx + sx, baseY + sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '800 11px system-ui, -apple-system, "Segoe UI", sans-serif';
      const labelW = ctx.measureText('RIPE!').width + 12;
      ctx.fillStyle = 'rgba(30,22,12,0.72)';
      rr(ctx, cx - labelW / 2, rect.y + 7, labelW, 16, 8);
      ctx.fill();
      text(ctx, 'RIPE!', cx, rect.y + 15, 11, PALETTE.gold, 800, 'center');
    } else {
      text(ctx, `${Math.floor(plot.crop.growth)}/${crop.days} days`, cx, rect.y + 14, 10, '#e8dcbf', 600, 'center');
    }
  } else {
    text(ctx, 'empty', cx, rect.y + rect.h / 2 - 8, 11, 'rgba(247,239,221,0.45)', 600, 'center');
  }
  // water + soil meters at the plot's foot
  const barW = rect.w - 24;
  const bx = rect.x + 12;
  const by = rect.y + rect.h - 12;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, bx, by, barW, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  rr(ctx, bx, by, barW * (plot.moisture / 100), 5, 2.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, bx, by + 7, barW, 3, 1.5);
  ctx.fill();
  ctx.fillStyle = plot.fertility < 50 ? '#c98a2c' : '#8fce62';
  rr(ctx, bx, by + 7, barW * (plot.fertility / 100), 3, 1.5);
  ctx.fill();
}

function drawSideBar(ctx, game, g, time) {
  const s = LAYOUT;
  // ---- calendar ----
  panel(ctx, s.calendar.x, s.calendar.y, s.calendar.w, s.calendar.h, `${SEASON.name} — 14 days · festival on day 14`);
  const cellW = 56;
  const cellH = 34;
  for (let d = 1; d <= SEASON.days; d += 1) {
    const col = (d - 1) % 7;
    const row = Math.floor((d - 1) / 7);
    const x = s.calendar.x + 12 + col * (cellW + 3);
    const y = s.calendar.y + 36 + row * (cellH + 4);
    const isToday = d === game.day;
    const isPast = d < game.day;
    const isFest = d === SEASON.festivalDay;
    ctx.fillStyle = isToday ? PALETTE.gold : isFest ? '#ffe9a8' : '#efe6cf';
    if (isPast) ctx.globalAlpha = 0.45;
    rr(ctx, x, y, cellW, cellH, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (isToday) {
      ctx.strokeStyle = '#8a5a12';
      ctx.lineWidth = 2;
      rr(ctx, x, y, cellW, cellH, 7);
      ctx.stroke();
    }
    const w = WEATHER[game.weather[d - 1]];
    text(ctx, `${d}${isFest ? ' 🌙' : ''}`, x + cellW / 2, y + 12, 11, PALETTE.ink, 800, 'center');
    text(ctx, w.icon, x + cellW / 2, y + 25, 11, PALETTE.inkSoft, 600, 'center');
  }
  // ---- seed inventory ----
  panel(ctx, s.seeds.x, s.seeds.y, s.seeds.w, s.seeds.h, 'Seed pouch — click a packet to plant it');
  for (const row of g.seedRows) {
    const crop = CROP_BY_ID[row.id];
    const selected = game.selectedSeed === row.id;
    if (selected) {
      ctx.fillStyle = 'rgba(246,201,69,0.35)';
      rr(ctx, row.x, row.y, row.w, row.h, 7);
      ctx.fill();
    }
    drawCropScaled(ctx, crop, row.x + 16, row.y + 21);
    text(ctx, crop.name, row.x + 34, row.y + 12, 13, PALETTE.ink, 700);
    text(ctx, `×${game.seeds[row.id]} seeds`, row.x + 150, row.y + 12, 12, PALETTE.inkSoft, 600);
    text(ctx, `${crop.seedCost}c · ${crop.days}d · sells ${crop.sell}c${isFestival(game) ? ' ×2' : ''}`,
      row.x + 250, row.y + 12, 12, PALETTE.inkSoft, 600);
  }
  // ---- harvest basket ----
  panel(ctx, s.harvest.x, s.harvest.y, s.harvest.w, s.harvest.h, 'Harvest basket');
  const picked = CROPS.filter((c) => game.harvests[c.id] > 0);
  if (picked.length === 0) {
    text(ctx, 'Nothing picked yet — ripe crops glow gold.', s.harvest.x + 14, s.harvest.y + 56, 13, PALETTE.inkSoft, 600);
    text(ctx, 'Tip: crops timed to ripen on day 14 sell double.', s.harvest.x + 14, s.harvest.y + 80, 12, PALETTE.inkSoft, 600);
  } else {
    let x = s.harvest.x + 14;
    let y = s.harvest.y + 52;
    ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    for (const crop of picked) {
      const label = `${crop.name} ×${game.harvests[crop.id]}`;
      const w = ctx.measureText(label).width;
      if (x + w > s.harvest.x + s.harvest.w - 14 && x > s.harvest.x + 14) {
        x = s.harvest.x + 14;
        y += 22;
      }
      text(ctx, label, x, y, 13, PALETTE.ink, 700);
      x += w + 18;
    }
    const total = CROPS.reduce((sum, c) => sum + game.harvests[c.id] * c.sell, 0);
    text(ctx, `Basket value so far: ${total}c (festival prices not included)`,
      s.harvest.x + 14, s.harvest.y + 96, 12, PALETTE.inkSoft, 600);
  }
  // ---- tools ----
  panel(ctx, s.tools.x, s.tools.y, s.tools.w, s.tools.h, null);
  for (const btn of g.toolButtons) {
    const tool = TOOLS.find((t) => t.id === btn.id);
    const active = game.tool === btn.id;
    ctx.fillStyle = active ? PALETTE.gold : PALETTE.panelDark;
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? '#8a5a12' : 'rgba(46,42,34,0.2)';
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    if (btn.id === 'water') drawWateringCan(ctx, btn.x + 16, btn.y + 20, 0.55, -0.15, '#5d8a7c');
    text(ctx, `${tool.name} (${tool.key})`, btn.x + (btn.id === 'water' ? 30 : 12), btn.y + 20, 12, PALETTE.ink, 700);
  }
  // ---- end day ----
  const ed = g.endDay;
  ctx.fillStyle = isFestival(game) ? '#8a5a12' : '#2e5d3a';
  rr(ctx, ed.x, ed.y, ed.w, ed.h, 12);
  ctx.fill();
  text(ctx, isFestival(game) ? '🌙 End the season — see your harvest' : '🌙 End Day  (Space)', ed.x + ed.w / 2, ed.y + 24, 18, '#f7efdd', 800, 'center');
  const tomorrow = game.day >= SEASON.days
    ? 'tonight: the Harvest Moon'
    : `tomorrow: ${WEATHER[game.weather[game.day]].icon} ${WEATHER[game.weather[game.day]].label}`;
  text(ctx, tomorrow, ed.x + ed.w / 2, ed.y + 46, 12, '#d8cfae', 600, 'center');
}

function drawBottomBar(ctx, game) {
  const b = LAYOUT.bottomBar;
  ctx.fillStyle = 'rgba(30,28,40,0.55)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  text(ctx, '1–5 seeds · P plant · W water · H harvest · C compost · Space end day · M sound',
    24, b.y + 22, 13, '#d8cfae', 600);
  if (game.toast && Date.now() < game.toastUntil) {
    text(ctx, game.toast, 1256, b.y + 22, 13, '#f7efdd', 600, 'right');
  }
}

function drawWeatherFx(ctx, game, time) {
  const w = game.weather[game.day - 1];
  if (game.screen !== 'play') return;
  if (w === 'rain') {
    ctx.strokeStyle = 'rgba(160,200,240,0.5)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 40; i += 1) {
      const x = ((i * 67 + time * 220) % 1300) - 10;
      const y = ((i * 131 + time * 420) % 700);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 16);
      ctx.stroke();
    }
  } else if (w === 'windy') {
    ctx.fillStyle = 'rgba(200,220,160,0.7)';
    for (let i = 0; i < 10; i += 1) {
      const x = ((i * 173 + time * 90) % 1300) - 10;
      const y = 120 + ((i * 47) % 480) + Math.sin(time * 2 + i) * 14;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time + i);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawCursorTool(ctx, game, ui, time) {
  if (!ui.mouse) return;
  const { x, y } = ui.mouse;
  ctx.save();
  ctx.translate(x + 14, y + 6);
  if (game.tool === 'water') {
    drawWateringCan(ctx, 0, 0, 0.8, -0.3);
    droplets(ctx, 0, 8, time);
  } else if (game.tool === 'plant') {
    const crop = CROP_BY_ID[game.selectedSeed];
    drawCrop(ctx, crop, 0, 0, 0, time);
    text(ctx, crop.name, 0, 22, 11, '#f7efdd', 700, 'center');
  } else if (game.tool === 'harvest') {
    ctx.strokeStyle = '#b98a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    text(ctx, 'pick ripe', 0, 24, 11, '#f7efdd', 700, 'center');
  } else {
    ctx.fillStyle = '#7a5a34';
    rr(ctx, -10, -12, 20, 24, 5);
    ctx.fill();
    text(ctx, 'compost', 0, 24, 11, '#f7efdd', 700, 'center');
  }
  ctx.restore();
}

// ---- overlays ----
function overlay(ctx) {
  ctx.fillStyle = 'rgba(20,18,32,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
}

function drawTitle(ctx, game, g) {
  overlay(ctx);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 340, 110, 600, 440, 18);
  ctx.fill();
  text(ctx, '✦ Mothlight Garden ✦', 640, 158, 34, PALETTE.ink, 800, 'center');
  text(ctx, 'A dusk garden, fourteen days, one harvest moon.', 640, 196, 15, PALETTE.inkSoft, 600, 'center');
  const lines = [
    'Plant seeds in the beds, water them, and pick them ripe.',
    'Fast Sunpetals pay tomorrow; slow Glow Pumpkins pay big —',
    'especially on day 14, when the Harvest Moon doubles every sale.',
    'Water stays in the soil between days. Dry crops stall,',
    'and after two dry days they wither. Tired soil grows slowly:',
    'feed it compost. Earn 150c by the festival for three stars.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 232 + i * 24, 14, PALETTE.ink, 600, 'center'));
  const st = g.start;
  ctx.fillStyle = '#2e5d3a';
  rr(ctx, st.x, st.y, st.w, st.h, 12);
  ctx.fill();
  text(ctx, 'Begin Day 1  (Enter)', st.x + st.w / 2, st.y + 30, 18, '#f7efdd', 800, 'center');
  text(ctx, 'Mouse + keyboard · sound on first click · no network, ever', 640, 626, 12, '#cfc6ae', 600, 'center');
}

function drawDaySummary(ctx, game, g) {
  overlay(ctx);
  const ev = game.dayEvents;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 390, 130, 500, 400, 18);
  ctx.fill();
  text(ctx, `Night falls on Day ${game.day - 1}`, 640, 178, 26, PALETTE.ink, 800, 'center');
  text(ctx, `Today was ${ev.weather}. The moths are out.`, 640, 212, 14, PALETTE.inkSoft, 600, 'center');
  const rows = [
    [`🌱 ${ev.grew} crop${ev.grew === 1 ? '' : 's'} grew`, 'watered soil did its work'],
    [`💧 ${ev.stalled} crop${ev.stalled === 1 ? '' : 's'} stalled, thirsty`, 'water them tomorrow'],
  ];
  if (ev.withered > 0) rows.push([`🥀 ${ev.withered} crop${ev.withered === 1 ? '' : 's'} withered`, 'click the plot to clear it']);
  rows.forEach(([a, b], i) => {
    text(ctx, a, 640, 262 + i * 30, 15, PALETTE.ink, 700, 'center');
    text(ctx, b, 640, 282 + i * 30, 12, PALETTE.inkSoft, 600, 'center');
  });
  text(ctx, `Tomorrow: ${ev.nextWeather} · Day ${game.day} of ${SEASON.days}`, 640, 372, 14, PALETTE.ink, 600, 'center');
  text(ctx, `Coins ${game.coins}c · earned ${game.earned}c of ${SEASON.goalCoins}c`, 640, 400, 14, PALETTE.ink, 600, 'center');
  const btn = g.dayContinue;
  ctx.fillStyle = '#2e5d3a';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  text(ctx, `Begin Day ${game.day}  (Space)`, btn.x + btn.w / 2, btn.y + 28, 17, '#f7efdd', 800, 'center');
}

function drawGameOver(ctx, game, g) {
  overlay(ctx);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 340, 100, 600, 470, 18);
  ctx.fill();
  text(ctx, '🌙 The Harvest Moon sets', 640, 148, 28, PALETTE.ink, 800, 'center');
  text(ctx, 'Fourteen days of mothlight gardening are done.', 640, 184, 14, PALETTE.inkSoft, 600, 'center');
  const stars = '★'.repeat(game.stars) + '☆'.repeat(3 - game.stars);
  text(ctx, stars, 640, 232, 40, PALETTE.gold, 800, 'center');
  text(ctx, `You earned ${game.earned}c — goal was ${SEASON.goalCoins}c`, 640, 282, 16, PALETTE.ink, 700, 'center');
  const verdict = game.stars === 3 ? 'A legendary harvest! The moths approve.'
    : game.stars === 2 ? 'A fine harvest. The garden will remember it.'
    : game.stars === 1 ? 'A modest harvest — the soil has more to give.'
    : 'A quiet season. Next time, water early and plant for the moon.';
  text(ctx, verdict, 640, 312, 14, PALETTE.inkSoft, 600, 'center');
  const s = game.stats;
  text(ctx, `Planted ${s.planted} · watered ${s.watered} · harvested ${s.harvested} · composted ${s.composted}`,
    640, 352, 14, PALETTE.ink, 600, 'center');
  const picked = CROPS.filter((c) => game.harvests[c.id] > 0);
  const basket = picked.length === 0 ? 'Basket: empty'
    : 'Basket: ' + picked.map((c) => `${c.name} ×${game.harvests[c.id]}`).join(' · ');
  text(ctx, basket, 640, 382, 14, PALETTE.ink, 600, 'center');
  text(ctx, `Total harvests: ${CROPS.reduce((n, c) => n + game.harvests[c.id], 0)}`, 640, 412, 14, PALETTE.ink, 600, 'center');
  const btn = g.restart;
  ctx.fillStyle = '#2e5d3a';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  text(ctx, 'Plant a new season  (R)', btn.x + btn.w / 2, btn.y + 28, 17, '#f7efdd', 800, 'center');
}
