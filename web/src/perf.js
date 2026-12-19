// An on-screen speed readout. Add ?debug=perf to the address to see it, so a
// phone screenshot carries the numbers: renderer, frames per second, pixel
// density, draw calls and triangles.
const ON = new URLSearchParams(location.search).get('debug') === 'perf';
let el = null, t = 0, n = 0, worst = 0;

export function tick(dt, stats) {
  if (!ON) return;
  if (!el) {
    el = document.createElement('div');
    el.id = 'perf';
    Object.assign(el.style, {
      position: 'fixed', left: '50%', top: 'calc(env(safe-area-inset-top) + 128px)', transform: 'translateX(-50%)',
      font: '600 11px/1.35 ui-monospace, Menlo, monospace', color: '#cfe8ff', background: 'rgba(5,10,16,0.75)',
      padding: '4px 8px', borderRadius: '6px', zIndex: 50, pointerEvents: 'none', whiteSpace: 'pre', textAlign: 'center',
    });
    document.body.append(el);
  }
  t += dt; n++; worst = Math.max(worst, dt);
  if (t < 0.5) return;
  const s = stats();
  const fps = n / t;
  el.textContent = `${s.kind}\n${fps.toFixed(0)} fps · worst ${(worst * 1000).toFixed(0)} ms · ${s.pr.toFixed(2)}x\n${s.calls} draws · ${(s.tris / 1000).toFixed(0)}k tris${s.reflections ? '' : ' · no reflections'}`;
  t = 0; n = 0; worst = 0;
}
