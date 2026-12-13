// Screenshot scenes behind ?shot=title|reel|catch|summary. Each one is
// staged by an autopilot playing the real rules — aiming at golden
// ripples, charging casts, pressing on the bite, feathering the tension
// through surges, selling and upgrading — so every frame is a moment a
// real day passes through, and the same seed stages the same frame.
import { STEP } from './config.js';
import { SCREEN_ENDED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import {
  PHASE_AIM, PHASE_BITE, PHASE_CAUGHT, PHASE_CHARGE, PHASE_REELING,
  PHASE_WAITING, buyUpgrade, createDay, sellCreel, stepDay,
} from './state.js';

/** One autopilot decision for the current phase. */
function pilotInput(state) {
  const input = { hold: false, pressed: false };
  if (state.phase === PHASE_AIM) {
    // Aim at the richest-looking golden ripple.
    const h = state.hotspots.reduce((a, b) => (b.r > a.r ? b : a));
    input.aimX = h.x;
    input.aimY = h.y;
    input.pressed = true;
    input.hold = true;
  } else if (state.phase === PHASE_CHARGE) {
    // Release near 80% power so the bobber lands on the ring.
    input.hold = state.charge < 79;
  } else if (state.phase === PHASE_BITE) {
    input.pressed = state.biteWindow < 0.82; // a beat after the plunge: perfect
    input.hold = input.pressed;
  } else if (state.phase === PHASE_REELING) {
    const f = state.fish;
    // Feather the reel: pull in the green, ease off before the red and
    // the moment a surge begins.
    input.hold = f.surge !== 2 && f.tension < 70;
  }
  return input;
}

function playUntil(state, done, maxSteps = 60 * 600) {
  for (let i = 0; i < maxSteps && !done(state); i += 1) {
    stepDay(state, STEP, pilotInput(state));
  }
  return state;
}

/** Play until n fish are counted in the log, then stop mid-whatever. */
function catchFish(state, n) {
  return playUntil(state, (s) => s.catches.length >= n && s.phase !== PHASE_CAUGHT);
}

export function stageShot(name, seed) {
  const state = createDay(seed);
  if (name === 'title') {
    // Two fish already counted, a third on the line behind the how-to.
    catchFish(state, 2);
    playUntil(state, (s) => s.phase === PHASE_REELING && s.fish.distance < s.fish.startDistance * 0.93);
    return { state, screen: SCREEN_TITLE, now: state.time };
  }
  if (name === 'reel') {
    catchFish(state, 2);
    playUntil(state, (s) => s.phase === PHASE_REELING
      && s.fish.distance < s.fish.startDistance * 0.62
      && s.fish.tension > 44 && s.fish.tension < 74);
    return { state, screen: SCREEN_PLAY, now: state.time };
  }
  if (name === 'catch') {
    // Sell once, upgrade the rod, then land the next fish for the banner.
    catchFish(state, 2);
    sellCreel(state);
    buyUpgrade(state, 'rod') || buyUpgrade(state, 'bait');
    playUntil(state, (s) => s.phase === PHASE_CAUGHT && s.catches.length >= 3);
    // Let the banner settle a few frames.
    for (let i = 0; i < 12; i += 1) stepDay(state, STEP, {});
    return { state, screen: SCREEN_PLAY, now: state.time };
  }
  if (name === 'summary') {
    catchFish(state, 6);
    sellCreel(state);
    buyUpgrade(state, 'lure') || buyUpgrade(state, 'rod') || buyUpgrade(state, 'line');
    buyUpgrade(state, 'bait');
    // One last fish on the line as dusk falls, so the summary still
    // shows water, line and fish beside the day's worth.
    playUntil(state, (s) => s.phase === PHASE_REELING
      && s.fish.distance < s.fish.startDistance * 0.93);
    state.timeLeft = STEP / 2;
    stepDay(state, STEP, {});
    return { state, screen: SCREEN_ENDED, now: state.time };
  }
  // Unknown scene: a fresh dawn.
  playUntil(state, (s) => s.phase === PHASE_WAITING);
  return { state, screen: SCREEN_PLAY, now: state.time };
}
