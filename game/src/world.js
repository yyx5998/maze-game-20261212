// The rules of a run: depths, keys, tide, wraiths, chalk and the compass.
import { DEPTHS, PLAYER_SPEED, PULSE_RADIUS, REVEAL_RADIUS } from './config.js';
import { farthestTile, findPath, flood, generateMaze, isFloor, keyOf, scatterTiles } from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_DEPTH_DONE = 'depth-done';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

export class World {
  constructor(seed = 20261212) {
    this.seed = seed;
    this.screen = SCREEN_TITLE;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.score = 0;
    this.shardsTotal = 0;
    this.depth = 0;
    this.message = '';
    this.messageUntil = 0;
    this.flash = 0;
    this.startDepth(0, true);
  }

  startDepth(depth, freshRun = false) {
    const spec = DEPTHS[depth];
    this.depth = depth;
    this.spec = spec;
    this.maze = generateMaze(spec.cols, spec.rows, this.seed + depth * 7919, spec.braid);
    const taken = new Set(['1,1']);
    const exit = farthestTile(this.maze, 1, 1, taken);
    this.exit = { x: exit.tile[0], y: exit.tile[1] };
    taken.add(keyOf(this.exit.x, this.exit.y));
    // Keys hide where the walk is longest: far from the start, the gate and
    // each other, so every key is a real detour and never a freebie by spawn.
    this.keys = [];
    const fromStart = flood(this.maze, 1, 1).dist;
    const fromGate = flood(this.maze, this.exit.x, this.exit.y).dist;
    for (let i = 0; i < spec.keys; i++) {
      const fromKeys = this.keys.map((key) => flood(this.maze, key.x, key.y).dist);
      let best = null, bestScore = -1;
      for (let y = 1; y < this.maze.height - 1; y++) for (let x = 1; x < this.maze.width - 1; x++) {
        if (!isFloor(this.maze, x, y) || taken.has(keyOf(x, y))) continue;
        const idx = y * this.maze.width + x;
        let nearest = Math.min(fromStart[idx], fromGate[idx]);
        for (const dist of fromKeys) nearest = Math.min(nearest, dist[idx]);
        const score = nearest * 2 + fromStart[idx];
        if (score > bestScore) { bestScore = score; best = [x, y]; }
      }
      this.keys.push({ x: best[0], y: best[1], taken: false });
      taken.add(keyOf(best[0], best[1]));
    }
    const random = this.maze.random;
    this.shards = scatterTiles(this.maze, 1, 1, spec.shards, taken, random, 6)
      .map(([x, y]) => ({ x, y, taken: false }));
    this.hourglasses = scatterTiles(this.maze, 1, 1, 2, taken, random, 14)
      .map(([x, y]) => ({ x, y, taken: false }));
    this.inkwells = scatterTiles(this.maze, 1, 1, 2, taken, random, 10)
      .map(([x, y]) => ({ x, y, taken: false }));
    this.player = { x: 1.5, y: 1.5, tileX: 1, tileY: 1, face: 1, moving: false, invuln: 0 };
    this.path = [];
    this.explored = new Set();
    this.chalk = new Set();
    this.trail = []; // fading ink footprints behind the cartographer
    this.milestones = new Set();
    this.tideWarned = false;
    this.tide = spec.tide;
    this.depthTime = 0;
    this.depthSteps = 0;
    this.compass = freshRun ? 3 : Math.min(5, (this.compass ?? 3) + 1);
    this.pulseUntil = -1;
    this.pulseTarget = null;
    this.wraiths = [];
    for (let i = 0; i < spec.wraiths; i++) {
      const spot = scatterTiles(this.maze, 1, 1, 1, taken, random, 22)[0] || [this.exit.x, this.exit.y];
      this.wraiths.push({ x: spot[0] + 0.5, y: spot[1] + 0.5, tileX: spot[0], tileY: spot[1], path: [], timer: i * 0.7, speed: 1.55 + depth * 0.22 });
    }
    this.reveal(REVEAL_RADIUS);
    this.say(spec.keys > 1 ? `Find ${spec.keys} brass keys, then reach the coral gate.` : 'Find the brass key, then reach the coral gate.');
  }

  get keysHeld() { return this.keys.filter((k) => k.taken).length; }
  get gateOpen() { return this.keysHeld >= this.keys.length; }
  get exploredPercent() {
    let floors = 0;
    for (let i = 0; i < this.maze.tiles.length; i++) if (!this.maze.tiles[i]) floors++;
    return Math.round((this.explored.size / Math.max(1, floors)) * 100);
  }

  say(text, seconds = 4) { this.message = text; this.messageUntil = this.totalTime + seconds; }

  reveal(radius) {
    const px = Math.floor(this.player.x), py = Math.floor(this.player.y);
    const r = Math.ceil(radius);
    for (let y = py - r; y <= py + r; y++) for (let x = px - r; x <= px + r; x++) {
      if (!isFloor(this.maze, x, y)) continue;
      if (Math.hypot(x + 0.5 - this.player.x, y + 0.5 - this.player.y) <= radius) this.explored.add(keyOf(x, y));
    }
  }

  objective() {
    if (!this.gateOpen) {
      const next = this.keys.find((k) => !k.taken);
      return { kind: 'key', x: next.x, y: next.y, label: `Brass key ${this.keysHeld + 1} of ${this.keys.length}` };
    }
    return { kind: 'gate', x: this.exit.x, y: this.exit.y, label: 'The coral gate is open' };
  }

  useCompass() {
    if (this.screen !== SCREEN_PLAY) return false;
    if (this.compass <= 0) { this.say('The compass is dry. Find an inkwell.'); return false; }
    this.compass--;
    this.pulseUntil = this.totalTime + 4.5;
    this.pulseTarget = this.objective();
    this.reveal(PULSE_RADIUS);
    this.say(`Compass pulse: ${this.pulseTarget.label} lies that way.`);
    return true;
  }

  toggleChalk() {
    if (this.screen !== SCREEN_PLAY) return false;
    const key = keyOf(this.player.tileX, this.player.tileY);
    if (this.chalk.has(key)) this.chalk.delete(key);
    else { this.chalk.add(key); this.say('Chalk mark left. Dead ends remember you now.', 2); }
    return true;
  }

  /** Click-to-walk: chart a route to a floor tile and follow it. */
  walkTo(tx, ty) {
    if (this.screen !== SCREEN_PLAY || !isFloor(this.maze, tx, ty)) return false;
    this.path = findPath(this.maze, this.player.tileX, this.player.tileY, tx, ty);
    return this.path.length > 0;
  }

  collides(x, y) {
    const r = 0.30;
    for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]]) {
      if (!isFloor(this.maze, Math.floor(cx), Math.floor(cy))) return true;
    }
    return false;
  }

  movePlayer(dt, input) {
    let vx = input.x, vy = input.y;
    if (vx || vy) this.path = [];
    else if (this.path.length) {
      const [tx, ty] = this.path[0];
      const dx = tx + 0.5 - this.player.x, dy = ty + 0.5 - this.player.y;
      if (Math.hypot(dx, dy) < 0.08) this.path.shift();
      else { vx = dx; vy = dy; }
    }
    const len = Math.hypot(vx, vy);
    this.player.moving = len > 0;
    if (!len) return;
    vx = (vx / len) * PLAYER_SPEED * dt;
    vy = (vy / len) * PLAYER_SPEED * dt;
    if (vx) this.player.face = vx > 0 ? 1 : -1;
    if (!this.collides(this.player.x + vx, this.player.y)) this.player.x += vx;
    if (!this.collides(this.player.x, this.player.y + vy)) this.player.y += vy;
    const tileX = Math.floor(this.player.x), tileY = Math.floor(this.player.y);
    if (tileX !== this.player.tileX || tileY !== this.player.tileY) {
      this.player.tileX = tileX; this.player.tileY = tileY;
      this.depthSteps++; this.totalSteps++;
      this.trail.push({ x: tileX, y: tileY, at: this.totalTime });
      if (this.trail.length > 90) this.trail.shift();
      this.reveal(REVEAL_RADIUS);
      const charted = this.exploredPercent;
      for (const mark of [50, 75, 90]) {
        if (charted >= mark && !this.milestones.has(mark)) {
          this.milestones.add(mark);
          this.score += mark;
          this.say(`${mark}% of this depth charted (+${mark}). The atlas approves.`, 2.6);
          this.event = 'shard';
        }
      }
      this.collect();
    }
  }

  collect() {
    const { tileX: x, tileY: y } = this.player;
    for (const key of this.keys) if (!key.taken && key.x === x && key.y === y) {
      key.taken = true; this.score += 250;
      this.say(this.gateOpen ? 'Last key turned. The coral gate glows open!' : `Brass key ${this.keysHeld} of ${this.keys.length}. Keep charting.`);
      this.event = 'key';
    }
    for (const shard of this.shards) if (!shard.taken && shard.x === x && shard.y === y) {
      shard.taken = true; this.shardsTotal++; this.score += 60; this.event = 'shard';
      this.say('Star shard pocketed (+60).', 1.6);
    }
    for (const glass of this.hourglasses) if (!glass.taken && glass.x === x && glass.y === y) {
      glass.taken = true; this.tide += 30; this.event = 'time';
      this.say('Hourglass: the tide waits 30 seconds longer.', 2.4);
    }
    for (const well of this.inkwells) if (!well.taken && well.x === x && well.y === y) {
      well.taken = true; this.compass = Math.min(5, this.compass + 2); this.event = 'ink';
      this.say('Inkwell: +2 compass pulses.', 2.4);
    }
    if (x === this.exit.x && y === this.exit.y) {
      if (this.gateOpen) this.finishDepth();
      else { this.say(`The coral gate is locked: ${this.keys.length - this.keysHeld} key(s) still out there.`); this.event = 'locked'; }
    }
  }

  finishDepth() {
    const bonus = Math.round(this.tide) * 4 + this.exploredPercent * 2;
    this.score += 500 + bonus;
    this.event = 'gate';
    this.screen = this.depth >= DEPTHS.length - 1 ? SCREEN_VICTORY : SCREEN_DEPTH_DONE;
  }

  nextDepth() {
    if (this.screen !== SCREEN_DEPTH_DONE) return;
    this.startDepth(this.depth + 1);
    this.screen = SCREEN_PLAY;
  }

  retryDepth() {
    const keepScore = this.score;
    this.startDepth(this.depth);
    this.score = keepScore;
    this.screen = SCREEN_PLAY;
  }

  restartRun() {
    this.totalTime = 0; this.totalSteps = 0; this.score = 0; this.shardsTotal = 0; this.compass = 3;
    this.startDepth(0, true);
    this.screen = SCREEN_PLAY;
  }

  moveWraiths(dt) {
    for (const wraith of this.wraiths) {
      wraith.timer -= dt;
      if (wraith.timer <= 0) {
        wraith.timer = 0.9;
        wraith.path = findPath(this.maze, wraith.tileX, wraith.tileY, this.player.tileX, this.player.tileY);
      }
      if (wraith.path.length) {
        const [tx, ty] = wraith.path[0];
        const dx = tx + 0.5 - wraith.x, dy = ty + 0.5 - wraith.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.06) { wraith.path.shift(); wraith.tileX = tx; wraith.tileY = ty; }
        else {
          wraith.x += (dx / dist) * wraith.speed * dt;
          wraith.y += (dy / dist) * wraith.speed * dt;
          wraith.tileX = Math.floor(wraith.x); wraith.tileY = Math.floor(wraith.y);
        }
      }
      if (this.player.invuln <= 0 && Math.hypot(wraith.x - this.player.x, wraith.y - this.player.y) < 0.55) {
        this.tide -= 15;
        this.flash = 0.6;
        this.event = 'caught';
        this.player.x = 1.5; this.player.y = 1.5;
        this.player.tileX = 1; this.player.tileY = 1;
        this.player.invuln = 2.5;
        this.path = [];
        this.reveal(REVEAL_RADIUS);
        this.say('An ink wraith dragged you back to the first page! Tide -15s.', 3.5);
      }
    }
  }

  /** Advance the run; returns a one-shot event name for sound, or null. */
  step(dt, input) {
    this.event = null;
    if (this.flash > 0) this.flash -= dt;
    if (this.screen !== SCREEN_PLAY) return null;
    this.totalTime += dt;
    this.depthTime += dt;
    this.tide -= dt;
    if (this.tide < 30 && !this.tideWarned) {
      this.tideWarned = true;
      this.say('The tide is at your ankles — 30 seconds! Find an hourglass or run.', 3);
      this.event = 'locked';
    }
    this.trail = this.trail.filter((step) => this.totalTime - step.at < 14);
    if (this.player.invuln > 0) this.player.invuln -= dt;
    if (this.tide <= 0) {
      this.tide = 0;
      this.screen = SCREEN_OVER;
      this.say('The tide took the page.');
      return 'over';
    }
    this.movePlayer(dt, input);
    this.moveWraiths(dt);
    return this.event;
  }

  /** Distance in tiles from the player to the current objective (for hints). */
  objectiveDistance() {
    const target = this.objective();
    const { dist } = flood(this.maze, this.player.tileX, this.player.tileY);
    return dist[target.y * this.maze.width + target.x];
  }

  rank() {
    if (this.score >= 6500) return 'Grand Cartographer';
    if (this.score >= 5000) return 'Master of the Atlas';
    if (this.score >= 3600) return 'Tide Reader';
    if (this.score >= 2200) return 'Ink Walker';
    return 'Page Turner';
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
