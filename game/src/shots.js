// Screenshot scenes (?shot=cover|title|deep|victory). Each one plays the real
// rules forward with the click-to-walk pathfinder, so the frame is a genuine
// moment of the game and the same seed always stages the same picture.
import { findPath } from './maze.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './world.js';

function walkAlong(world, tx, ty, fraction = 1) {
  const path = findPath(world.maze, world.player.tileX, world.player.tileY, tx, ty);
  const steps = Math.max(0, Math.floor(path.length * fraction));
  for (let i = 0; i < steps; i++) {
    const [x, y] = path[i];
    world.player.x = x + 0.5; world.player.y = y + 0.5;
    world.player.tileX = x; world.player.tileY = y;
    world.depthSteps++; world.totalSteps++;
    world.reveal(4.4);
    world.collect();
    if (world.screen !== SCREEN_PLAY) break;
  }
  return path;
}

function chartDetours(world, count) {
  // Wander to a few shards first, the way a curious player fills the map.
  for (const shard of world.shards.slice(0, count)) {
    if (world.screen !== SCREEN_PLAY) return;
    walkAlong(world, shard.x, shard.y, 1);
  }
}

export function stageShot(name, world) {
  world.screen = SCREEN_PLAY;
  if (name === 'title') {
    world.startDepth(0, true);
    world.screen = SCREEN_TITLE;
    world.totalTime = 0; world.totalSteps = 0; world.score = 0;
    return;
  }
  if (name === 'deep') {
    world.startDepth(3);
    world.totalTime = 486; world.score = 2840; world.shardsTotal = 9;
    chartDetours(world, 3);
    walkAlong(world, world.keys[0].x, world.keys[0].y, 1); // first key in hand
    walkAlong(world, world.keys[1].x, world.keys[1].y, 0.55);
    world.tide = 64;
    world.useCompass();
    // Bring a wraith into view, a few tiles behind the cartographer.
    if (world.wraiths[0]) {
      const back = findPath(world.maze, world.player.tileX, world.player.tileY, 1, 1);
      const spot = back[Math.min(5, back.length - 1)] || [world.player.tileX, world.player.tileY];
      world.wraiths[0].x = spot[0] + 0.5; world.wraiths[0].y = spot[1] + 0.5;
      world.wraiths[0].tileX = spot[0]; world.wraiths[0].tileY = spot[1];
      world.explored.add(`${spot[0]},${spot[1]}`);
    }
    world.say('One key held, one to go — and something violet is following.');
    return;
  }
  if (name === 'victory') {
    world.startDepth(4);
    world.totalTime = 754; world.totalSteps = 1186; world.score = 6420; world.shardsTotal = 18;
    chartDetours(world, 4);
    for (const key of world.keys) walkAlong(world, key.x, key.y, 1);
    walkAlong(world, world.exit.x, world.exit.y, 1);
    world.screen = SCREEN_VICTORY;
    return;
  }
  // Cover: mid-run on depth 2, map half inked, compass still ringing.
  world.startDepth(1);
  world.totalTime = 137; world.score = 940; world.shardsTotal = 2;
  chartDetours(world, 3);
  const route = walkAlong(world, world.keys[0].x, world.keys[0].y, 0.72);
  world.path = route.slice(Math.floor(route.length * 0.72), Math.floor(route.length * 0.72) + 9);
  world.chalk.add(`${world.player.tileX},${world.player.tileY}`);
  world.tide = 118;
  world.useCompass();
  world.say('Compass pulse: the brass key lies that way.');
}
