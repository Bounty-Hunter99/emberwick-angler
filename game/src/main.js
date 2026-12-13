// Emberwick Angler main: state machine, input (keyboard + mouse + touch),
// day cycle, persistence, staged ?shot= scenes for screenshots.

import { SAVE_KEY, SPECIES } from './data.js';
import {
  DAY_SECONDS, biteDelay, buyTier, castDepth, castDistance, castQuality,
  clamp, createFight, endDay, freshDayStats, gearPower, hookGrade, hookWindow,
  mulberry32, phaseAt, questDone, questForDay, recordCatch, rollCatch,
  rollSpecies, sanitizeSave, stepFight, weatherForDay,
} from './logic.js';
import { draw, H, W } from './render.js';
import { setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function loadSave() {
  try {
    return sanitizeSave(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'));
  } catch {
    return sanitizeSave(null);
  }
}
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch { /* private mode */ }
}

const rng = mulberry32((Date.now() % 2147483647) || 12345);

const G = {
  screen: 'title',
  t: 0,
  save: loadSave(),
  dayStats: freshDayStats(),
  dayT: 0.72, // start at dusk, the lantern hour
  weather: weatherForDay(1, rng),
  phase: phaseAt(0.72),
  quest: null,
  power: 0,
  powerDir: 1,
  lean: 0,
  reeling: false,
  bobber: { active: false, x: 0, y: 0 },
  cast: null, // { fromX,fromY,toX,toY,t,dur,quality,depth,distance }
  waitTimer: 0,
  nibbleTimer: 0,
  biteTimer: 0,
  pendingSpecies: null,
  fishOn: null,
  fight: null,
  fightKg: 0,
  fightValue: 0,
  caughtCard: null,
  message: '',
  messageUntil: 0,
  particles: [],
  ripples: [],
  lastDay: null,
  returnScreen: 'idle',
  reelClick: 0,
};
G.quest = questForDay(G.save.day);
G.weather = weatherForDay(G.save.day, mulberry32(G.save.day * 7919));
setMuted(G.save.muted);
window.__emberwick = G;

function say(msg, secs = 2.4) {
  G.message = msg;
  G.messageUntil = G.t + secs;
  if (statusEl) statusEl.textContent = msg;
}

function splash(x, y, n = 26, color = 'rgba(220,240,250,0.9)') {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x, y,
      vx: (rng() - 0.5) * 260,
      vy: -60 - rng() * 240,
      life: 0.5 + rng() * 0.6,
      size: 1.6 + rng() * 3.4,
      color,
    });
  }
  G.ripples.push({ x, y: y + 6, r: 12, life: 1 });
}

function startDay() {
  G.dayStats = freshDayStats();
  G.dayT = 0.04;
  G.weather = weatherForDay(G.save.day, mulberry32(G.save.day * 7919 + 13));
  G.quest = questForDay(G.save.day);
  G.screen = 'idle';
  G.power = 0;
  G.bobber.active = false;
  G.fishOn = null;
  G.fight = null;
  say(`DAY ${G.save.day} — ${G.weather.label}. Quest: ${G.quest.label}`, 3.4);
}

function finishDay() {
  const stats = G.dayStats;
  G.lastDay = {
    caught: stats.caught, worth: stats.worth,
    biggestKg: stats.biggestKg, species: stats.speciesToday.size,
  };
  endDay(G.save, stats);
  persist();
  G.screen = 'dayend';
  G.bobber.active = false;
  sfx.quest();
}

function beginCharge() {
  if (G.screen !== 'idle') return;
  G.screen = 'charging';
  G.power = 0;
  G.powerDir = 1;
}

function releaseCast() {
  if (G.screen !== 'charging') return;
  const quality = castQuality(G.power);
  const distance = castDistance(G.power, gearPower(G.save, 'rod'));
  const depth = castDepth(G.power);
  const toX = 430 + depth * 470;
  const toY = 500 + depth * 46;
  G.cast = {
    fromX: 392, fromY: 316, toX, toY, t: 0, dur: 0.72,
    quality, depth, distance: Math.max(7, distance),
  };
  G.bobber = { active: true, x: 392, y: 316 };
  G.screen = 'casting';
  sfx.cast();
  if (quality === 'PERFECT') say('PERFECT CAST! Deep lantern water.', 1.8);
}

function landBobber() {
  const c = G.cast;
  G.bobber = { active: true, x: c.toX, y: c.toY };
  splash(c.toX, c.toY, 18);
  sfx.plip();
  G.pendingSpecies = rollSpecies(rng, {
    phase: G.phase.id, weather: G.weather.id,
    baitPower: gearPower(G.save, 'bait'), depth: c.depth,
  });
  G.waitTimer = biteDelay(rng, c.quality, gearPower(G.save, 'bait'));
  G.nibbleTimer = 0.9 + rng() * 1.4;
  G.screen = 'waiting';
}

function startBite() {
  G.screen = 'bite';
  G.biteTimer = hookWindow(G.pendingSpecies);
  G.biteAge = 0;
  splash(G.bobber.x, G.bobber.y, 22);
  sfx.bite();
  say('BITE!', 1.1);
}

function hookFish() {
  if (G.screen !== 'bite') return;
  const sp = G.pendingSpecies;
  const caught = rollCatch(rng, sp);
  G.fishOn = sp;
  G.fightKg = caught.kg;
  G.fightValue = caught.value;
  G.fight = createFight(sp, caught.kg, gearPower(G.save, 'line'), Math.min(G.cast.distance, 27));
  G.screen = 'fight';
  G.reeling = false;
  splash(G.bobber.x, G.bobber.y, 40);
  sfx.hook();
  sfx.splash();
  const grade = hookGrade(G.biteAge || 0, sp);
  say(sp.rarity === 'legendary' ? `★ ${sp.name.toUpperCase()} — BOSS FISH! ★` : `${grade}! ${sp.name} on the line!`, 2.6);
  if (sp.rarity === 'legendary') sfx.legendary();
}

function landFish() {
  const sp = G.fishOn;
  const caught = { kg: G.fightKg, value: G.fightValue };
  const { isNew } = recordCatch(G.save, G.dayStats, sp, caught);
  G.caughtCard = { sp, kg: caught.kg, value: caught.value, isNew, grade: 'LANDED!' };
  G.screen = 'caught';
  G.bobber.active = false;
  splash(430, 520, 46, 'rgba(255,215,107,0.95)');
  sfx.coin();
  if (sp.rarity === 'legendary' || sp.rarity === 'epic') sfx.legendary();
  if (!G.dayStats.questPaid && questDone(G.quest, G.dayStats)) {
    G.dayStats.questPaid = true;
    G.save.coins += G.quest.reward;
    say(`★ QUEST DONE +${G.quest.reward}c ★`, 3);
    sfx.quest();
  }
  persist();
}

function loseFish(reason) {
  G.screen = 'idle';
  G.fishOn = null;
  G.fight = null;
  G.bobber.active = false;
  G.power = 0;
  if (reason === 'snap') { sfx.snap(); say('LINE SNAPPED! Ease off in the red.', 2.8); }
  else if (reason === 'escaped') { sfx.splash(); say('It slipped away… lean against the surge.', 2.8); }
  else say('Too slow — it spat the bait.', 2.4);
}

function pressAction() {
  sfx.unlock();
  if (G.screen === 'title') { G.screen = 'idle'; sfx.ui(); return; }
  if (G.screen === 'idle') beginCharge();
  else if (G.screen === 'bite') hookFish();
  else if (G.screen === 'fight') G.reeling = true;
  else if (G.screen === 'caught') { G.screen = 'idle'; G.fishOn = null; G.fight = null; G.power = 0; }
  else if (G.screen === 'dayend') startDay();
}
function releaseAction() {
  if (G.screen === 'charging') releaseCast();
  if (G.screen === 'fight') G.reeling = false;
}

function toggleOverlay(name) {
  if (G.screen === name) {
    G.screen = G.returnScreen === name ? 'idle' : G.returnScreen;
  } else if (['idle', 'title', 'caught'].includes(G.screen)) {
    G.returnScreen = G.screen === 'caught' ? 'idle' : G.screen;
    if (G.screen === 'caught') { G.fishOn = null; G.fight = null; }
    G.screen = name;
  }
  sfx.ui();
}

function buy(kind) {
  const res = buyTier(G.save, kind);
  if (res.ok) {
    sfx.buy();
    say(`${res.item.name} fitted!`, 2.2);
    persist();
  } else {
    say(res.reason === 'MAX' ? 'Already max tier.' : 'Not enough coins yet.', 2);
  }
}

const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  if (k === ' ' || k === 'enter') {
    if (G.screen === 'dayend' && k === 'enter') startDay();
    else pressAction();
  } else if (k === 's') toggleOverlay('shop');
  else if (k === 'j') toggleOverlay('journal');
  else if (k === 'p' || k === 'escape') {
    if (G.screen === 'shop' || G.screen === 'journal') toggleOverlay(G.screen);
    else if (G.screen === 'paused') G.screen = G.returnScreen;
    else if (['idle', 'waiting', 'fight'].includes(G.screen)) { G.returnScreen = G.screen; G.screen = 'paused'; }
  } else if (k === 'm') {
    G.save.muted = !G.save.muted;
    setMuted(G.save.muted);
    say(G.save.muted ? 'Sound off' : 'Sound on', 1.2);
    persist();
  } else if (k === 'r' && (G.screen === 'waiting' || G.screen === 'bite')) {
    loseFish('reel-in');
    say('Reeled in. Cast again.', 1.6);
  } else if (G.screen === 'shop' && ['1', '2', '3'].includes(k)) {
    buy(['rod', 'line', 'bait'][Number(k) - 1]);
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === ' ') releaseAction();
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * W,
    y: (e.clientY - rect.top) / rect.height * H,
  };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  if (G.screen === 'shop') {
    const kinds = ['rod', 'line', 'bait'];
    for (let col = 0; col < 3; col++) {
      const x = 222 + col * 292;
      if (p.x >= x && p.x <= x + 268 && p.y >= 216 && p.y <= 516) { buy(kinds[col]); return; }
    }
    return;
  }
  if (p.x > 640) G.lean = 1; else if (G.screen === 'fight' && p.x < 300) G.lean = -1;
  pressAction();
});
window.addEventListener('pointerup', () => releaseAction());

function update(dt) {
  G.t += dt;
  // lean from keys
  if (keys.has('arrowleft') || keys.has('a')) G.lean = -1;
  else if (keys.has('arrowright') || keys.has('d')) G.lean = 1;
  else if (G.screen !== 'fight') G.lean = 0;
  else if (!keys.size) G.lean = G.lean; // keep mouse lean during fight

  // particles + ripples
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const r of G.ripples) { r.r += 46 * dt; r.life -= dt * 0.8; }
  G.ripples = G.ripples.filter((r) => r.life > 0);
  if (rng() < dt * 0.7) {
    G.ripples.push({ x: 420 + rng() * 560, y: 470 + rng() * 150, r: 6, life: 0.8 });
  }

  const active = ['idle', 'charging', 'casting', 'waiting', 'bite', 'fight', 'caught'].includes(G.screen);
  if (active && !shot) {
    G.dayT += dt / DAY_SECONDS;
    G.phase = phaseAt(G.dayT);
    if (G.dayT >= 1) { finishDay(); return; }
  }

  if (G.screen === 'charging') {
    G.power += G.powerDir * dt * 0.85;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  } else if (G.screen === 'casting') {
    const c = G.cast;
    c.t += dt;
    const t = clamp(c.t / c.dur, 0, 1);
    G.bobber.x = c.fromX + (c.toX - c.fromX) * t;
    G.bobber.y = c.fromY + (c.toY - c.fromY) * t - Math.sin(t * Math.PI) * 150;
    if (t >= 1) landBobber();
  } else if (G.screen === 'waiting') {
    G.waitTimer -= dt;
    G.nibbleTimer -= dt;
    if (G.nibbleTimer <= 0) {
      G.nibbleTimer = 0.8 + rng() * 1.6;
      G.ripples.push({ x: G.bobber.x, y: G.bobber.y + 4, r: 8, life: 0.9 });
      sfx.nibble();
    }
    if (G.waitTimer <= 0) startBite();
  } else if (G.screen === 'bite') {
    G.biteAge = (G.biteAge || 0) + dt;
    G.biteTimer -= dt;
    if (G.biteTimer <= 0) loseFish('missed');
  } else if (G.screen === 'fight' && G.fight) {
    if (keys.has(' ')) G.reeling = true;
    const event = stepFight(G.fight, { reeling: G.reeling, lean: G.lean }, dt, rng);
    if (G.reeling) {
      G.reelClick -= dt;
      if (G.reelClick <= 0) { G.reelClick = 0.09; sfx.reel(); }
      if (rng() < dt * 6) splash(430 + G.fight.distance * 9, 524, 3);
    }
    if (event === 'landed') landFish();
    else if (event) loseFish(event);
  }
}

// ---------- staged screenshot scenes ----------
function stageShot(name) {
  const sp = (id) => SPECIES.find((s) => s.id === id);
  G.save.coins = 1240;
  G.save.tiers = { rod: 2, line: 2, bait: 2 };
  G.save.totalCaught = 63;
  G.save.bestDayWorth = 1480;
  G.save.day = 4;
  G.dayT = 0.76;
  G.phase = phaseAt(G.dayT);
  G.weather = { id: 'ember', label: 'EMBER WIND', icon: '✦' };
  G.quest = questForDay(8); // legendary quest, matches cover
  const journalIds = ['pond-perch', 'silver-dace', 'mud-carp', 'ember-minnow', 'willow-roach',
    'lantern-trout', 'mist-eel', 'copper-bream', 'dusk-char', 'glass-koi', 'gilded-perch',
    'ember-salmon', 'phoenix-trout', 'old-emberwick'];
  journalIds.forEach((id, i) => { G.save.journal[id] = { count: 2 + (i % 5), bestKg: 1 + i * 0.4 }; });
  G.dayStats = freshDayStats();
  const logEntries = [
    ['dusk-char', 1.6, 58], ['lantern-trout', 2.1, 74], ['glass-koi', 3.4, 168],
    ['ember-salmon', 4.8, 196], ['phoenix-trout', 6.2, 512],
  ];
  for (const [id, kg, value] of logEntries) {
    recordCatch(G.save, G.dayStats, sp(id), { kg, value });
  }
  G.dayStats.caught = 17;
  G.save.totalCaught = 63;
  G.dayStats.worth = 1240;
  G.message = '';
  if (name === 'cover') {
    G.screen = 'fight';
    G.fishOn = sp('old-emberwick');
    G.fightKg = 18.4;
    G.fightValue = 2140;
    G.fight = createFight(G.fishOn, 18.4, gearPower(G.save, 'line'), 24);
    G.fight.distance = 17;
    G.fight.tension = 96;
    G.fight.stamina = 0.42;
    G.fight.surge = 0.8;
    G.reeling = true;
    G.lean = 1;
    G.t = 4.62; // leap apex
  } else if (name === 'title') {
    G.screen = 'title';
    G.save.board = [
      { day: 3, worth: 1480, caught: 19 },
      { day: 2, worth: 1120, caught: 15 },
      { day: 1, worth: 760, caught: 11 },
    ];
    G.t = 1.2;
  } else if (name === 'shop') {
    G.screen = 'shop';
    G.t = 1.6;
  } else if (name === 'journal') {
    G.screen = 'journal';
    G.t = 1.6;
  }
}
if (shot) stageShot(shot);

// ---------- sizing + loop ----------
function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  if (!shot) update(dt);
  else G.t += dt * 0.35; // gentle motion in staged shots, state frozen
  draw(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
