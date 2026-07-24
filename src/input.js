const Input = (() => {
  const keys = new Set();
  let pausePressed = false;
  let onPauseToggle = null;

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if ((e.code === 'KeyP' || e.code === 'Escape') && !pausePressed) {
      pausePressed = true;
      if (onPauseToggle) onPauseToggle();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyP' || e.code === 'Escape') pausePressed = false;
  });

  function state() {
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const nitro = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
    return {
      throttle: up ? 1 : 0,
      brake: down,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      nitro,
    };
  }

  function setPauseHandler(fn) { onPauseToggle = fn; }

  return { state, setPauseHandler };
})();
