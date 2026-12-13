// Keyboard and mouse, mapped to the day's verbs. Hold Space or the mouse
// button to charge a cast and to reel; press it to hook. Arrows / WASD
// move the aim ring, E sells the creel, 1-4 buy tackle.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

export function createInput(canvas, toStage) {
  const keys = new Set();
  const queue = [];
  let mouseAim = null;
  let mouseHold = false;
  let pressEdge = false;
  let sellEdge = false;
  let buyEdge = null;
  let clickPoint = null;

  const BUY_KEYS = { Digit1: 'rod', Digit2: 'line', Digit3: 'bait', Digit4: 'lure' };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') { pressEdge = true; e.preventDefault(); }
    if (e.code === 'Enter') queue.push(ACTION_CONFIRM);
    if (e.code === 'KeyP' || e.code === 'Escape') queue.push(ACTION_PAUSE);
    if (e.code === 'KeyM') queue.push(ACTION_MUTE);
    if (e.code === 'KeyR') queue.push(ACTION_RESTART);
    if (e.code === 'KeyE') sellEdge = true;
    if (BUY_KEYS[e.code]) buyEdge = BUY_KEYS[e.code];
    if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); mouseHold = false; });

  canvas.addEventListener('pointermove', (e) => { mouseAim = toStage(e); });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toStage(e);
    mouseAim = p;
    clickPoint = p;
    mouseHold = true;
    pressEdge = true;
  });
  window.addEventListener('pointerup', () => { mouseHold = false; });

  return {
    /** One frame of input for stepDay; edges are consumed. */
    frame(aim) {
      const speed = 5.2;
      let { x, y } = aim;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= speed;
      if (keys.has('ArrowRight') || keys.has('KeyD')) x += speed;
      if (keys.has('ArrowUp') || keys.has('KeyW')) y -= speed;
      if (keys.has('ArrowDown') || keys.has('KeyS')) y += speed;
      const moved = x !== aim.x || y !== aim.y;
      const out = {
        aimX: moved ? x : (mouseAim ? mouseAim.x : null),
        aimY: moved ? y : (mouseAim ? mouseAim.y : null),
        hold: mouseHold || keys.has('Space'),
        pressed: pressEdge,
        sell: sellEdge,
        buy: buyEdge,
      };
      pressEdge = false;
      sellEdge = false;
      buyEdge = null;
      return out;
    },
    takeActions() { return queue.splice(0); },
    takeClick() { const c = clickPoint; clickPoint = null; return c; },
    clearEdges() { pressEdge = false; sellEdge = false; buyEdge = null; clickPoint = null; },
  };
}
