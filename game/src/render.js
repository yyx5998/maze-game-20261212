// Canvas rendering: the chart, the fog, the cartographer and the atlas panel.
import { BOARD, DEPTHS, PALETTE, PANEL, VIEW } from './config.js';
import { keyOf } from './maze.js';
import { hash2 } from './random.js';
import { formatTime, SCREEN_DEPTH_DONE, SCREEN_OVER, SCREEN_TITLE, SCREEN_VICTORY } from './world.js';

export function boardGeometry(world) {
  const tile = Math.min(BOARD.width / world.maze.width, BOARD.height / world.maze.height);
  return {
    tile,
    ox: BOARD.x + (BOARD.width - tile * world.maze.width) / 2,
    oy: BOARD.y + (BOARD.height - tile * world.maze.height) / 2,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0d2438');
  grad.addColorStop(0.55, PALETTE.ink);
  grad.addColorStop(1, '#050d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 7) * VIEW.width, y = hash2(i, 13) * VIEW.height;
    ctx.globalAlpha = 0.12 + 0.25 * Math.abs(Math.sin(now * 0.7 + i));
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.arc(x, y, hash2(i, 3) * 1.6 + 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  text(ctx, 'THE INKMAZE ATLAS', 26, 34, 30, PALETTE.parchment);
  text(ctx, 'chart the maze before the tide takes the page', 28, 62, 15, PALETTE.parchmentDim, 'left', 400);
}

function drawTile(ctx, world, geo, x, y, now) {
  const { tile, ox, oy } = geo;
  const px = ox + x * tile, py = oy + y * tile;
  const wall = world.maze.tiles[y * world.maze.width + x] === 1;
  const explored = world.explored.has(keyOf(x, y));
  const near = Math.hypot(x + 0.5 - world.player.x, y + 0.5 - world.player.y) <= 4.6;
  if (wall) {
    // Unexplored walls stay as a faint silhouette so the maze always reads;
    // charted walls gain stone, moss and a lit top edge.
    const adjacentExplored = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dy]) => world.explored.has(keyOf(x + dx, y + dy)));
    ctx.fillStyle = explored || adjacentExplored ? PALETTE.wall : '#12283c';
    ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
    if (explored || adjacentExplored) {
      ctx.fillStyle = PALETTE.wallTop;
      ctx.fillRect(px, py, tile + 0.5, Math.max(2, tile * 0.18));
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(px, py + tile * 0.78, tile + 0.5, tile * 0.22);
      if (hash2(x, y, world.depth) > 0.72) {
        ctx.fillStyle = 'rgba(120,220,170,0.5)';
        ctx.beginPath();
        ctx.arc(px + tile * (0.25 + hash2(x, y, 5) * 0.5), py + tile * 0.3, tile * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }
  // Charted corridors are inked parchment against dark stone walls, so the
  // maze reads at a glance and the explored map visibly fills in.
  ctx.fillStyle = explored ? (near ? '#efdfba' : ((x + y) % 2 ? '#d8c69c' : '#cdbb96')) : PALETTE.fog;
  ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
  if (explored && hash2(x, y, 9) > 0.8) {
    ctx.fillStyle = 'rgba(122,84,40,0.25)';
    ctx.beginPath(); ctx.arc(px + tile / 2, py + tile / 2, tile * 0.07, 0, Math.PI * 2); ctx.fill();
  }
  if (world.chalk.has(keyOf(x, y))) {
    ctx.strokeStyle = 'rgba(178,44,44,0.92)';
    ctx.lineWidth = Math.max(1.6, tile * 0.09);
    ctx.beginPath();
    ctx.moveTo(px + tile * 0.28, py + tile * 0.28); ctx.lineTo(px + tile * 0.72, py + tile * 0.72);
    ctx.moveTo(px + tile * 0.72, py + tile * 0.28); ctx.lineTo(px + tile * 0.28, py + tile * 0.72);
    ctx.stroke();
  }
  void now;
}

function drawKey(ctx, cx, cy, s, glow) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.6);
  if (glow) { ctx.shadowColor = PALETTE.gold; ctx.shadowBlur = 14; }
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.28, 0, s * 0.30, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(s * 0.62, 0);
  ctx.moveTo(s * 0.42, 0); ctx.lineTo(s * 0.42, s * 0.28);
  ctx.moveTo(s * 0.62, 0); ctx.lineTo(s * 0.62, s * 0.36);
  ctx.stroke();
  ctx.restore();
}

function drawShard(ctx, cx, cy, s, now) {
  const bob = Math.sin(now * 3 + cx) * s * 0.08;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.shadowColor = PALETTE.cyan; ctx.shadowBlur = 12;
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.34, 0); ctx.lineTo(0, s * 0.55); ctx.lineTo(-s * 0.34, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.16, 0); ctx.lineTo(0, s * 0.2); ctx.lineTo(-s * 0.16, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawGate(ctx, world, geo, now) {
  const { tile, ox, oy } = geo;
  const cx = ox + (world.exit.x + 0.5) * tile, cy = oy + (world.exit.y + 0.5) * tile;
  const pulse = 0.75 + 0.25 * Math.sin(now * 4);
  ctx.save();
  ctx.shadowColor = PALETTE.coral;
  ctx.shadowBlur = (world.gateOpen ? 22 : 13) * pulse;
  ctx.fillStyle = PALETTE.coral;
  roundRect(ctx, cx - tile * 0.42, cy - tile * 0.48, tile * 0.84, tile * 0.96, tile * 0.4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = world.gateOpen ? '#ffe3b3' : '#22384c';
  roundRect(ctx, cx - tile * 0.28, cy - tile * 0.34, tile * 0.56, tile * 0.82, tile * 0.28);
  ctx.fill();
  if (!world.gateOpen) drawKey(ctx, cx, cy, tile * 0.5, false);
  else text(ctx, 'EXIT', cx, cy, Math.max(9, tile * 0.34), '#7a2d1a', 'center', 900);
  ctx.restore();
}

function drawPlayer(ctx, world, geo, now) {
  const { tile, ox, oy } = geo;
  const cx = ox + world.player.x * tile;
  const bob = world.player.moving ? Math.abs(Math.sin(now * 11)) * tile * 0.07 : Math.sin(now * 2.4) * tile * 0.03;
  const cy = oy + world.player.y * tile - bob;
  const r = tile * 0.36;
  ctx.save();
  if (world.player.invuln > 0 && Math.floor(now * 8) % 2) ctx.globalAlpha = 0.45;
  ctx.shadowColor = 'rgba(255,201,77,0.8)'; ctx.shadowBlur = 16;
  // Round little cartographer: cream face, teal hood, coral scarf, satchel.
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1d7f86';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.18, r * 1.02, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(cx - r * 1.02, cy - r * 0.34, r * 2.04, r * 0.22);
  ctx.fillStyle = PALETTE.coral;
  roundRect(ctx, cx - r * 0.72, cy + r * 0.62, r * 1.44, r * 0.42, r * 0.2); ctx.fill();
  const look = world.player.face * r * 0.14;
  ctx.fillStyle = '#20303f';
  ctx.beginPath(); ctx.arc(cx - r * 0.32 + look, cy + r * 0.08, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.32 + look, cy + r * 0.08, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#20303f'; ctx.lineWidth = Math.max(1.4, r * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx + look, cy + r * 0.3, r * 0.3, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = 'rgba(255,122,89,0.55)';
  ctx.beginPath(); ctx.arc(cx - r * 0.58, cy + r * 0.34, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.58, cy + r * 0.34, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawWraith(ctx, wraith, geo, now) {
  const { tile, ox, oy } = geo;
  const cx = ox + wraith.x * tile, cy = oy + wraith.y * tile + Math.sin(now * 5 + wraith.x) * tile * 0.06;
  const r = tile * 0.38;
  ctx.save();
  ctx.shadowColor = PALETTE.violet; ctx.shadowBlur = 18;
  ctx.fillStyle = 'rgba(122,92,230,0.92)';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.25, r, Math.PI, 0);
  ctx.lineTo(cx + r, cy + r * 0.85);
  for (let i = 0; i < 4; i++) ctx.lineTo(cx + r - (i + 0.5) * r * 0.5, cy + r * 0.45), ctx.lineTo(cx + r - (i + 1) * r * 0.5, cy + r * 0.85);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.28, r * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.28, r * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b1038';
  ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.24, r * 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.24, r * 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBoard(ctx, world, now) {
  const geo = boardGeometry(world);
  ctx.fillStyle = 'rgba(6,18,29,0.92)';
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < world.maze.height; y++) for (let x = 0; x < world.maze.width; x++) drawTile(ctx, world, geo, x, y, now);
  const center = (tx, ty) => [geo.ox + (tx + 0.5) * geo.tile, geo.oy + (ty + 0.5) * geo.tile];
  // Charted route from a click.
  if (world.path.length) {
    ctx.strokeStyle = 'rgba(255,201,77,0.75)';
    ctx.lineWidth = Math.max(2, geo.tile * 0.12);
    ctx.setLineDash([geo.tile * 0.3, geo.tile * 0.22]);
    ctx.beginPath();
    ctx.moveTo(geo.ox + world.player.x * geo.tile, geo.oy + world.player.y * geo.tile);
    for (const [x, y] of world.path) { const [cx, cy] = center(x, y); ctx.lineTo(cx, cy); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Ink footprints fade behind the cartographer.
  for (const step of world.trail) {
    const [cx, cy] = center(step.x, step.y);
    const age = Math.max(0, world.totalTime - step.at);
    ctx.fillStyle = `rgba(20,110,120,${Math.max(0, 0.4 - age * 0.028)})`;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, geo.tile * 0.11), 0, Math.PI * 2); ctx.fill();
  }
  for (const shard of world.shards) if (!shard.taken && world.explored.has(keyOf(shard.x, shard.y))) {
    const [cx, cy] = center(shard.x, shard.y); drawShard(ctx, cx, cy, geo.tile * 0.62, now);
  }
  for (const glass of world.hourglasses) if (!glass.taken && world.explored.has(keyOf(glass.x, glass.y))) {
    const [cx, cy] = center(glass.x, glass.y);
    text(ctx, '⌛', cx, cy, geo.tile * 0.72, PALETTE.parchment, 'center');
  }
  for (const well of world.inkwells) if (!well.taken && world.explored.has(keyOf(well.x, well.y))) {
    const [cx, cy] = center(well.x, well.y);
    ctx.fillStyle = PALETTE.violet;
    ctx.beginPath(); ctx.arc(cx, cy, geo.tile * 0.3, 0, Math.PI * 2); ctx.fill();
    text(ctx, '✒', cx, cy, geo.tile * 0.5, '#fff', 'center');
  }
  for (const key of world.keys) if (!key.taken) {
    const [cx, cy] = center(key.x, key.y);
    const seen = world.explored.has(keyOf(key.x, key.y));
    ctx.globalAlpha = seen ? 1 : 0.55;
    drawKey(ctx, cx, cy, geo.tile * 0.95, true);
    ctx.globalAlpha = 1;
  }
  drawGate(ctx, world, geo, now);
  // Compass pulse: a ring plus an arrow toward the objective.
  if (world.totalTime < world.pulseUntil && world.pulseTarget) {
    const px = geo.ox + world.player.x * geo.tile, py = geo.oy + world.player.y * geo.tile;
    const [tx, ty] = center(world.pulseTarget.x, world.pulseTarget.y);
    const angle = Math.atan2(ty - py, tx - px);
    ctx.strokeStyle = 'rgba(20,110,120,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, geo.tile * (2.2 + Math.sin(now * 6) * 0.25), 0, Math.PI * 2); ctx.stroke();
    ctx.save(); ctx.translate(px + Math.cos(angle) * geo.tile * 1.5, py + Math.sin(angle) * geo.tile * 1.5); ctx.rotate(angle);
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath(); ctx.moveTo(geo.tile * 0.5, 0); ctx.lineTo(-geo.tile * 0.3, -geo.tile * 0.3); ctx.lineTo(-geo.tile * 0.3, geo.tile * 0.3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const wraith of world.wraiths) {
    const dist = Math.hypot(wraith.x - world.player.x, wraith.y - world.player.y);
    if (world.explored.has(keyOf(wraith.tileX, wraith.tileY)) || dist < 6) drawWraith(ctx, wraith, geo, now);
    else if (dist < 10) {
      // A violet shiver at the board's edge warns of an unseen wraith.
      const px = geo.ox + world.player.x * geo.tile, py = geo.oy + world.player.y * geo.tile;
      const angle = Math.atan2(wraith.y - world.player.y, wraith.x - world.player.x);
      ctx.fillStyle = `rgba(154,123,255,${0.45 + 0.3 * Math.sin(now * 7)})`;
      ctx.beginPath();
      ctx.arc(px + Math.cos(angle) * geo.tile * 2.6, py + Math.sin(angle) * geo.tile * 2.6, geo.tile * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawPlayer(ctx, world, geo, now);
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(154,123,255,${Math.min(0.35, world.flash * 0.5)})`;
    roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 18); ctx.fill();
  }
  return geo;
}

function statRow(ctx, label, value, y, color = PALETTE.parchment) {
  text(ctx, label, PANEL.x + 22, y, 14, PALETTE.parchmentDim);
  text(ctx, value, PANEL.x + PANEL.width - 22, y, 19, color, 'right', 900);
}

function statPair(ctx, leftLabel, leftValue, rightLabel, rightValue, y, rightColor = PALETTE.parchment) {
  text(ctx, leftLabel, PANEL.x + 22, y, 13, PALETTE.parchmentDim);
  text(ctx, leftValue, PANEL.x + 108, y, 18, PALETTE.parchment, 'right', 900);
  text(ctx, rightLabel, PANEL.x + 132, y, 13, PALETTE.parchmentDim);
  text(ctx, rightValue, PANEL.x + PANEL.width - 22, y, 18, rightColor, 'right', 900);
}

export const BUTTONS = [
  { id: 'compass', label: '🧭 Compass (E)', x: PANEL.x + 18, y: 606, w: 148, h: 40 },
  { id: 'chalk', label: '✕ Chalk (Space)', x: PANEL.x + 176, y: 606, w: 148, h: 40 },
];

function drawMinimap(ctx, world) {
  const x0 = PANEL.x + 22, y0 = 330, w = PANEL.width - 44, h = 140;
  text(ctx, `ATLAS MAP — ${world.exploredPercent}% charted`, x0, y0 - 14, 14, PALETTE.cyan);
  ctx.fillStyle = '#081826';
  roundRect(ctx, x0, y0, w, h, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
  const tile = Math.min(w / world.maze.width, h / world.maze.height);
  const ox = x0 + (w - tile * world.maze.width) / 2, oy = y0 + (h - tile * world.maze.height) / 2;
  for (let y = 0; y < world.maze.height; y++) for (let x = 0; x < world.maze.width; x++) {
    const wall = world.maze.tiles[y * world.maze.width + x] === 1;
    const explored = world.explored.has(keyOf(x, y));
    ctx.fillStyle = wall ? (explored ? '#3d7191' : '#132c42') : (explored ? '#f3e5c3' : '#0d2438');
    ctx.fillRect(ox + x * tile, oy + y * tile, tile + 0.4, tile + 0.4);
  }
  const dot = (tx, ty, color, r = 3.4) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (tx + 0.5) * tile, oy + (ty + 0.5) * tile, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const key of world.keys) if (!key.taken) dot(key.x, key.y, PALETTE.gold, 4);
  dot(world.exit.x, world.exit.y, PALETTE.coral, 4.6);
  dot(world.player.tileX, world.player.tileY, '#ffffff', 4.2);
}

function drawPanel(ctx, world) {
  ctx.fillStyle = 'rgba(16,42,64,0.94)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `DEPTH ${world.depth + 1} / ${DEPTHS.length}`, PANEL.x + 22, PANEL.y + 30, 15, PALETTE.cyan);
  text(ctx, world.spec.name, PANEL.x + 22, PANEL.y + 58, 23, PALETTE.parchment);
  statPair(ctx, 'TIME', formatTime(world.totalTime), 'STEPS', String(world.totalSteps), PANEL.y + 94);
  statPair(ctx, 'SCORE', String(world.score), 'KEYS 🔑', `${world.keysHeld} / ${world.keys.length}`, PANEL.y + 122, PALETTE.gold);
  statPair(ctx, 'SHARDS ◆', String(world.shardsTotal), 'COMPASS 🧭', `× ${world.compass}`, PANEL.y + 150, PALETTE.violet);
  // Tide bar: the run's clock and its pressure.
  text(ctx, `TIDE ${formatTime(world.tide)}`, PANEL.x + 22, PANEL.y + 180, 14, world.tide < 30 ? PALETTE.rose : PALETTE.parchmentDim);
  ctx.fillStyle = '#081826';
  roundRect(ctx, PANEL.x + 22, PANEL.y + 194, PANEL.width - 44, 14, 7); ctx.fill();
  const frac = Math.max(0, Math.min(1, world.tide / world.spec.tide));
  ctx.fillStyle = world.tide < 30 ? PALETTE.rose : PALETTE.cyan;
  if (frac > 0) { roundRect(ctx, PANEL.x + 22, PANEL.y + 194, (PANEL.width - 44) * frac, 14, 7); ctx.fill(); }
  drawMinimap(ctx, world);
  const objective = world.objective();
  text(ctx, `Objective: ${objective.label}`, PANEL.x + 22, 494, 15.5, PALETTE.gold);
  text(ctx, `Route distance: ${world.objectiveDistance()} tiles`, PANEL.x + 22, 518, 14, PALETTE.parchmentDim, 'left', 400);
  text(ctx, '🔑 key   🚪 coral gate   ◆ shard   👻 wraith', PANEL.x + 22, 544, 13.5, PALETTE.parchmentDim, 'left', 400);
  text(ctx, 'WASD / arrows move · click a tile to walk', PANEL.x + 22, 568, 13.5, PALETTE.parchmentDim, 'left', 400);
  text(ctx, 'E compass · Space chalk · P pause · R retry · M mute', PANEL.x + 22, 588, 13.5, PALETTE.parchmentDim, 'left', 400);
  for (const button of BUTTONS) {
    ctx.fillStyle = '#1d4a68';
    roundRect(ctx, button.x, button.y, button.w, button.h, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.cyan; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2, 15, PALETTE.parchment, 'center');
  }
}

function overlayCard(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4,12,20,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640, h = 356, x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(13,36,56,0.97)';
  roundRect(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, title, VIEW.width / 2, y + 58, 40, PALETTE.parchment, 'center', 900);
  lines.forEach((line, i) => {
    text(ctx, line, VIEW.width / 2, y + 118 + i * 34, i === lines.length - 1 ? 19 : 17.5,
      i === lines.length - 1 ? accent : PALETTE.parchmentDim, 'center', i === lines.length - 1 ? 900 : 400);
  });
}

function drawOverlay(ctx, world) {
  if (world.screen === SCREEN_TITLE) {
    overlayCard(ctx, 'THE INKMAZE ATLAS', [
      'Five drowned depths. Brass keys. One coral gate each.',
      'Your map fills in as you walk — chalk the dead ends,',
      'pulse the compass when lost, and mind the ink wraiths:',
      'a catch drags you back and the tide steals 15 seconds.',
      'WASD / arrows or click to walk · E compass · Space chalk',
      'Press Enter or click to begin charting',
    ], PALETTE.cyan);
  } else if (world.screen === SCREEN_DEPTH_DONE) {
    overlayCard(ctx, `DEPTH ${world.depth + 1} CHARTED!`, [
      `${world.spec.name} is inked into the atlas.`,
      `Time ${formatTime(world.totalTime)} · Steps ${world.totalSteps} · Map ${world.exploredPercent}%`,
      `Score ${world.score} · Star shards ${world.shardsTotal}`,
      `Next: ${DEPTHS[world.depth + 1].name} — bigger, darker, hungrier.`,
      'Press Enter or click to descend',
    ], PALETTE.gold);
  } else if (world.screen === SCREEN_OVER) {
    overlayCard(ctx, 'THE TIDE TOOK THE PAGE', [
      `Depth ${world.depth + 1} slipped under the water.`,
      `Time ${formatTime(world.totalTime)} · Steps ${world.totalSteps} · Score ${world.score}`,
      'Hourglasses buy 30 seconds. Wraiths cost 15.',
      'Press R or click to redraw this depth',
    ], PALETTE.rose);
  } else if (world.screen === SCREEN_VICTORY) {
    overlayCard(ctx, 'ATLAS COMPLETE!', [
      'All five depths charted, every gate opened.',
      `Final time ${formatTime(world.totalTime)} · Steps ${world.totalSteps}`,
      `Score ${world.score} · Star shards ${world.shardsTotal}`,
      `Rank: ${world.rank()}`,
      'Press Enter or click to chart a new atlas',
    ], PALETTE.gold);
  }
}

export function draw(ctx, world, now, paused = false) {
  drawBackdrop(ctx, now);
  text(ctx, `DEPTH ${world.depth + 1} · ${world.spec.name.toUpperCase()}`, VIEW.width - 26, 34, 17, PALETTE.cyan, 'right');
  text(ctx, `⏱ ${formatTime(world.totalTime)}   👣 ${world.totalSteps}   ★ ${world.score}`, VIEW.width - 26, 62, 16, PALETTE.parchment, 'right');
  drawBoard(ctx, world, now);
  drawPanel(ctx, world);
  if (world.message && world.totalTime < world.messageUntil && world.screen === 'play') {
    ctx.font = "700 17px Georgia, serif";
    const w = Math.min(820, ctx.measureText(world.message).width + 44);
    ctx.fillStyle = 'rgba(6,18,29,0.88)';
    roundRect(ctx, BOARD.x + (BOARD.width - w) / 2, BOARD.y + BOARD.height - 46, w, 36, 18); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, world.message, BOARD.x + BOARD.width / 2, BOARD.y + BOARD.height - 28, 17, PALETTE.parchment, 'center');
  }
  if (paused) overlayCard(ctx, 'PAUSED', ['The tide holds its breath.', 'Press P to keep charting'], PALETTE.cyan);
  else drawOverlay(ctx, world);
}
