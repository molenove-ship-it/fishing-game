// Lanternmere — Dawn on the Glass Lake: shared constants for the stage,
// the day, and the tackle shop. One fixed 1280x720 stage: the lake fills
// the left 872px, the catch log and shop live in the right-hand panel, so
// water, line, fish and the day's worth are always on screen together.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const SCENE_W = 872;
export const PANEL_X = 872;
export const WATER_Y = 392;
export const DAY_SECONDS = 240;
export const BEST_KEY = 'lanternmere-best-score';

// The angler stands on the dock; the rod tip is where every cast begins.
export const ANGLER = { x: 196, y: 468 };
export const ROD_TIP = { x: 348, y: 292 };

// Where a cast may land: open water, clear of the dock and the panel.
export const AIM_BOX = { x0: 392, x1: 842, y0: 428, y1: 664 };

// Tackle shop: three levels each. Rod reels faster, Line forgives tension,
// Bait brings bites sooner, Lure tempts rarer fish.
export const UPGRADES = [
  { key: 'rod', name: 'Willow Rod', blurb: 'reels in faster', costs: [40, 90, 170] },
  { key: 'line', name: 'Silk Line', blurb: 'tension rises slower', costs: [35, 80, 150] },
  { key: 'bait', name: 'Honey Bait', blurb: 'bites come sooner', costs: [30, 70, 130] },
  { key: 'lure', name: 'Glass Lure', blurb: 'rarer fish bite', costs: [50, 110, 200] },
];
export const MAX_LEVEL = 3;
export const START_COINS = 25;

// The tension sweet zone: keep the needle here and the fish tires fast.
export const ZONE = { lo: 34, hi: 76 };
