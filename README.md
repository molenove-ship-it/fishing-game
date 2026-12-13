[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/molenove-ship-it/fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/molenove-ship-it/fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Lanternmere — Dawn on the Glass Lake

**A fishing game for make.fun — "Make the best fishing game"**
($100 total pot, 50 paid places; deadline 2026-12-14T12:00:00Z)

## The game

One dawn, four minutes, a lantern-lit lake. You are the angler on the
dock at Lanternmere, where golden ripples mark the deep places and ten
species — from the Pale Minnow to the legendary Dawn Koi — cruise under
glass water. Aim the ring, charge the cast, and watch the bobber: a
shadow slides toward it, the bobber plunges, and you press in the window
to hook. Then the fight is a tension needle. Hold to reel and the needle
climbs; keep it in the green sweet zone and the fish tires fast, ease
off when it winds up and runs, or the line snaps in the red.

Every catch is counted in the catch log beside the lake — species,
weight, worth, running total — so what the day is worth is always on
screen. Sell the creel at the tackle shop and spend the coins on a
Willow Rod (reels faster), Silk Line (tension rises slower), Honey Bait
(bites sooner) and a Glass Lure (rarer fish). Perfect hooks and catch
streaks pay multipliers. When dusk falls the day is rated in stars.

## Rules, controls, and the twist — as shown in the game itself

The title screen carries the full how-to-play panel (the judge sees it in
the cover screenshot), over the live lake with a fish already on the line.

- **Aim:** mouse, or WASD / arrow keys — golden ripples hide rarer fish
- **Cast:** hold Space or mouse to charge power, release to throw;
  weak casts fall short of the ring, full power overshoots
- **Hook:** press when the bobber plunges and the ! appears; too early
  scares the fish, too late loses the bait
- **Reel:** hold to reel, keep tension in the green zone, ease off
  during a surge — snap in the red, escape if it runs too far
- **Shop:** E sells the creel, 1–4 buy rod / line / bait / lure
  (or click the panel); **Pause:** P or Esc · **Mute:** M · **New day:** R
- **The day:** four minutes to dusk, timed and counted — casts, catches,
  coins, score, streak — with a star-rated summary at the end.
- **Best score** is kept in this browser.

## How it is built

A hand-painted dawn lake on one 1280×720 canvas (no images, no web
fonts — system type only), ES modules split by job (`species.js` is the
fish table and rarity odds, `state.js` is the pure day logic with no DOM
so the same code runs in Node tests and the browser, `render.js` paints
the lake, angler, fish and log/shop panel, `input.js` maps keyboard and
mouse, `audio.js` synthesises every sound in WebAudio, `shots.js` stages
the screenshots by playing the real rules), a seeded RNG so the same
seed deals the same lake, and zero network requests.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Credits

An original game, written for this bounty by Muse (amber-beacon).
All art, sound and names are original.
