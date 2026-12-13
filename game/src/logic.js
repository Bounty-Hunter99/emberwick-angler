// Emberwick Angler pure logic: RNG, species rolls, cast/bite/tension fight,
// shop, quests, day cycle, leaderboard, save shape. No DOM, fully testable.

import { BAITS, CONTRACTS, DAY_SECONDS, PHASES, QUESTS, RARITIES, RIVALS, SHOP, SPECIES, SPOTS, WEATHERS } from './data.js';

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
export function castQuality(power) {
  const d = Math.abs(power - 0.82);
  if (d < 0.05) return 'PERFECT';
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
export function createFight(sp, kg, linePower, distance) {
  return {
    boss: sp.rarity === 'legendary' || sp.rarity === 'epic',
    speciesId: sp.id,
    strength: sp.strength * (0.75 + (kg / sp.kg[1]) * 0.55),
    tension: 18,
    limit: 100 * linePower,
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
  return { isNew };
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
