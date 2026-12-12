// The Inkmaze Atlas: tuning, depths and palette in one place.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 24, y: 86, width: 868, height: 590 };
export const PANEL = { x: 916, y: 86, width: 340, height: 590 };

export const DEPTHS = [
  { name: 'The Shallow Shelves', cols: 17, rows: 11, keys: 1, shards: 5, wraiths: 0, tide: 150, braid: 0.06 },
  { name: 'Saltglass Corridors', cols: 21, rows: 13, keys: 1, shards: 7, wraiths: 1, tide: 180, braid: 0.08 },
  { name: 'The Drowned Index', cols: 25, rows: 15, keys: 2, shards: 9, wraiths: 1, tide: 215, braid: 0.10 },
  { name: 'Violet Stacks', cols: 29, rows: 17, keys: 2, shards: 11, wraiths: 2, tide: 250, braid: 0.12 },
  { name: 'The Last Cartographer', cols: 33, rows: 19, keys: 3, shards: 13, wraiths: 2, tide: 300, braid: 0.14 },
];

export const PALETTE = {
  ink: '#07131f', deep: '#0b2033', panel: '#102a40', panelEdge: '#2b5878',
  parchment: '#f3e5c3', parchmentDim: '#cdbb96', coral: '#ff7a59', gold: '#ffc94d',
  cyan: '#63e6d8', violet: '#9a7bff', rose: '#ff5d8f', green: '#8fe388',
  wall: '#274b63', wallTop: '#3d7191', wallDark: '#162f42',
  floor: '#17384d', floorAlt: '#1b4159', fog: '#0a1c2c',
};

export const PLAYER_SPEED = 4.6; // tiles per second
export const REVEAL_RADIUS = 4.4;
export const PULSE_RADIUS = 9.5;
