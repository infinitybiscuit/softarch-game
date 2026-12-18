// One input system for keyboard, mouse and touch.
//
//   input.held('ArrowLeft')      true while a key is down
//   input.pressed('Space')       true only on the frame it went down
//   input.pointer                { x, y, down } in game pixels (mouse or finger)
//   input.tapped                 true on the frame a tap or click started
//
// Call input.endFrame() once per update so 'pressed' and 'tapped' reset.

const keys = new Set();
const fresh = new Set();
export const pointer = { x: 0, y: 0, down: false, active: false };
let tapNow = false;
let toGame = (cx, cy) => ({ x: cx, y: cy }); // set by main.js once the canvas is sized

export function setMapper(fn) { toGame = fn; }

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!keys.has(e.code)) fresh.add(e.code);
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); pointer.down = false; });

function move(e) {
  const p = toGame(e.clientX, e.clientY);
  pointer.x = p.x; pointer.y = p.y;
}
const canvas = () => document.getElementById('game');
addEventListener('pointerdown', (e) => {
  if (e.target !== canvas()) return; // let menu buttons work normally
  move(e); pointer.down = true; pointer.active = true; tapNow = true;
});
addEventListener('pointermove', (e) => { if (pointer.down || e.pointerType === 'mouse') move(e); });
addEventListener('pointerup', () => { pointer.down = false; });
addEventListener('pointercancel', () => { pointer.down = false; });

export const input = {
  held: (code) => keys.has(code),
  pressed: (code) => fresh.has(code),
  get tapped() { return tapNow; },
  pointer,
  endFrame() { fresh.clear(); tapNow = false; },
};
