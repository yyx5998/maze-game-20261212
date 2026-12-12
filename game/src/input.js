// Keyboard and mouse: WASD/arrows to walk, click a tile to chart a route.
import { BOARD, VIEW } from './config.js';
import { boardGeometry, BUTTONS } from './render.js';

export class Input {
  constructor(canvas, world, hooks) {
    this.keys = new Set();
    this.world = world;
    this.hooks = hooks;
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (!event.repeat) hooks.onKey(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * (VIEW.width / rect.width);
      const y = (event.clientY - rect.top) * (VIEW.height / rect.height);
      const button = BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (button) { hooks.onButton(button.id); return; }
      if (x >= BOARD.x && x <= BOARD.x + BOARD.width && y >= BOARD.y && y <= BOARD.y + BOARD.height) {
        const geo = boardGeometry(world);
        const tx = Math.floor((x - geo.ox) / geo.tile);
        const ty = Math.floor((y - geo.oy) / geo.tile);
        hooks.onBoardClick(tx, ty);
        return;
      }
      hooks.onAnyClick();
    });
  }

  get vector() {
    const k = this.keys;
    return {
      x: (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0),
      y: (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0),
    };
  }
}
