// Headless logic tests for Emberwick Angler: species table integrity, bite
// pool weighting, cast/hook maths, tension fight simulation (skilled play
// lands fish, reckless play snaps), shop, quests, day banking, save shape.
//   node tools/test.mjs

import { BAITS, CONTRACTS, PHASES, QUESTS, RARITIES, RIVALS, SHOP, SPECIES, SPOTS, WEATHERS } from '../game/src/data.js';
import {
  advanceRivals, biteDelay, bossPhase, buyTier, castDepth, castDistance, castQuality, contractProgress, createFight,
  dayClock, depthLabel, endDay, freshDayStats, freshLeague, freshSave, gearPower, hookGrade, hookWindow,
  journalCount, leaguePointsFor, leagueStandings, marketForDay, mulberry32, nextTier, phaseAt, questDone, questForDay,
  questProgress, rarityRank, recordCatch, restockBait, rollCatch, rollSpecies, sanitizeSave, shoalState, spotById,
  speciesWeight, stepFight, streakMultiplier, useBait, weatherForDay,
} from '../game/src/logic.js';

let checks = 0;
let failures = 0;
function assert(condition, label) {
  checks++;
  if (!condition) { failures++; console.error(`FAIL ${label}`); }
}

// --- species table ---
assert(SPECIES.length === 24, `24 species (${SPECIES.length})`);
const ids = new Set(SPECIES.map((s) => s.id));
assert(ids.size === 24, 'species ids unique');
const counts = {};
for (const sp of SPECIES) {
  counts[sp.rarity] = (counts[sp.rarity] || 0) + 1;
  assert(sp.name.length > 2, `${sp.id} has a name`);
  assert(sp.kg[0] > 0 && sp.kg[1] > sp.kg[0], `${sp.id} kg band sane`);
  assert(sp.value > 0, `${sp.id} value positive`);
  assert(sp.strength > 0.2 && sp.strength < 1.9, `${sp.id} strength sane`);
  assert(/^#[0-9a-f]{6}$/i.test(sp.body), `${sp.id} body colour`);
  assert(/^#[0-9a-f]{6}$/i.test(sp.belly), `${sp.id} belly colour`);
  assert(/^#[0-9a-f]{6}$/i.test(sp.fin), `${sp.id} fin colour`);
  assert(['stripes', 'spots', 'bands', 'plain', 'glow', 'crown'].includes(sp.pattern), `${sp.id} pattern known`);
  assert(['any', 'dawn', 'day', 'dusk', 'night'].includes(sp.phase), `${sp.id} phase known`);
  assert(['any', 'clear', 'mist', 'rain', 'ember'].includes(sp.weather), `${sp.id} weather known`);
  assert(sp.blurb.length > 10, `${sp.id} blurb present`);
}
assert(counts.common === 8 && counts.uncommon === 6 && counts.rare === 5
  && counts.epic === 3 && counts.legendary === 2, `rarity split 8/6/5/3/2 (${JSON.stringify(counts)})`);
assert(RARITIES.length === 5, '5 rarities');
for (let i = 1; i < RARITIES.length; i++) {
  assert(RARITIES[i].weight < RARITIES[i - 1].weight, `rarity ${RARITIES[i].id} rarer than ${RARITIES[i - 1].id}`);
  assert(RARITIES[i].stars === i + 1, `rarity ${RARITIES[i].id} stars`);
}
const legendaries = SPECIES.filter((s) => s.rarity === 'legendary');
for (const sp of legendaries) {
  assert(sp.pattern === 'crown', `${sp.id} crowned boss`);
  assert(sp.value >= 1000, `${sp.id} boss value`);
  assert(sp.kg[1] >= 15, `${sp.id} boss size`);
}

// --- bite pool weighting ---
{
  const rng = mulberry32(42);
  const tally = {};
  for (let i = 0; i < 20000; i++) {
    const sp = rollSpecies(rng, { phase: 'day', weather: 'clear', baitPower: 1, depth: 0.4 });
    tally[sp.rarity] = (tally[sp.rarity] || 0) + 1;
  }
  assert(tally.common > tally.uncommon, 'commons bite most');
  assert(tally.uncommon > tally.rare, 'uncommons over rares');
  assert(tally.rare > tally.epic, 'rares over epics');
  assert(tally.epic > (tally.legendary || 0), 'epics over legendaries');
  assert((tally.legendary || 0) > 0, 'legendary reachable at dusk');
  assert(tally.common / 20000 > 0.35 && tally.common / 20000 < 0.75, `common share sane (${tally.common / 200})`);
}
{
  // better bait + deep cast lifts rare+ share measurably
  const share = (ctx) => {
    const rng = mulberry32(7);
    let rare = 0;
    for (let i = 0; i < 20000; i++) if (rarityRank(rollSpecies(rng, ctx).rarity) >= 2) rare++;
    return rare / 20000;
  };
  const base = share({ phase: 'day', weather: 'clear', baitPower: 1, depth: 0.3 });
  const boosted = share({ phase: 'dusk', weather: 'ember', baitPower: 3.2, depth: 1 });
  assert(boosted > base * 1.8, `bait+depth+dusk lifts rare+ (${base.toFixed(3)} -> ${boosted.toFixed(3)})`);
  const koi = SPECIES.find((s) => s.id === 'old-emberwick');
  assert(speciesWeight(koi, { phase: 'dusk', weather: 'clear', baitPower: 1, depth: 1 })
    > speciesWeight(koi, { phase: 'day', weather: 'clear', baitPower: 1, depth: 1 }) * 4,
  'Old Emberwick is a dusk fish');
}

// --- catch rolls ---
{
  const rng = mulberry32(99);
  for (const sp of SPECIES) {
    for (let i = 0; i < 40; i++) {
      const c = rollCatch(rng, sp);
      assert(c.kg >= sp.kg[0] - 0.05 && c.kg <= sp.kg[1] + 0.05, `${sp.id} kg in band`);
      assert(c.value > 0, `${sp.id} value positive`);
    }
  }
}

// --- cast + hook maths ---
assert(castQuality(0.82) === 'PERFECT', 'perfect cast zone');
assert(castQuality(0.7) === 'GOOD', 'good cast zone');
assert(castQuality(0.2) === 'SHORT', 'short cast');
assert(castQuality(1) === 'WILD', 'wild cast');
assert(castDistance(1, 1) === 46, 'base cast range');
assert(castDistance(1, 1.7) > castDistance(1, 1), 'rod stretches range');
assert(castDistance(0, 1.7) === 0, 'no power no cast');
assert(castDepth(2) === 1 && castDepth(-1) === 0, 'depth clamps');
{
  const rng = mulberry32(5);
  let perfect = 0, wild = 0;
  for (let i = 0; i < 2000; i++) { perfect += biteDelay(rng, 'PERFECT', 1); wild += biteDelay(rng, 'WILD', 1); }
  assert(perfect < wild * 0.7, 'perfect casts bite faster');
}
for (const sp of SPECIES) {
  const w = hookWindow(sp);
  assert(w >= 0.55 && w <= 1.05, `${sp.id} hook window sane`);
}
assert(hookWindow(legendaries[0]) < hookWindow(SPECIES[0]), 'boss hook window tighter');
assert(hookGrade(0.05, SPECIES[0]) === 'PERFECT HOOK', 'fast hook graded perfect');
assert(hookGrade(0.95, SPECIES[0]) === 'BARELY HOOKED', 'slow hook graded barely');

// --- tension fight simulation ---
function simulate(sp, kg, linePower, policy, seed) {
  const rng = mulberry32(seed);
  const f = createFight(sp, kg, linePower, 24);
  let event = null;
  for (let step = 0; step < 60 * 95 && !event; step++) {
    event = stepFight(f, policy(f), 1 / 60, rng);
  }
  return event || 'timeout';
}
const skilled = (f) => ({
  reeling: f.tension < f.limit * 0.72 && f.surge <= 0,
  lean: f.dir,
});
const reckless = () => ({ reeling: true, lean: 0 });
const idle = () => ({ reeling: false, lean: 0 });
{
  const perch = SPECIES[0];
  let landed = 0;
  for (let seed = 1; seed <= 30; seed++) if (simulate(perch, 0.6, 1, skilled, seed) === 'landed') landed++;
  assert(landed >= 27, `skilled play lands perch (${landed}/30)`);
  let snapped = 0;
  for (let seed = 1; seed <= 30; seed++) if (simulate(perch, 0.6, 1, reckless, seed) === 'snap') snapped++;
  assert(snapped >= 20, `reckless reeling snaps (${snapped}/30)`);
  let escaped = 0;
  for (let seed = 1; seed <= 20; seed++) if (simulate(perch, 0.6, 1, idle, seed) === 'escaped') escaped++;
  assert(escaped >= 15, `never reeling loses the fish (${escaped}/20)`);
  const boss = legendaries[0];
  let bossLandedBase = 0, bossLandedGear = 0;
  for (let seed = 1; seed <= 40; seed++) {
    if (simulate(boss, 16, 1, skilled, seed * 3) === 'landed') bossLandedBase++;
    if (simulate(boss, 16, 1.9, skilled, seed * 3) === 'landed') bossLandedGear++;
  }
  assert(bossLandedGear >= bossLandedBase, `better line helps vs boss (${bossLandedBase} -> ${bossLandedGear})`);
  assert(bossLandedGear >= 12, `boss landable with top line + skill (${bossLandedGear}/40)`);
  // every species landable by skilled play with mid gear
  for (const sp of SPECIES) {
    let ok = 0;
    for (let seed = 1; seed <= 12; seed++) {
      if (simulate(sp, (sp.kg[0] + sp.kg[1]) / 2, 1.38, skilled, seed * 11) === 'landed') ok++;
    }
    assert(ok >= 6, `${sp.id} landable skilled (${ok}/12)`);
  }
}

// --- shop ---
{
  const save = freshSave();
  assert(save.coins === 60, 'starting coins');
  assert(gearPower(save, 'rod') === 1, 'base rod power');
  assert(nextTier(save, 'bait').name === 'Glow Worm', 'next bait named');
  assert(buyTier(save, 'rod').ok === false, 'cannot afford willow rod at start');
  save.coins = 20000;
  for (const kind of ['rod', 'line', 'bait']) {
    let buys = 0;
    while (buyTier(save, kind).ok) buys++;
    assert(buys === 4, `${kind} has 4 purchasable tiers`);
    assert(save.tiers[kind] === 4, `${kind} maxed`);
    assert(nextTier(save, kind) === null, `${kind} no next at max`);
    assert(gearPower(save, kind) > 1.6, `${kind} max power strong`);
  }
  for (const kind of ['rod', 'line', 'bait']) {
    assert(SHOP[kind].length === 5, `${kind} 5 tiers`);
    for (let i = 1; i < 5; i++) {
      assert(SHOP[kind][i].cost > SHOP[kind][i - 1].cost, `${kind} tier ${i} costs more`);
      assert(SHOP[kind][i].power > SHOP[kind][i - 1].power, `${kind} tier ${i} stronger`);
    }
  }
}

// --- quests, record, day banking ---
{
  assert(QUESTS.length === 8, '8 quests');
  for (let d = 1; d <= 16; d++) assert(questForDay(d).id === QUESTS[(d - 1) % 8].id, `quest rotation day ${d}`);
  const save = freshSave();
  const stats = freshDayStats();
  const koi = legendaries[0];
  const r1 = recordCatch(save, stats, koi, { kg: 18.4, value: 2140 });
  assert(r1.isNew === true, 'first catch is new species');
  const r2 = recordCatch(save, stats, koi, { kg: 12.0, value: 1500 });
  assert(r2.isNew === false, 'second catch not new');
  assert(save.journal[koi.id].count === 2, 'journal count');
  assert(save.journal[koi.id].bestKg === 18.4, 'journal best kg kept');
  assert(stats.caught === 2 && stats.worth === 3640, 'day stats accumulate');
  assert(stats.legendary === 2 && stats.epicPlus === 2 && stats.rarePlus === 2, 'rarity counters');
  assert(stats.biggestKg === 18.4, 'biggest kg');
  assert(journalCount(save) === 1, 'journal count 1');
  assert(questDone(QUESTS[7], stats), 'legendary quest done');
  assert(questProgress(QUESTS[0], stats) === 2, 'catch quest progress');
  const coinsBefore = save.coins;
  endDay(save, stats);
  assert(save.coins === coinsBefore + 3640, 'day worth banks into coins');
  assert(save.day === 2, 'day advances');
  assert(save.bestDayWorth === 3640, 'best day worth');
  assert(save.board.length === 1 && save.board[0].worth === 3640, 'leaderboard entry');
  for (let i = 0; i < 12; i++) endDay(save, freshDayStats());
  assert(save.board.length <= 8, 'leaderboard capped at 8');
}

// --- phases, weather, clock ---
assert(PHASES.length === 4 && WEATHERS.length === 4, '4 phases, 4 weathers');
assert(phaseAt(0).id === 'dawn', 'day starts dawn');
assert(phaseAt(0.3).id === 'day', 'mid day');
assert(phaseAt(0.76).id === 'dusk', 'dusk lantern hour');
assert(phaseAt(0.93).id === 'night', 'night');
assert(dayClock(0) === '06:00', 'clock dawn');
assert(dayClock(1) === '22:00', 'clock night end');
assert(weatherForDay(1, mulberry32(1)).id === 'clear', 'day 1 clear');
{
  const seen = new Set();
  for (let d = 2; d <= 40; d++) seen.add(weatherForDay(d, mulberry32(d * 7919)).id);
  assert(seen.size >= 3, `weather varies (${[...seen].join(',')})`);
}

// --- save sanitising ---
{
  const s = sanitizeSave(null);
  assert(s.coins === 60 && s.day === 1, 'null save -> fresh');
  const dirty = sanitizeSave({
    coins: -50, tiers: { rod: 99, line: -2, bait: 2 }, day: 0,
    journal: { 'pond-perch': { count: 3, bestKg: 0.8 }, bogus: { count: 9 } },
    board: [{ day: 1, worth: 500, caught: 9 }, { worth: 'x' }],
    totalCaught: 12.7, muted: 1,
  });
  assert(dirty.coins === 0, 'coins floored at 0');
  assert(dirty.tiers.rod === 4 && dirty.tiers.line === 0 && dirty.tiers.bait === 2, 'tiers clamped');
  assert(dirty.day === 1, 'day floored at 1');
  assert(dirty.journal['pond-perch'].count === 3, 'journal kept');
  assert(!dirty.journal.bogus, 'bogus journal dropped');
  assert(dirty.board.length === 1, 'board sanitised');
  assert(dirty.totalCaught === 12, 'total caught floored');
  assert(dirty.muted === true, 'muted coerced');
  const round = sanitizeSave(JSON.parse(JSON.stringify(dirty)));
  assert(round.coins === dirty.coins && round.tiers.rod === 4, 'save round-trips');
}


// --- v2 systems ---
assert(SPOTS.length === 6 && BAITS.length === 4 && RIVALS.length === 5 && CONTRACTS.length === 3, 'v2 tables 6/4/5/3');
assert(spotById('moonpool').rareBoost > spotById('reed-shallows').rareBoost, 'deep spots boost rares');
assert(depthLabel(0.2).includes('SHALLOW') && depthLabel(0.9).includes('DEEP'), 'depth labels');
assert(streakMultiplier(0) === 1 && streakMultiplier(4) === 2 && streakMultiplier(99) === 3, 'streak multiplier caps');
{
  const save = freshSave();
  assert(save.baits.worm === 18 && save.spotId === 'lantern-pier', 'fresh baits+spot');
  const used = useBait(save, 'roe');
  assert(used.ok && used.power === 2.6 && save.baits.roe === 2, 'bait consumed');
  save.baits.roe = 0;
  assert(useBait(save, 'roe').ok === false, 'empty bait bare hook');
  save.coins = 1000;
  assert(restockBait(save, 'roe', 5).ok && save.baits.roe === 5 && save.coins === 700, 'restock bait');
  const dirty = sanitizeSave({ baits: { worm: 500, bogus: 9 }, leaguePts: 412, spotId: 'moonpool' });
  assert(dirty.baits.worm === 99 && dirty.leaguePts === 412 && dirty.spotId === 'moonpool', 'v2 save sanitised');
}
{
  const rivals = freshLeague(4);
  assert(rivals.length === 5 && rivals.every((r) => r.pts > 0), 'rivals seeded');
  const before = rivals.map((r) => r.pts);
  advanceRivals(rivals, mulberry32(3), 500);
  assert(rivals.every((r, i) => r.pts > before[i]), 'rivals advance');
  const table = leagueStandings(9999, rivals);
  assert(table[0].you && table[0].rank === 1 && table.length === 6, 'you can top league');
  assert(leaguePointsFor(legendaries[0], 18.4, 2140) > leaguePointsFor(SPECIES[0], 0.5, 12), 'boss worth more league pts');
}
{
  const stats = freshDayStats(); stats.caught = 10; stats.rarePlus = 2; stats.bestStreak = 5;
  for (const c of CONTRACTS) assert(contractProgress(c, stats, 0) >= c.target, `contract ${c.id} completable`);
  const m = marketForDay(4);
  assert(m.mult === 1.86 && SPECIES.some((sp) => sp.id === m.speciesId), 'market species real');
  assert(shoalState(10).active && !shoalState(200).active, 'shoal cycles');
  const koi = legendaries[0];
  const rareShare = (ctx) => { const rng = mulberry32(11); let n = 0; for (let i = 0; i < 20000; i++) if (rarityRank(rollSpecies(rng, ctx).rarity) >= 2) n++; return n / 20000; };
  assert(rareShare({ phase: 'dusk', weather: 'ember', baitPower: 2, depth: 0.9, spotId: 'moonpool', shoal: true })
    > rareShare({ phase: 'dusk', weather: 'ember', baitPower: 2, depth: 0.9, spotId: 'reed-shallows', shoal: false }) * 1.3,
  'spot+shoal lifts rare share');
  assert(speciesWeight(koi, { phase: 'dusk', depth: 1, spotId: 'lantern-deep' }) > speciesWeight(koi, { phase: 'dusk', depth: 1, spotId: 'reed-shallows' }), 'boss spot weight');
}
{
  const f = createFight(legendaries[0], 16, 1.38, 24);
  assert(f.boss && bossPhase(f) === 1, 'boss phase 1');
  f.stamina = 0.5; assert(bossPhase(f) === 2, 'boss phase 2 enraged');
  f.stamina = 0.2; assert(bossPhase(f) === 3, 'boss phase 3');
  const mk = () => { const g = createFight(legendaries[0], 16, 1.38, 24); g.surge = 5; g.surgeTimer = 99; g.tension = 50; return g; };
  const a = mk(), b = mk();
  for (let i = 0; i < 60; i++) { stepFight(a, { reeling: true, lean: a.dir }, 1 / 60, mulberry32(i)); stepFight(b, { reeling: true, lean: b.dir, brace: true }, 1 / 60, mulberry32(i)); }
  assert(b.tension < a.tension, `brace cuts surge tension (${a.tension.toFixed(1)} -> ${b.tension.toFixed(1)})`);
}
console.log(`emberwick logic tests: ${checks - failures}/${checks} passed`);
process.exit(failures ? 1 : 0);
