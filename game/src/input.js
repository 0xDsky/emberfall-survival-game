// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (attack,
// gather, eat, craft, pause, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse position is kept in screen
// pixels so the player can aim an attack at the cursor.

export const ACTION_ATTACK = 1;
export const ACTION_GATHER = 2;
export const ACTION_EAT = 4;
export const ACTION_CRAFT_MENU = 8;
export const ACTION_PAUSE = 16;
export const ACTION_MUTE = 32;
export const ACTION_CRAFT_1 = 64;
export const ACTION_CRAFT_2 = 128;
export const ACTION_CRAFT_3 = 256;
export const ACTION_CRAFT_4 = 512;
export const ACTION_CRAFT_5 = 1024;
/** Start or restart: Space, Enter or a click, on the title and game-over screens. */
export const ACTION_CONFIRM = 2048;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const ATTACK_KEYS = new Set(['Space']);
const CONFIRM_KEYS = new Set(['Enter']);
const GATHER_KEYS = new Set(['KeyE']);
const EAT_KEYS = new Set(['KeyF']);
const CRAFT_MENU_KEYS = new Set(['KeyC', 'KeyQ']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);
const CRAFT_KEYS = new Map([
  ['Digit1', ACTION_CRAFT_1],
  ['Digit2', ACTION_CRAFT_2],
  ['Digit3', ACTION_CRAFT_3],
  ['Digit4', ACTION_CRAFT_4],
  ['Digit5', ACTION_CRAFT_5],
  ['Numpad1', ACTION_CRAFT_1],
  ['Numpad2', ACTION_CRAFT_2],
  ['Numpad3', ACTION_CRAFT_3],
  ['Numpad4', ACTION_CRAFT_4],
  ['Numpad5', ACTION_CRAFT_5],
]);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let actions = 0;
  const mouse = { x: 0, y: 0, inside: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (ATTACK_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ATTACK | ACTION_CONFIRM;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (GATHER_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_GATHER;
    } else if (EAT_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (CRAFT_MENU_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CRAFT_MENU;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (CRAFT_KEYS.has(event.code)) {
      if (!event.repeat) actions |= CRAFT_KEYS.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    sprint = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
    actions |= ACTION_ATTACK | ACTION_CONFIRM;
  });

  return {
    /** Normalised steering direction {x, y}; (0, 0) when no key is held. */
    direction() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprinting() {
      return sprint;
    },
    /** The mouse position in screen pixels (CSS pixels, not device pixels). */
    mouse() {
      return mouse;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
