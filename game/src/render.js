// Lanternmere renderer: one 1280x720 canvas, everything painted in code —
// dawn sky, glass water, dock and lanterns, the angler, every fish, and
// the parchment catch-log / tackle-shop panel that always shows what the
// day is worth. No images, no fonts, no network.
import { PANEL_X, ROD_TIP, SCENE_W, UPGRADES, VIEW, WATER_Y, ZONE } from './config.js';
import { createRandom } from './random.js';
import { RARITY, SPECIES, speciesById } from './species.js';
import {
  PHASE_BITE, PHASE_CAUGHT, PHASE_CHARGE, PHASE_ENDED, PHASE_REELING,
  PHASE_WAITING, bestFish, dayWorth, formatClock, starRating,
} from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ENDED = 'ended';

const INK = '#17323b';
const PARCH = '#f4e8cf';
const GOLD = '#e9b44c';

// Fixed decoration, seeded once so every frame paints the same lake.
const deco = (() => {
  const rng = createRandom(20261213);
  const ripples = Array.from({ length: 90 }, () => ({
    x: rng.range(10, SCENE_W - 10), y: rng.range(WATER_Y + 14, 706),
    w: rng.range(14, 58), p: rng.range(0, Math.PI * 2),
  }));
  const pines = Array.from({ length: 46 }, (_, i) => ({
    x: i * 19 + rng.range(-5, 5), h: rng.range(34, 78),
  }));
  const clouds = Array.from({ length: 7 }, () => ({
    x: rng.range(30, 820), y: rng.range(36, 170), w: rng.range(90, 210),
  }));
  const reeds = Array.from({ length: 26 }, () => ({
    x: rng.range(8, 120), h: rng.range(38, 86), lean: rng.range(-7, 7),
  }));
  const lilies = Array.from({ length: 8 }, () => ({
    x: rng.range(430, 830), y: rng.range(600, 690), r: rng.range(13, 24),
  }));
  return { ripples, pines, clouds, reeds, lilies };
})();

export function buttonRects() {
  const x = PANEL_X + 18;
  const w = VIEW.width - PANEL_X - 36;
  const rects = {
    sell: { x, y: 400, w, h: 38 },
    start: { x: 196, y: 452, w: 280, h: 52 },
    restart: { x: 206, y: 478, w: 270, h: 50 },
    resume: { x: 496, y: 392, w: 220, h: 48 },
  };
  UPGRADES.forEach((u, i) => {
    rects[u.key] = { x, y: 448 + i * 54, w, h: 48 };
  });
  return rects;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Paint one fish centred at (x,y), length L px, facing right (dir=1). */
export function drawFish(ctx, species, x, y, L, dir = 1, tilt = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const h = L * (species.id === 'eel' ? 0.2 : species.id === 'bream' || species.id === 'carp' ? 0.46 : 0.36);
  // Tail
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 0);
  ctx.lineTo(-L * 0.66, -h * 0.62);
  ctx.quadraticCurveTo(-L * 0.56, 0, -L * 0.66, h * 0.62);
  ctx.closePath();
  ctx.fill();
  // Body
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.62, species.body);
  grad.addColorStop(1, species.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-L * 0.48, 0);
  ctx.quadraticCurveTo(-L * 0.1, -h * 0.58, L * 0.3, -h * 0.34);
  ctx.quadraticCurveTo(L * 0.52, -h * 0.12, L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.52, h * 0.12, L * 0.3, h * 0.34);
  ctx.quadraticCurveTo(-L * 0.1, h * 0.58, -L * 0.48, 0);
  ctx.fill();
  // Patterns, clipped to the body.
  ctx.save();
  ctx.clip();
  if (species.pattern === 'stripes') {
    ctx.fillStyle = 'rgba(23,50,59,0.4)';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(-L * 0.34 + i * L * 0.15, -h / 2, L * 0.055, h);
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = 'rgba(255,214,150,0.75)';
    const spots = [[-0.3, -0.14], [-0.12, 0.1], [0.02, -0.18], [0.16, 0.06], [-0.2, 0.2], [0.3, -0.08]];
    for (const [sx, sy] of spots) {
      ctx.beginPath(); ctx.arc(sx * L, sy * h, L * 0.045, 0, Math.PI * 2); ctx.fill();
    }
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(90,60,20,0.35)';
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 6; col += 1) {
        ctx.beginPath();
        ctx.arc(-L * 0.36 + col * L * 0.14, -h * 0.24 + row * h * 0.24, L * 0.075, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }
    }
  } else if (species.pattern === 'patches') {
    ctx.fillStyle = '#e4572e';
    const patches = [[-0.26, -0.12, 0.16], [0.08, 0.14, 0.13], [0.32, -0.14, 0.1]];
    for (const [px, py, pr] of patches) {
      ctx.beginPath(); ctx.ellipse(px * L, py * h, pr * L, pr * h * 1.5, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (species.pattern === 'ridges') {
    ctx.fillStyle = 'rgba(240,248,252,0.8)';
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.36 + i * L * 0.13, -h * 0.3);
      ctx.lineTo(-L * 0.31 + i * L * 0.13, -h * 0.52);
      ctx.lineTo(-L * 0.26 + i * L * 0.13, -h * 0.3);
      ctx.fill();
    }
  }
  ctx.restore();
  // Dorsal + pectoral fins
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.12, -h * 0.42);
  ctx.quadraticCurveTo(L * 0.08, -h * 0.78, L * 0.24, -h * 0.4);
  ctx.quadraticCurveTo(L * 0.05, -h * 0.3, -L * 0.12, -h * 0.42);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.14, h * 0.18);
  ctx.quadraticCurveTo(L * 0.02, h * 0.52, -L * 0.1, h * 0.44);
  ctx.quadraticCurveTo(L * 0.04, h * 0.2, L * 0.14, h * 0.18);
  ctx.fill();
  // Gill + eye + mouth
  ctx.strokeStyle = 'rgba(23,50,59,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(L * 0.3, 0, h * 0.34, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#10222a';
  ctx.beginPath(); ctx.arc(L * 0.4, -h * 0.12, Math.max(2.4, L * 0.035), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(L * 0.415, -h * 0.16, Math.max(1, L * 0.013), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(23,50,59,0.6)';
  ctx.beginPath(); ctx.arc(L * 0.5, h * 0.06, L * 0.045, 0.4, 2.4); ctx.stroke();
  ctx.restore();
}

function drawSkyAndWater(ctx, state, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, '#2b4a6b');
  sky.addColorStop(0.45, '#7d7fa8');
  sky.addColorStop(0.78, '#e8a37c');
  sky.addColorStop(1, '#f7c98b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCENE_W, WATER_Y);
  // Sun low over the far shore, with a halo.
  const sunX = 688;
  const sunY = WATER_Y - 64;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,214,140,0.85)');
  halo.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffe3a3';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // Clouds
  ctx.fillStyle = 'rgba(250,226,205,0.38)';
  for (const c of deco.clouds) {
    const drift = ((c.x + now * 3) % (SCENE_W + 240)) - 120;
    for (const [ox, oy, s] of [[0, 0, 0.5], [0.32, -9, 0.38], [-0.34, -5, 0.34]]) {
      ctx.beginPath();
      ctx.ellipse(drift + ox * c.w, c.y + oy, c.w * s, c.w * s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Mountain ridges
  const ridge = (base, amp, color, seedOff) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= SCENE_W; x += 36) {
      const y = base - Math.abs(Math.sin(x * 0.008 + seedOff)) * amp - Math.sin(x * 0.021 + seedOff * 2) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(SCENE_W, WATER_Y);
    ctx.closePath();
    ctx.fill();
  };
  ridge(WATER_Y - 40, 150, 'rgba(64,84,120,0.75)', 1.7);
  ridge(WATER_Y - 16, 92, 'rgba(43,74,84,0.9)', 4.2);
  // Pine shore
  ctx.fillStyle = '#1e3d3a';
  ctx.fillRect(0, WATER_Y - 14, SCENE_W, 16);
  for (const p of deco.pines) {
    ctx.beginPath();
    ctx.moveTo(p.x, WATER_Y - 12 - p.h);
    ctx.lineTo(p.x - p.h * 0.24, WATER_Y - 12);
    ctx.lineTo(p.x + p.h * 0.24, WATER_Y - 12);
    ctx.closePath();
    ctx.fill();
  }
  // Water
  const water = ctx.createLinearGradient(0, WATER_Y, 0, VIEW.height);
  water.addColorStop(0, '#3d7f8c');
  water.addColorStop(0.25, '#2c6579');
  water.addColorStop(1, '#14384e');
  ctx.fillStyle = water;
  ctx.fillRect(0, WATER_Y, SCENE_W, VIEW.height - WATER_Y);
  // Sun glitter path
  for (let i = 0; i < 42; i += 1) {
    const y = WATER_Y + 8 + i * 7.6;
    const w = 10 + i * 2.1 + Math.sin(now * 2.4 + i * 1.7) * 17;
    ctx.fillStyle = `rgba(255,205,130,${0.22 - i * 0.004})`;
    ctx.fillRect(sunX - w / 2 + Math.sin(i * 2.3 + now) * 13, y, w, 2.4);
  }
  // Ripples
  ctx.lineWidth = 2;
  for (const r of deco.ripples) {
    const a = 0.1 + 0.1 * (0.5 + 0.5 * Math.sin(now * 1.6 + r.p));
    ctx.strokeStyle = `rgba(210,240,240,${a})`;
    ctx.beginPath();
    ctx.moveTo(r.x - r.w / 2, r.y);
    ctx.quadraticCurveTo(r.x, r.y - 3, r.x + r.w / 2, r.y);
    ctx.stroke();
  }
  // Golden hotspots
  for (const h of state.hotspots) {
    for (let ring = 0; ring < 3; ring += 1) {
      const t = ((now * 0.45 + ring / 3) % 1);
      ctx.strokeStyle = `rgba(255,209,102,${0.75 * (1 - t)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, 12 + t * h.r, (12 + t * h.r) * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    ctx.beginPath(); ctx.arc(h.x, h.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Lily pads
  for (const l of deco.lilies) {
    ctx.fillStyle = '#2e6b4f';
    ctx.beginPath();
    ctx.ellipse(l.x, l.y, l.r, l.r * 0.36, 0, 0.4, Math.PI * 2 - 0.4);
    ctx.lineTo(l.x, l.y);
    ctx.fill();
    ctx.fillStyle = '#f2a7bb';
    ctx.beginPath(); ctx.arc(l.x + l.r * 0.4, l.y - 3, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Ambient fish shadows
  for (const s of state.shadows) {
    const dir = s.vx >= 0 ? 1 : -1;
    drawFish(ctx, SPECIES[1], s.x, s.y, 74 * s.size, dir, Math.sin(s.wobble) * 0.06, 0.25);
  }
  // Reeds at the left bank
  ctx.strokeStyle = '#27543f';
  ctx.lineWidth = 3.4;
  for (const r of deco.reeds) {
    ctx.beginPath();
    ctx.moveTo(r.x, 712);
    ctx.quadraticCurveTo(r.x + r.lean * 0.4, 712 - r.h * 0.6, r.x + r.lean, 712 - r.h);
    ctx.stroke();
  }
}

function drawDockAndAngler(ctx, state, now) {
  // Dock planks
  ctx.fillStyle = '#6d4c33';
  ctx.fillRect(28, 486, 300, 16);
  ctx.fillStyle = '#7d5a3c';
  for (let x = 32; x < 324; x += 34) ctx.fillRect(x, 486, 30, 7);
  ctx.fillStyle = '#54382a';
  for (const x of [52, 168, 292]) ctx.fillRect(x, 500, 14, 96);
  ctx.strokeStyle = 'rgba(190,230,230,0.35)';
  ctx.lineWidth = 2;
  for (const x of [59, 175, 299]) {
    ctx.beginPath(); ctx.ellipse(x, 600, 30 + Math.sin(now * 2 + x) * 5, 7, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Lantern posts
  for (const [x, y] of [[66, 486], [306, 486]]) {
    ctx.fillStyle = '#4a3428';
    ctx.fillRect(x - 3, y - 108, 7, 108);
    const glow = ctx.createRadialGradient(x, y - 122, 4, x, y - 122, 58);
    glow.addColorStop(0, 'rgba(255,196,96,0.75)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 60, y - 182, 120, 120);
    ctx.fillStyle = '#2c2c34';
    rr(ctx, x - 11, y - 140, 22, 30, 5); ctx.fill();
    ctx.fillStyle = '#ffd166';
    rr(ctx, x - 7, y - 135, 14, 20, 4); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(x, y - 125, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  // Sign
  ctx.fillStyle = '#54382a';
  ctx.fillRect(96, 420, 6, 66);
  ctx.fillStyle = '#7d5a3c';
  rr(ctx, 56, 392, 124, 34, 6); ctx.fill();
  ctx.strokeStyle = '#54382a'; ctx.lineWidth = 2; rr(ctx, 56, 392, 124, 34, 6); ctx.stroke();
  text(ctx, 'LANTERNMERE', 118, 410, 13.5, '#ffe9bd', 'center', '800', 'Georgia, serif');
  // Bucket with a caught tail, and a crate
  ctx.fillStyle = '#8a5a34';
  rr(ctx, 248, 452, 46, 36, 4); ctx.fill();
  ctx.strokeStyle = '#65401f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(248, 464); ctx.lineTo(294, 464); ctx.moveTo(248, 476); ctx.lineTo(294, 476); ctx.stroke();
  if (state.catches.length > 0) {
    const last = speciesById(state.catches[state.catches.length - 1].id);
    drawFish(ctx, last, 271, 446, 58, 1, -0.9);
  }
  ctx.fillStyle = '#5d707c';
  ctx.beginPath();
  ctx.moveTo(118, 486); ctx.lineTo(126, 448); ctx.lineTo(162, 448); ctx.lineTo(170, 486);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#42555f';
  ctx.fillRect(124, 456, 40, 6);

  // The angler: boots, coat, scarf, hat — leaning into the fight.
  const lean = state.phase === PHASE_REELING ? -0.1 - state.fish.tension / 900
    : state.phase === PHASE_CHARGE ? -state.charge / 700 : 0;
  ctx.save();
  ctx.translate(196, 486);
  ctx.rotate(lean);
  ctx.fillStyle = '#2e2a33';
  ctx.fillRect(-17, -34, 13, 34); ctx.fillRect(5, -34, 13, 34);
  ctx.fillRect(-20, -6, 18, 7); ctx.fillRect(3, -6, 18, 7);
  const coat = ctx.createLinearGradient(0, -118, 0, -30);
  coat.addColorStop(0, '#b34a38');
  coat.addColorStop(1, '#8c3527');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-21, -30); ctx.quadraticCurveTo(-24, -86, -13, -112);
  ctx.lineTo(15, -112); ctx.quadraticCurveTo(25, -84, 22, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e9b44c';
  ctx.fillRect(-22, -46, 44, 7);
  // Head, hat, scarf
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(2, -128, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#31556b';
  ctx.beginPath(); ctx.ellipse(2, -140, 27, 7, -0.08, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -13, -160, 30, 22, 8); ctx.fill();
  ctx.fillStyle = '#e9b44c';
  ctx.fillRect(-13, -144, 30, 5);
  ctx.fillStyle = '#17323b';
  ctx.beginPath(); ctx.arc(11, -128, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86a48'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(10, -119, 5, 0.2, 1.7); ctx.stroke();
  ctx.fillStyle = '#e9c46a';
  rr(ctx, -14, -114, 34, 12, 6); ctx.fill();
  ctx.fillRect(-16, -106, 10, 26);
  // Arms to the rod handle
  ctx.strokeStyle = '#9c3d2c';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(12, -98); ctx.quadraticCurveTo(38, -88, 58, -104); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -84); ctx.quadraticCurveTo(30, -74, 44, -92); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(58, -104, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(44, -92, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod, bent by charge or tension.
  const bend = state.phase === PHASE_REELING ? state.fish.tension * 0.55
    : state.phase === PHASE_CHARGE ? state.charge * 0.4 : 8;
  const handle = { x: 254, y: 382 };
  const tip = { x: ROD_TIP.x, y: ROD_TIP.y + bend * 0.35 };
  ctx.strokeStyle = '#4a3428';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(238, 398); ctx.lineTo(handle.x, handle.y); ctx.stroke();
  ctx.strokeStyle = '#7d5a3c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(handle.x, handle.y);
  ctx.quadraticCurveTo(322, 322 + bend * 0.5, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath(); ctx.arc(262, 392, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d707c';
  ctx.beginPath(); ctx.arc(262, 392, 3.4, 0, Math.PI * 2); ctx.fill();
  return tip;
}

function drawLineAndFish(ctx, state, now, tip) {
  const b = state.bobber;
  const f = state.fish;
  let end = null;
  if (state.phase === PHASE_CAUGHT && f) {
    // The catch hangs from the line beside the dock, dripping.
    end = { x: 392, y: 402 + Math.sin(now * 3) * 4 };
  } else if (f && (state.phase === PHASE_REELING || state.phase === PHASE_ENDED)) {
    end = { x: f.x, y: f.y };
  } else if (b.active) {
    const bob = state.phase === PHASE_WAITING ? Math.sin(now * 3.2) * 3
      : state.phase === PHASE_BITE ? 9 : 0;
    end = { x: b.x, y: b.y + bob };
  }
  if (end) {
    const sag = state.phase === PHASE_REELING ? Math.max(2, 26 - f.tension * 0.24) : 30;
    ctx.strokeStyle = 'rgba(245,250,250,0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + sag, end.x, end.y);
    ctx.stroke();
  }
  // Bobber
  if (b.active && state.phase !== PHASE_REELING && state.phase !== PHASE_CAUGHT) {
    const bob = state.phase === PHASE_WAITING ? Math.sin(now * 3.2) * 3
      : state.phase === PHASE_BITE ? 9 : 0;
    const bx = b.x;
    const by = b.y + bob;
    if (state.phase === PHASE_WAITING || state.phase === PHASE_BITE) {
      ctx.strokeStyle = 'rgba(220,245,245,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i += 1) {
        const t = (now * 0.7 + i * 0.5) % 1;
        ctx.beginPath();
        ctx.ellipse(bx, b.y + 4, 8 + t * 30, (8 + t * 30) * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(bx, by, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f7f3e8';
    ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(bx - 1.4, by - 17, 2.8, 10);
    if (state.phase === PHASE_BITE) {
      const t = state.biteWindow / 0.95;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(bx, by - 34, 21, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2); ctx.stroke();
      text(ctx, '!', bx, by - 33, 30, '#ffd166', 'center', '900');
      text(ctx, 'PRESS!', bx, by - 70, 19, '#ffffff', 'center', '900');
    }
  }
  // The hooked fish, thrashing at the surface.
  if (f && (state.phase === PHASE_REELING || state.phase === PHASE_ENDED)) {
    const thrash = Math.sin(now * 9) * 0.16;
    const lift = f.surge === 2 ? Math.abs(Math.sin(now * 6)) * 20 : 6;
    const L = 92 + f.weight * 15;
    ctx.strokeStyle = 'rgba(225,248,248,0.8)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i += 1) {
      const t = (now * 1.5 + i / 3) % 1;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 12, 16 + t * 52, (16 + t * 52) * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + now * 3;
      const d = 30 + ((now * 90 + i * 17) % 34);
      ctx.fillStyle = 'rgba(235,250,250,0.9)';
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * d, f.y - 8 - Math.abs(Math.sin(a)) * d * 0.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    drawFish(ctx, f.species, f.x, f.y - lift, L, -1, thrash - 0.12);
    if (f.surge === 1) text(ctx, '…it winds up…', f.x, f.y - 74, 17, '#ffe9bd', 'center', '800');
    if (f.surge === 2) text(ctx, 'IT RUNS!', f.x, f.y - 74, 21, '#ff8fa3', 'center', '900');
  }
  if (state.phase === PHASE_CAUGHT && f) {
    const L = 118 + f.weight * 16;
    drawFish(ctx, f.species, 392, 452 + Math.sin(now * 3) * 4, L, -1, -1.05 + Math.sin(now * 7) * 0.08);
    for (let i = 0; i < 6; i += 1) {
      const dy = ((now * 130 + i * 23) % 70);
      ctx.fillStyle = 'rgba(220,245,250,0.85)';
      ctx.beginPath(); ctx.arc(378 + i * 6, 486 + dy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawAimAndCharge(ctx, state, now) {
  if (state.phase !== 'aim' && state.phase !== PHASE_CHARGE) return;
  const { x, y } = state.aim;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.ellipse(x, y, 34, 13, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y);
  ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9);
  ctx.stroke();
  if (state.phase === PHASE_CHARGE) {
    const f = 0.38 + 0.78 * (state.charge / 100);
    const lx = ROD_TIP.x + (x - ROD_TIP.x) * f;
    const ly = ROD_TIP.y + (y - ROD_TIP.y) * f;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 20, 8, 0, 0, Math.PI * 2); ctx.stroke();
    // Power bar over the dock
    const bx = 128;
    const by = 250;
    ctx.fillStyle = 'rgba(16,34,42,0.78)';
    rr(ctx, bx - 8, by - 30, 216, 58, 10); ctx.fill();
    text(ctx, 'CAST POWER', bx + 100, by - 14, 14, '#ffe9bd', 'center', '800');
    ctx.fillStyle = '#274b57';
    rr(ctx, bx, by, 200, 16, 8); ctx.fill();
    const grad = ctx.createLinearGradient(bx, 0, bx + 200, 0);
    grad.addColorStop(0, '#7ec8f7'); grad.addColorStop(0.7, '#ffd166'); grad.addColorStop(1, '#e4572e');
    ctx.fillStyle = grad;
    rr(ctx, bx, by, Math.max(10, state.charge * 2), 16, 8); ctx.fill();
    text(ctx, `${Math.round(state.charge)}%`, bx + 100, by + 8, 13, '#ffffff', 'center', '900');
  } else {
    text(ctx, 'hold to charge', x, y - 30 + Math.sin(now * 2.4) * 2, 15, '#ffffff', 'center', '700');
  }
}

function drawTensionUI(ctx, state) {
  if (state.phase !== PHASE_REELING && !(state.phase === PHASE_ENDED && state.fish)) return;
  const f = state.fish;
  const x = 150;
  const y = 604;
  const w = 560;
  ctx.fillStyle = 'rgba(13,32,41,0.86)';
  rr(ctx, x, y, w, 102, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(233,180,76,0.65)'; ctx.lineWidth = 2; rr(ctx, x, y, w, 102, 14); ctx.stroke();
  text(ctx, `${f.species.name} · ${f.weight.toFixed(2)} kg`,
    x + 18, y + 20, 17, RARITY[f.species.tier].color, 'left', '800');
  text(ctx, f.surge === 2 ? 'EASE OFF — IT RUNS!' : 'HOLD to reel · stay in the green',
    x + w - 18, y + 20, 14, f.surge === 2 ? '#ff8fa3' : '#cfe8e2', 'right', '700');
  // Tension bar with slack / sweet / snap zones
  const bx = x + 18;
  const bw = w - 36;
  const by = y + 36;
  ctx.fillStyle = '#3d7f8c'; rr(ctx, bx, by, bw * ZONE.lo / 100, 20, 6); ctx.fill();
  ctx.fillStyle = '#58b368'; ctx.fillRect(bx + bw * ZONE.lo / 100, by, bw * (ZONE.hi - ZONE.lo) / 100, 20);
  ctx.fillStyle = '#d64550'; rr(ctx, bx + bw * ZONE.hi / 100, by, bw * (100 - ZONE.hi) / 100, 20, 6); ctx.fill();
  text(ctx, 'SLACK', bx + bw * ZONE.lo / 200, by + 10, 11, '#ffffff', 'center', '800');
  text(ctx, 'SWEET ZONE', bx + bw * (ZONE.lo + ZONE.hi) / 200, by + 10, 11, '#ffffff', 'center', '800');
  text(ctx, 'SNAP!', bx + bw * (ZONE.hi + 100) / 200, by + 10, 11, '#ffffff', 'center', '800');
  const nx = bx + bw * Math.min(100, f.tension) / 100;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, by - 5); ctx.lineTo(nx - 7, by - 15); ctx.lineTo(nx + 7, by - 15);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2, by - 4, 4, 28);
  // Distance to dock + fish stamina
  const progress = 1 - Math.max(0, f.distance) / f.startDistance;
  text(ctx, 'TO DOCK', bx, y + 72, 12, '#9fd8c9', 'left', '800');
  ctx.fillStyle = '#274b57'; rr(ctx, bx + 74, y + 65, 190, 13, 6); ctx.fill();
  ctx.fillStyle = '#ffd166'; rr(ctx, bx + 74, y + 65, Math.max(8, 190 * progress), 13, 6); ctx.fill();
  text(ctx, 'FISH STAMINA', bx + 282, y + 72, 12, '#9fd8c9', 'left', '800');
  ctx.fillStyle = '#274b57'; rr(ctx, bx + 392, y + 65, 132, 13, 6); ctx.fill();
  ctx.fillStyle = '#7ec8f7';
  rr(ctx, bx + 392, y + 65, Math.max(6, 132 * Math.max(0, f.stamina) / f.maxStamina), 13, 6); ctx.fill();
}

function drawPrompt(ctx, state) {
  if (state.phase === PHASE_REELING || state.phase === PHASE_ENDED) return;
  ctx.font = '600 16px system-ui, sans-serif';
  const w = Math.min(760, ctx.measureText(state.message).width + 44);
  ctx.fillStyle = 'rgba(13,32,41,0.82)';
  rr(ctx, 36, 656, w, 40, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(233,180,76,0.5)'; ctx.lineWidth = 1.6; rr(ctx, 36, 656, w, 40, 20); ctx.stroke();
  text(ctx, state.message, 58, 677, 16, '#f4e8cf', 'left', '600');
}

function drawCatchBanner(ctx, state, now) {
  if (state.phase !== PHASE_CAUGHT || !state.lastCatch) return;
  const c = state.lastCatch;
  const species = speciesById(c.id);
  const x = 330;
  const y = 56;
  const w = 492;
  ctx.fillStyle = 'rgba(16,38,48,0.92)';
  rr(ctx, x, y, w, 168, 16); ctx.fill();
  ctx.strokeStyle = RARITY[c.tier].color; ctx.lineWidth = 3; rr(ctx, x, y, w, 168, 16); ctx.stroke();
  text(ctx, c.perfect ? '★ PERFECT CATCH! ★' : 'CAUGHT!', x + w / 2, y + 28, 26, '#ffd166', 'center', '900', 'Georgia, serif');
  drawFish(ctx, species, x + 128, y + 102, 168, 1, Math.sin(now * 4) * 0.05);
  text(ctx, c.name, x + 238, y + 72, 27, '#ffffff', 'left', '800', 'Georgia, serif');
  text(ctx, `${RARITY[c.tier].name} · ${c.weight.toFixed(2)} kg`, x + 238, y + 104, 17, RARITY[c.tier].color, 'left', '700');
  text(ctx, `+${c.value} coins${c.streak > 1 ? ` · streak ×${c.streak}` : ''} · in the log`,
    x + 238, y + 134, 15.5, '#ffe9bd', 'left', '700');
  text(ctx, `“${species.blurb}”`, x + w / 2, y + 152, 14, '#9fd8c9', 'center', '600', 'Georgia, serif');
}

function drawPanel(ctx, state, opts) {
  const x = PANEL_X;
  const grad = ctx.createLinearGradient(x, 0, VIEW.width, 0);
  grad.addColorStop(0, '#17323b');
  grad.addColorStop(1, '#10262f');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, VIEW.width - x, VIEW.height);
  ctx.fillStyle = GOLD;
  ctx.fillRect(x, 0, 4, VIEW.height);
  const px = x + 18;
  const pw = VIEW.width - x - 36;
  text(ctx, 'LANTERNMERE', px, 30, 25, '#ffe9bd', 'left', '900', 'Georgia, serif');
  text(ctx, 'catch log & tackle shop', px + pw, 30, 14, '#9fd8c9', 'right', '600', 'Georgia, serif');
  text(ctx, opts.muted ? 'muted (M)' : 'sound on (M)', px + pw, 54, 12, '#7fa393', 'right', '600');
  text(ctx, `best score ${opts.best || 0}`, px, 54, 12, '#7fa393', 'left', '600');

  // Counters: the day, timed and counted.
  const cells = [
    ['DAY LEFT', formatClock(state.timeLeft)],
    ['CASTS', String(state.casts)],
    ['CAUGHT', String(state.catches.length)],
    ['COINS', `${state.coins}c`],
    ['SCORE', String(state.score)],
    ['STREAK', state.streak > 0 ? `×${state.streak}` : '—'],
  ];
  cells.forEach(([label, value], i) => {
    const cx = px + (i % 3) * (pw / 3);
    const cy = 70 + Math.floor(i / 3) * 52;
    ctx.fillStyle = 'rgba(244,232,207,0.08)';
    rr(ctx, cx + 2, cy, pw / 3 - 4, 46, 9); ctx.fill();
    text(ctx, label, cx + pw / 6, cy + 13, 11, '#9fd8c9', 'center', '800');
    text(ctx, value, cx + pw / 6, cy + 33, 21, i === 0 && state.timeLeft < 30 ? '#ff8fa3' : '#ffffff', 'center', '900');
  });

  // What the day is worth, always in view.
  ctx.fillStyle = '#e9b44c';
  rr(ctx, px, 182, pw, 40, 10); ctx.fill();
  text(ctx, `CREEL ${state.creelValue}c`, px + 14, 203, 17, INK, 'left', '900');
  text(ctx, `DAY WORTH ${dayWorth(state)}c`, px + pw - 14, 203, 17, INK, 'right', '900');

  // Catch log: last six, newest first, each counted with weight + worth.
  text(ctx, 'CATCH LOG', px, 242, 15, '#ffe9bd', 'left', '900');
  text(ctx, `${state.catches.length} fish · ${state.catches.reduce((a, c) => a + c.weight, 0).toFixed(1)} kg total`,
    px + pw, 242, 13, '#9fd8c9', 'right', '600');
  const rows = state.catches.slice(-6).reverse();
  for (let i = 0; i < 6; i += 1) {
    const ry = 254 + i * 22;
    ctx.fillStyle = i % 2 ? 'rgba(244,232,207,0.05)' : 'rgba(244,232,207,0.1)';
    rr(ctx, px, ry, pw, 20, 6); ctx.fill();
    const c = rows[i];
    if (c) {
      drawFish(ctx, speciesById(c.id), px + 26, ry + 10, 38, 1, 0);
      text(ctx, c.name, px + 54, ry + 11, 14.5, '#ffffff', 'left', '700');
      text(ctx, `${c.weight.toFixed(2)} kg`, px + pw - 78, ry + 11, 13.5, '#cfe8e2', 'right', '600');
      text(ctx, `${c.value}c`, px + pw - 10, ry + 11, 14.5, RARITY[c.tier].color, 'right', '900');
    } else {
      const missing = SPECIES.filter((s) => !state.catches.some((k) => k.id === s.id));
      const hint = missing[i - rows.length];
      text(ctx, hint ? `still to find: ${hint.name} (${RARITY[hint.tier].name})` : '—',
        px + 14, ry + 11, 13, '#6f8a94', 'left', '600');
    }
  }

  // Shop: sell the creel, then four upgrade rows.
  const rects = buttonRects();
  text(ctx, 'TACKLE SHOP', px, 391, 15, '#ffe9bd', 'left', '900');
  text(ctx, 'keys E / 1–4', px + pw, 391, 13, '#9fd8c9', 'right', '600');
  const sell = rects.sell;
  ctx.fillStyle = state.creelValue > 0 ? '#58b368' : '#33525c';
  rr(ctx, sell.x, sell.y, sell.w, sell.h, 10); ctx.fill();
  if (opts.hoverId === 'sell') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; rr(ctx, sell.x, sell.y, sell.w, sell.h, 10); ctx.stroke(); }
  text(ctx, state.creelValue > 0 ? `SELL CREEL  +${state.creelValue} coins  (E)` : 'SELL CREEL — creel is empty',
    sell.x + sell.w / 2, sell.y + sell.h / 2 + 1, 16, '#ffffff', 'center', '900');
  UPGRADES.forEach((u, i) => {
    const r = rects[u.key];
    const level = state.upgrades[u.key];
    const cost = level < 3 ? u.costs[level] : null;
    const afford = cost != null && state.coins >= cost;
    ctx.fillStyle = afford ? 'rgba(233,180,76,0.2)' : 'rgba(244,232,207,0.07)';
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    if (opts.hoverId === u.key) { ctx.strokeStyle = '#ffe9bd'; ctx.lineWidth = 2.2; rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke(); }
    text(ctx, `${i + 1}`, r.x + 16, r.y + 24, 15, '#9fd8c9', 'center', '900');
    text(ctx, u.name, r.x + 34, r.y + 16, 16, '#ffffff', 'left', '800');
    text(ctx, u.blurb, r.x + 34, r.y + 35, 12.5, '#9fd8c9', 'left', '600');
    for (let p = 0; p < 3; p += 1) {
      ctx.fillStyle = p < level ? GOLD : '#33525c';
      ctx.beginPath(); ctx.arc(r.x + r.w - 118 + p * 20, r.y + 24, 7, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, cost == null ? 'MAX' : `${cost}c`, r.x + r.w - 14, r.y + 24, 17,
      cost == null ? GOLD : afford ? '#ffd166' : '#7fa393', 'right', '900');
  });
  text(ctx, 'Mouse aim · hold Space/click: charge & reel · press on the bite',
    px + pw / 2, 682, 12.5, '#7fa393', 'center', '600');
  text(ctx, 'P pause · R new day · M mute', px + pw / 2, 702, 12.5, '#7fa393', 'center', '600');
}

function drawTitle(ctx, state, opts) {
  ctx.fillStyle = 'rgba(10,26,34,0.42)';
  ctx.fillRect(0, 0, SCENE_W, VIEW.height);
  const x = 44;
  const y = 44;
  const w = 548;
  const h = 482;
  ctx.fillStyle = 'rgba(16,38,48,0.94)';
  rr(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 20); ctx.stroke();
  text(ctx, 'LANTERNMERE', x + w / 2, y + 52, 52, '#ffe9bd', 'center', '900', 'Georgia, serif');
  text(ctx, '— dawn on the glass lake —', x + w / 2, y + 92, 19, '#9fd8c9', 'center', '600', 'Georgia, serif');
  const lines = [
    ['1  AIM', 'Mouse (or WASD) moves the ring. Golden ripples hide rarer fish.'],
    ['2  CAST', 'Hold Space / click to charge power, release to throw the bobber.'],
    ['3  HOOK', 'Wait for the plunge and the ! — press in the window. Early scares it.'],
    ['4  REEL', 'Hold to reel, keep tension in the GREEN. Ease off when it runs,'],
    ['', 'or the line snaps. Tire it out and bring it to the dock.'],
    ['5  SELL', 'Every catch is logged with weight & worth. Sell it (E),'],
    ['', 'buy rod / line / bait / lure (1–4), beat the dusk clock.'],
  ];
  lines.forEach(([head, body], i) => {
    const ly = y + 132 + i * 30;
    if (head) text(ctx, head, x + 40, ly, 16, '#ffd166', 'left', '900');
    text(ctx, body, x + 112, ly, 15, '#f4e8cf', 'left', '600');
  });
  // Species strip: what lives in the lake.
  SPECIES.forEach((s, i) => {
    const sx = x + 52 + i * 52;
    drawFish(ctx, s, sx, y + 362, 46, 1, 0);
  });
  text(ctx, '10 species · common to the legendary Dawn Koi',
    x + w / 2, y + 388, 13.5, '#9fd8c9', 'center', '600');
  const r = buttonRects().start;
  ctx.fillStyle = '#e4572e';
  rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
  if (opts.hoverId === 'start') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke(); }
  text(ctx, '▶  START THE DAY', r.x + r.w / 2, r.y + r.h / 2 + 1, 21, '#ffffff', 'center', '900');
  text(ctx, `best score ${opts.best || 0} · one dawn, four minutes, make it count`,
    x + w / 2, y + h - 18, 13, '#7fa393', 'center', '600');
}

function drawSummary(ctx, state, opts) {
  ctx.fillStyle = 'rgba(10,26,34,0.45)';
  ctx.fillRect(0, 0, SCENE_W, VIEW.height);
  const x = 62;
  const y = 58;
  const w = 522;
  const h = 500;
  ctx.fillStyle = 'rgba(16,38,48,0.95)';
  rr(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 20); ctx.stroke();
  text(ctx, 'DUSK ON LANTERNMERE', x + w / 2, y + 46, 34, '#ffe9bd', 'center', '900', 'Georgia, serif');
  const stars = starRating(state);
  for (let i = 0; i < 3; i += 1) {
    text(ctx, '★', x + w / 2 - 52 + i * 52, y + 96, 44, i < stars ? '#ffd166' : '#33525c', 'center', '900');
  }
  const best = bestFish(state);
  const rows = [
    ['Fish caught', `${state.catches.length} of ${state.casts} casts`],
    ['Total weight', `${state.catches.reduce((a, c) => a + c.weight, 0).toFixed(2)} kg`],
    ['Best fish', best ? `${best.name} · ${best.weight.toFixed(2)} kg · ${best.value}c` : 'none'],
    ['Best streak', `×${Math.max(1, state.bestStreak)}`],
    ['Escaped / snapped', `${state.escaped} / ${state.snapped}`],
    ['Sold at the shop', `${state.earned} coins`],
    ['Still in the creel', `${state.creelValue} coins`],
    ['THE DAY WAS WORTH', `${dayWorth(state)} coins`],
    ['Score', `${state.score}${opts.best && state.score >= opts.best ? '  ★ new best!' : ''}`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 140 + i * 32;
    const strong = label === 'THE DAY WAS WORTH';
    if (strong) { ctx.fillStyle = 'rgba(233,180,76,0.22)'; rr(ctx, x + 34, ry - 15, w - 68, 30, 8); ctx.fill(); }
    text(ctx, label, x + 48, ry, strong ? 18 : 16, strong ? '#ffd166' : '#9fd8c9', 'left', strong ? '900' : '700');
    text(ctx, value, x + w - 48, ry, strong ? 19 : 16, '#ffffff', 'right', '800');
  });
  const r = buttonRects().restart;
  ctx.fillStyle = '#e4572e';
  rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
  if (opts.hoverId === 'restart') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke(); }
  text(ctx, '↻  FISH ANOTHER DAWN', r.x + r.w / 2, r.y + r.h / 2 + 1, 19, '#ffffff', 'center', '900');
}

function drawPaused(ctx, opts) {
  ctx.fillStyle = 'rgba(10,26,34,0.55)';
  ctx.fillRect(0, 0, SCENE_W, VIEW.height);
  text(ctx, 'PAUSED', SCENE_W / 2, 320, 44, '#ffe9bd', 'center', '900', 'Georgia, serif');
  text(ctx, 'the lake waits for no one — well, just this once', SCENE_W / 2, 360, 16, '#cfe8e2', 'center', '600');
  const r = buttonRects().resume;
  ctx.fillStyle = '#2c6579';
  rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
  if (opts.hoverId === 'resume') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke(); }
  text(ctx, 'RESUME (P)', r.x + r.w / 2, r.y + r.h / 2 + 1, 18, '#ffffff', 'center', '900');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offX = 0;
  let offY = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offX = (canvas.width - VIEW.width * scale) / 2;
    offY = (canvas.height - VIEW.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();
  return {
    toStage(event) {
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / rect.width;
      return {
        x: ((event.clientX - rect.left) * dpr - offX) / scale,
        y: ((event.clientY - rect.top) * dpr - offY) / scale,
      };
    },
    draw(state, opts = {}) {
      const now = opts.now ?? state.time;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b1e28';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offX, offY);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW.width, VIEW.height);
      ctx.clip();
      drawSkyAndWater(ctx, state, now);
      const tip = drawDockAndAngler(ctx, state, now);
      drawLineAndFish(ctx, state, now, tip);
      if (opts.screen === SCREEN_PLAY) {
        drawAimAndCharge(ctx, state, now);
        drawCatchBanner(ctx, state, now);
        drawPrompt(ctx, state);
      }
      drawTensionUI(ctx, state);
      drawPanel(ctx, state, opts);
      if (opts.screen === SCREEN_TITLE) drawTitle(ctx, state, opts);
      if (opts.screen === SCREEN_PAUSED) drawPaused(ctx, opts);
      if (opts.screen === SCREEN_ENDED || state.phase === PHASE_ENDED) drawSummary(ctx, state, opts);
      ctx.restore();
    },
  };
}
