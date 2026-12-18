// Pixel art drawn from text. Each sprite is a list of rows; each character is
// a colour from PALETTE ('.' is transparent). Sprites are drawn once into a
// small canvas and cached, so drawing them every frame is cheap.
//
//   const heart = sprite([
//     '.pp.pp.',
//     'ppppppp',
//     '.ppppp.',
//     '..ppp..',
//     '...p...',
//   ]);
//   draw(ctx, heart, x, y);
import { PALETTE } from './config.js';

export function sprite(rows, palette = PALETTE) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = palette[ch];
    if (!col) return;
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  }));
  return c;
}

// A sprite flipped left-to-right (for characters that face the other way).
export function flip(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.translate(img.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0);
  return c;
}

// Draw a sprite centred on (x, y), snapped to whole pixels so it stays sharp.
export function draw(ctx, img, x, y) {
  ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
}

// Small pixel-style text: system font at a size that stays readable.
export function text(ctx, str, x, y, { size = 10, color = '#f6f1e7', align = 'left', shadow = '#1b2340' } = {}) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  if (shadow) { ctx.fillStyle = shadow; ctx.fillText(str, x + 1, y + 1); }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
