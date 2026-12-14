// Headless playtest + screenshot capture for Emberwick Angler.
// Serves game/, drives headless Chrome over CDP, captures the four staged
// scenes into screenshots/, then actually plays: starts, charges a cast,
// waits for the bite, hooks, fights the tension meter, opens shop+journal —
// asserting state moves and no page errors occur.
//   node tools/playtest.mjs

import { spawn } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';

const PORT = 8949;
const CDP_PORT = 9353;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOT_DIR = new URL('../screenshots/', import.meta.url).pathname;
mkdirSync(SHOT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['serve.ts', String(PORT)], { stdio: 'ignore' });
const chrome = spawn(
  process.env.CHROME_BIN || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell',
  ['--headless=new', '--disable-gpu', '--no-sandbox',
    `--remote-debugging-port=${CDP_PORT}`, '--window-size=1280,800',
    '--user-data-dir=/tmp/emberwick-profile', '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' },
);

async function connect() {
  for (let i = 0; i < 80; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* chrome not up yet */ }
    await sleep(250);
  }
  throw new Error('chrome did not start');
}

const ws = new WebSocket(await connect());
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
let nextId = 1;
const pending = new Map();
const pageErrors = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') pageErrors.push(msg.params.exceptionDetails?.text || 'exception');
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') pageErrors.push(msg.params.entry.text);
});
function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => pending.set(id, resolve));
}
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails).slice(0, 300));
  return res.result?.result?.value;
}
async function goto(url) {
  await send('Page.navigate', { url });
  await sleep(650);
}
async function keyDown(code, keyName) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: 0 });
}
async function keyUp(code, keyName) {
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: 0 });
}
async function tap(code, keyName) {
  await keyDown(code, keyName);
  await sleep(110);
  await keyUp(code, keyName);
}

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

const shots = [
  ['1-cover.jpg', 'cover'],
  ['2-league.jpg', 'league'],
  ['3-shop.jpg', 'shop'],
  ['4-journal.jpg', 'journal'],
];
for (const [name, scene] of shots) {
  let ready = false;
  for (let attempt = 0; attempt < 4 && !ready; attempt++) {
    await goto(`${BASE}/?shot=${scene}`);
    for (let i = 0; i < 40; i++) {
      ready = await evaluate('Boolean(window.__emberwick)').catch(() => false);
      if (ready) break;
      await sleep(250);
    }
  }
  if (!ready) throw new Error(`shot ${scene} never became ready`);
  await sleep(450);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 78 });
  writeFileSync(SHOT_DIR + name, Buffer.from(shot.result.data, 'base64'));
  console.log(name, statSync(SHOT_DIR + name).size, 'bytes');
}

if (process.env.SHOTS_ONLY) { console.log('shots only OK'); ws.close(); chrome.kill(); server.kill(); process.exit(pageErrors.length ? 1 : 0); }
// Play a real slice: title -> charge cast -> wait bite -> hook -> fight.
// Up to 3 casts: a strong fish can legitimately snap a first line.
await goto(`${BASE}/`);
await evaluate('localStorage.clear()');
await goto(`${BASE}/`);
await tap('Enter', 'Enter');
await sleep(300);
const screenAfterStart = await evaluate('window.__emberwick.screen');
await tap('KeyG', 'g');
await sleep(200);
const sonarPing = await evaluate('window.__emberwick.sonarPing');
const sonarBlips = await evaluate('window.__emberwick.sonar.length');
let chargePower = 0;
let hooked = false;
let fightSeen = false;
let afterFight = { screen: 'idle', caught: 0, worth: 0, total: 0 };
for (let attempt = 0; attempt < 5 && afterFight.caught < 1; attempt++) {
  await keyDown('Space', ' ');
  chargePower = 0;
  for (let i = 0; i < 24 && chargePower < 0.52; i++) {
    await sleep(200);
    chargePower = await evaluate('window.__emberwick.power');
  }
  await keyUp('Space', ' ');
  let screen = '';
  hooked = false;
  for (let i = 0; i < 70; i++) {
    await sleep(250);
    screen = await evaluate('window.__emberwick.screen');
    if (screen === 'bite') {
      await tap('Space', ' ');
      hooked = true;
      break;
    }
    if (screen === 'idle') break;
  }
  screen = await evaluate('window.__emberwick.screen');
  fightSeen = fightSeen || screen === 'fight';
  for (let i = 0; i < 240 && screen === 'fight'; i++) {
    const f = await evaluate('({t: __emberwick.fight.tension, lim: __emberwick.fight.limit, surge: __emberwick.fight.surge, dir: __emberwick.fight.dir, dist: __emberwick.fight.distance})');
    // skilled bot: lean with the surge, HOLD brace through it, reel under 62%
    await keyDown(f.dir < 0 ? 'ArrowLeft' : 'ArrowRight', f.dir < 0 ? 'ArrowLeft' : 'ArrowRight');
    if (f.surge > 0) await keyDown('KeyF', 'f'); else await keyUp('KeyF', 'f');
    if (f.t < f.lim * 0.62 && f.surge <= 0) {
      await keyDown('Space', ' ');
      await sleep(220);
      await keyUp('Space', ' ');
    } else {
      await sleep(220);
    }
    await keyUp(f.dir < 0 ? 'ArrowLeft' : 'ArrowRight', f.dir < 0 ? 'ArrowLeft' : 'ArrowRight');
    screen = await evaluate('window.__emberwick.screen');
  }
  afterFight = await evaluate('({screen: __emberwick.screen, caught: __emberwick.dayStats.caught, worth: __emberwick.dayStats.worth, total: __emberwick.save.totalCaught})');
  if (afterFight.screen === 'caught') break;
  await sleep(300);
}
if (afterFight.screen === 'caught') await tap('Space', ' ');
await sleep(200);
await tap('KeyS', 's');
await sleep(250);
const shopScreen = await evaluate('window.__emberwick.screen');
const baitBefore = await evaluate('({...__emberwick.save.baits})');
await tap('Digit8', '8');
await sleep(200);
const baitAfterCraft = await evaluate('({...__emberwick.save.baits})');
const masteryXp = await evaluate('window.__emberwick.save.masteryXp');
await tap('KeyS', 's');
await sleep(200);
await tap('KeyL', 'l');
await sleep(250);
const leagueScreen = await evaluate('window.__emberwick.screen');
await tap('KeyL', 'l');
await sleep(200);
await tap('Digit4', '4');
await sleep(150);
const spotAfter = await evaluate('window.__emberwick.spotId');
await tap('KeyJ', 'j');
await sleep(250);
const journalScreen = await evaluate('window.__emberwick.screen');
await tap('Escape', 'Escape');
await sleep(200);
const finalScreen = await evaluate('window.__emberwick.screen');
console.log(JSON.stringify({
  screenAfterStart, sonarPing, sonarBlips, chargePower, hooked, fightSeen, afterFight,
  shopScreen, baitBefore, baitAfterCraft, masteryXp, leagueScreen, spotAfter, journalScreen, finalScreen, pageErrors,
}));

const ok = screenAfterStart === 'idle' && sonarPing >= 1 && sonarBlips === 5 && baitAfterCraft.grub > baitBefore.grub && masteryXp > 0 && chargePower > 0.4 && hooked && fightSeen
  && afterFight.caught >= 1 && shopScreen === 'shop' && leagueScreen === 'league' && spotAfter === 'lantern-deep' && journalScreen === 'journal'
  && finalScreen === 'idle' && pageErrors.length === 0;
console.log(ok ? 'playtest OK' : 'playtest FAILED');
ws.close();
chrome.kill();
server.kill();
process.exit(ok ? 0 : 1);
