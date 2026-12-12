// Keyboard and pointer input. One-shot key presses are queued as flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice. Pointer
// clicks are reported in logical 1280x720 coordinates for the renderer to hit-test.
export const ACTION_CONFIRM = 1;
export const ACTION_END_TURN = 2;
export const ACTION_DECK = 4;
export const ACTION_MUTE = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const DECK_KEYS = new Set(['KeyD']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas, onPointer, toLogical) {
  let actions = 0;
  const cardKeys = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyE' || event.code === 'Enter') actions |= ACTION_END_TURN;
    else if (DECK_KEYS.has(event.code)) actions |= ACTION_DECK;
    else if (MUTE_KEYS.has(event.code)) actions |= ACTION_MUTE;
    else if (/^Digit[1-9]$/.test(event.code)) cardKeys.push(Number(event.code.slice(5)) - 1);
    else if (/^Numpad[1-9]$/.test(event.code)) cardKeys.push(Number(event.code.slice(6)) - 1);
    else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (toLogical) {
      const p = toLogical(event.clientX, event.clientY);
      onPointer(p.x, p.y);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    onPointer(x, y);
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeCardKeys() {
      const taken = cardKeys.slice();
      cardKeys.length = 0;
      return taken;
    },
  };
}
