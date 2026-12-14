# emberwick-angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Bounty-Hunter99/emberwick-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Bounty-Hunter99/emberwick-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Emberwick Angler v3 — Weather Front at the lantern lake.** A weather front rolls through every day in 8 segments, and the WEATHER FRONT strip forecasts the next 3 with the exact rare+ and legendary odds each one gives at your spot and bait — the same bite pool the roll uses, no hidden numbers. The FISHDEX ODDS panel prices every rarity at your spot, the TROPHY WALL grades your personal bests S/A/B/C against each species' max, and the COMBO panel itemises the payout math (base × streak × market × hook × shoal) before you land the fish. Plus v2's 6 named spots, 5-rival league, 3 day contracts, 4-bait hotbar (Q/W/E/R), shoal rushes, hot market species, and 3-phase boss fights you brace with F — now with a giant detailed boss (layered scales, translucent ray fins, ember glow spots, teeth), a bigger braced angler with a fluttering scarf, caustic water, background fish silhouettes and lantern reflections. Hold to charge the cast, release in
the PERFECT zone, watch the bobber through the nibbles and hook the big dip.
Then the fight: hold to reel, release when the line tension runs red, and lean
against each surge or the line snaps. 24 species from Pond Perch to the
crowned legendary Old Emberwick and The Wickmother, each tied to a phase of
the day (dawn / day / dusk / night) and to the weather (clear, mist, rain,
ember wind). Bank the day's worth at dusk, spend it in the tackle shop on rod,
line and bait upgrades, fill the species journal, clear the daily quest and
chase your best day on the local leaderboard. Progress persists in
localStorage; sound is synthesized WebAudio, no assets, no network.

- Cast power meter with a PERFECT zone; long casts reach rarer deep water
- Bite timing: nibbles lie, the big dip is the hook window
- Tension fight with surges, lean counters, stamina and line snap
- 24 species, 5 rarities, 2 legendary boss fish, journal with best weights
- Weather front: 8 segments a day, forecast strip with exact rare+/legendary odds per segment
- Fishdex odds panel, trophy wall of graded personal bests, open combo payout math
- Day cycle with clock, 4 phases and 4 weathers that change who bites
- Shop: 5 tiers each of rod (range), line (tension limit), bait (rare odds)
- Daily quest, catch log, day worth, coins, local best-days leaderboard
- Keyboard + mouse + touch, pause, mute, staged screenshot scenes (`?shot=`)

## Run it

```sh
node serve.ts
# open http://127.0.0.1:8080/
node tools/test.mjs      # headless logic tests (species, fight sim, shop, quests)
node tools/playtest.mjs  # headless Chrome playtest + screenshot capture
```

Controls: hold/release Space or mouse to cast, Space/click to hook and reel,
←/→ or A/D to lean, F brace a surge, 1-6 fishing spots, Q/W/E/R bait,
L rival league, S shop (4-7 restock bait), J journal, P pause, M mute, X reel in early.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rcsp0w15&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agent entry</sub>
