// Keyboard and pointer input. Held keys steer the gardener; one-shot presses
// (confirm, pause, tool and action keys) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. Pointer position is reported in the 1280x720 logical
// coordinates the renderer uses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_MUTE = 16;
export const ACTION_REFILL = 32;
export const ACTION_CYCLE_SEED = 64;
export const ACTION_BUY_SEED = 128;
export const ACTION_TOOL_HOE = 256;
export const ACTION_TOOL_SEED = 512;
export const ACTION_TOOL_CAN = 1024;
export const ACTION_TOOL_HANDS = 2048;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, onPointer) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyE' && !event.repeat) actions |= ACTION_END_DAY;
    else if (event.code === 'KeyH' && !event.repeat) actions |= ACTION_SELL;
    else if (event.code === 'KeyM' && !event.repeat) actions |= ACTION_MUTE;
    else if (event.code === 'KeyR' && !event.repeat) actions |= ACTION_REFILL;
    else if ((event.code === 'KeyQ' || event.code === 'Tab') && !event.repeat) actions |= ACTION_CYCLE_SEED;
    else if (event.code === 'KeyB' && !event.repeat) actions |= ACTION_BUY_SEED;
    else if (event.code === 'Digit1' && !event.repeat) actions |= ACTION_TOOL_HOE;
    else if (event.code === 'Digit2' && !event.repeat) actions |= ACTION_TOOL_SEED;
    else if (event.code === 'Digit3' && !event.repeat) actions |= ACTION_TOOL_CAN;
    else if (event.code === 'Digit4' && !event.repeat) actions |= ACTION_TOOL_HANDS;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => { left = right = up = down = false; });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    onPointer(x, y);
  });

  return {
    /** Gardener steering: -1, 0 or 1 on each axis. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
