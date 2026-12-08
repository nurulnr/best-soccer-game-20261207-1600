// Sunset Street Cup — keyboard and mouse. WASD or the arrows move, Space
// shoots at the goal, a click shoots at the pointer, P pauses, R restarts,
// Enter or a click starts from the title. The game reads the input once a
// frame and the loop clears the one-shot actions, so a key held down never
// fires twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SHOOT = 8;

export function createInput(canvas, toField) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let pointer = { x: 0, y: 0 };

  function fieldPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return toField(clientX - rect.left, clientY - rect.top, rect.width, rect.height);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      if (event.code === 'Space') actions |= ACTION_SHOOT;
      event.preventDefault();
    } else if (event.code === 'KeyP') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    pointer = fieldPoint(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = fieldPoint(event.clientX, event.clientY);
    click = pointer;
    actions |= ACTION_CONFIRM | ACTION_SHOOT;
    event.preventDefault();
  });

  function direction() {
    let mx = 0;
    let my = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) my -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
    return { mx, my };
  }

  /** One-shot actions since the last call, then cleared. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The last click's field point, if a click fired since the last call. */
  function takeClick() {
    const taken = click;
    click = null;
    return taken;
  }

  function pointerAt() {
    return pointer;
  }

  return { direction, takeActions, takeClick, pointerAt };
}
