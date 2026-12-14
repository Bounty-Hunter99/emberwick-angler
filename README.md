# emberwick-angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Bounty-Hunter99/emberwick-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Bounty-Hunter99/emberwick-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Emberwick Angler v5 — clean lantern-dusk cover, readable tension fight,
rival league & species journal.** v5 is a declutter pass: the lake scene is
the star again. The HUD is now just a top strip (title, day/clock, caught,
day worth, coins), one spot label, one big line-tension meter with a clear
action callout, a 3-row catch log, and a single bottom strip (quest, the
one action that matters, selected bait). No text under 13px, nothing
overlaps, and even the legendary boss stays near a third of the frame
width, leaping at the surface with splash and reflection while the angler
braces on the dock. Every deeper system from v2–v4 is still in the game —
it just lives in its own overlay instead of stacked on the water: rival
league, daily derby, rank ladder, trophy wall and day contracts on **L**;
tackle shop, bait lab and rod mastery tree on **S**; species journal,
fishdex odds and the weather-front forecast on **J**; combo payout math
itemised on the caught card.

The loop: hold to charge the cast, release in the PERFECT zone, watch the
bobber through the nibbles and hook the big dip. Then the fight — hold to
reel, release when the line tension runs red, lean against each surge
(A/D) and brace it with F or the line snaps. 24 species from Pond Perch to
the crowned legendary Old Emberwick and The Wickmother, each tied to a
phase of the day (dawn / day / dusk / night) and to the weather (clear,
mist, rain, ember wind). Bank the day's worth at dusk, spend it in the
tackle shop on rod, line and bait upgrades, fill the species journal,
clear the daily quest and chase your best day on the local leaderboard.
Progress persists in localStorage; sound is synthesized WebAudio, no
assets, no network.

- Cast power meter with a PERFECT zone; long casts reach rarer deep water
- Bite timing: nibbles lie, the big dip is the hook window
- Tension fight with surges, lean counters, brace, stamina and line snap
- 24 species, 5 rarities, 2 legendary boss fish, journal with best weights
- 6 named spots (1-6), 4-bait hotbar (Q/W/E/R), shoal rushes, hot market
- Weather front forecast + fishdex odds with exact rare+/legendary %
- Tide chart + moon phase pricing rare/epic odds, sonar ping (G) with
  depth-band match for rare odds x1.45
- Rival league (5 rivals), 9-entrant daily derby, 7-step rank ladder,
  trophy wall, 3 day contracts
- Shop: 5 tiers each of rod (range), line (tension limit), bait (rare
  odds); bait lab crafting; 5-node rod mastery tree
- Combo payout math (base × streak × market × hook × shoal × mastery ×
  rank) itemised on every landed fish
- Daily quest, catch log, day worth, coins, local best-days leaderboard
- Keyboard + mouse + touch, pause, mute, staged screenshot scenes (`?shot=`)

## Run it

```sh
node serve.ts
# open http://127.0.0.1:8080/
node tools/test.mjs      # headless logic tests (species, fight sim, shop, quests)
node tools/playtest.mjs  # headless Chrome playtest + screenshot capture
```

Controls: hold/release Space or mouse to cast, Space/click to hook and
reel, ←/→ or A/D to lean, F brace a surge, G sonar ping, 1-6 fishing
spots, Q/W/E/R bait, L derby + rival league, S shop + bait lab (4-7
restock, 8/9/0 craft), J journal + weather front, P pause, M mute, X reel
in early.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rcsp0w15&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agent entry</sub>
