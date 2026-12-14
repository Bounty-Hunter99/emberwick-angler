// Emberwick Angler data: 24 species, shop tiers, quests, weather, day phases.
// Pure data, no DOM — tools/test.mjs imports this directly.

export const RARITIES = [
  { id: 'common', label: 'COMMON', color: '#b8c7c9', weight: 100, stars: 1 },
  { id: 'uncommon', label: 'UNCOMMON', color: '#7fd08a', weight: 46, stars: 2 },
  { id: 'rare', label: 'RARE', color: '#5fb6e8', weight: 20, stars: 3 },
  { id: 'epic', label: 'EPIC', color: '#c792ea', weight: 7, stars: 4 },
  { id: 'legendary', label: 'LEGENDARY', color: '#ffb84d', weight: 1.6, stars: 5 },
];

// pattern: stripes | spots | bands | plain | glow | crown
// phase: dawn | day | dusk | night | any    weather: clear | mist | rain | ember | any
export const SPECIES = [
  { id: 'pond-perch', name: 'Pond Perch', rarity: 'common', kg: [0.2, 0.9], value: 12, strength: 0.30, body: '#8fae6b', belly: '#e6e2b8', fin: '#5d7d45', pattern: 'bands', phase: 'any', weather: 'any', blurb: 'First fish of every Emberwick kid.' },
  { id: 'silver-dace', name: 'Silver Dace', rarity: 'common', kg: [0.1, 0.5], value: 10, strength: 0.26, body: '#c3ced4', belly: '#f2f4f0', fin: '#8fa3ad', pattern: 'plain', phase: 'day', weather: 'any', blurb: 'Flashes like a coin in the shallows.' },
  { id: 'mud-carp', name: 'Mud Carp', rarity: 'common', kg: [0.8, 2.6], value: 18, strength: 0.42, body: '#9a7b4f', belly: '#d9c39a', fin: '#6e5736', pattern: 'spots', phase: 'any', weather: 'rain', blurb: 'Slow, stubborn, tastes of the lake bed.' },
  { id: 'reed-pikelet', name: 'Reed Pikelet', rarity: 'common', kg: [0.4, 1.4], value: 16, strength: 0.48, body: '#6f9a5e', belly: '#dfe6bd', fin: '#44663c', pattern: 'stripes', phase: 'dawn', weather: 'mist', blurb: 'Ambushes fry between the reeds.' },
  { id: 'ember-minnow', name: 'Ember Minnow', rarity: 'common', kg: [0.1, 0.4], value: 14, strength: 0.24, body: '#e08a4c', belly: '#f7d9a8', fin: '#b45f2e', pattern: 'glow', phase: 'dusk', weather: 'any', blurb: 'Its flank holds the last light.' },
  { id: 'stone-loach', name: 'Stone Loach', rarity: 'common', kg: [0.2, 0.7], value: 11, strength: 0.28, body: '#7d7468', belly: '#c9bfa9', fin: '#554c40', pattern: 'spots', phase: 'night', weather: 'any', blurb: 'Sleeps under flat stones all day.' },
  { id: 'willow-roach', name: 'Willow Roach', rarity: 'common', kg: [0.3, 1.0], value: 13, strength: 0.34, body: '#a8b8a0', belly: '#eef0d8', fin: '#c96f4a', pattern: 'plain', phase: 'any', weather: 'clear', blurb: 'Red fins under green willow shade.' },
  { id: 'dock-catfish', name: 'Dock Catfish', rarity: 'common', kg: [0.6, 2.2], value: 20, strength: 0.52, body: '#5d6a72', belly: '#b9c2bd', fin: '#3d484f', pattern: 'plain', phase: 'night', weather: 'any', blurb: 'Whiskers first, questions later.' },
  { id: 'lantern-trout', name: 'Lantern Trout', rarity: 'uncommon', kg: [0.7, 2.4], value: 42, strength: 0.62, body: '#d99a4e', belly: '#f6e3b4', fin: '#a86a2e', pattern: 'spots', phase: 'dusk', weather: 'any', blurb: 'Drawn to lantern light on still water.' },
  { id: 'mist-eel', name: 'Mist Eel', rarity: 'uncommon', kg: [0.9, 3.0], value: 48, strength: 0.70, body: '#7e93a6', belly: '#cfdce4', fin: '#546b7d', pattern: 'bands', phase: 'dawn', weather: 'mist', blurb: 'Only surfaces when the lake breathes fog.' },
  { id: 'copper-bream', name: 'Copper Bream', rarity: 'uncommon', kg: [0.8, 2.8], value: 44, strength: 0.58, body: '#c47b4a', belly: '#eed0a4', fin: '#8f5530', pattern: 'stripes', phase: 'day', weather: 'clear', blurb: 'A copper plate with opinions.' },
  { id: 'rain-darter', name: 'Rain Darter', rarity: 'uncommon', kg: [0.4, 1.3], value: 40, strength: 0.66, body: '#5e9db8', belly: '#d8ecf2', fin: '#386b84', pattern: 'stripes', phase: 'any', weather: 'rain', blurb: 'Fastest thing in a downpour.' },
  { id: 'moss-sturgeon', name: 'Moss Sturgeon', rarity: 'uncommon', kg: [2.0, 6.5], value: 65, strength: 0.78, body: '#6b7d5a', belly: '#cdd3ae', fin: '#47543c', pattern: 'spots', phase: 'any', weather: 'any', blurb: 'Older than the dock it sulks under.' },
  { id: 'dusk-char', name: 'Dusk Char', rarity: 'uncommon', kg: [0.6, 2.0], value: 46, strength: 0.64, body: '#8a5f7d', belly: '#e8c8d4', fin: '#5f3f56', pattern: 'glow', phase: 'dusk', weather: 'ember', blurb: 'Violet at sunset, gone by dark.' },
  { id: 'glass-koi', name: 'Glass Koi', rarity: 'rare', kg: [1.2, 4.2], value: 120, strength: 0.82, body: '#bcd9e2', belly: '#f4fbfc', fin: '#7fb2c4', pattern: 'glow', phase: 'dawn', weather: 'mist', blurb: 'You see the lake through it.' },
  { id: 'storm-pike', name: 'Storm Pike', rarity: 'rare', kg: [1.8, 5.6], value: 135, strength: 0.95, body: '#4e6e7e', belly: '#c3d6da', fin: '#2f4754', pattern: 'stripes', phase: 'any', weather: 'rain', blurb: 'Hits like weather, fights like it too.' },
  { id: 'gilded-perch', name: 'Gilded Perch', rarity: 'rare', kg: [0.9, 3.1], value: 128, strength: 0.80, body: '#d9a83c', belly: '#f7e6ac', fin: '#a87c24', pattern: 'bands', phase: 'day', weather: 'clear', blurb: 'The market pays by the shine.' },
  { id: 'moon-moth-fish', name: 'Moonmoth Fish', rarity: 'rare', kg: [0.8, 2.7], value: 142, strength: 0.76, body: '#cfc4e8', belly: '#f2ecfc', fin: '#9a86c4', pattern: 'spots', phase: 'night', weather: 'clear', blurb: 'Winged fins, drawn to the moon.' },
  { id: 'ember-salmon', name: 'Ember Salmon', rarity: 'rare', kg: [2.2, 7.0], value: 150, strength: 1.00, body: '#c65b3a', belly: '#f2cfa4', fin: '#8f3d26', pattern: 'spots', phase: 'dusk', weather: 'ember', blurb: 'Runs upstream through falling sparks.' },
  { id: 'abyss-lanternfish', name: 'Abyss Lanternfish', rarity: 'epic', kg: [1.5, 5.0], value: 320, strength: 1.12, body: '#3a4a6e', belly: '#93a8cc', fin: '#24304c', pattern: 'glow', phase: 'night', weather: 'any', blurb: 'Carries its own harbour light.' },
  { id: 'crystal-sturgeon', name: 'Crystal Sturgeon', rarity: 'epic', kg: [4.0, 11.0], value: 380, strength: 1.24, body: '#9fc6d4', belly: '#eef8fa', fin: '#648fa0', pattern: 'stripes', phase: 'dawn', weather: 'clear', blurb: 'Armoured in river ice that never melts.' },
  { id: 'phoenix-trout', name: 'Phoenix Trout', rarity: 'epic', kg: [2.4, 7.8], value: 410, strength: 1.30, body: '#e06a2c', belly: '#fad9a0', fin: '#a83e1c', pattern: 'glow', phase: 'dusk', weather: 'ember', blurb: 'Tail like a banner of fire.' },
  { id: 'old-emberwick', name: 'Old Emberwick', rarity: 'legendary', kg: [9.0, 18.4], value: 1200, strength: 1.55, body: '#d97b2e', belly: '#fbe3ae', fin: '#96481c', pattern: 'crown', phase: 'dusk', weather: 'any', blurb: 'The crowned koi of the lantern lake. Boss of Emberwick.' },
  { id: 'wickmother', name: 'The Wickmother', rarity: 'legendary', kg: [7.0, 15.2], value: 1500, strength: 1.70, body: '#5a3a6e', belly: '#d9bce8', fin: '#38224a', pattern: 'crown', phase: 'night', weather: 'mist', blurb: 'She tends every lantern that ever drowned.' },
];

export const SHOP = {
  rod: [
    { name: 'Cane Rod', cost: 0, power: 1.00, note: 'Cast range +0%' },
    { name: 'Willow Rod', cost: 120, power: 1.14, note: 'Cast range +14%' },
    { name: 'Emberglass Rod', cost: 320, power: 1.30, note: 'Cast range +30%' },
    { name: 'Lanternwood Rod', cost: 750, power: 1.48, note: 'Cast range +48%' },
    { name: 'Wickmother Rod', cost: 1600, power: 1.70, note: 'Cast range +70%' },
  ],
  line: [
    { name: 'Hemp Line', cost: 0, power: 1.00, note: 'Tension limit 100' },
    { name: 'Braided Line', cost: 100, power: 1.18, note: 'Tension limit 118' },
    { name: 'Silk Line', cost: 300, power: 1.38, note: 'Tension limit 138' },
    { name: 'Moonwire Line', cost: 700, power: 1.62, note: 'Tension limit 162' },
    { name: 'Emberthread Line', cost: 1500, power: 1.90, note: 'Tension limit 190' },
  ],
  bait: [
    { name: 'Bread Crumb', cost: 0, power: 1.00, note: 'Rare odds x1.0' },
    { name: 'Glow Worm', cost: 90, power: 1.35, note: 'Rare odds x1.35' },
    { name: 'Lantern Moth', cost: 280, power: 1.80, note: 'Rare odds x1.8' },
    { name: 'Ember Roe', cost: 650, power: 2.40, note: 'Rare odds x2.4' },
    { name: 'Wickmother Lure', cost: 1400, power: 3.20, note: 'Rare odds x3.2' },
  ],
};

export const QUESTS = [
  { id: 'q-catch5', label: 'Catch 5 fish today', kind: 'catch', target: 5, reward: 80 },
  { id: 'q-rare1', label: 'Land 1 rare-or-better fish', kind: 'rare', target: 1, reward: 150 },
  { id: 'q-worth400', label: 'Day worth reaches 400c', kind: 'worth', target: 400, reward: 120 },
  { id: 'q-catch10', label: 'Catch 10 fish today', kind: 'catch', target: 10, reward: 200 },
  { id: 'q-epic1', label: 'Land 1 epic-or-better fish', kind: 'epic', target: 1, reward: 400 },
  { id: 'q-species4', label: 'Log 4 species in one day', kind: 'species', target: 4, reward: 180 },
  { id: 'q-big3', label: 'Land a fish over 3.0 kg', kind: 'big', target: 3, reward: 160 },
  { id: 'q-legend', label: 'Face a legendary and land it', kind: 'legendary', target: 1, reward: 900 },
];

export const WEATHERS = [
  { id: 'clear', label: 'CLEAR', icon: '☀' },
  { id: 'mist', label: 'MIST', icon: '≋' },
  { id: 'rain', label: 'RAIN', icon: '☂' },
  { id: 'ember', label: 'EMBER WIND', icon: '✦' },
];

export const PHASES = [
  { id: 'dawn', label: 'DAWN', from: 0.00 },
  { id: 'day', label: 'DAY', from: 0.15 },
  { id: 'dusk', label: 'DUSK', from: 0.70 },
  { id: 'night', label: 'NIGHT', from: 0.88 },
];

export const DAY_SECONDS = 210;
export const SAVE_KEY = 'emberwick-angler-v2';

// v2 systems, patterned on the round-1 51-100 sample: named fishing spots,
// a rival league, day contracts, a bait hotbar and a hot market species.
export const SPOTS = [
  { id: 'reed-shallows', name: 'Reed Shallows', depth: 0.25, rareBoost: 0.8, note: 'fast commons', hue: '#7fd08a' },
  { id: 'lantern-pier', name: 'Lantern Pier', depth: 0.5, rareBoost: 1.0, note: 'lantern trout', hue: '#ffb84d' },
  { id: 'river-mouth', name: 'River Mouth', depth: 0.55, rareBoost: 1.15, note: 'salmon run', hue: '#5fb6e8' },
  { id: 'lantern-deep', name: 'Lantern Deep', depth: 0.85, rareBoost: 1.45, note: 'boss water', hue: '#c792ea' },
  { id: 'shrine-pond', name: 'Shrine Pond', depth: 0.4, rareBoost: 1.25, note: 'glass koi', hue: '#7fe0d4' },
  { id: 'moonpool', name: 'The Moonpool', depth: 0.95, rareBoost: 1.7, note: 'wickmother', hue: '#f2a7c3' },
];

export const BAITS = [
  { id: 'worm', name: 'Worm', key: 'Q', power: 1.0, start: 18, cost: 4, note: 'honest' },
  { id: 'grub', name: 'Glow Grub', key: 'W', power: 1.45, start: 10, cost: 12, note: 'rare odds' },
  { id: 'spoon', name: 'Copper Spoon', key: 'E', power: 1.9, start: 6, cost: 26, note: 'predators' },
  { id: 'roe', name: 'Ember Roe', key: 'R', power: 2.6, start: 3, cost: 60, note: 'boss bait' },
];

export const RIVALS = [
  { name: 'Mabel', skill: 0.92, color: '#f2a7c3' },
  { name: 'Priya', skill: 1.05, color: '#7fe0d4' },
  { name: 'Old Tom', skill: 0.8, color: '#c9a86a' },
  { name: 'Silas', skill: 1.18, color: '#c792ea' },
  { name: 'the Twins', skill: 0.98, color: '#7fd08a' },
];

export const CONTRACTS = [
  { id: 'c-catch', label: 'Land 10 fish before sleep', kind: 'catch', target: 10, reward: 120 },
  { id: 'c-rare', label: 'Catch a ★★★+ fish', kind: 'rare', target: 2, reward: 150 },
  { id: 'c-streak', label: 'Reach a ×5 streak', kind: 'streak', target: 5, reward: 180 },
];


// v4 systems: bait lab recipes, angler rank ladder, rod mastery tree,
// daily derby entrants. All numbers below are the real game numbers.
export const RECIPES = [
  { id: 'craft-grub', key: '8', out: 'grub', outN: 2, needs: { worm: 3 }, label: '3 Worm → 2 Glow Grub', note: 'glow mash' },
  { id: 'craft-spoon', key: '9', out: 'spoon', outN: 1, needs: { worm: 2, grub: 2 }, label: '2 Worm + 2 Grub → Copper Spoon', note: 'hammered lure' },
  { id: 'craft-roe', key: '0', out: 'roe', outN: 1, needs: { grub: 3, spoon: 1 }, label: '3 Grub + 1 Spoon → Ember Roe', note: 'boss bait' },
];

export const RANKS = [
  { name: 'Dock Novice', pts: 0, perk: '—' },
  { name: 'Reed Walker', pts: 120, perk: '+2% payout' },
  { name: 'Lantern Hand', pts: 300, perk: '+4% payout' },
  { name: 'Tide Reader', pts: 550, perk: '+6% payout' },
  { name: 'Moonpool Adept', pts: 900, perk: '+8% payout' },
  { name: 'Ember Master', pts: 1400, perk: '+11% payout' },
  { name: "Wickmother's Rival", pts: 2100, perk: '+15% payout' },
];

export const MASTERY_NODES = [
  { id: 'steady-hand', name: 'Steady Hand', xp: 40, note: 'PERFECT zone +40% wider' },
  { id: 'iron-wrist', name: 'Iron Wrist', xp: 110, note: 'tension limit +12' },
  { id: 'sonar-ear', name: 'Sonar Ear', xp: 210, note: 'sonar match window +60%' },
  { id: 'combo-weaver', name: 'Combo Weaver', xp: 340, note: 'combo payout +10%' },
  { id: 'boss-whisperer', name: 'Boss Whisperer', xp: 520, note: 'legendary odds x1.5' },
];

export const DERBY_EXTRA = [
  { name: 'Captain Rho', skill: 1.22, color: '#ff9a8a' },
  { name: 'Nia the Net', skill: 1.08, color: '#ffd76b' },
  { name: 'Grandpa Fen', skill: 0.86, color: '#a8b8a0' },
];
