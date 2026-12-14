// Emberwick Angler pure logic: RNG, species rolls, cast/bite/tension fight,
// shop, quests, day cycle, leaderboard, save shape. No DOM, fully testable.

import { BAITS, CONTRACTS, DAY_SECONDS, DERBY_EXTRA, MASTERY_NODES, PHASES, QUESTS, RANKS, RARITIES, RECIPES, RIVALS, SHOP, SPECIES, SPOTS, WEATHERS } from './data.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function rarityOf(id) {
  return RARITIES.find((r) => r.id === id) || RARITIES[0];
}
export function rarityRank(id) {
  return RARITIES.findIndex((r) => r.id === id);
}

// Weight of one species in the bite pool given context. Phase/weather matches
// and better bait (for rare+) and longer casts (deep water) all lift odds.
export function speciesWeight(sp, ctx = {}) {
  const base = rarityOf(sp.rarity).weight;
  let w = base;
  if (sp.phase !== 'any') w *= sp.phase === ctx.phase ? 2.6 : 0.35;
  if (sp.weather !== 'any') w *= sp.weather === ctx.weather ? 2.2 : 0.5;
  const bait = ctx.baitPower ?? 1;
  if (rarityRank(sp.rarity) >= 2) w *= bait;
  if (rarityRank(sp.rarity) >= 3) w *= 1 + (bait - 1) * 0.5;
  const depth = ctx.depth ?? 0.5; // 0 shallow .. 1 far cast
  if (rarityRank(sp.rarity) >= 1) w *= 0.55 + depth * 1.1;
  const spot = SPOTS.find((x) => x.id === ctx.spotId);
  if (spot && rarityRank(sp.rarity) >= 2) w *= spot.rareBoost;
  if (ctx.shoal && rarityRank(sp.rarity) >= 1) w *= 2.1; // migrating shoal rush
  // v4: tide + moon + sonar + mastery move the same pool the cover prices.
  const tideMult = ctx.tideMult ?? 1;
  if (rarityRank(sp.rarity) >= 2) w *= tideMult;
  if (rarityRank(sp.rarity) >= 4) w *= 1 + (tideMult - 1) * 0.8;
  const moonMult = ctx.moonMult ?? 1;
  if (rarityRank(sp.rarity) >= 3) w *= moonMult;
  if (ctx.sonarMatch && rarityRank(sp.rarity) >= 2) w *= 1.45;
  if (ctx.bossWhisperer && sp.rarity === 'legendary') w *= 1.5;
  return w;
}

export function rollSpecies(rng, ctx = {}) {
  const weights = SPECIES.map((sp) => speciesWeight(sp, ctx));
  const total = weights.reduce((s, w) => s + w, 0);
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[SPECIES.length - 1];
}

// Size skews small; value scales with size inside the species band.
export function rollCatch(rng, sp) {
  const t = Math.pow(rng(), 1.6);
  const kg = lerp(sp.kg[0], sp.kg[1], t);
  const sizeT = (kg - sp.kg[0]) / Math.max(0.001, sp.kg[1] - sp.kg[0]);
  const value = Math.round(sp.value * (0.55 + sizeT * 1.15));
  return { speciesId: sp.id, kg: Math.round(kg * 10) / 10, value, sizeT };
}

// Cast: power 0..1 charged by holding; rod tier stretches range.
export function castDistance(power, rodPower) {
  return clamp(power, 0, 1) * 46 * rodPower; // metres
}
export function castDepth(power) {
  return clamp(power, 0, 1);
}
// Sweet spot near 0.82 power: perfect casts bite faster.
export function castQuality(power, perfectHalf = 0.05) {
  const d = Math.abs(power - 0.82);
  if (d < perfectHalf) return 'PERFECT';
  if (d < 0.16) return 'GOOD';
  return power < 0.4 ? 'SHORT' : 'WILD';
}

export function biteDelay(rng, quality, baitPower) {
  const base = 2.2 + rng() * 4.6;
  const q = quality === 'PERFECT' ? 0.55 : quality === 'GOOD' ? 0.8 : 1.15;
  return base * q / Math.sqrt(baitPower || 1);
}
// Hook window shrinks for stronger fish.
export function hookWindow(sp) {
  return clamp(1.15 - sp.strength * 0.32, 0.55, 1.05);
}
export function hookGrade(reaction, sp) {
  const w = hookWindow(sp);
  if (reaction <= w * 0.35) return 'PERFECT HOOK';
  if (reaction <= w * 0.75) return 'HOOKED';
  return 'BARELY HOOKED';
}

// Tension fight simulation, stepped with dt seconds.
// state: { tension 0..limit, distance m, stamina 0..1, surge timer, dir -1..1 }
// input: { reeling bool, lean -1..1 }
// Returns events: 'snap' | 'landed' | 'escaped' | null
export function bossPhase(f) {
  if (!f || !f.boss) return 0;
  return f.stamina > 0.66 ? 1 : f.stamina > 0.33 ? 2 : 3;
}
export function createFight(sp, kg, linePower, distance, tensionBonus = 0) {
  return {
    boss: sp.rarity === 'legendary' || sp.rarity === 'epic',
    speciesId: sp.id,
    strength: sp.strength * (0.75 + (kg / sp.kg[1]) * 0.55),
    tension: 18,
    limit: 100 * linePower + tensionBonus,
    distance: Math.max(6, distance),
    startDistance: Math.max(6, distance),
    stamina: 1,
    surge: 0,
    surgeTimer: 1.4,
    dir: 1,
    dirTimer: 2,
    time: 0,
    overTension: 0,
  };
}

export function stepFight(f, input, dt, rng) {
  f.time += dt;
  f.surgeTimer -= dt;
  f.dirTimer -= dt;
  if (f.surgeTimer <= 0) {
    f.surge = 0.7 + rng() * 0.9; // seconds of surge left
    f.surgeTimer = 2.2 + rng() * 2.6 / Math.max(0.4, f.strength);
  }
  if (f.dirTimer <= 0) {
    f.dir = rng() < 0.5 ? -1 : 1;
    f.dirTimer = 1.6 + rng() * 2.2;
  }
  const surging = f.surge > 0;
  if (surging) f.surge -= dt;
  const leanMatch = input.lean === f.dir ? 0.72 : input.lean === -f.dir ? 1.35 : 1;
  const phase = bossPhase(f);
  const enrage = phase === 2 ? 1.3 : phase === 3 ? 1.55 : 1;
  const brace = input.brace && surging ? 0.42 : 1; // F: brace the surge
  const fishPull = f.strength * (surging ? 20 : 7) * leanMatch * enrage * brace * (0.45 + f.stamina * 0.75);
  if (input.reeling) {
    f.tension += (10 + fishPull) * dt;
    const gainRate = Math.max(0.25, (3.0 - f.strength * 0.55) * (surging ? 0.25 : 1));
    f.distance -= gainRate * dt;
    f.stamina -= dt * (surging ? 0.06 : 0.11);
  } else {
    f.tension -= 30 * dt;
    f.distance += (surging ? 1.0 * f.strength : 0.3) * dt;
    f.stamina -= dt * 0.018;
  }
  f.tension = clamp(f.tension, 0, f.limit * 1.25);
  f.stamina = clamp(f.stamina, 0, 1);
  if (f.tension >= f.limit) {
    f.overTension += dt;
    if (f.overTension > 0.45) return 'snap';
  } else {
    f.overTension = Math.max(0, f.overTension - dt * 2);
  }
  if (f.distance <= 1.2) return 'landed';
  if (f.distance > f.startDistance + 26) return 'escaped';
  if (f.time > 90) return 'escaped';
  return null;
}

export function phaseAt(dayT) {
  let cur = PHASES[0];
  for (const p of PHASES) if (dayT >= p.from) cur = p;
  return cur;
}
export function weatherForDay(day, rng) {
  if (day === 1) return WEATHERS[0];
  return WEATHERS[Math.floor(rng() * WEATHERS.length) % WEATHERS.length];
}
export function dayClock(dayT) {
  const mins = Math.floor(360 + dayT * 960); // 06:00 .. 22:00
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function freshSave() {
  return {
    coins: 60,
    tiers: { rod: 0, line: 0, bait: 0 },
    journal: {}, // speciesId -> { count, bestKg }
    day: 1,
    bestDayWorth: 0,
    totalCaught: 0,
    board: [], // { day, worth, caught }
    baits: Object.fromEntries(BAITS.map((b) => [b.id, b.start])),
    leaguePts: 0,
    masteryXp: 0,
    derbyWins: 0,
    spotId: 'lantern-pier',
    muted: false,
  };
}

export function sanitizeSave(raw) {
  const s = freshSave();
  if (!raw || typeof raw !== 'object') return s;
  if (Number.isFinite(raw.coins)) s.coins = Math.max(0, Math.floor(raw.coins));
  for (const k of ['rod', 'line', 'bait']) {
    if (raw.tiers && Number.isFinite(raw.tiers[k])) {
      s.tiers[k] = clamp(Math.floor(raw.tiers[k]), 0, SHOP[k].length - 1);
    }
  }
  if (raw.journal && typeof raw.journal === 'object') {
    for (const sp of SPECIES) {
      const j = raw.journal[sp.id];
      if (j && Number.isFinite(j.count)) {
        s.journal[sp.id] = { count: Math.max(0, Math.floor(j.count)), bestKg: Number(j.bestKg) || 0 };
      }
    }
  }
  if (Number.isFinite(raw.day)) s.day = Math.max(1, Math.floor(raw.day));
  if (Number.isFinite(raw.bestDayWorth)) s.bestDayWorth = Math.max(0, Math.floor(raw.bestDayWorth));
  if (Number.isFinite(raw.totalCaught)) s.totalCaught = Math.max(0, Math.floor(raw.totalCaught));
  if (Array.isArray(raw.board)) {
    s.board = raw.board.filter((b) => b && Number.isFinite(b.worth)).slice(0, 8)
      .map((b) => ({ day: Math.floor(b.day) || 1, worth: Math.floor(b.worth), caught: Math.floor(b.caught) || 0 }));
  }
  if (raw.baits && typeof raw.baits === 'object') {
    for (const b of BAITS) if (Number.isFinite(raw.baits[b.id])) s.baits[b.id] = clamp(Math.floor(raw.baits[b.id]), 0, 99);
  }
  if (Number.isFinite(raw.leaguePts)) s.leaguePts = Math.max(0, Math.floor(raw.leaguePts));
  if (Number.isFinite(raw.masteryXp)) s.masteryXp = Math.max(0, Math.floor(raw.masteryXp));
  if (Number.isFinite(raw.derbyWins)) s.derbyWins = Math.max(0, Math.floor(raw.derbyWins));
  if (SPOTS.some((x) => x.id === raw.spotId)) s.spotId = raw.spotId;
  s.muted = Boolean(raw.muted);
  return s;
}

export function nextTier(save, kind) {
  const t = save.tiers[kind];
  return t + 1 < SHOP[kind].length ? SHOP[kind][t + 1] : null;
}
export function buyTier(save, kind) {
  const next = nextTier(save, kind);
  if (!next) return { ok: false, reason: 'MAX' };
  if (save.coins < next.cost) return { ok: false, reason: 'NEED COINS' };
  save.coins -= next.cost;
  save.tiers[kind] += 1;
  return { ok: true, item: next };
}
export function gearPower(save, kind) {
  return SHOP[kind][save.tiers[kind]].power;
}

export function questForDay(day) {
  return QUESTS[(day - 1) % QUESTS.length];
}
export function questProgress(quest, dayStats) {
  switch (quest.kind) {
    case 'catch': return dayStats.caught;
    case 'rare': return dayStats.rarePlus;
    case 'epic': return dayStats.epicPlus;
    case 'legendary': return dayStats.legendary;
    case 'worth': return dayStats.worth;
    case 'species': return dayStats.speciesToday.size ?? dayStats.speciesToday.length;
    case 'big': return dayStats.biggestKg;
    default: return 0;
  }
}
export function questDone(quest, dayStats) {
  return questProgress(quest, dayStats) >= quest.target;
}

export function recordCatch(save, dayStats, sp, caught) {
  save.totalCaught += 1;
  const j = save.journal[sp.id] || { count: 0, bestKg: 0 };
  const isNew = j.count === 0;
  const isPersonalBest = caught.kg > (j.bestKg || 0);
  const prevBestKg = j.bestKg || 0;
  j.count += 1;
  j.bestKg = Math.max(j.bestKg, caught.kg);
  save.journal[sp.id] = j;
  dayStats.caught += 1;
  dayStats.worth += caught.value;
  dayStats.speciesToday.add(sp.id);
  dayStats.biggestKg = Math.max(dayStats.biggestKg, caught.kg);
  const rank = rarityRank(sp.rarity);
  if (rank >= 2) dayStats.rarePlus += 1;
  if (rank >= 3) dayStats.epicPlus += 1;
  if (rank >= 4) dayStats.legendary += 1;
  dayStats.log.unshift({ speciesId: sp.id, kg: caught.kg, value: caught.value });
  dayStats.log = dayStats.log.slice(0, 8);
  return { isNew, isPersonalBest, prevBestKg };
}

export function freshDayStats() {
  return {
    caught: 0, worth: 0, rarePlus: 0, epicPlus: 0, legendary: 0,
    biggestKg: 0, speciesToday: new Set(), log: [], questPaid: false, bestStreak: 0, contractsPaid: [],
  };
}

export function endDay(save, dayStats) {
  save.coins += dayStats.worth;
  save.bestDayWorth = Math.max(save.bestDayWorth, dayStats.worth);
  save.board.push({ day: save.day, worth: dayStats.worth, caught: dayStats.caught });
  save.board.sort((a, b) => b.worth - a.worth);
  save.board = save.board.slice(0, 8);
  save.day += 1;
  return save;
}

export function journalCount(save) {
  return SPECIES.filter((sp) => (save.journal[sp.id]?.count || 0) > 0).length;
}


// ---- v2: spots, streak, league, contracts, market, shoal ----
export function spotById(id) { return SPOTS.find((x) => x.id === id) || SPOTS[1]; }
export function depthLabel(depth) { return depth < 0.38 ? 'SHALLOW 1m' : depth < 0.72 ? 'MID 4m' : 'DEEP 9m'; }
export function streakMultiplier(streak) { return 1 + 0.25 * Math.min(Math.max(streak, 0), 8); }
export function leaguePointsFor(sp, kg, value) {
  return Math.round(value / 10 + rarityRank(sp.rarity) * 14 + kg * 2);
}
export function freshLeague(day = 1) {
  const rng = mulberry32(day * 104729 + 17);
  return RIVALS.map((r) => ({ name: r.name, color: r.color, skill: r.skill, pts: Math.round(140 + rng() * 260 * r.skill) }));
}
export function leagueStandings(youPts, rivals) {
  const rows = [{ name: 'You', pts: youPts, you: true }, ...rivals.map((r) => ({ name: r.name, pts: r.pts, color: r.color }))];
  rows.sort((a, b) => b.pts - a.pts);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}
export function advanceRivals(rivals, rng, landedValue = 0) {
  for (const r of rivals) r.pts += Math.round((4 + rng() * 22) * r.skill + landedValue / 90);
  return rivals;
}
export function contractsForDay() { return CONTRACTS; }
export function contractProgress(c, dayStats, streak = 0) {
  if (c.kind === 'catch') return dayStats.caught;
  if (c.kind === 'rare') return dayStats.rarePlus;
  if (c.kind === 'streak') return Math.max(dayStats.bestStreak || 0, streak);
  return 0;
}
export function marketForDay(day) {
  const rng = mulberry32(day * 31337 + 5);
  const pool = SPECIES.filter((sp) => rarityRank(sp.rarity) >= 1 && rarityRank(sp.rarity) <= 3);
  const sp = pool[Math.floor(rng() * pool.length) % pool.length];
  return { speciesId: sp.id, name: sp.name, mult: 1.86 };
}
export function shoalState(t) {
  const cycle = 240, activeFor = 74;
  const inCycle = ((t % cycle) + cycle) % cycle;
  return inCycle < activeFor
    ? { active: true, left: Math.ceil(activeFor - inCycle) }
    : { active: false, left: Math.ceil(cycle - inCycle) };
}
export function useBait(save, baitId) {
  const bait = BAITS.find((b) => b.id === baitId) || BAITS[0];
  if ((save.baits[bait.id] || 0) <= 0) return { ok: false, bait, power: 1 };
  save.baits[bait.id] -= 1;
  return { ok: true, bait, power: bait.power };
}
export function restockBait(save, baitId, n = 5) {
  const bait = BAITS.find((b) => b.id === baitId);
  if (!bait || save.coins < bait.cost * n) return { ok: false };
  save.coins -= bait.cost * n;
  save.baits[bait.id] = Math.min(99, (save.baits[bait.id] || 0) + n);
  return { ok: true, bait };
}
export { DAY_SECONDS };

// ---- v3: weather front forecast, fishdex odds, trophy wall, combo math ----
// The day is split into 8 front segments (06:00..22:00, 2h each). Weather is
// no longer fixed all day: a front rolls through, and the forecast strip
// shows the next 3 segments with the real rare+/legendary odds each one
// gives at your current spot + bait, computed from the same speciesWeight
// pool the bite roll uses. Planning a cast around the front is real play.
export const FRONT_SEGMENTS = 8;
export function frontSchedule(day) {
  const rng = mulberry32(day * 7919 + 17);
  const out = [];
  let prev = -1;
  for (let i = 0; i < FRONT_SEGMENTS; i++) {
    let idx = Math.floor(rng() * WEATHERS.length) % WEATHERS.length;
    if (idx === prev) idx = (idx + 1 + Math.floor(rng() * 2)) % WEATHERS.length;
    prev = idx;
    const from = i / FRONT_SEGMENTS;
    out.push({
      index: i,
      from,
      to: (i + 1) / FRONT_SEGMENTS,
      clock: dayClock(from),
      weather: WEATHERS[idx],
      phase: phaseAt(Math.min(0.999, from + 0.001)),
    });
  }
  return out;
}
export function weatherAt(day, dayT) {
  const seg = frontSchedule(day)[clamp(Math.floor(clamp(dayT, 0, 0.999) * FRONT_SEGMENTS), 0, FRONT_SEGMENTS - 1)];
  return seg.weather;
}
// Exact bite-pool odds for a context: per-rarity %, rare+ %, legendary %,
// and the top species by weight. This is the fishdex the cover shows.
export function poolOdds(ctx = {}) {
  const weights = SPECIES.map((sp) => speciesWeight(sp, ctx));
  const total = weights.reduce((s, w) => s + w, 0) || 1;
  const byRarity = {};
  for (const r of RARITIES) byRarity[r.id] = 0;
  SPECIES.forEach((sp, i) => { byRarity[sp.rarity] += weights[i] / total; });
  const ranked = SPECIES.map((sp, i) => ({ species: sp, pct: (weights[i] / total) * 100 }))
    .sort((a, b) => b.pct - a.pct);
  return {
    byRarity,
    rarePlusPct: (byRarity.rare + byRarity.epic + byRarity.legendary) * 100,
    epicPlusPct: (byRarity.epic + byRarity.legendary) * 100,
    legendaryPct: byRarity.legendary * 100,
    top: ranked.slice(0, 4),
    total,
  };
}
// Next 3 front segments from now (wrapping into tomorrow), each priced with
// the odds it will actually give at ctx.spotId / ctx.baitPower / ctx.depth.
export function weatherForecast(day, dayT, ctx = {}) {
  const sched = frontSchedule(day);
  const cur = clamp(Math.floor(clamp(dayT, 0, 0.999) * FRONT_SEGMENTS), 0, FRONT_SEGMENTS - 1);
  const out = [];
  for (let k = 0; k < 3; k++) {
    const abs = cur + k;
    const segDay = day + Math.floor(abs / FRONT_SEGMENTS);
    const seg = (segDay === day ? sched : frontSchedule(segDay))[abs % FRONT_SEGMENTS];
    const tide = tideAt(segDay, seg.from + 0.06);
    const moon = moonPhase(segDay);
    const odds = poolOdds({
      phase: seg.phase.id,
      weather: seg.weather.id,
      baitPower: ctx.baitPower ?? 1,
      depth: ctx.depth ?? spotById(ctx.spotId).depth,
      spotId: ctx.spotId,
      shoal: k === 0 ? Boolean(ctx.shoal) : false,
      tideMult: tide.rareMult,
      moonMult: moon.epicMult,
      bossWhisperer: Boolean(ctx.bossWhisperer),
    });
    out.push({
      when: k === 0 ? 'NOW' : seg.clock,
      clock: seg.clock,
      dayOffset: segDay - day,
      weather: seg.weather,
      phase: seg.phase,
      rarePlusPct: odds.rarePlusPct,
      legendaryPct: odds.legendaryPct,
      topSpecies: odds.top[0].species,
      topPct: odds.top[0].pct,
      tide, moon,
    });
  }
  return out;
}
// Trophy wall: personal bests from the journal, graded against each
// species' max kg (S >= 92% of max, A >= 78%, B >= 60%, else C).
export function trophyGrade(sp, kg) {
  const frac = kg / sp.kg[1];
  return frac >= 0.92 ? 'S' : frac >= 0.78 ? 'A' : frac >= 0.60 ? 'B' : 'C';
}
export function trophyWall(save, limit = 5) {
  return SPECIES
    .filter((sp) => (save.journal[sp.id]?.count || 0) > 0)
    .map((sp) => {
      const j = save.journal[sp.id];
      return {
        species: sp,
        kg: j.bestKg,
        count: j.count,
        pctOfMax: Math.round((j.bestKg / sp.kg[1]) * 100),
        grade: trophyGrade(sp, j.bestKg),
        rarity: sp.rarity,
      };
    })
    .sort((a, b) => b.kg - a.kg)
    .slice(0, limit);
}
export function hookMultiplier(grade) {
  if (grade === 'PERFECT HOOK') return 1.25;
  if (grade === 'HOOKED') return 1.10;
  return 1;
}
// Open combo math: every multiplier that prices a landed fish, itemised.
// landFish pays exactly comboBreakdown(...).total — the cover panel and the
// caught card show these same lines, nothing hidden.
export function goldenHour(dayT){const start=0.70,end=0.86;const active=dayT>=start&&dayT<end;return{active,mult:active?1.5:1,start,end,left:active?Math.ceil((end-dayT)*DAY_SECONDS):Math.ceil(((start-dayT+1)%1)*DAY_SECONDS)};}
export function comboBreakdown({ baseValue, streak = 0, marketMult = 1, hookGrade: grade = null, shoal = false, masteryMult = 1, rankMult = 1, goldenMult = 1 }) {
  const streakMult = streakMultiplier(streak);
  const hookMult = hookMultiplier(grade);
  const shoalMult = shoal ? 1.15 : 1;
  const mult = streakMult * marketMult * hookMult * shoalMult * masteryMult * rankMult * goldenMult;
  const lines = [
    { label: `BASE ${Math.round(baseValue)}c`, mult: 1 },
    { label: `STREAK x${streak}`, mult: streakMult },
  ];
  if (marketMult !== 1) lines.push({ label: 'MARKET', mult: marketMult });
  if (hookMult !== 1) lines.push({ label: grade === 'PERFECT HOOK' ? 'PERFECT HOOK' : 'HOOK', mult: hookMult });
  if (shoalMult !== 1) lines.push({ label: 'SHOAL', mult: shoalMult });
  if (masteryMult !== 1) lines.push({ label: 'MASTERY', mult: masteryMult });
  if (rankMult !== 1) lines.push({ label: 'RANK', mult: rankMult });
  if (goldenMult !== 1) lines.push({ label: 'GOLDEN HOUR', mult: goldenMult });
  return {
    baseValue: Math.round(baseValue),
    streakMult, marketMult, hookMult, shoalMult, masteryMult, rankMult, goldenMult,
    mult,
    total: Math.round(baseValue * mult),
    lines,
    formula: `${Math.round(baseValue)}c x${streakMult.toFixed(2)} streak`
      + (marketMult !== 1 ? ` x${marketMult.toFixed(2)} market` : '')
      + (hookMult !== 1 ? ` x${hookMult.toFixed(2)} hook` : '')
      + (shoalMult !== 1 ? ` x${shoalMult.toFixed(2)} shoal` : '')
      + (masteryMult !== 1 ? ` x${masteryMult.toFixed(2)} mastery` : '')
      + (rankMult !== 1 ? ` x${rankMult.toFixed(2)} rank` : '')
      + (goldenMult !== 1 ? ` x${goldenMult.toFixed(2)} golden` : ''),
  };
}


// ---- v4: tide chart + moon phase, sonar, bait lab, rank ladder,
// ---- daily derby bracket, rod mastery tree. Every number shown on the
// ---- cover is computed here and fed into the same bite pool / payout.

// Tide: 2 full cycles a day, phase-shifted by day. Height in metres,
// rareMult prices rare+ fish in speciesWeight (flood brings them in).
export function tideAt(day, dayT) {
  const phase = ((dayT * 2 + (day % 7) * 0.13) % 1 + 1) % 1; // 0..1 per cycle
  const height = Math.sin(phase * Math.PI * 2) * 1.4; // -1.4..+1.4 m
  const rising = Math.cos(phase * Math.PI * 2) > 0;
  const label = Math.abs(height) > 1.05 ? (height > 0 ? 'HIGH TIDE' : 'LOW TIDE')
    : rising ? 'FLOOD ↑' : 'EBB ↓';
  const rareMult = 1 + Math.max(0, height) * 0.23 + (rising ? 0.08 : 0);
  return { height, rising, label, rareMult, phase };
}
// Next 6 tide points for the chart strip (height + clock).
export function tideChart(day, dayT, n = 6) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = dayT + i * (1 / 12);
    const d = day + Math.floor(t);
    out.push({ clock: dayClock(((t % 1) + 1) % 1), ...tideAt(d, ((t % 1) + 1) % 1) });
  }
  return out;
}

const MOON_NAMES = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
  'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
const MOON_ICONS = ['●', '◐', '◑', '◕', '○', '◔', '◒', '◖'];
// Moon: 8-day cycle by day. Fuller moon lifts epic+ odds (moonMult).
export function moonPhase(day) {
  const idx = ((day % 8) + 8) % 8;
  const fullness = 1 - Math.abs(idx - 4) / 4; // 0 new .. 1 full
  return {
    index: idx, name: MOON_NAMES[idx], icon: MOON_ICONS[idx], fullness,
    epicMult: 1 + fullness * 0.38,
  };
}

// Sonar: deterministic blips for a spot+ping. Each blip is a real fish
// shadow at a depth band; casting into its band (sonarMatch) lifts rare+
// odds x1.45 and bites faster. Ping again (G) for a fresh sweep.
export function sonarSweep(day, spotId, ping = 0) {
  const spotIdx = Math.max(0, SPOTS.findIndex((x) => x.id === spotId));
  const rng = mulberry32(day * 6151 + spotIdx * 733 + ping * 104729 + 29);
  const blips = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const depth = clamp(0.12 + rng() * 0.86, 0, 1);
    const sizeT = Math.pow(rng(), 1.4);
    const rarityIdx = sizeT > 0.86 ? 4 : sizeT > 0.68 ? 3 : sizeT > 0.45 ? 2 : sizeT > 0.22 ? 1 : 0;
    blips.push({
      depth,
      depthM: Math.round((1 + depth * 8) * 10) / 10,
      size: sizeT > 0.68 ? 'HUGE' : sizeT > 0.45 ? 'BIG' : sizeT > 0.22 ? 'MED' : 'SMALL',
      rarityIdx,
      x: 0.15 + rng() * 0.8,
    });
  }
  blips.sort((a, b) => b.rarityIdx - a.rarityIdx || b.depth - a.depth);
  return blips;
}
export function sonarMatch(blips, castDepthValue, window = 0.14) {
  if (!blips || !blips.length) return null;
  let best = null;
  for (const b of blips) {
    const d = Math.abs(b.depth - castDepthValue);
    if (d <= window && (!best || b.rarityIdx > best.rarityIdx)) best = b;
  }
  return best;
}

// Bait lab: craft better bait from cheaper bait (keys 8/9/0 in shop).
export function canCraft(save, recipe) {
  return Object.entries(recipe.needs).every(([id, n]) => (save.baits[id] || 0) >= n);
}
export function craftBait(save, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'NO RECIPE' };
  if (!canCraft(save, recipe)) return { ok: false, reason: 'NEED BAIT', recipe };
  for (const [id, n] of Object.entries(recipe.needs)) save.baits[id] -= n;
  save.baits[recipe.out] = Math.min(99, (save.baits[recipe.out] || 0) + recipe.outN);
  return { ok: true, recipe };
}

// Angler rank ladder from lifetime league points; perk is a real payout
// multiplier fed into comboBreakdown as rankMult.
export function anglerRank(pts) {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (pts >= RANKS[i].pts) idx = i;
  const cur = RANKS[idx];
  const next = RANKS[idx + 1] || null;
  const rankMult = 1 + idx * 0.02 + (idx >= 5 ? 0.01 : 0) + (idx >= 6 ? 0.02 : 0);
  return {
    index: idx, name: cur.name, perk: cur.perk, rankMult,
    next, toNext: next ? next.pts - pts : 0,
    progress: next ? (pts - cur.pts) / (next.pts - cur.pts) : 1,
  };
}

// Daily derby: 8-entrant bracket (you + 5 rivals + 3 derby regulars,
// seeded per day). Biggest single fish today wins the prize pool; rivals
// post seeded best-kg that grows through the day (dayT).
export function derbyForDay(day) {
  const rng = mulberry32(day * 424243 + 7);
  const entrants = [...RIVALS, ...DERBY_EXTRA].map((r) => ({
    name: r.name, color: r.color, skill: r.skill,
    bestKg: Math.round((1.2 + rng() * 5.4 * r.skill) * 10) / 10,
  }));
  return { prize: 500 + (day % 5) * 150, entrants };
}
export function derbyStandings(day, yourBestKg, dayT = 1) {
  const { prize, entrants } = derbyForDay(day);
  const rows = entrants.map((e) => ({
    ...e, kg: Math.round(e.bestKg * clamp(0.35 + dayT * 0.85, 0, 1.15) * 10) / 10,
  }));
  rows.push({ name: 'You', you: true, kg: Math.round(yourBestKg * 10) / 10, color: '#ffd76b' });
  rows.sort((a, b) => b.kg - a.kg);
  return { prize, rows: rows.map((r, i) => ({ ...r, rank: i + 1 })) };
}

// Rod mastery: XP per landed fish by rarity; nodes unlock real perks.
export function masteryXpFor(sp) {
  return [2, 4, 8, 16, 40][rarityRank(sp.rarity)] || 2;
}
export function masteryState(xp) {
  const unlocked = MASTERY_NODES.filter((n) => xp >= n.xp);
  const next = MASTERY_NODES.find((n) => xp < n.xp) || null;
  const has = (id) => unlocked.some((n) => n.id === id);
  return {
    xp, level: unlocked.length, unlocked, next,
    toNext: next ? next.xp - xp : 0,
    progress: next ? xp / next.xp : 1,
    perfectHalf: has('steady-hand') ? 0.07 : 0.05,
    tensionBonus: has('iron-wrist') ? 12 : 0,
    sonarWindow: has('sonar-ear') ? 0.224 : 0.14,
    masteryMult: has('combo-weaver') ? 1.10 : 1,
    bossWhisperer: has('boss-whisperer'),
  };
}
