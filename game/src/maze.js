// Maze generation and route-finding for the atlas.
import { makeRandom, shuffle } from './random.js';

export const keyOf = (x, y) => `${x},${y}`;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Carve a maze on a tile grid (1 = wall, 0 = floor). A recursive backtracker
 * makes the spine; braiding knocks out a few extra walls so a wrong turn can
 * loop back instead of always ending in a dead end.
 */
export function generateMaze(cols, rows, seed, braid) {
  const random = makeRandom(seed);
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const tiles = new Uint8Array(width * height).fill(1);
  const at = (x, y) => y * width + x;
  const seen = new Set(['0,0']);
  const stack = [[0, 0]];
  tiles[at(1, 1)] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen.has(keyOf(nx, ny)));
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[Math.floor(random() * options.length)];
    tiles[at(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = 0;
    tiles[at(nx * 2 + 1, ny * 2 + 1)] = 0;
    seen.add(keyOf(nx, ny));
    stack.push([nx, ny]);
  }
  // Braid: open some interior walls that join two floors.
  const candidates = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    if (!tiles[at(x, y)]) continue;
    const horizontal = !tiles[at(x - 1, y)] && !tiles[at(x + 1, y)];
    const vertical = !tiles[at(x, y - 1)] && !tiles[at(x, y + 1)];
    if (horizontal !== vertical) candidates.push([x, y]);
  }
  shuffle(candidates, random);
  const openings = Math.floor(candidates.length * braid);
  for (let i = 0; i < openings; i++) tiles[at(candidates[i][0], candidates[i][1])] = 0;
  return { tiles, width, height, random };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height && maze.tiles[y * maze.width + x] === 0;
}

/** Breadth-first distances (and parents) from a tile over floor tiles. */
export function flood(maze, sx, sy) {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const parent = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.width + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!isFloor(maze, nx, ny) || dist[ny * maze.width + nx] !== -1) continue;
      dist[ny * maze.width + nx] = dist[y * maze.width + x] + 1;
      parent[ny * maze.width + nx] = y * maze.width + x;
      queue.push([nx, ny]);
    }
  }
  return { dist, parent };
}

/** Shortest tile path from (sx,sy) to (tx,ty), excluding the start tile. */
export function findPath(maze, sx, sy, tx, ty) {
  if (!isFloor(maze, tx, ty)) return [];
  const { dist, parent } = flood(maze, sx, sy);
  if (dist[ty * maze.width + tx] < 0) return [];
  const path = [];
  let cur = ty * maze.width + tx;
  while (cur !== sy * maze.width + sx && cur !== -1) {
    path.push([cur % maze.width, Math.floor(cur / maze.width)]);
    cur = parent[cur];
  }
  return path.reverse();
}

/** The floor tile farthest (by walking) from a point: where exits and keys hide. */
export function farthestTile(maze, sx, sy, taken = new Set()) {
  const { dist } = flood(maze, sx, sy);
  let best = [sx, sy], bestDist = -1;
  for (let y = 1; y < maze.height - 1; y += 1) for (let x = 1; x < maze.width - 1; x += 1) {
    const d = dist[y * maze.width + x];
    if (d > bestDist && !taken.has(keyOf(x, y))) { bestDist = d; best = [x, y]; }
  }
  return { tile: best, distance: bestDist };
}

/** Spread `count` pickups over distant floor tiles, away from each other. */
export function scatterTiles(maze, sx, sy, count, taken, random, minDist = 8) {
  const { dist } = flood(maze, sx, sy);
  const pool = [];
  for (let y = 1; y < maze.height - 1; y++) for (let x = 1; x < maze.width - 1; x++) {
    if (isFloor(maze, x, y) && dist[y * maze.width + x] >= minDist && !taken.has(keyOf(x, y))) pool.push([x, y]);
  }
  shuffle(pool, random);
  pool.sort((a, b) => dist[b[1] * maze.width + b[0]] - dist[a[1] * maze.width + a[0]]);
  const chosen = [];
  for (const tile of pool) {
    if (chosen.length >= count) break;
    if (chosen.every(([x, y]) => Math.abs(x - tile[0]) + Math.abs(y - tile[1]) >= 6)) {
      chosen.push(tile); taken.add(keyOf(tile[0], tile[1]));
    }
  }
  for (const tile of pool) { // top up if the spacing rule was too strict
    if (chosen.length >= count) break;
    if (!taken.has(keyOf(tile[0], tile[1]))) { chosen.push(tile); taken.add(keyOf(tile[0], tile[1])); }
  }
  return chosen;
}
