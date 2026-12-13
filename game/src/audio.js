// Tiny synthesized WebAudio: cast whoosh, plip, bite bell, reel clicks,
// splash, coin chime, snap. No assets, created on first user gesture.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, freq = 900, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  unlock() { ensure(); },
  cast() { noise(0.35, 0.08, 1400); },
  plip() { tone(620, 0.14, 'sine', 0.1, 240); noise(0.12, 0.05, 700); },
  nibble() { tone(880, 0.07, 'triangle', 0.05); },
  bite() { tone(1180, 0.16, 'triangle', 0.14); tone(1560, 0.2, 'triangle', 0.12, null, 0.09); },
  hook() { noise(0.18, 0.12, 500); tone(300, 0.15, 'square', 0.05, 520); },
  reel() { tone(1900 + Math.random() * 300, 0.03, 'square', 0.018); },
  splash() { noise(0.4, 0.14, 620); },
  snap() { tone(1400, 0.1, 'square', 0.1, 180); noise(0.2, 0.1, 2000); },
  coin() { tone(1320, 0.1, 'triangle', 0.1); tone(1760, 0.16, 'triangle', 0.1, null, 0.07); },
  buy() { tone(990, 0.09, 'triangle', 0.1); tone(1320, 0.09, 'triangle', 0.1, null, 0.07); tone(1760, 0.18, 'triangle', 0.12, null, 0.14); },
  quest() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, null, i * 0.09)); },
  legendary() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, null, i * 0.12)); },
  ui() { tone(740, 0.06, 'triangle', 0.05); },
};
