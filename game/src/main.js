// Boot and game loop for The Inkmaze Atlas.
import { VIEW } from './config.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { SoundBox } from './audio.js';
import { SCREEN_DEPTH_DONE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY, World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const world = new World(seed);
const sound = new SoundBox();
let paused = false;

const shot = params.get('shot');
if (shot) stageShot(shot, world);

function announce() {
  status.textContent = `Depth ${world.depth + 1}, ${world.keysHeld} of ${world.keys.length} keys, ` +
    `${world.exploredPercent}% charted. ${world.message}`;
}

function advance() {
  sound.ensure();
  if (world.screen === SCREEN_TITLE) { world.screen = SCREEN_PLAY; world.say('Find the brass key, then reach the coral gate.'); }
  else if (world.screen === SCREEN_DEPTH_DONE) world.nextDepth();
  else if (world.screen === SCREEN_OVER) world.retryDepth();
  else if (world.screen === SCREEN_VICTORY) world.restartRun();
  announce();
}

const input = new Input(canvas, world, {
  onKey(key) {
    if (key === 'enter') advance();
    else if (key === 'p' && world.screen === SCREEN_PLAY) paused = !paused;
    else if (key === 'm') world.say(sound.toggleMute() ? 'Sound off.' : 'Sound on.', 1.5);
    else if (key === 'r' && (world.screen === SCREEN_PLAY || world.screen === SCREEN_OVER)) world.retryDepth();
    else if ((key === 'e' || key === 'shift') && !paused) { if (world.useCompass()) sound.play('compass'); }
    else if (key === ' ' && !paused) { if (world.toggleChalk()) sound.play('chalk'); }
    announce();
  },
  onButton(id) {
    sound.ensure();
    if (id === 'compass' && world.useCompass()) sound.play('compass');
    if (id === 'chalk' && world.toggleChalk()) sound.play('chalk');
    announce();
  },
  onBoardClick(tx, ty) {
    sound.ensure();
    if (world.screen !== SCREEN_PLAY) { advance(); return; }
    if (!paused && world.walkTo(tx, ty)) world.say('Route charted. Walking…', 1.2);
  },
  onAnyClick() { if (world.screen !== SCREEN_PLAY) advance(); },
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
  canvas.style.left = `${(window.innerWidth - VIEW.width * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - VIEW.height * scale) / 2}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
announce();

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!paused && !shot) {
    const event = world.step(dt, input.vector);
    if (event) { sound.play(event); announce(); }
  }
  draw(ctx, world, nowMs / 1000, paused);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
