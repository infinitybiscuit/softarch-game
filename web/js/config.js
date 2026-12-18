// Settings for the whole game. The theme decides the game's name and look
// (see themes.js); these are the bits that stay the same for every theme.

// Which theme the game starts with: 'united' or 'kong'.
export const START_THEME = 'united';

export const HINT = 'Arrow keys or drag to move';

// Prefix for saved data (high score, sound setting). Make it unique to this
// game so two games on the same github.io address don't overwrite each other.
export const STORAGE_PREFIX = 'goal-rush-banana-storm-';

// The game is drawn at a small "art" resolution and scaled up with sharp
// pixels. Portrait suits phones held in one hand; swap the numbers for
// landscape (e.g. 320 x 180). The view is letterboxed to keep this shape.
export const VIEW_W = 180;
export const VIEW_H = 320;

// Spare colours for new pixel art (each theme also has its own colours).
export const PALETTE = {
  '.': null,          // transparent
  k: '#1b2340',       // outline / dark
  w: '#f6f1e7',       // white
  p: '#ff4f9a',       // pink
  y: '#ffd23f',       // yellow
  o: '#f28c28',       // orange
  g: '#3ecf8e',       // green
  b: '#4aa8ff',       // blue
  s: '#9aa5c4',       // grey
};

