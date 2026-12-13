// Boot and the one loop: input is read every frame, the day advances in
// fixed 1/60s steps, events become sound and announcements, and the
// renderer paints. Screens: title (full how-to over the live lake), play,
// paused, and the dusk summary of what the day was worth.
//
// ?seed=N fixes the lake. ?shot=title|reel|catch|summary (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_ENDED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, buttonRects, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_BITE, EVENT_BUY, EVENT_CAST, EVENT_CATCH, EVENT_DAY_END, EVENT_ESCAPE,
  EVENT_HOOK, EVENT_SCARE, EVENT_SELL, EVENT_SNAP, EVENT_SPLASH, PHASE_ENDED,
  PHASE_REELING, buyUpgrade, createDay, sellCreel, stepDay,
} from './state.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, (e) => renderer.toStage(e));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}
let best = readBest();

if (shot) {
  const scene = stageShot(shot, seed);
  let painted = 0;
  const paint = () => {
    renderer.draw(scene.state, {
      screen: scene.screen, now: scene.now, hoverId: null, muted: false, best: 0,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let state = createDay(seed);
  let screen = SCREEN_TITLE;
  let hoverId = null;
  let accumulator = 0;
  let last = performance.now();
  let reelTickAt = 0;
  window.__game = () => ({ screen, phase: state.phase, catches: state.catches.length, casts: state.casts });

  canvas.addEventListener('pointermove', (e) => {
    const p = renderer.toStage(e);
    hoverId = null;
    for (const [id, r] of Object.entries(buttonRects())) {
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) hoverId = id;
    }
    canvas.style.cursor = hoverId ? 'pointer' : 'crosshair';
  });
  canvas.addEventListener('pointerdown', () => audio.unlock());

  function announce(message) {
    status.textContent = message;
  }
  function newDay() {
    state = createDay(Math.floor(Math.random() * 4294967296));
    screen = SCREEN_PLAY;
    input.clearEdges();
    announce('A new dawn on Lanternmere. Aim at a golden ripple and cast.');
  }
  function handleEvents() {
    for (const e of state.events) {
      if (e.type === EVENT_CAST) audio.cast();
      else if (e.type === EVENT_SPLASH) audio.splash();
      else if (e.type === EVENT_BITE) { audio.bite(); announce('It bites! Press now to hook!'); }
      else if (e.type === EVENT_HOOK) { audio.hook(e.perfect); announce(`Hooked a ${e.name}! Hold to reel, keep tension in the green.`); }
      else if (e.type === EVENT_CATCH) {
        audio.catchFish(e.entry.tier);
        announce(state.message);
      } else if (e.type === EVENT_SNAP) { audio.snap(); announce(state.message); }
      else if (e.type === EVENT_ESCAPE || e.type === EVENT_SCARE) { audio.escape(); announce(state.message); }
      else if (e.type === EVENT_SELL) { audio.sell(); announce(state.message); }
      else if (e.type === EVENT_BUY) { audio.buy(); announce(state.message); }
      else if (e.type === EVENT_DAY_END) {
        audio.dayEnd();
        screen = SCREEN_ENDED;
        if (state.score > best) { best = state.score; saveBest(best); }
        announce(`Dusk. ${state.catches.length} fish caught, the day was worth ${e.worth} coins, ${e.stars} stars.`);
      }
    }
  }
  function handleClick(p) {
    if (!p) return false;
    const rects = buttonRects();
    const hit = (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    if (screen === SCREEN_TITLE && hit(rects.start)) { screen = SCREEN_PLAY; input.clearEdges(); return true; }
    if (screen === SCREEN_ENDED && hit(rects.restart)) { newDay(); return true; }
    if (screen === SCREEN_PAUSED && hit(rects.resume)) { screen = SCREEN_PLAY; input.clearEdges(); return true; }
    if (screen === SCREEN_PLAY) {
      if (hit(rects.sell)) { sellCreel(state); handleEvents(); input.clearEdges(); return true; }
      for (const key of ['rod', 'line', 'bait', 'lure']) {
        if (hit(rects[key])) { buyUpgrade(state, key); handleEvents(); input.clearEdges(); return true; }
      }
      // Clicks on the panel never cast.
      if (p.x >= 872) { input.clearEdges(); return true; }
    }
    return false;
  }

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (nowMs - last) / 1000);
    last = nowMs;
    for (const action of input.takeActions()) {
      if (action === ACTION_MUTE) announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.');
      else if (action === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
        else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      } else if (action === ACTION_RESTART && screen !== SCREEN_TITLE) newDay();
      else if (action === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE) { screen = SCREEN_PLAY; input.clearEdges(); }
        else if (screen === SCREEN_ENDED) newDay();
      }
    }
    handleClick(input.takeClick());
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        stepDay(state, STEP, input.frame(state.aim));
        handleEvents();
        if (state.phase === PHASE_ENDED) break;
      }
      if (state.phase === PHASE_REELING && nowMs - reelTickAt > 130) {
        reelTickAt = nowMs;
        audio.reelTick();
      }
    } else {
      input.clearEdges();
    }
    renderer.draw(state, {
      screen, now: state.time, hoverId, muted: audio.muted, best,
    });
  }
  requestAnimationFrame(frame);
}
