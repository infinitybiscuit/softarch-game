// Keyboard, mouse and touch in one place.
//   held(code)     true while a key is down
//   pressed(code)  true only on the frame the key went down
//   look           mouse / finger drag since last frame, for the camera
//   stick          the touch joystick (-1..1 on x and y)

const down = new Set();
const fresh = new Set();
export const look = { dx: 0, dy: 0 };
export const stick = { x: 0, y: 0 };
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (!e.repeat) fresh.add(e.code);
  down.add(e.code);
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => down.clear());

export const held = (code) => down.has(code);
export const pressed = (code) => fresh.has(code);
export function press(code) { fresh.add(code); }       // for touch buttons and tests
export function endFrame() { fresh.clear(); look.dx = 0; look.dy = 0; }

// Mouse: drag with any button to look around.
let dragging = false;
let lastX = 0, lastY = 0;
export function attachLook(el) {
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;      // touches are handled below
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerType === 'touch') return;
    look.dx += e.clientX - lastX; look.dy += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  const stop = () => { dragging = false; };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { look.zoom = (look.zoom || 0) + Math.sign(e.deltaY); }, { passive: true });

  // Touch: any finger on the game view (not the joystick or buttons) drags the camera.
  const touches = new Map();
  el.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) touches.set(t.identifier, { x: t.clientX, y: t.clientY });
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      const p = touches.get(t.identifier);
      if (!p) continue;
      look.dx += (t.clientX - p.x) * 1.4; look.dy += (t.clientY - p.y) * 1.4;
      p.x = t.clientX; p.y = t.clientY;
    }
  }, { passive: true });
  const end = (e) => { for (const t of e.changedTouches) touches.delete(t.identifier); };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
}

// The on-screen joystick and buttons for phones and tablets.
export function setupTouch() {
  document.body.classList.add('touch');
  document.getElementById('touch').classList.remove('hidden');
  const base = document.getElementById('stick');
  const knob = document.getElementById('knob');
  let id = null;
  const move = (t) => {
    const r = base.getBoundingClientRect();
    let x = (t.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (t.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    stick.x = x; stick.y = y;
    knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
  };
  base.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; move(t); }, { passive: false });
  base.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) move(t); }, { passive: false });
  const release = (e) => {
    for (const t of e.changedTouches) if (t.identifier === id) { id = null; stick.x = 0; stick.y = 0; knob.style.transform = ''; }
  };
  base.addEventListener('touchend', release);
  base.addEventListener('touchcancel', release);

  for (const b of document.querySelectorAll('#tbtns button')) {
    const code = b.dataset.key;
    b.addEventListener('touchstart', (e) => { e.preventDefault(); fresh.add(code); down.add(code); }, { passive: false });
    const up = (e) => { e.preventDefault(); down.delete(code); };
    b.addEventListener('touchend', up, { passive: false });
    b.addEventListener('touchcancel', up, { passive: false });
  }
}

// Which way the player wants to walk, as x (right) and y (forward), each -1..1.
export function moveAxes() {
  let x = stick.x, y = -stick.y;
  if (held('KeyA') || held('ArrowLeft')) x -= 1;
  if (held('KeyD') || held('ArrowRight')) x += 1;
  if (held('KeyW') || held('ArrowUp')) y += 1;
  if (held('KeyS') || held('ArrowDown')) y -= 1;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}
