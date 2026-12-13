// Lanternmere day logic: pure state, no DOM. The same code runs in Node
// tests, the browser loop and the screenshot autopilot.
//
// A day: aim at the water, hold to charge the cast, release to throw.
// The bobber lands, a shadow slides toward it, the bite comes — press in
// the window to hook. Then the fight: hold to reel, but tension climbs;
// keep the needle in the green zone to tire the fish, ease off during a
// surge, and bring it to the dock before the line snaps or it runs.
// Every catch is counted in the log with weight and worth; sell the
// creel at the shop and spend coins on rod, line, bait and lure.
import { AIM_BOX, DAY_SECONDS, MAX_LEVEL, ROD_TIP, START_COINS, UPGRADES, ZONE } from './config.js';
import { createRandom } from './random.js';
import { RARITY, rollFish } from './species.js';

export const PHASE_AIM = 'aim';
export const PHASE_CHARGE = 'charge';
export const PHASE_FLYING = 'flying';
export const PHASE_WAITING = 'waiting';
export const PHASE_BITE = 'bite';
export const PHASE_REELING = 'reeling';
export const PHASE_CAUGHT = 'caught';
export const PHASE_ENDED = 'ended';

export const EVENT_CAST = 'cast';
export const EVENT_SPLASH = 'splash';
export const EVENT_BITE = 'bite';
export const EVENT_HOOK = 'hook';
export const EVENT_CATCH = 'catch';
export const EVENT_SNAP = 'snap';
export const EVENT_ESCAPE = 'escape';
export const EVENT_SCARE = 'scare';
export const EVENT_SELL = 'sell';
export const EVENT_BUY = 'buy';
export const EVENT_DAY_END = 'day-end';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createDay(seed) {
  const rng = createRandom(seed);
  // Golden ripple hotspots: land near one and rarer fish take the bait.
  const hotspots = [];
  for (let i = 0; i < 3; i += 1) {
    hotspots.push({
      x: rng.range(470, 800), y: rng.range(452, 620),
      r: rng.range(46, 66), phase: rng.range(0, Math.PI * 2),
    });
  }
  // Ambient fish shadows cruising under the surface.
  const shadows = [];
  for (let i = 0; i < 9; i += 1) {
    shadows.push({
      x: rng.range(360, 850), y: rng.range(440, 665),
      vx: rng.range(9, 26) * (rng.chance(0.5) ? 1 : -1),
      size: rng.range(0.55, 1.25), wobble: rng.range(0, Math.PI * 2),
    });
  }
  return {
    seed, rng, phase: PHASE_AIM, time: 0, timeLeft: DAY_SECONDS,
    aim: { x: 640, y: 540 }, charge: 0, chargeDir: 1, prevHold: false,
    bobber: { x: ROD_TIP.x, y: ROD_TIP.y, active: false },
    castFrom: { ...ROD_TIP }, castTo: { x: 640, y: 540 }, castT: 0, castDur: 0.8,
    onHotspot: false, waitTimer: 0, biteWindow: 0, approaching: null,
    fish: null, lastCatch: null, bannerTimer: 0,
    casts: 0, catches: [], creelValue: 0, coins: START_COINS, earned: 0,
    score: 0, streak: 0, bestStreak: 0, escaped: 0, snapped: 0,
    upgrades: { rod: 0, line: 0, bait: 0, lure: 0 },
    hotspots, shadows, message: 'Aim at a golden ripple, hold to charge, release to cast.',
    events: [],
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function dayWorth(state) {
  return state.earned + state.creelValue;
}

export function starRating(state) {
  const worth = dayWorth(state);
  if (worth >= 900 || state.score >= 14000) return 3;
  if (worth >= 450 || state.score >= 7000) return 2;
  if (worth >= 150 || state.catches.length >= 3) return 1;
  return 0;
}

export function bestFish(state) {
  let best = null;
  for (const c of state.catches) if (!best || c.value > best.value) best = c;
  return best;
}

function emit(state, type, data = {}) {
  state.events.push({ type, ...data });
}

function nearestHotspot(state, x, y) {
  let best = null;
  for (const h of state.hotspots) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (!best || d < best.d) best = { h, d };
  }
  return best;
}

function startCast(state) {
  const power = state.charge / 100;
  // Weak casts fall short of the aim ring; a full-power cast overshoots.
  const f = 0.38 + 0.78 * power;
  const x = clamp(ROD_TIP.x + (state.aim.x - ROD_TIP.x) * f, AIM_BOX.x0 - 30, AIM_BOX.x1);
  const y = clamp(ROD_TIP.y + (state.aim.y - ROD_TIP.y) * f, AIM_BOX.y0, AIM_BOX.y1);
  state.castFrom = { ...ROD_TIP };
  state.castTo = { x, y };
  state.castT = 0;
  state.castDur = 0.55 + Math.hypot(x - ROD_TIP.x, y - ROD_TIP.y) / 900;
  state.bobber.active = true;
  state.casts += 1;
  state.phase = PHASE_FLYING;
  state.message = power > 0.92 ? 'A mighty cast!' : 'The bobber sails out…';
  emit(state, EVENT_CAST, { power });
}

function landBobber(state) {
  state.bobber.x = state.castTo.x;
  state.bobber.y = state.castTo.y;
  const near = nearestHotspot(state, state.bobber.x, state.bobber.y);
  state.onHotspot = near.d <= near.h.r;
  const baitBonus = 1 + state.upgrades.bait * 0.3;
  state.waitTimer = state.rng.range(2.2, 5.6) / baitBonus / (state.onHotspot ? 1.35 : 1);
  // The nearest shadow turns toward the bobber.
  let best = null;
  for (const s of state.shadows) {
    const d = Math.hypot(s.x - state.bobber.x, s.y - state.bobber.y);
    if (!best || d < best.d) best = { s, d };
  }
  state.approaching = best.s;
  state.phase = PHASE_WAITING;
  state.message = state.onHotspot
    ? 'Right on a golden ripple — something stirs…'
    : 'The bobber settles. Watch it…';
  emit(state, EVENT_SPLASH, { onHotspot: state.onHotspot });
}

function hookFish(state, perfect) {
  const rolled = rollFish(state.rng, state.upgrades.lure, state.onHotspot);
  const dist = clamp(Math.hypot(state.bobber.x - ROD_TIP.x, state.bobber.y - ROD_TIP.y) / 6.2, 52, 96);
  const stamina = rolled.species.strength * (46 + rolled.weight * 9);
  state.fish = {
    ...rolled, distance: dist, startDistance: dist, tension: 42,
    stamina, maxStamina: stamina, surge: 0, surgeTimer: state.rng.range(1.6, 3.2),
    zoneTime: 0, perfect, x: state.bobber.x, y: state.bobber.y,
  };
  state.phase = PHASE_REELING;
  state.message = perfect
    ? 'Perfect hook! Hold to reel — keep tension in the green!'
    : 'Hooked! Hold to reel — keep tension in the green!';
  emit(state, EVENT_HOOK, { perfect, name: rolled.species.name });
}

function loseFish(state, kind) {
  if (kind === 'snap') {
    state.snapped += 1;
    state.message = 'The line snapped! Ease off when tension runs red.';
    emit(state, EVENT_SNAP);
  } else {
    state.escaped += 1;
    state.message = 'It shook free and vanished into the glass.';
    emit(state, EVENT_ESCAPE);
  }
  state.streak = 0;
  state.fish = null;
  state.bobber.active = false;
  state.phase = PHASE_AIM;
}

function landCatch(state) {
  const f = state.fish;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  const streakMult = 1 + 0.1 * Math.min(state.streak - 1, 5);
  const perfectMult = f.perfect ? 1.25 : 1;
  const value = Math.round(f.value * streakMult * perfectMult);
  const entry = {
    id: f.species.id, name: f.species.name, tier: f.species.tier,
    weight: f.weight, value, perfect: f.perfect, streak: state.streak,
  };
  state.catches.push(entry);
  state.creelValue += value;
  state.score += value * 10 + RARITY[f.species.tier].bonus + (f.perfect ? 50 : 0);
  state.lastCatch = entry;
  state.bannerTimer = 3.0;
  state.phase = PHASE_CAUGHT;
  state.message = `${RARITY[f.species.tier].name}! ${f.species.name}, ${f.weight.toFixed(2)} kg — worth ${value} coins.`;
  emit(state, EVENT_CATCH, { entry });
}

export function sellCreel(state) {
  if (state.creelValue <= 0) return 0;
  const amount = state.creelValue;
  state.coins += amount;
  state.earned += amount;
  state.creelValue = 0;
  state.message = `Sold the creel for ${amount} coins. The day is worth ${dayWorth(state)}.`;
  emit(state, EVENT_SELL, { amount });
  return amount;
}

export function buyUpgrade(state, key) {
  const spec = UPGRADES.find((u) => u.key === key);
  if (!spec) return false;
  const level = state.upgrades[key];
  if (level >= MAX_LEVEL) return false;
  const cost = spec.costs[level];
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.upgrades[key] = level + 1;
  state.message = `${spec.name} level ${level + 1} — ${spec.blurb}.`;
  emit(state, EVENT_BUY, { key, level: level + 1, cost });
  return true;
}

function stepShadows(state, dt) {
  for (const s of state.shadows) {
    s.wobble += dt * 2.2;
    if (s === state.approaching && (state.phase === PHASE_WAITING || state.phase === PHASE_BITE)) {
      const dx = state.bobber.x - s.x;
      const dy = (state.bobber.y + 16) - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const speed = state.phase === PHASE_BITE ? 6 : 34;
      if (d > 26) { s.x += (dx / d) * speed * dt; s.y += (dy / d) * speed * dt; }
      s.vx = dx >= 0 ? Math.abs(s.vx) : -Math.abs(s.vx);
    } else {
      s.x += s.vx * dt;
      s.y += Math.sin(s.wobble) * 4 * dt;
      if (s.x < 350) { s.x = 350; s.vx = Math.abs(s.vx); }
      if (s.x > 856) { s.x = 856; s.vx = -Math.abs(s.vx); }
      s.y = clamp(s.y, 432, 678);
    }
  }
  for (const h of state.hotspots) h.phase += dt * 1.4;
}

/**
 * Advance one fixed step. input: {aimX, aimY, hold, pressed, sell, buy}
 * hold = cast/reel button currently down; pressed = its rising edge.
 */
export function stepDay(state, dt, input = {}) {
  state.events.length = 0;
  if (state.phase === PHASE_ENDED) return state;
  state.time += dt;
  state.timeLeft -= dt;
  stepShadows(state, dt);
  if (input.sell) sellCreel(state);
  if (input.buy) buyUpgrade(state, input.buy);

  const hold = !!input.hold;
  const pressed = !!input.pressed;

  switch (state.phase) {
    case PHASE_AIM: {
      if (input.aimX != null) {
        state.aim.x = clamp(input.aimX, AIM_BOX.x0, AIM_BOX.x1);
        state.aim.y = clamp(input.aimY != null ? input.aimY : state.aim.y, AIM_BOX.y0, AIM_BOX.y1);
      }
      if (pressed || (hold && !state.prevHold)) {
        state.phase = PHASE_CHARGE;
        state.charge = 0;
        state.chargeDir = 1;
        state.message = 'Charging… release to cast at the ring.';
      }
      break;
    }
    case PHASE_CHARGE: {
      state.charge += state.chargeDir * 92 * dt;
      if (state.charge >= 100) { state.charge = 100; state.chargeDir = -1; }
      if (state.charge <= 0) { state.charge = 0; state.chargeDir = 1; }
      if (!hold) startCast(state);
      break;
    }
    case PHASE_FLYING: {
      state.castT += dt / state.castDur;
      const t = Math.min(1, state.castT);
      state.bobber.x = state.castFrom.x + (state.castTo.x - state.castFrom.x) * t;
      state.bobber.y = state.castFrom.y + (state.castTo.y - state.castFrom.y) * t
        - Math.sin(t * Math.PI) * 120;
      if (t >= 1) landBobber(state);
      break;
    }
    case PHASE_WAITING: {
      state.waitTimer -= dt;
      if (pressed) {
        state.streak = 0;
        state.bobber.active = false;
        state.approaching = null;
        state.phase = PHASE_AIM;
        state.message = 'Too soon — you scared it off. Wait for the plunge!';
        emit(state, EVENT_SCARE);
      } else if (state.waitTimer <= 0) {
        state.phase = PHASE_BITE;
        state.biteWindow = 0.95;
        state.message = 'It bites! Press NOW to hook!';
        emit(state, EVENT_BITE);
      }
      break;
    }
    case PHASE_BITE: {
      state.biteWindow -= dt;
      if (pressed) {
        hookFish(state, state.biteWindow > 0.55);
      } else if (state.biteWindow <= 0) {
        state.streak = 0;
        state.escaped += 1;
        state.bobber.active = false;
        state.approaching = null;
        state.phase = PHASE_AIM;
        state.message = 'It stole the bait and slipped away.';
        emit(state, EVENT_ESCAPE);
      }
      break;
    }
    case PHASE_REELING: {
      const f = state.fish;
      // Surge cycle: calm, a telegraphed wind-up, then the run.
      f.surgeTimer -= dt;
      if (f.surgeTimer <= 0) {
        if (f.surge === 0) { f.surge = 1; f.surgeTimer = 0.55; }
        else if (f.surge === 1) { f.surge = 2; f.surgeTimer = state.rng.range(0.8, 1.4); }
        else { f.surge = 0; f.surgeTimer = state.rng.range(1.8, 3.4) * (1.6 - f.stamina / f.maxStamina); }
      }
      const tired = 1 - f.stamina / f.maxStamina;
      const inZone = f.tension >= ZONE.lo && f.tension <= ZONE.hi;
      if (inZone) f.zoneTime += dt;
      if (hold) {
        const climb = (17 + f.species.strength * 9) * (f.surge === 2 ? 1.85 : 1)
          * (1 - tired * 0.45) / (1 + state.upgrades.line * 0.22);
        f.tension += climb * dt;
        const reel = (7.5 + state.upgrades.rod * 2.4) * (inZone ? 1.3 : 0.75)
          * (f.surge === 2 ? 0.35 : 1);
        f.distance -= reel * dt;
        f.stamina -= (inZone ? 11 : 5) * dt;
      } else {
        f.tension -= 36 * dt;
        f.distance += (f.surge === 2 ? 8.5 : 2.0) * (1 - tired * 0.6) * dt;
        f.stamina = Math.min(f.maxStamina, f.stamina + 2.2 * dt);
      }
      f.tension = clamp(f.tension, 0, 104);
      // The fish rides the line between bobber spot and the dock.
      const frac = clamp(f.distance / f.startDistance, 0, 1);
      f.x = ROD_TIP.x + 92 + (state.bobber.x - ROD_TIP.x - 92) * frac;
      f.y = 486 + (state.bobber.y + 14 - 486) * frac;
      if (f.tension >= 100) loseFish(state, 'snap');
      else if (f.distance >= 118) loseFish(state, 'escape');
      else if (f.distance <= 0 || f.stamina <= 0) landCatch(state);
      break;
    }
    case PHASE_CAUGHT: {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0 || pressed) {
        state.fish = null;
        state.bobber.active = false;
        state.approaching = null;
        state.phase = PHASE_AIM;
        state.message = 'Cast again — or sell the creel and upgrade your tackle.';
      }
      break;
    }
    default:
      break;
  }

  state.prevHold = hold;
  if (state.timeLeft <= 0 && state.phase !== PHASE_ENDED) {
    state.timeLeft = 0;
    state.phase = PHASE_ENDED;
    state.message = 'Dusk settles on Lanternmere. The day is done.';
    emit(state, EVENT_DAY_END, { worth: dayWorth(state), stars: starRating(state) });
  }
  return state;
}
