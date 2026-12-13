// Emberwick Angler renderer: layered dusk-lantern lake, giant labelled fish,
// dense HUD (tension, catch log, shop, journal strip, quest). Canvas 1280x800.

import { BAITS, RARITIES, SHOP, SPECIES, SPOTS } from './data.js';
import { bossPhase, clamp, contractProgress, dayClock, depthLabel, journalCount, leagueStandings, questProgress, rarityOf, spotById, streakMultiplier } from './logic.js';

export const W = 1280;
export const H = 800;
const HORIZON = 318;
const DOCK_Y = 516;
const FISHER_X = 232;

const PALETTES = {
  dawn: { sky: ['#5a7fb8', '#a88bb8', '#f0aa7e', '#fbe0ae'], water: ['#4a8296', '#2f5f78', '#1c4258'], hill: '#5a6a8e', hill2: '#3d4c6e', sun: '#ffd9a0' },
  day: { sky: ['#4a7fb5', '#7fb2d4', '#c4dfd8', '#eef3d8'], water: ['#4a8296', '#2f5f78', '#1c4258'], hill: '#4a6a72', hill2: '#33525c', sun: '#fff3c4' },
  dusk: { sky: ['#4a5a9e', '#9a5f8e', '#e07a5f', '#ffc478'], water: ['#3d7a96', '#2a5a7e', '#1a3d5e'], hill: '#4a4470', hill2: '#322e56', sun: '#ffb84d' },
  night: { sky: ['#0a1029', '#16204a', '#2c3560', '#4a4470'], water: ['#22345c', '#16244a', '#0b1530'], hill: '#141c3a', hill2: '#0d142c', sun: '#e8ecf7' },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(16,20,42,0.82)', stroke = 'rgba(255,184,77,0.55)') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#f7ecd4', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,10,26,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function pill(ctx, str, x, y, bg, fg = '#1c1830', size = 15) {
  ctx.font = `800 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  const w = ctx.measureText(str).width + 22;
  rr(ctx, x, y - 14, w, 28, 14);
  ctx.fillStyle = bg;
  ctx.fill();
  text(ctx, str, x + w / 2, y + 1, size, fg, 'center');
  return w;
}

const pseudo = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- fish ----------
export function drawFish(ctx, sp, x, y, len, dir = -1, t = 0, opts = {}) {
  const hgt = len * 0.36;
  const wag = Math.sin(t * 6 + (opts.phase || 0)) * 0.10;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate((opts.tilt || 0) * dir);
  if (sp.pattern === 'glow' || sp.pattern === 'crown') {
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, len * 0.62);
    glow.addColorStop(0, sp.rarity === 'legendary' ? 'rgba(255,170,60,0.42)' : 'rgba(140,220,255,0.30)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(0, 0, len * 0.62, hgt * 1.15, 0, 0, Math.PI * 2); ctx.fill();
  }
  // tail fin (forked, wagging)
  ctx.save();
  ctx.translate(-len * 0.42, 0);
  ctx.rotate(wag);
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-len * 0.20, -hgt * 0.62, -len * 0.27, -hgt * 0.72);
  ctx.quadraticCurveTo(-len * 0.16, -hgt * 0.10, -len * 0.18, 0);
  ctx.quadraticCurveTo(-len * 0.16, hgt * 0.10, -len * 0.27, hgt * 0.72);
  ctx.quadraticCurveTo(-len * 0.20, hgt * 0.62, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = Math.max(1, len * 0.006);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(-len * 0.02, 0);
    ctx.quadraticCurveTo(-len * 0.14, i * hgt * 0.16, -len * 0.24, i * hgt * 0.30); ctx.stroke();
  }
  ctx.restore();
  // dorsal fin
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.78, len * 0.20, -hgt * 0.38);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.26, -len * 0.18, -hgt * 0.34);
  ctx.fill();
  // body
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(len * 0.50, 0);
    ctx.quadraticCurveTo(len * 0.34, -hgt * 0.52, len * 0.02, -hgt * 0.50);
    ctx.quadraticCurveTo(-len * 0.34, -hgt * 0.44, -len * 0.46, -hgt * 0.10);
    ctx.quadraticCurveTo(-len * 0.48, 0, -len * 0.46, hgt * 0.10);
    ctx.quadraticCurveTo(-len * 0.34, hgt * 0.44, len * 0.02, hgt * 0.50);
    ctx.quadraticCurveTo(len * 0.34, hgt * 0.52, len * 0.50, 0);
    ctx.closePath();
  };
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, sp.body);
  grad.addColorStop(0.55, sp.body);
  grad.addColorStop(1, sp.belly);
  bodyPath();
  ctx.fillStyle = opts.silhouette ? '#1a2138' : grad;
  ctx.fill();
  ctx.save();
  bodyPath();
  ctx.clip();
  if (!opts.silhouette) {
    // belly sheen
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath(); ctx.ellipse(len * 0.05, hgt * 0.30, len * 0.40, hgt * 0.30, 0, 0, Math.PI * 2); ctx.fill();
    // scales
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, len * 0.005);
    const sr = len * 0.055;
    for (let row = -3; row <= 3; row++) {
      for (let col = -4; col <= 5; col++) {
        const sx = col * sr * 1.25 + (row % 2 ? sr * 0.6 : 0);
        const sy = row * sr * 0.95;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      }
    }
    // patterns
    if (sp.pattern === 'stripes' || sp.pattern === 'bands') {
      ctx.fillStyle = 'rgba(20,26,48,0.30)';
      const n = sp.pattern === 'stripes' ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const bx = len * (0.24 - i * 0.15);
        ctx.beginPath();
        ctx.ellipse(bx, 0, len * 0.028, hgt * 0.52, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sp.pattern === 'spots' || sp.pattern === 'glow' || sp.pattern === 'crown') {
      ctx.fillStyle = sp.pattern === 'spots' ? 'rgba(20,26,48,0.35)' : 'rgba(255,230,160,0.85)';
      for (let i = 0; i < 16; i++) {
        const sx = (pseudo(i * 3 + sp.id.length) - 0.5) * len * 0.78;
        const sy = (pseudo(i * 7 + 2) - 0.5) * hgt * 0.72;
        ctx.beginPath(); ctx.arc(sx, sy, len * (0.012 + pseudo(i) * 0.016), 0, Math.PI * 2); ctx.fill();
      }
    }
    // gill curve
    ctx.strokeStyle = 'rgba(20,26,48,0.45)';
    ctx.lineWidth = Math.max(1.5, len * 0.008);
    ctx.beginPath();
    ctx.arc(len * 0.30, 0, hgt * 0.42, -1.15, 1.15);
    ctx.stroke();
  }
  ctx.restore();
  bodyPath();
  ctx.strokeStyle = 'rgba(14,16,34,0.55)';
  ctx.lineWidth = Math.max(1.5, len * 0.007);
  ctx.stroke();
  // pectoral fin
  ctx.save();
  ctx.translate(len * 0.16, hgt * 0.22);
  ctx.rotate(0.7 + wag * 1.6);
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.ellipse(0, hgt * 0.16, len * 0.045, hgt * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (!opts.silhouette) {
    // eye
    const ex = len * 0.35, ey = -hgt * 0.16, er = Math.max(2.5, len * 0.024);
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath(); ctx.arc(ex, ey, er * 1.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1830';
    ctx.beginPath(); ctx.arc(ex + er * 0.25, ey, er * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex + er * 0.5, ey - er * 0.35, er * 0.28, 0, Math.PI * 2); ctx.fill();
    // mouth
    ctx.strokeStyle = 'rgba(20,16,36,0.8)';
    ctx.lineWidth = Math.max(1.5, len * 0.008);
    ctx.beginPath();
    ctx.arc(len * 0.465, hgt * 0.05, len * 0.045, 0.4, 2.2);
    ctx.stroke();
    // whiskers for catfish-ish / legendary
    if (sp.id.includes('catfish') || sp.pattern === 'crown') {
      ctx.strokeStyle = 'rgba(247,236,212,0.85)';
      ctx.lineWidth = Math.max(1.5, len * 0.006);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.48, hgt * 0.08 * s);
        ctx.quadraticCurveTo(len * 0.62, hgt * 0.22 * s, len * 0.70, hgt * 0.10 * s);
        ctx.stroke();
      }
    }
    if (sp.pattern === 'crown') {
      // golden crown
      const cx = len * 0.30, cy = -hgt * 0.50, cw = len * 0.20, ch = hgt * 0.34;
      ctx.fillStyle = '#ffcf5c';
      ctx.strokeStyle = '#a86a1c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - cw / 2, cy);
      ctx.lineTo(cx - cw / 2, cy - ch * 0.7);
      ctx.lineTo(cx - cw * 0.22, cy - ch * 0.25);
      ctx.lineTo(cx, cy - ch);
      ctx.lineTo(cx + cw * 0.22, cy - ch * 0.25);
      ctx.lineTo(cx + cw / 2, cy - ch * 0.7);
      ctx.lineTo(cx + cw / 2, cy);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e0524d';
      ctx.beginPath(); ctx.arc(cx, cy - ch * 0.28, Math.max(2, len * 0.016), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  return { mouthX: x + dir * len * 0.50, mouthY: y };
}

// ---------- scenery ----------
function drawSky(ctx, G, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  pal.sky.forEach((c, i) => g.addColorStop(i / (pal.sky.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 40);
  // stars (dusk/night/dawn)
  const starAlpha = G.phase.id === 'night' ? 0.9 : G.phase.id === 'dusk' ? 0.45 : G.phase.id === 'dawn' ? 0.3 : 0;
  if (starAlpha > 0) {
    for (let i = 0; i < 90; i++) {
      const sx = pseudo(i * 13) * W;
      const sy = pseudo(i * 29) * 210;
      const tw = 0.5 + 0.5 * Math.sin(G.t * 2 + i);
      ctx.fillStyle = `rgba(255,248,220,${starAlpha * (0.35 + tw * 0.65)})`;
      ctx.beginPath(); ctx.arc(sx, sy, 1 + pseudo(i * 7) * 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // sun / moon travelling the day arc
  const sunX = 180 + G.dayT * 920;
  const sunY = 268 - Math.sin(clamp(G.dayT, 0, 1) * Math.PI) * 190;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, G.phase.id === 'night' ? 'rgba(220,228,255,0.5)' : 'rgba(255,190,90,0.55)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, G.phase.id === 'night' ? 30 : 38, 0, Math.PI * 2); ctx.fill();
  if (G.phase.id === 'night') {
    ctx.fillStyle = pal.sky[1];
    ctx.beginPath(); ctx.arc(sunX + 14, sunY - 8, 26, 0, Math.PI * 2); ctx.fill();
  }
  // clouds
  ctx.fillStyle = 'rgba(255,220,190,0.20)';
  for (let i = 0; i < 6; i++) {
    const cx = ((pseudo(i * 41) * 1400 + G.t * (4 + i)) % 1450) - 80;
    const cy = 46 + pseudo(i * 17) * 120;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(cx + k * 42 - 60, cy + Math.sin(k * 2.1) * 7, 52 - k * 6, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // mountain layers
  const ridge = (base, amp, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= W; x += 40) {
      const y = base - (Math.sin(x * 0.006 + seed) * 0.5 + 0.5) * amp - pseudo(seed * 100 + x / 40) * amp * 0.45;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON);
    ctx.closePath();
    ctx.fill();
  };
  ridge(HORIZON - 46, 120, pal.hill, 3);
  ridge(HORIZON - 8, 74, pal.hill2, 9);
  // pine silhouettes on far shore
  ctx.fillStyle = pal.hill2;
  for (let i = 0; i < 46; i++) {
    const px = pseudo(i * 53) * W;
    const ph = 22 + pseudo(i * 19) * 34;
    if (px > 300 && px < 980 && pseudo(i) > 0.4) continue;
    ctx.beginPath();
    ctx.moveTo(px, HORIZON - ph);
    ctx.lineTo(px - ph * 0.26, HORIZON);
    ctx.lineTo(px + ph * 0.26, HORIZON);
    ctx.closePath(); ctx.fill();
  }
  // far-shore lantern dots
  for (let i = 0; i < 14; i++) {
    const lx = 60 + pseudo(i * 61) * 1160;
    const ly = HORIZON - 6 - pseudo(i * 23) * 16;
    const fl = 0.75 + 0.25 * Math.sin(G.t * 7 + i * 2.4);
    ctx.fillStyle = `rgba(255,190,90,${0.85 * fl})`;
    ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,170,70,${0.20 * fl})`;
    ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWater(ctx, G, pal) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  pal.water.forEach((c, i) => g.addColorStop(i / (pal.water.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // sun/moon glitter path
  const sunX = 180 + G.dayT * 920;
  for (let i = 0; i < 70; i++) {
    const yy = HORIZON + 8 + pseudo(i * 31) * 330;
    const spread = 24 + (yy - HORIZON) * 0.55;
    const xx = sunX + (pseudo(i * 43 + Math.floor(G.t * 2)) - 0.5) * spread * 2;
    const wdt = 12 + pseudo(i * 7) * 42 * ((yy - HORIZON) / 330 + 0.3);
    ctx.fillStyle = `rgba(255,196,110,${0.10 + pseudo(i * 11) * 0.22})`;
    rr(ctx, xx - wdt / 2, yy, wdt, 3, 2);
    ctx.fill();
  }
  // drifting wave lines
  ctx.strokeStyle = 'rgba(190,220,235,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const yy = HORIZON + 18 + i * 15 + Math.sin(G.t * 0.9 + i) * 2;
    const off = (G.t * (10 + i % 5 * 4) + pseudo(i * 71) * 300) % 340;
    for (let x = -340 + off; x < W; x += 340) {
      ctx.beginPath();
      ctx.moveTo(x + pseudo(i) * 60, yy);
      ctx.quadraticCurveTo(x + 40, yy - 4, x + 84, yy);
      ctx.stroke();
    }
  }
  // light rays through the water column (cross-section read)
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const rx = 380 + i * 130 + Math.sin(G.t * 0.4 + i) * 18;
    const rg = ctx.createLinearGradient(rx, HORIZON, rx + 90, H);
    rg.addColorStop(0, 'rgba(255,220,160,0.20)');
    rg.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx, HORIZON); ctx.lineTo(rx + 54, HORIZON);
    ctx.lineTo(rx + 150, H - 90); ctx.lineTo(rx + 40, H - 90);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  for (const [dy, label] of [[392, 'SHALLOW 1m'], [500, 'MID 4m'], [612, 'DEEP 9m']]) {
    ctx.strokeStyle = 'rgba(220,240,250,0.18)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(400, dy); ctx.lineTo(990, dy); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, label, 986, dy - 12, 11, 'rgba(220,240,250,0.75)', 'right');
  }
  // underwater fish, coloured and readable
  for (let i = 0; i < 7; i++) {
    const sp = SPECIES[(i * 5 + 2) % SPECIES.length];
    const fx = ((pseudo(i * 83) * 1500 + G.t * (14 + i * 5) * (i % 2 ? -1 : 1)) % 1500 + 1500) % 1500 - 110;
    const fy = 430 + pseudo(i * 37) * 210;
    ctx.save();
    ctx.globalAlpha = i % 2 ? 0.34 : 0.55;
    drawFish(ctx, sp, fx, fy, 96 + i * 15, i % 2 ? -1 : 1, G.t + i, { silhouette: i % 2 === 1 });
    ctx.restore();
  }
  // lily pads + flowers
  for (let i = 0; i < 9; i++) {
    const lx = 420 + pseudo(i * 97) * 820;
    const ly = 560 + pseudo(i * 59) * 110 + Math.sin(G.t * 1.3 + i * 2) * 2;
    ctx.fillStyle = 'rgba(62,110,74,0.9)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 26, 8, 0, 0.25, Math.PI * 2 - 0.25); ctx.fill();
    if (i % 3 === 0) {
      ctx.fillStyle = '#f2a7c3';
      for (let p = 0; p < 5; p++) {
        ctx.beginPath();
        ctx.ellipse(lx + Math.cos(p * 1.26) * 6, ly - 5 + Math.sin(p * 1.26) * 3, 6, 4, p, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath(); ctx.arc(lx, ly - 5, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // ripples
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(210,235,245,${clamp(r.life, 0, 1) * 0.55})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.30, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.19, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (G.weather.id === 'mist') {
    for (let i = 0; i < 5; i++) {
      const my = HORIZON + 26 + i * 52;
      const mx = ((G.t * 16 + i * 340) % 1600) - 200;
      const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 330);
      mg.addColorStop(0, 'rgba(226,234,240,0.30)');
      mg.addColorStop(1, 'rgba(226,234,240,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - 340, my - 60, 680, 120);
    }
  }
  if (G.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,245,0.45)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 110; i++) {
      const rx = (pseudo(i * 101) * 1400 + G.t * 260) % 1400 - 60;
      const ry = (pseudo(i * 67) * 820 + G.t * 620) % 820;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17); ctx.stroke();
    }
  }
  if (G.weather.id === 'ember') {
    for (let i = 0; i < 46; i++) {
      const ex = (pseudo(i * 113) * 1400 + G.t * (34 + pseudo(i) * 40)) % 1400 - 60;
      const ey = 640 - ((pseudo(i * 79) * 560 + G.t * 30) % 560);
      ctx.fillStyle = `rgba(255,${150 + Math.floor(pseudo(i * 3) * 70)},70,${0.5 + 0.5 * Math.sin(G.t * 5 + i)})`;
      ctx.beginPath(); ctx.arc(ex, ey, 1.8 + pseudo(i * 7) * 2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawLantern(ctx, x, y, s, t, seed) {
  const fl = 0.82 + 0.18 * Math.sin(t * 9 + seed * 3.1);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 62 * s);
  glow.addColorStop(0, `rgba(255,196,96,${0.55 * fl})`);
  glow.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 66 * s, y - 66 * s, 132 * s, 132 * s);
  ctx.fillStyle = '#3a2c22';
  rr(ctx, x - 11 * s, y - 17 * s, 22 * s, 34 * s, 5 * s); ctx.fill();
  const body = ctx.createLinearGradient(x, y - 13 * s, x, y + 13 * s);
  body.addColorStop(0, '#ffe2a0');
  body.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = body;
  rr(ctx, x - 8 * s, y - 13 * s, 16 * s, 26 * s, 6 * s); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,20,0.7)';
  ctx.lineWidth = 1.4 * s;
  for (const dx of [-4, 0, 4]) {
    ctx.beginPath(); ctx.moveTo(x + dx * s, y - 13 * s); ctx.lineTo(x + dx * s, y + 13 * s); ctx.stroke();
  }
  ctx.fillStyle = '#2c2018';
  rr(ctx, x - 12 * s, y - 21 * s, 24 * s, 6 * s, 3 * s); ctx.fill();
  rr(ctx, x - 12 * s, y + 15 * s, 24 * s, 6 * s, 3 * s); ctx.fill();
}

function drawDockAndFisher(ctx, G) {
  // dock posts + deck
  ctx.fillStyle = '#4a3524';
  for (const px of [36, 150, 268, 352]) ctx.fillRect(px, DOCK_Y, 16, 120);
  ctx.fillStyle = 'rgba(20,26,48,0.35)';
  ctx.fillRect(0, DOCK_Y + 26, 386, 110);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#7a5636' : '#8a6440';
    rr(ctx, -6, DOCK_Y - 4 + i * 0, 392, 15, 3);
    ctx.fill();
    break;
  }
  ctx.strokeStyle = 'rgba(40,26,16,0.65)';
  ctx.lineWidth = 2;
  for (let x = 26; x < 386; x += 44) {
    ctx.beginPath(); ctx.moveTo(x, DOCK_Y - 4); ctx.lineTo(x, DOCK_Y + 11); ctx.stroke();
  }
  ctx.fillStyle = '#5d4128';
  ctx.fillRect(0, DOCK_Y + 11, 386, 9);
  // sign
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(58, DOCK_Y - 92, 9, 92);
  ctx.save();
  ctx.translate(62, DOCK_Y - 104);
  ctx.rotate(-0.04);
  rr(ctx, -56, -19, 122, 38, 7);
  ctx.fillStyle = '#6e4e2e'; ctx.fill();
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'EMBERWICK', 5, -6, 16, '#ffe2a0', 'center');
  text(ctx, 'LANTERN LAKE', 5, 10, 10, '#f7ecd4', 'center');
  ctx.restore();
  // lantern post by fisher
  ctx.fillStyle = '#3a2c22';
  ctx.fillRect(318, DOCK_Y - 168, 9, 168);
  ctx.fillRect(318, DOCK_Y - 168, 44, 8);
  drawLantern(ctx, 356, DOCK_Y - 138, 1.25, G.t, 1);
  // reflection
  ctx.fillStyle = 'rgba(255,180,80,0.20)';
  for (let i = 0; i < 7; i++) {
    const wdt = 34 - i * 3 + Math.sin(G.t * 3 + i * 2) * 7;
    rr(ctx, 356 - wdt / 2, DOCK_Y + 34 + i * 17, wdt, 4, 2); ctx.fill();
  }
  // crates + bucket with fish tails
  ctx.fillStyle = '#6e4e2e';
  rr(ctx, 96, DOCK_Y - 44, 52, 44, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,16,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(96, DOCK_Y - 44); ctx.lineTo(148, DOCK_Y); ctx.moveTo(148, DOCK_Y - 44); ctx.lineTo(96, DOCK_Y); ctx.stroke();
  ctx.fillStyle = '#546b7d';
  ctx.beginPath();
  ctx.moveTo(158, DOCK_Y - 38); ctx.lineTo(196, DOCK_Y - 38); ctx.lineTo(190, DOCK_Y); ctx.lineTo(164, DOCK_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8fae6b';
  for (const dx of [168, 184]) {
    ctx.beginPath();
    ctx.moveTo(dx, DOCK_Y - 38);
    ctx.quadraticCurveTo(dx - 9, DOCK_Y - 62, dx - 2, DOCK_Y - 66);
    ctx.quadraticCurveTo(dx + 5, DOCK_Y - 56, dx + 7, DOCK_Y - 38);
    ctx.fill();
  }
  // coiled rope
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(292, DOCK_Y - 6, 24 - i * 6, 7 - i * 1.6, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // ---- fisher (small, charming) ----
  const fx = FISHER_X;
  const fy = DOCK_Y - 4;
  const bob = Math.sin(G.t * 2.2) * 1.6;
  const lean = G.lean * 7;
  ctx.save();
  ctx.translate(fx, fy + bob * 0.3);
  ctx.scale(1.24, 1.24);
  // shadow
  ctx.fillStyle = 'rgba(10,12,28,0.4)';
  ctx.beginPath(); ctx.ellipse(4, 3, 42, 8, 0, 0, Math.PI * 2); ctx.fill();
  // legs + boots
  ctx.fillStyle = '#3d4a63';
  rr(ctx, -15, -46, 13, 42, 5); ctx.fill();
  rr(ctx, 5, -46, 13, 42, 5); ctx.fill();
  ctx.fillStyle = '#2c2018';
  rr(ctx, -19, -9, 20, 9, 4); ctx.fill();
  rr(ctx, 3, -9, 22, 9, 4); ctx.fill();
  ctx.save();
  ctx.rotate((lean * Math.PI) / 180 * 0.4);
  // coat
  const coat = ctx.createLinearGradient(0, -108, 0, -40);
  coat.addColorStop(0, '#2e7d7b');
  coat.addColorStop(1, '#1f5a5e');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-19, -42);
  ctx.quadraticCurveTo(-24, -88, -13, -104);
  ctx.quadraticCurveTo(0, -112, 15, -104);
  ctx.quadraticCurveTo(25, -86, 20, -42);
  ctx.quadraticCurveTo(0, -34, -19, -42);
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(-2, -104, 4, 60);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ffe2a0';
    ctx.beginPath(); ctx.arc(0, -92 + i * 17, 3, 0, Math.PI * 2); ctx.fill();
  }
  // scarf
  ctx.fillStyle = '#e06a2c';
  rr(ctx, -15, -112, 32, 11, 5); ctx.fill();
  ctx.save();
  ctx.translate(-13, -104);
  ctx.rotate(0.35 + Math.sin(G.t * 3) * 0.12);
  rr(ctx, -5, 0, 10, 30, 4); ctx.fill();
  ctx.restore();
  // head
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(2, -126, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8a87e';
  ctx.beginPath(); ctx.arc(11, -120, 5, 0, Math.PI * 2); ctx.fill(); // cheek
  ctx.fillStyle = '#1c1830';
  ctx.beginPath(); ctx.arc(10, -128, 2.6, 0, Math.PI * 2); ctx.fill(); // eye
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(11, -118, 5, 0.3, 1.7); ctx.stroke(); // smile
  // hat with lantern pin
  ctx.fillStyle = '#b5524f';
  ctx.beginPath(); ctx.ellipse(1, -140, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-15, -140);
  ctx.quadraticCurveTo(-13, -162, 2, -163);
  ctx.quadraticCurveTo(18, -162, 17, -140);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(-15, -146, 32, 6);
  drawLantern(ctx, 20, -152, 0.42, G.t, 5);
  ctx.restore();

  // arms + rod. Rod angle/bend by state.
  const handX = 22, handY = -88 + bob;
  let tipX = 150, tipY = -196;
  let bend = 8;
  if (G.screen === 'charging') { tipX = 92 - G.power * 60; tipY = -210 + G.power * 26; bend = 14 + G.power * 42; }
  else if (G.screen === 'casting') { tipX = 168; tipY = -176; bend = 20; }
  else if (G.screen === 'fight') { tipX = 132 + G.lean * 26; tipY = -204 + (G.fight ? G.fight.tension / G.fight.limit : 0) * 44; bend = 26 + (G.fight ? (G.fight.tension / G.fight.limit) * 58 : 0); }
  else if (G.screen === 'waiting' || G.screen === 'bite') { tipX = 146; tipY = -188 + Math.sin(G.t * 2) * 3; bend = 16; }
  ctx.strokeStyle = '#2e7d7b';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -96); ctx.quadraticCurveTo(24, -84, handX + 14, handY + 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -90); ctx.quadraticCurveTo(16, -76, handX + 4, handY + 16); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(handX + 14, handY + 8, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(handX + 4, handY + 16, 6, 0, Math.PI * 2); ctx.fill();
  // rod
  const midX = (handX + tipX) / 2 + 16;
  const midY = (handY + tipY) / 2 + bend;
  ctx.strokeStyle = '#6e4e2e';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(handX - 14, handY + 18);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#a87c4a';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(handX - 14, handY + 18);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  // reel
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath(); ctx.arc(handX + 2, handY + 24, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6e4e2e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  return { tipX: fx + tipX * 1.24, tipY: fy + tipY * 1.24 };
}

function drawLineAndBobber(ctx, G, tip) {
  const b = G.bobber;
  if (!b || !b.active) return;
  ctx.strokeStyle = 'rgba(247,236,212,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  const sag = G.screen === 'fight' ? 6 : 46;
  ctx.quadraticCurveTo((tip.tipX + b.x) / 2, Math.max(tip.tipY, b.y) + sag, b.x, b.y);
  ctx.stroke();
  if (G.screen !== 'fight') {
    // bobber: red/white with glow ring
    const dip = G.screen === 'bite' ? 7 : Math.sin(G.t * 3.2) * 2.4;
    ctx.fillStyle = 'rgba(255,120,90,0.30)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + dip + 4, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7f2e4';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0524d';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(b.x - 1.6, b.y + dip - 17, 3.2, 9);
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip - 18, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFightFish(ctx, G) {
  if (!G.fishOn || (G.screen !== 'fight' && G.screen !== 'caught')) return null;
  const sp = G.fishOn;
  const f = G.fight;
  const frac = f ? clamp(f.distance / f.startDistance, 0, 1.25) : 0.6;
  const baseX = 430 + frac * 290;
  const leap = G.screen === 'fight'
    ? Math.max(0, Math.sin(G.t * 1.7)) ** 2
    : 0.55;
  const fy = 520 - leap * 118 - (sp.rarity === 'legendary' ? 26 : 0);
  const len = sp.rarity === 'legendary' ? 392 : sp.rarity === 'epic' ? 348 : sp.rarity === 'rare' ? 300 : 244;
  // splash under fish
  ctx.fillStyle = 'rgba(220,240,250,0.75)';
  for (let i = 0; i < 26; i++) {
    const sx = baseX + (pseudo(i * 17 + Math.floor(G.t * 6)) - 0.5) * len * 0.72;
    const sy = 528 - pseudo(i * 23 + Math.floor(G.t * 6)) * (26 + leap * 66);
    ctx.beginPath(); ctx.arc(sx, sy, 2 + pseudo(i) * 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(220,240,250,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(baseX, 534, len * 0.42, 15, 0, 0, Math.PI * 2); ctx.stroke();
  const mouth = drawFish(ctx, sp, baseX, fy, len, -1, G.t, { tilt: -0.07 - leap * 0.13 });
  G.bobber = { active: true, x: mouth.mouthX, y: mouth.mouthY };
  // name banner
  const rar = rarityOf(sp.rarity);
  const phase = bossPhase(f);
  const label = phase ? `${sp.name.toUpperCase()}  •  ${G.fightKg.toFixed(1)} kg  •  BOSS PHASE ${phase}/3${phase >= 2 ? ' ENRAGED' : ''}` : `${sp.name.toUpperCase()}  •  ${rar.label}${G.fightKg ? `  •  ${G.fightKg.toFixed(1)} kg` : ''}`;
  ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
  const tw = ctx.measureText(label).width + 44;
  const bx = clamp(baseX - tw / 2, 360, 990 - tw);
  const by = fy - len * 0.30 - 58;
  panel(ctx, bx, by, tw, 42, 'rgba(16,20,42,0.88)', rar.color);
  text(ctx, label, bx + tw / 2, by + 22, 21, rar.color, 'center');
  return mouth;
}

function drawTopBar(ctx, G) {
  panel(ctx, 14, 12, 1252, 62);
  text(ctx, 'EMBERWICK ANGLER', 34, 34, 25, '#ffb84d');
  text(ctx, 'lantern lake • 24 species', 34, 58, 13, '#b9c2d8');
  const stats = [
    [`DAY ${G.save.day}`, dayClock(G.dayT)],
    [`${G.weather.icon} ${G.weather.label}`, G.phase.label],
    [`CAUGHT ${G.dayStats.caught}`, `total ${G.save.totalCaught}`],
    [`DAY WORTH ${G.dayStats.worth}c`, `best ${G.save.bestDayWorth}c`],
    [`COINS ${G.save.coins}c`, `journal ${journalCount(G.save)}/24`],
  ];
  let x = 330;
  for (const [a, b] of stats) {
    text(ctx, a, x, 33, 19, '#f7ecd4');
    text(ctx, b, x, 57, 13, '#9fb4cc');
    x += a.length > 13 ? 196 : 168;
  }
}

function drawMeter(ctx, G) {
  const x = 392, y = 122, w = 496, h = 70;
  panel(ctx, x, y, w, h);
  if (G.screen === 'fight' && G.fight) {
    const f = G.fight;
    const frac = clamp(f.tension / f.limit, 0, 1);
    text(ctx, 'LINE TENSION', x + 18, y + 17, 16, '#ffb84d');
    text(ctx, f.surge > 0 ? 'SURGE! F BRACE / RELEASE!' : G.reeling ? 'REELING…' : 'EASE OFF', x + w - 18, y + 17, 16,
      f.surge > 0 ? '#ff7a6b' : '#7fd08a', 'right');
    const bx = x + 18, bw = w - 36, by = y + 30;
    rr(ctx, bx, by, bw, 15, 7);
    ctx.fillStyle = '#232a4a'; ctx.fill();
    // zones
    rr(ctx, bx, by, bw * 0.62, 15, 7); ctx.fillStyle = 'rgba(90,190,120,0.5)'; ctx.fill();
    ctx.fillStyle = 'rgba(255,196,80,0.55)'; ctx.fillRect(bx + bw * 0.62, by, bw * 0.20, 15);
    ctx.fillStyle = 'rgba(224,82,77,0.65)'; ctx.fillRect(bx + bw * 0.82, by, bw * 0.18, 15);
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#7fd08a'); grad.addColorStop(0.62, '#ffd76b'); grad.addColorStop(1, '#e0524d');
    rr(ctx, bx, by, Math.max(12, bw * frac), 15, 7);
    ctx.fillStyle = grad; ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.fillRect(bx + bw * frac - 2, by - 4, 4, 23);
    text(ctx, `SNAP AT ${Math.round(f.limit)}`, bx + bw, by + 26, 11, '#ff9a8a', 'right');
    // distance + stamina mini bars
    text(ctx, `FISH ${f.distance.toFixed(0)}m`, bx, by + 26, 12, '#b9c2d8');
    rr(ctx, bx + 86, by + 20, 130, 8, 4); ctx.fillStyle = '#232a4a'; ctx.fill();
    rr(ctx, bx + 86, by + 20, 130 * (1 - f.stamina), 8, 4); ctx.fillStyle = '#5fb6e8'; ctx.fill();
    text(ctx, 'TIRED', bx + 224, by + 24, 11, '#9fb4cc');
  } else if (['charging', 'idle', 'title', 'shop', 'journal', 'caught', 'dayend', 'paused'].includes(G.screen)) {
    text(ctx, 'CAST POWER', x + 18, y + 17, 16, '#ffb84d');
    text(ctx, G.screen === 'charging' ? 'RELEASE TO CAST!' : 'HOLD SPACE / MOUSE', x + w - 18, y + 17, 15, '#b9c2d8', 'right');
    const bx = x + 18, bw = w - 36, by = y + 30;
    rr(ctx, bx, by, bw, 15, 7); ctx.fillStyle = '#232a4a'; ctx.fill();
    ctx.fillStyle = 'rgba(127,208,138,0.55)';
    ctx.fillRect(bx + bw * 0.77, by, bw * 0.10, 15); // perfect zone
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#5fb6e8'); grad.addColorStop(0.8, '#7fd08a'); grad.addColorStop(1, '#ffb84d');
    rr(ctx, bx, by, Math.max(10, bw * G.power), 15, 7); ctx.fillStyle = grad; ctx.fill();
    text(ctx, 'PERFECT', bx + bw * 0.82, by + 26, 11, '#7fd08a', 'center');
    text(ctx, `ROD ${SHOP.rod[G.save.tiers.rod].name} • BAIT ${SHOP.bait[G.save.tiers.bait].name}`, bx, by + 26, 12, '#b9c2d8');
  } else {
    text(ctx, G.screen === 'bite' ? '★ BITE! HOOK NOW! ★' : 'WATCH THE BOBBER…', x + w / 2, y + 20, 21,
      G.screen === 'bite' ? '#ffd76b' : '#b9c2d8', 'center');
    text(ctx, G.screen === 'bite' ? 'SPACE / CLICK — before it spits the bait' : 'nibbles lie • the big dip tells the truth',
      x + w / 2, y + 42, 13, '#9fb4cc', 'center');
  }
}

function drawSidePanel(ctx, G) {
  const x = 1004, y = 122, w = 262, h = 438;
  panel(ctx, x, y, w, h);
  text(ctx, 'CATCH LOG', x + 18, y + 26, 19, '#ffb84d');
  pill(ctx, `${G.dayStats.caught} TODAY`, x + w - 118, y + 26, '#2e7d7b', '#f7ecd4', 13);
  const log = G.dayStats.log;
  if (log.length === 0) {
    text(ctx, 'No fish yet today.', x + 18, y + 62, 15, '#9fb4cc');
    text(ctx, 'Cast into the lantern light.', x + 18, y + 84, 13, '#7e90ac');
  }
  log.slice(0, 3).forEach((entry, i) => {
    const sp = SPECIES.find((s) => s.id === entry.speciesId);
    const ry = y + 58 + i * 42;
    rr(ctx, x + 12, ry - 17, w - 24, 36, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    drawFish(ctx, sp, x + 52, ry + 1, 48, 1, G.t + i);
    text(ctx, sp.name, x + 80, ry - 6, 14.5, rarityOf(sp.rarity).color);
    text(ctx, `${entry.kg.toFixed(1)} kg • ${entry.value}c`, x + 80, ry + 11, 12.5, '#b9c2d8');
  });
  const shopY = y + 190;
  ctx.strokeStyle = 'rgba(255,184,77,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + 16, shopY - 14); ctx.lineTo(x + w - 16, shopY - 14); ctx.stroke();
  text(ctx, 'DAY CONTRACTS', x + 18, shopY + 2, 15, '#ffb84d');
  (G.contracts || []).forEach((c, i) => {
    const prog = Math.min(contractProgress(c, G.dayStats, G.streak || 0), c.target);
    const done = prog >= c.target;
    text(ctx, `${done ? '✓' : '○'} ${c.label.replace(' before sleep','')}`, x + 18, shopY + 22 + i * 19, 12, done ? '#7fd08a' : '#e8e2d0');
    text(ctx, `${prog}/${c.target} +${c.reward}c`, x + w - 18, shopY + 22 + i * 19, 11.5, '#ffd76b', 'right');
  });
  const leagueY = shopY + 86;
  text(ctx, 'RIVAL LEAGUE  [L]', x + 18, leagueY, 15, '#ffb84d');
  leagueStandings(G.save.leaguePts || 0, G.rivals || []).slice(0, 5).forEach((r, i) => {
    text(ctx, `${r.rank}. ${r.you ? '★ You' : r.name}`, x + 18, leagueY + 20 + i * 18, 13, r.you ? '#ffd76b' : '#c9d4e8');
    text(ctx, `${r.pts} pts`, x + w - 18, leagueY + 20 + i * 18, 12.5, r.you ? '#ffd76b' : '#9fb4cc', 'right');
  });
    rr(ctx, x + 14, y + h - 48, w - 28, 36, 10);
  ctx.fillStyle = 'rgba(255,184,77,0.18)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `DAY WORTH  ${G.dayStats.worth}c`, x + w / 2, y + h - 29, 17, '#ffd76b', 'center');
}

function drawQuestAndPrompt(ctx, G) {
  const q = G.quest;
  const prog = questProgress(q, G.dayStats);
  const done = G.dayStats.questPaid;
  panel(ctx, 14, 574, 470, 52, done ? 'rgba(30,70,46,0.88)' : 'rgba(16,20,42,0.85)');
  text(ctx, done ? '★ QUEST DONE' : 'QUEST', 32, 592, 14, done ? '#7fd08a' : '#ffb84d');
  text(ctx, q.label, 32, 613, 16.5, '#f7ecd4');
  const shown = q.kind === 'big' ? prog.toFixed(1) : Math.floor(prog);
  text(ctx, `${shown}/${q.target}  •  +${q.reward}c`, 466, 602, 16, '#ffd76b', 'right');
  // prompt
  const prompts = {
    title: 'ENTER / CLICK — start fishing',
    idle: 'HOLD SPACE cast • 1-6 spots • Q/W/E/R bait • L league • S shop',
    charging: 'RELEASE in the green PERFECT zone!',
    casting: '…',
    waiting: 'Wait for the big dip…  (X reel in early)',
    bite: '★ SPACE / CLICK — HOOK IT! ★',
    fight: 'HOLD SPACE reel • F brace surge • A/D lean • release in red',
    caught: 'SPACE / CLICK — keep fishing',
    shop: '1/2/3 buy • S or ESC close',
    journal: 'J or ESC close',
    league: 'L or ESC close • catch to climb the league',
    paused: 'P / ESC resume',
    dayend: 'ENTER — next day',
  };
  const prompt = prompts[G.screen] || '';
  if (prompt) {
    ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(prompt).width + 40;
    panel(ctx, 786 - tw / 2, 634, tw, 38, 'rgba(16,20,42,0.88)');
    text(ctx, prompt, 786, 654, 15.5, '#f7ecd4', 'center');
  }
  if (G.message && G.t < G.messageUntil) {
    ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(G.message).width + 48;
    panel(ctx, 640 - tw / 2, 198, tw, 46, 'rgba(60,32,20,0.9)', '#ffb84d');
    text(ctx, G.message, 640, 222, 24, '#ffd76b', 'center');
  }
}

function drawJournalStrip(ctx, G) {
  panel(ctx, 14, 684, 1252, 102);
  text(ctx, `JOURNAL ${journalCount(G.save)}/24  [J]`, 32, 706, 16, '#ffb84d');
  text(ctx, 'common → legendary', 1248, 706, 12.5, '#9fb4cc', 'right');
  SPECIES.forEach((sp, i) => {
    const cx = 52 + i * 50.5;
    const cy = 748;
    const got = (G.save.journal[sp.id]?.count || 0) > 0;
    rr(ctx, cx - 23, cy - 24, 46, 48, 9);
    ctx.fillStyle = got ? 'rgba(255,184,77,0.14)' : 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.strokeStyle = got ? rarityOf(sp.rarity).color : 'rgba(150,165,190,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.save();
    if (!got) ctx.globalAlpha = 0.55;
    drawFish(ctx, sp, cx, cy - 3, 34, 1, G.t + i * 0.7, { silhouette: !got });
    ctx.restore();
    text(ctx, got ? `x${G.save.journal[sp.id].count}` : '?', cx, cy + 17, 11.5, got ? '#ffd76b' : '#7e90ac', 'center');
  });
}

function drawReeds(ctx, G) {
  for (const side of [0, 1]) {
    for (let i = 0; i < 16; i++) {
      const bx = side ? W - pseudo(i * 31 + side) * 90 : pseudo(i * 31) * 70;
      const bh = 90 + pseudo(i * 47) * 130;
      const sway = Math.sin(G.t * 1.6 + i) * 7;
      ctx.strokeStyle = i % 3 ? 'rgba(46,92,66,0.95)' : 'rgba(70,124,84,0.95)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(bx, H - 96);
      ctx.quadraticCurveTo(bx + sway * 0.4, H - 96 - bh * 0.6, bx + sway, H - 96 - bh);
      ctx.stroke();
      if (i % 4 === 0) {
        ctx.fillStyle = '#6e4e2e';
        rr(ctx, bx + sway - 4, H - 96 - bh - 22, 8, 26, 4); ctx.fill();
      }
    }
  }
  // floating lanterns
  for (let i = 0; i < 4; i++) {
    const lx = 520 + i * 150 + Math.sin(G.t * 0.6 + i * 2.2) * 12;
    const ly = 586 + (i % 2) * 34 + Math.sin(G.t * 1.8 + i) * 3;
    ctx.fillStyle = 'rgba(255,180,80,0.16)';
    ctx.beginPath(); ctx.ellipse(lx, ly + 20, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawLantern(ctx, lx, ly, 0.72, G.t, i + 8);
  }
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}


function drawSpotTabs(ctx, G) {
  SPOTS.forEach((spot, i) => {
    const x = 14 + i * 162, y = 82, w = 154, h = 32;
    const active = G.spotId === spot.id;
    rr(ctx, x, y, w, h, 9);
    ctx.fillStyle = active ? '#e07a3f' : 'rgba(16,20,42,0.82)';
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd76b' : 'rgba(255,184,77,0.45)';
    ctx.lineWidth = active ? 2.4 : 1.4;
    ctx.stroke();
    text(ctx, `${i + 1} ${spot.name}`, x + w / 2, y + 12, 13.5, active ? '#fff8e8' : '#e8e2d0', 'center');
    text(ctx, spot.note, x + w / 2, y + 25, 10, active ? '#ffe2a0' : '#9fb4cc', 'center');
  });
  // shoal + streak + market chips, right of tabs
  const shoal = G.shoal || { active: false, left: 0 };
  panel(ctx, 996, 82, 270, 32, shoal.active ? 'rgba(20,90,80,0.92)' : 'rgba(16,20,42,0.82)', shoal.active ? '#7fe0d4' : 'rgba(255,184,77,0.45)');
  text(ctx, shoal.active ? `≈ SHOAL RUSH ${shoal.left}s · rarer fish!` : `≈ shoal in ${shoal.left}s · streak ×${G.streak || 0}`,
    1131, 99, 12.5, shoal.active ? '#d8fff4' : '#b9c2d8', 'center');
  if ((G.streak || 0) >= 2) {
    pill(ctx, `★ STREAK ×${G.streak} · pays ×${streakMultiplier(G.streak).toFixed(2)}`, 14, 132, '#ffb84d', '#1c1830', 14);
  }
  if (G.market) {
    pill(ctx, `Market: ${G.market.name} ×${G.market.mult} today`, 14, 164, 'rgba(16,20,42,0.88)', '#ffd76b', 13);
  }
}

function drawBaitHotbar(ctx, G) {
  BAITS.forEach((b, i) => {
    const x = 14 + i * 118, y = 634, w = 110, h = 38;
    const active = G.baitId === b.id;
    const count = G.save.baits?.[b.id] ?? 0;
    rr(ctx, x, y, w, h, 9);
    ctx.fillStyle = active ? '#2e7d7b' : 'rgba(16,20,42,0.88)';
    ctx.fill();
    ctx.strokeStyle = active ? '#7fe0d4' : 'rgba(255,184,77,0.45)';
    ctx.lineWidth = active ? 2.4 : 1.4;
    ctx.stroke();
    text(ctx, `${b.name} ×${count}`, x + w / 2, y + 13, 12.5, count ? '#f7ecd4' : '#ff9a8a', 'center');
    text(ctx, `key ${b.key} · ${b.note}`, x + w / 2, y + 28, 10, '#b9c2d8', 'center');
  });
}

function drawLeague(ctx, G) {
  dim(ctx);
  panel(ctx, 240, 100, 800, 520, 'rgba(14,18,40,0.95)');
  text(ctx, 'RIVAL LEAGUE — LANTERN DERBY', 640, 142, 32, '#ffb84d', 'center');
  text(ctx, `Day ${G.save.day} · ${spotById(G.spotId).name} · Market: ${G.market?.name} ×${G.market?.mult} · streak ×${G.streak || 0}`, 640, 176, 16, '#b9c2d8', 'center');
  leagueStandings(G.save.leaguePts || 0, G.rivals || []).forEach((r, i) => {
    const y = 212 + i * 48;
    rr(ctx, 300, y - 22, 680, 44, 11);
    ctx.fillStyle = r.you ? 'rgba(255,184,77,0.22)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = r.you ? '#ffb84d' : 'rgba(150,165,190,0.35)';
    ctx.lineWidth = r.you ? 2.4 : 1.4;
    ctx.stroke();
    text(ctx, `#${r.rank}`, 336, y, 22, r.you ? '#ffd76b' : '#9fb4cc', 'center');
    text(ctx, r.you ? '★ You — Emberwick Angler' : r.name, 386, y, 20, r.you ? '#ffd76b' : '#f7ecd4');
    text(ctx, `${r.pts} pts`, 946, y, 20, r.you ? '#ffd76b' : '#c9d4e8', 'right');
  });
  text(ctx, 'DAY CONTRACTS', 640, 522, 16, '#ffb84d', 'center');
  (G.contracts || []).forEach((c, i) => {
    const prog = Math.min(contractProgress(c, G.dayStats, G.streak || 0), c.target);
    text(ctx, `${prog >= c.target ? '✓' : '○'} ${c.label}  ${prog}/${c.target}  +${c.reward}c`, 640, 546 + i * 21, 14.5,
      prog >= c.target ? '#7fd08a' : '#e8e2d0', 'center');
  });
}

// ---------- overlays ----------
function dim(ctx) {
  ctx.fillStyle = 'rgba(8,10,26,0.55)';
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, G) {
  dim(ctx);
  panel(ctx, 300, 118, 680, 430, 'rgba(14,18,40,0.92)');
  text(ctx, 'EMBERWICK', 640, 182, 64, '#ffb84d', 'center');
  text(ctx, 'A N G L E R', 640, 232, 34, '#f7ecd4', 'center');
  text(ctx, 'Cast by lantern light. Fight the line, not the fish.', 640, 272, 17, '#b9c2d8', 'center');
  const rows = [
    ['HOLD + RELEASE', 'charge the cast — land in PERFECT'],
    ['SPACE on the dip', 'hook the bite before it spits'],
    ['HOLD / RELEASE', 'reel the tension, ease off in the red'],
    ['← → lean', 'counter the surge or the line snaps'],
    ['1-6 spots • Q/W/E/R bait', '6 spots, 4 baits, shoal rushes'],
    ['L league • S shop • J journal', 'beat 5 rivals • contracts • 24 species'],
  ];
  rows.forEach(([a, b], i) => {
    const y = 308 + i * 32;
    pill(ctx, a, 372, y, '#2e7d7b', '#f7ecd4', 14);
    text(ctx, b, 560, y, 16, '#f7ecd4');
  });
  const pulse = 0.75 + 0.25 * Math.sin(G.t * 4);
  ctx.globalAlpha = pulse;
  pill(ctx, '▶  ENTER / CLICK — CAST OFF', 640 - 150, 512, '#ffb84d', '#1c1830', 19);
  ctx.globalAlpha = 1;
  if (G.save.board.length) {
    text(ctx, 'BEST DAYS', 640, 578, 15, '#ffb84d', 'center');
    G.save.board.slice(0, 3).forEach((b, i) => {
      text(ctx, `Day ${b.day} — ${b.worth}c  (${b.caught} fish)`, 640, 604 + i * 24, 15, '#b9c2d8', 'center');
    });
  }
}

function drawShop(ctx, G) {
  dim(ctx);
  panel(ctx, 190, 110, 900, 480, 'rgba(14,18,40,0.95)');
  text(ctx, 'EMBERWICK TACKLE SHOP', 640, 152, 34, '#ffb84d', 'center');
  text(ctx, `COINS ${G.save.coins}c   •   day worth banks at dusk   •   press 1 / 2 / 3 or click a card`, 640, 188, 16, '#b9c2d8', 'center');
  const kinds = [['rod', 'ROD — cast range', '1'], ['line', 'LINE — tension limit', '2'], ['bait', 'BAIT — rare odds', '3']];
  kinds.forEach(([kind, label, key], col) => {
    const x = 222 + col * 292;
    const tier = G.save.tiers[kind];
    const next = tier + 1 < SHOP[kind].length ? SHOP[kind][tier + 1] : null;
    panel(ctx, x, 216, 268, 300, 'rgba(255,255,255,0.05)', next && G.save.coins >= next.cost ? '#7fd08a' : 'rgba(150,165,190,0.4)');
    text(ctx, label, x + 134, 244, 17, '#f7ecd4', 'center');
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p <= tier ? '#ffb84d' : '#39406b';
      ctx.beginPath(); ctx.arc(x + 74 + p * 30, 276, 9, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${p + 1}`, x + 74 + p * 30, 277, 11, p <= tier ? '#1c1830' : '#9fb4cc', 'center');
    }
    text(ctx, 'NOW', x + 134, 308, 12, '#9fb4cc', 'center');
    text(ctx, SHOP[kind][tier].name, x + 134, 334, 19, '#ffd76b', 'center');
    text(ctx, SHOP[kind][tier].note, x + 134, 360, 14, '#b9c2d8', 'center');
    if (next) {
      text(ctx, 'NEXT', x + 134, 396, 12, '#9fb4cc', 'center');
      text(ctx, next.name, x + 134, 422, 18, '#7fd08a', 'center');
      text(ctx, next.note, x + 134, 446, 14, '#b9c2d8', 'center');
      pill(ctx, `[${key}] BUY — ${next.cost}c`, x + 134 - 78, 484, G.save.coins >= next.cost ? '#ffb84d' : '#39406b',
        G.save.coins >= next.cost ? '#1c1830' : '#9fb4cc', 16);
    } else {
      pill(ctx, '★ MAX TIER ★', x + 134 - 70, 440, '#ffb84d', '#1c1830', 16);
    }
  });
  text(ctx, 'BAIT RESTOCK +5:', 250, 540, 14, '#ffb84d');
  BAITS.forEach((b, i) => {
    pill(ctx, `[${4 + i}] ${b.name} ×${G.save.baits?.[b.id] ?? 0} · ${b.cost * 5}c`, 352 + i * 164, 540, '#2e7d7b', '#f7ecd4', 11.5);
  });
  text(ctx, 'S / ESC — back to the dock', 640, 572, 15, '#9fb4cc', 'center');
}

function drawJournal(ctx, G) {
  dim(ctx);
  panel(ctx, 120, 84, 1040, 540, 'rgba(14,18,40,0.95)');
  text(ctx, `SPECIES JOURNAL — ${journalCount(G.save)}/24 LOGGED`, 640, 124, 30, '#ffb84d', 'center');
  text(ctx, 'Phase + weather + bait + long casts change who bites. Legendaries hunt at dusk and misty night.', 640, 154, 15, '#b9c2d8', 'center');
  SPECIES.forEach((sp, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const x = 148 + col * 166, y = 176 + row * 108;
    const j = G.save.journal[sp.id];
    const got = (j?.count || 0) > 0;
    panel(ctx, x, y, 154, 98, got ? 'rgba(255,184,77,0.10)' : 'rgba(255,255,255,0.04)',
      got ? rarityOf(sp.rarity).color : 'rgba(150,165,190,0.35)');
    ctx.save();
    if (!got) ctx.globalAlpha = 0.6;
    drawFish(ctx, sp, x + 77, y + 34, 104, 1, G.t + i, { silhouette: !got });
    ctx.restore();
    text(ctx, got ? sp.name : '???', x + 77, y + 68, 14, got ? rarityOf(sp.rarity).color : '#7e90ac', 'center');
    text(ctx, got ? `${rarityOf(sp.rarity).label} • x${j.count} • best ${j.bestKg.toFixed(1)}kg`
      : `${rarityOf(sp.rarity).label} • ${sp.phase}/${sp.weather}`, x + 77, y + 86, 11.5, '#9fb4cc', 'center');
  });
  text(ctx, 'J / ESC — back to the dock', 640, 600, 15, '#9fb4cc', 'center');
}

function drawCaught(ctx, G) {
  if (!G.caughtCard) return;
  const { sp, kg, value, isNew, grade } = G.caughtCard;
  dim(ctx);
  const rar = rarityOf(sp.rarity);
  panel(ctx, 330, 150, 620, 400, 'rgba(14,18,40,0.94)', rar.color);
  text(ctx, grade || 'LANDED!', 640, 192, 24, '#7fd08a', 'center');
  drawFish(ctx, sp, 640, 292, sp.rarity === 'legendary' ? 430 : 360, 1, G.t);
  text(ctx, sp.name.toUpperCase(), 640, 398, 36, rar.color, 'center');
  text(ctx, `${rar.label}  •  ${'★'.repeat(rar.stars)}${'☆'.repeat(5 - rar.stars)}  •  ${kg.toFixed(1)} kg  •  ${value}c`, 640, 434, 19, '#f7ecd4', 'center');
  text(ctx, sp.blurb, 640, 466, 15.5, '#b9c2d8', 'center');
  if (isNew) pill(ctx, '★ NEW SPECIES LOGGED ★', 640 - 118, 506, '#ffb84d', '#1c1830', 16);
  text(ctx, `CAUGHT TODAY ${G.dayStats.caught}   •   DAY WORTH ${G.dayStats.worth}c`, 640, 540, 16, '#ffd76b', 'center');
}

function drawDayEnd(ctx, G) {
  dim(ctx);
  panel(ctx, 360, 150, 560, 420, 'rgba(14,18,40,0.95)');
  text(ctx, `DAY ${G.save.day - 1} — LANTERNS OUT`, 640, 204, 32, '#ffb84d', 'center');
  const rows = [
    ['Fish caught', `${G.lastDay?.caught ?? 0}`],
    ['Day worth banked', `${G.lastDay?.worth ?? 0}c`],
    ['Biggest fish', `${(G.lastDay?.biggestKg ?? 0).toFixed(1)} kg`],
    ['Species today', `${G.lastDay?.species ?? 0}`],
    ['Coins now', `${G.save.coins}c`],
    ['Journal', `${journalCount(G.save)}/24`],
  ];
  rows.forEach(([a, b], i) => {
    const y = 256 + i * 40;
    text(ctx, a, 440, y, 18, '#b9c2d8');
    text(ctx, b, 840, y, 20, '#f7ecd4', 'right');
  });
  pill(ctx, `▶ ENTER — DAY ${G.save.day}`, 640 - 104, 522, '#ffb84d', '#1c1830', 18);
}

export function draw(ctx, G) {
  const pal = PALETTES[G.phase.id] || PALETTES.dusk;
  drawSky(ctx, G, pal);
  drawWater(ctx, G, pal);
  const mouth = drawFightFish(ctx, G);
  const tip = drawDockAndFisher(ctx, G);
  if (G.screen === 'fight' || G.screen === 'waiting' || G.screen === 'bite' || G.screen === 'casting') {
    drawLineAndBobber(ctx, G, tip);
  }
  drawReeds(ctx, G);
  drawParticles(ctx, G);
  drawTopBar(ctx, G);
  drawSpotTabs(ctx, G);
  drawMeter(ctx, G);
  drawBaitHotbar(ctx, G);
  drawSidePanel(ctx, G);
  drawQuestAndPrompt(ctx, G);
  drawJournalStrip(ctx, G);
  if (G.screen === 'title') drawTitle(ctx, G);
  else if (G.screen === 'shop') drawShop(ctx, G);
  else if (G.screen === 'journal') drawJournal(ctx, G);
  else if (G.screen === 'league') drawLeague(ctx, G);
  else if (G.screen === 'caught') drawCaught(ctx, G);
  else if (G.screen === 'dayend') drawDayEnd(ctx, G);
  else if (G.screen === 'paused') {
    dim(ctx);
    panel(ctx, 490, 300, 300, 150, 'rgba(14,18,40,0.94)');
    text(ctx, 'PAUSED', 640, 352, 36, '#ffb84d', 'center');
    text(ctx, 'P / ESC — resume • M mute', 640, 398, 16, '#b9c2d8', 'center');
  }
  if (G.screen === 'bite') {
    const pulse = 0.5 + 0.5 * Math.sin(G.t * 16);
    ctx.strokeStyle = `rgba(255,215,107,${0.35 + pulse * 0.5})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, W - 8, H - 8);
  }
  return mouth;
}
