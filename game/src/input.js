// Keyboard and touch input. A balloon needs two big honest controls —
// burn and vent — plus a drop button, so the touch layout is three
// thumb-sized zones along the bottom of the screen.

export function makeInput(canvas, onAction) {
  const input = {
    burner: false, vent: false, drop: false, sandbag: false,
    dropHeld: false, sandbagHeld: false, touches: new Map(),
  };
  const keys = new Set();

  function refresh() {
    input.burner = keys.has(' ') || keys.has('w') || keys.has('arrowup') || touchHas('burner');
    input.vent = keys.has('s') || keys.has('arrowdown') || touchHas('vent');
    input.drop = keys.has('e') || keys.has('enter') || touchHas('drop');
    input.sandbag = keys.has('x') || keys.has('shift');
  }
  function touchHas(zone) {
    for (const z of input.touches.values()) if (z === zone) return true;
    return false;
  }

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!e.repeat) onAction(k);
    keys.add(k);
    refresh();
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    refresh();
  });
  addEventListener('blur', () => { keys.clear(); input.touches.clear(); refresh(); });

  function zoneOf(e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    if (y < 0.62) return 'tap';
    return x < 0.36 ? 'vent' : x > 0.64 ? 'burner' : 'drop';
  }
  canvas.addEventListener('pointerdown', (e) => {
    const zone = zoneOf(e);
    input.touches.set(e.pointerId, zone);
    if (zone === 'tap') onAction('tap');
    refresh();
  });
  const release = (e) => { input.touches.delete(e.pointerId); refresh(); };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return input;
}
