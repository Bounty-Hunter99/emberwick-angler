// Emberwick Angler renderer: layered dusk-lantern lake, giant labelled fish,
// dense HUD (tension, catch log, shop, journal strip, quest). Canvas 1280x800.

import { BAITS, MASTERY_NODES, RANKS, RARITIES, RECIPES, SHOP, SPECIES, SPOTS } from './data.js';
import { anglerRank, bossPhase, canCraft, clamp, comboBreakdown, contractProgress, dayClock, derbyStandings, journalCount, leagueStandings, masteryState, moonPhase, poolOdds, questProgress, rarityOf, spotById, tideAt, tideChart, trophyWall, weatherForecast } from './logic.js';

export const W = 1280;
export const H = 800;
const HORIZON = 318;
const DOCK_Y = 516;
const FISHER_X = 206;
const FISHER_S = 1.68;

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


function panel(ctx, x, y, w, h, fill = 'rgba(16,20,42,0.86)', stroke = 'rgba(255,184,77,0.55)') {
  rr(ctx, x, y, w, h, 14);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, fill);
  g.addColorStop(1, 'rgba(8,10,28,0.90)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  rr(ctx, x + 3, y + 3, w - 6, Math.min(20, h - 6), 10);
  ctx.fillStyle = 'rgba(255,230,180,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  rr(ctx, x + 4, y + 4, w - 8, h - 8, 11);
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
  const big = len > 90; // detail pass only where it can be read
  // tail fin (deep fork, translucent membrane, ray bones, wagging)
  ctx.save();
  ctx.translate(-len * 0.42, 0);
  ctx.rotate(wag);
  ctx.globalAlpha = opts.silhouette ? 1 : 0.88;
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-len * 0.22, -hgt * 0.70, -len * 0.30, -hgt * 0.86);
  ctx.quadraticCurveTo(-len * 0.17, -hgt * 0.12, -len * 0.19, 0);
  ctx.quadraticCurveTo(-len * 0.17, hgt * 0.12, -len * 0.30, hgt * 0.86);
  ctx.quadraticCurveTo(-len * 0.22, hgt * 0.70, 0, 0);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,235,200,0.45)';
  ctx.lineWidth = Math.max(1, len * 0.006);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(-len * 0.02, 0);
    ctx.quadraticCurveTo(-len * 0.16, i * hgt * 0.18, -len * (0.20 + Math.abs(i) * 0.028), i * hgt * 0.27); ctx.stroke();
  }
  ctx.restore();
  // dorsal fin: spined sail, translucent, ember rim on crown/glow fish
  ctx.save();
  ctx.globalAlpha = opts.silhouette ? 1 : 0.9;
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.22, -hgt * 0.32);
  ctx.quadraticCurveTo(-len * 0.10, -hgt * 0.82, len * 0.06, -hgt * 0.86);
  ctx.quadraticCurveTo(len * 0.20, -hgt * 0.66, len * 0.24, -hgt * 0.36);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.24, -len * 0.22, -hgt * 0.32);
  ctx.fill();
  ctx.restore();
  if (big && !opts.silhouette) {
    ctx.strokeStyle = sp.pattern === 'crown' || sp.pattern === 'glow'
      ? 'rgba(255,190,90,0.85)' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = Math.max(1.4, len * 0.007);
    for (let i = 0; i < 6; i++) {
      const sx = len * (-0.18 + i * 0.075);
      const top = -hgt * (0.52 + Math.sin(i / 5 * Math.PI) * 0.32);
      ctx.beginPath(); ctx.moveTo(sx, -hgt * 0.30);
      ctx.quadraticCurveTo(sx + len * 0.02, top + hgt * 0.16, sx + len * 0.035, top); ctx.stroke();
    }
    // anal fin underneath, mirrored sail
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.26, hgt * 0.30);
    ctx.quadraticCurveTo(-len * 0.10, hgt * 0.74, len * 0.02, hgt * 0.44);
    ctx.quadraticCurveTo(-len * 0.12, hgt * 0.26, -len * 0.26, hgt * 0.30);
    ctx.fill();
    ctx.restore();
  }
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
  grad.addColorStop(0, sp.fin);
  grad.addColorStop(0.28, sp.body);
  grad.addColorStop(0.62, sp.body);
  grad.addColorStop(0.86, sp.belly);
  grad.addColorStop(1, sp.belly);
  bodyPath();
  ctx.fillStyle = opts.silhouette ? '#1a2138' : grad;
  ctx.fill();
  ctx.save();
  bodyPath();
  ctx.clip();
  if (!opts.silhouette) {
    // belly sheen + top rim light (lantern side)
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath(); ctx.ellipse(len * 0.05, hgt * 0.30, len * 0.40, hgt * 0.30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,150,0.28)';
    ctx.beginPath(); ctx.ellipse(len * 0.02, -hgt * 0.42, len * 0.42, hgt * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    // layered scales: shadow arc under a highlight arc, 2 offset passes
    const sr = len * (big ? 0.042 : 0.055);
    for (let pass = 0; pass < 2; pass++) {
      for (let row = -4; row <= 4; row++) {
        for (let col = -6; col <= 6; col++) {
          const sx = col * sr * 1.18 + (row % 2 ? sr * 0.59 : 0) + pass * sr * 0.3;
          const sy = row * sr * 0.92 + pass * sr * 0.22;
          ctx.strokeStyle = pass ? 'rgba(255,240,210,0.34)' : 'rgba(24,20,44,0.30)';
          ctx.lineWidth = Math.max(1, len * 0.005);
          ctx.beginPath(); ctx.arc(sx, sy, sr, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
        }
      }
    }
    if (big) {
      // lateral line: dotted glow seam head to tail
      ctx.fillStyle = sp.pattern === 'crown' || sp.pattern === 'glow'
        ? 'rgba(255,205,110,0.9)' : 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 18; i++) {
        const lx = len * (0.34 - i * 0.044);
        const ly = Math.sin(i * 0.55 + t * 3) * hgt * 0.03 - hgt * 0.02;
        ctx.beginPath(); ctx.arc(lx, ly, Math.max(1.4, len * 0.007), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (big) {
      // iridescent scale sheen: alternating cyan/magenta glints
      for (let i = 0; i < 26; i++) {
        const sx = (pseudo(i * 17 + 5) - 0.5) * len * 0.72;
        const sy = (pseudo(i * 23 + 9) - 0.5) * hgt * 0.62;
        ctx.fillStyle = i % 2 ? 'rgba(127,224,212,0.20)' : 'rgba(242,167,195,0.18)';
        ctx.beginPath(); ctx.ellipse(sx, sy, len * 0.030, hgt * 0.055, -0.4, 0, Math.PI * 2); ctx.fill();
      }
      // cheek blush, charming boss
      ctx.fillStyle = 'rgba(255,140,120,0.35)';
      ctx.beginPath(); ctx.ellipse(len * 0.30, hgt * 0.16, len * 0.045, hgt * 0.10, 0, 0, Math.PI * 2); ctx.fill();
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
      for (let i = 0; i < 22; i++) {
        const sx = (pseudo(i * 3 + sp.id.length) - 0.5) * len * 0.78;
        const sy = (pseudo(i * 7 + 2) - 0.5) * hgt * 0.72;
        const pulse = 0.72 + 0.28 * Math.sin(t * 4 + i * 1.7);
        if (sp.pattern !== 'spots' && big) {
          ctx.fillStyle = `rgba(255,170,70,${0.30 * pulse})`;
          ctx.beginPath(); ctx.arc(sx, sy, len * 0.034 * pulse, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = sp.pattern === 'spots' ? 'rgba(20,26,48,0.35)' : `rgba(255,236,180,${0.9 * pulse})`;
        ctx.beginPath(); ctx.arc(sx, sy, len * (0.011 + pseudo(i) * 0.015), 0, Math.PI * 2); ctx.fill();
      }
    }
    // gill plate: cheek shade, double arc, ember edge on boss fish
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.ellipse(len * 0.34, 0, len * 0.13, hgt * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    for (const [off, col, lw] of [[0, 'rgba(20,26,48,0.55)', 0.010], [-0.035, 'rgba(255,235,200,0.5)', 0.005]]) {
      ctx.strokeStyle = sp.pattern === 'crown' && off ? 'rgba(255,190,90,0.9)' : col;
      ctx.lineWidth = Math.max(1.4, len * lw);
      ctx.beginPath();
      ctx.arc(len * (0.30 + off), 0, hgt * 0.44, -1.18, 1.18);
      ctx.stroke();
    }
  }
  ctx.restore();
  bodyPath();
  ctx.strokeStyle = 'rgba(14,16,34,0.55)';
  ctx.lineWidth = Math.max(1.5, len * 0.007);
  ctx.stroke();
  // pectoral fin: translucent fan with rays, rowing
  ctx.save();
  ctx.translate(len * 0.16, hgt * 0.20);
  ctx.rotate(0.7 + wag * 1.8);
  ctx.globalAlpha = opts.silhouette ? 1 : 0.88;
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.ellipse(0, hgt * 0.18, len * 0.055, hgt * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (big && !opts.silhouette) {
    ctx.strokeStyle = 'rgba(255,235,200,0.55)';
    ctx.lineWidth = Math.max(1.2, len * 0.005);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(i * len * 0.018, hgt * 0.20, i * len * 0.026, hgt * 0.42); ctx.stroke();
    }
  }
  ctx.restore();
  if (!opts.silhouette) {
    // eye: iris ring, pupil, twin highlights, boss brow
    const ex = len * 0.35, ey = -hgt * 0.17, er = Math.max(2.5, len * (big ? 0.030 : 0.024));
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath(); ctx.arc(ex, ey, er * 1.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sp.pattern === 'crown' ? '#e06a2c' : '#386b84';
    ctx.beginPath(); ctx.arc(ex + er * 0.18, ey, er * 0.98, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16122a';
    ctx.beginPath(); ctx.arc(ex + er * 0.30, ey, er * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex + er * 0.55, ey - er * 0.40, er * 0.30, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex - er * 0.05, ey + er * 0.45, er * 0.16, 0, Math.PI * 2); ctx.fill();
    if (big) {
      ctx.strokeStyle = 'rgba(20,16,36,0.75)';
      ctx.lineWidth = Math.max(2, len * 0.011);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - er * 1.7, ey - er * (sp.pattern === 'crown' ? 1.15 : 1.7));
      ctx.quadraticCurveTo(ex, ey - er * 2.05, ex + er * 1.8, ey - er * (sp.pattern === 'crown' ? 2.0 : 1.65));
      ctx.stroke();
      // nostril
      ctx.fillStyle = 'rgba(20,16,36,0.7)';
      ctx.beginPath(); ctx.arc(len * 0.445, -hgt * 0.10, Math.max(1.6, len * 0.007), 0, Math.PI * 2); ctx.fill();
    }
    // mouth: open jaw + teeth on big fish, simple arc on icons
    if (big) {
      const open = 0.35 + 0.30 * (0.5 + 0.5 * Math.sin(t * 3.4));
      ctx.fillStyle = '#5e2430';
      ctx.beginPath();
      ctx.moveTo(len * 0.505, hgt * 0.02);
      ctx.quadraticCurveTo(len * 0.42, hgt * 0.10, len * 0.405, hgt * (0.10 + open * 0.16));
      ctx.quadraticCurveTo(len * 0.46, hgt * (0.16 + open * 0.20), len * 0.50, hgt * 0.14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6e0';
      for (let i = 0; i < 4; i++) {
        const tx = len * (0.495 - i * 0.024);
        ctx.beginPath();
        ctx.moveTo(tx, hgt * 0.045);
        ctx.lineTo(tx - len * 0.009, hgt * 0.045);
        ctx.lineTo(tx - len * 0.004, hgt * (0.045 + 0.055 - i * 0.008));
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(20,16,36,0.85)';
      ctx.lineWidth = Math.max(2, len * 0.009);
      ctx.beginPath();
      ctx.arc(len * 0.465, hgt * 0.05, len * 0.045, 0.2, 2.4);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(20,16,36,0.8)';
      ctx.lineWidth = Math.max(1.5, len * 0.008);
      ctx.beginPath();
      ctx.arc(len * 0.465, hgt * 0.05, len * 0.045, 0.4, 2.2);
      ctx.stroke();
    }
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
      ctx.beginPath(); ctx.arc(cx, cy - ch * 0.28, Math.max(2, len * 0.018), 0, Math.PI * 2); ctx.fill();
      for (const [jx, jc] of [[-0.30, '#5fb6e8'], [0.30, '#7fd08a']]) {
        ctx.fillStyle = jc;
        ctx.beginPath(); ctx.arc(cx + cw * jx, cy - ch * 0.20, Math.max(1.6, len * 0.013), 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(cx - cw / 2 + 3, cy - ch * 0.62, cw - 6, Math.max(1.6, len * 0.006));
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
  // milky band of faint stars, diagonal (dusk/night depth cue)
  if (starAlpha > 0) {
    ctx.save();
    ctx.translate(640, 120);
    ctx.rotate(-0.32);
    const band = ctx.createLinearGradient(0, -70, 0, 70);
    band.addColorStop(0, 'rgba(200,215,255,0)');
    band.addColorStop(0.5, `rgba(200,215,255,${0.13 * starAlpha})`);
    band.addColorStop(1, 'rgba(200,215,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(-760, -70, 1520, 140);
    ctx.restore();
  }
  // clouds: 2 layers, warm rim under a darker belly
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 6; i++) {
      const cx = ((pseudo(i * 41 + layer * 7) * 1400 + G.t * (4 + i + layer * 5)) % 1450) - 80;
      const cy = 40 + layer * 54 + pseudo(i * 17) * 96;
      const s = layer ? 1.25 : 0.8;
      ctx.fillStyle = layer ? 'rgba(70,58,104,0.34)' : 'rgba(255,220,190,0.20)';
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.ellipse(cx + (k * 42 - 60) * s, cy + Math.sin(k * 2.1) * 7, (52 - k * 6) * s, 15 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,190,120,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 13 * s, 78 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // distant birds, tiny chevrons drifting home
  ctx.strokeStyle = 'rgba(28,24,52,0.65)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = ((pseudo(i * 31) * 1300 - G.t * (16 + i * 3)) % 1350 + 1350) % 1350 - 40;
    const by = 96 + pseudo(i * 13) * 90 + Math.sin(G.t * 2 + i * 2) * 4;
    const flap = Math.sin(G.t * 7 + i * 1.9) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
    ctx.stroke();
  }
  // aurora ribbons (dusk/night depth)
  if (starAlpha > 0) {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 32) {
        const y = 66 + band * 26 + Math.sin(x * 0.004 + G.t * 0.35 + band * 1.7) * 22;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = band === 1 ? `rgba(127,224,212,${0.16 * starAlpha})` : `rgba(160,140,255,${0.12 * starAlpha})`;
      ctx.lineWidth = 15 - band * 3;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  // giant moon with craters, right of frame behind the boss
  if (G.phase.id === 'dusk' || G.phase.id === 'night') {
    const mx = 918, my = 158, mr = 62;
    const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 170);
    mg.addColorStop(0, 'rgba(240,238,255,0.50)');
    mg.addColorStop(1, 'rgba(240,238,255,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(mx - 175, my - 175, 350, 350);
    const moonGrad = ctx.createRadialGradient(mx - 18, my - 20, 8, mx, my, mr);
    moonGrad.addColorStop(0, '#fffdf2');
    moonGrad.addColorStop(0.75, '#e9e4cf');
    moonGrad.addColorStop(1, '#c9c2a8');
    ctx.fillStyle = moonGrad;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(170,162,140,0.45)';
    for (const [cx, cy, cr] of [[-22, -12, 11], [16, 8, 14], [-4, 28, 8], [30, -26, 7], [-34, 18, 6]]) {
      ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, 0, Math.PI * 2); ctx.fill();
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
  // shrine pagoda silhouette on the right ridge, 1 lit window
  ctx.fillStyle = pal.hill2;
  const px0 = 1064, py0 = HORIZON - 62;
  ctx.fillRect(px0 - 17, py0, 34, 62);
  for (let tier = 0; tier < 3; tier++) {
    const tw = 58 - tier * 13, ty = py0 - tier * 21;
    ctx.beginPath();
    ctx.moveTo(px0 - tw / 2, ty);
    ctx.quadraticCurveTo(px0, ty - 15, px0 + tw / 2, ty);
    ctx.lineTo(px0 + tw / 2 - 7, ty + 6);
    ctx.lineTo(px0 - tw / 2 + 7, ty + 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(px0 - 1.5, py0 - 66, 3, 14);
  ctx.fillStyle = `rgba(255,196,96,${0.75 + 0.25 * Math.sin(G.t * 6)})`;
  ctx.fillRect(px0 - 5, py0 + 16, 10, 13);
  // waterfall from the shrine ridge into the lake
  const wfg = ctx.createLinearGradient(0, HORIZON - 70, 0, HORIZON + 60);
  wfg.addColorStop(0, 'rgba(210,240,250,0.75)');
  wfg.addColorStop(1, 'rgba(210,240,250,0.10)');
  ctx.fillStyle = wfg;
  ctx.beginPath();
  ctx.moveTo(1026, HORIZON - 64);
  ctx.quadraticCurveTo(1034, HORIZON - 10, 1028, HORIZON + 44);
  ctx.lineTo(1052, HORIZON + 44);
  ctx.quadraticCurveTo(1048, HORIZON - 12, 1046, HORIZON - 64);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(1032 + i * 5, HORIZON - 58 + ((G.t * 60 + i * 23) % 90));
    ctx.lineTo(1031 + i * 5, HORIZON - 40 + ((G.t * 60 + i * 23) % 90));
    ctx.stroke();
  }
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
  // depth fog bands: darker + bluer with depth, soft edges
  for (let i = 0; i < 3; i++) {
    const fy = 440 + i * 105;
    const fg = ctx.createLinearGradient(0, fy, 0, fy + 105);
    fg.addColorStop(0, 'rgba(8,20,52,0)');
    fg.addColorStop(1, `rgba(8,20,52,${0.16 + i * 0.13})`);
    ctx.fillStyle = fg;
    ctx.fillRect(0, fy, W, 105);
  }
  // caustic light web shimmering on the upper water column
  ctx.save();
  ctx.strokeStyle = 'rgba(190,235,245,0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 34; i++) {
    const cx = 400 + pseudo(i * 37) * 880;
    const cy = HORIZON + 26 + pseudo(i * 53) * 240;
    const r = 16 + pseudo(i * 11) * 30 + Math.sin(G.t * 2.4 + i * 1.8) * 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.30, 0.2, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.7, cy + 9, r * 0.62, r * 0.20, -0.15, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.restore();
  // far background fish silhouettes, big + faint (depth behind the fight)
  for (let i = 0; i < 4; i++) {
    const sp = SPECIES[(i * 7 + 4) % SPECIES.length];
    const fx = ((pseudo(i * 97) * 1600 + G.t * (7 + i * 3) * (i % 2 ? 1 : -1)) % 1600 + 1600) % 1600 - 160;
    const fy = 452 + i * 52 + Math.sin(G.t * 0.8 + i * 2) * 6;
    ctx.save();
    ctx.globalAlpha = 0.16;
    drawFish(ctx, sp, fx, fy, 210 + i * 36, i % 2 ? 1 : -1, G.t * 0.7 + i, { silhouette: true });
    ctx.restore();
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
  // kelp forest silhouettes + bubble columns + lake-bed rocks (depth)
  for (let i = 0; i < 16; i++) {
    const kx = 400 + pseudo(i * 67) * 860;
    const kh = 70 + pseudo(i * 29) * 130;
    const sway = Math.sin(G.t * 1.1 + i * 1.9) * 14;
    ctx.strokeStyle = i % 3 ? 'rgba(18,64,52,0.55)' : 'rgba(24,86,64,0.62)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(kx, 700);
    ctx.quadraticCurveTo(kx + sway * 0.4, 700 - kh * 0.55, kx + sway, 700 - kh);
    ctx.stroke();
    ctx.fillStyle = 'rgba(46,130,92,0.55)';
    for (let leaf = 0; leaf < 3; leaf++) {
      const ly = 700 - kh * (0.35 + leaf * 0.24);
      ctx.beginPath();
      ctx.ellipse(kx + sway * (0.3 + leaf * 0.3) + (leaf % 2 ? 11 : -11), ly, 13, 5, leaf % 2 ? 0.5 : -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 42; i++) {
    const bx = 420 + pseudo(i * 83) * 840;
    const by = 680 - ((pseudo(i * 41) * 300 + G.t * (18 + pseudo(i) * 26)) % 320);
    ctx.strokeStyle = `rgba(210,240,250,${0.18 + pseudo(i * 7) * 0.30})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(bx + Math.sin(G.t * 2 + i) * 3, by, 2 + pseudo(i * 13) * 4.5, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(16,26,48,0.72)';
  for (let i = 0; i < 9; i++) {
    const rx = 430 + pseudo(i * 97) * 820;
    ctx.beginPath(); ctx.ellipse(rx, 682 + pseudo(i * 31) * 12, 34 + pseudo(i * 17) * 42, 15 + pseudo(i * 19) * 10, 0, Math.PI, Math.PI * 2); ctx.fill();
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
  ctx.fillRect(124, DOCK_Y - 92, 9, 92);
  ctx.save();
  ctx.translate(128, DOCK_Y - 104);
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

  // ---- fisher: big, expressive, braces back against a surge ----
  const fx = FISHER_X;
  const fy = DOCK_Y - 4;
  const bob = Math.sin(G.t * 2.2) * 1.6;
  const fighting = G.screen === 'fight';
  const surging = fighting && G.fight && G.fight.surge > 0;
  const lean = G.lean * 7 + (surging ? -9 : fighting ? -4 : 0);
  ctx.save();
  ctx.translate(fx, fy + bob * 0.3);
  ctx.scale(FISHER_S, FISHER_S);
  // shadow
  ctx.fillStyle = 'rgba(10,12,28,0.45)';
  ctx.beginPath(); ctx.ellipse(4, 3, 46, 8, 0, 0, Math.PI * 2); ctx.fill();
  // legs: braced stance in a fight (front knee bent, back leg straight)
  ctx.strokeStyle = '#3d4a63';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (fighting) {
    ctx.moveTo(-6, -44); ctx.lineTo(-22, -22); ctx.lineTo(-26, -4); // back leg
    ctx.moveTo(8, -44); ctx.lineTo(24, -26); ctx.lineTo(20, -4); // bent front leg
  } else {
    ctx.moveTo(-8, -44); ctx.lineTo(-9, -4);
    ctx.moveTo(11, -44); ctx.lineTo(12, -4);
  }
  ctx.stroke();
  ctx.fillStyle = '#2c2018';
  if (fighting) {
    rr(ctx, -38, -9, 22, 9, 4); ctx.fill();
    rr(ctx, 12, -9, 24, 9, 4); ctx.fill();
  } else {
    rr(ctx, -19, -9, 20, 9, 4); ctx.fill();
    rr(ctx, 3, -9, 22, 9, 4); ctx.fill();
  }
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
  // coat shading, folds, belt + pouch, lantern-side rim
  ctx.strokeStyle = 'rgba(10,40,44,0.55)';
  ctx.lineWidth = 2.4;
  for (const fxo of [-12, 12]) {
    ctx.beginPath();
    ctx.moveTo(fxo, -98);
    ctx.quadraticCurveTo(fxo * 1.25, -72, fxo * 1.1, -46);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,214,150,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, -102);
  ctx.quadraticCurveTo(24, -82, 20, -48);
  ctx.stroke();
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(-19, -58, 39, 7);
  ctx.fillStyle = '#c9a86a';
  rr(ctx, -5, -59, 11, 9, 2); ctx.fill();
  ctx.fillStyle = '#6e4e2e';
  rr(ctx, -24, -52, 13, 15, 3); ctx.fill();
  // scarf: wrap + 2 fluttering tails in the ember wind
  ctx.fillStyle = '#e06a2c';
  rr(ctx, -15, -112, 32, 11, 5); ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(-15, -106, 32, 3);
  for (const [tx, lenS, ph] of [[-13, 34, 0], [-7, 26, 1.4]]) {
    ctx.save();
    ctx.translate(tx, -104);
    ctx.rotate(0.42 + Math.sin(G.t * 5.2 + ph) * 0.20 + (surging ? 0.22 : 0));
    ctx.fillStyle = ph ? '#c65b3a' : '#e06a2c';
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-7 + Math.sin(G.t * 6 + ph) * 3, lenS * 0.55, -3, lenS);
    ctx.lineTo(5, lenS - 4);
    ctx.quadraticCurveTo(6, lenS * 0.5, 5, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // head
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(2, -126, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8a87e';
  ctx.beginPath(); ctx.arc(11, -120, 5, 0, Math.PI * 2); ctx.fill(); // cheek
  ctx.fillStyle = '#1c1830';
  ctx.beginPath(); ctx.arc(10, -128, 2.8, 0, Math.PI * 2); ctx.fill(); // eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(11, -129, 1, 0, Math.PI * 2); ctx.fill();
  // brow + mouth: grin idle, gritted determination in a fight
  ctx.strokeStyle = '#5d3a24';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (fighting) { ctx.moveTo(4, -136); ctx.lineTo(14, -133); }
  else { ctx.moveTo(4, -134); ctx.quadraticCurveTo(10, -137, 15, -134); }
  ctx.stroke();
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (fighting) { ctx.moveTo(8, -117); ctx.lineTo(15, -118); }
  else ctx.arc(11, -118, 5, 0.3, 1.7);
  ctx.stroke();
  // ear + hair tuft under the hat
  ctx.fillStyle = '#e8a87e';
  ctx.beginPath(); ctx.arc(-6, -124, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3a24';
  ctx.beginPath(); ctx.ellipse(-9, -136, 7, 5, 0.5, 0, Math.PI * 2); ctx.fill();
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
  return { tipX: fx + tipX * FISHER_S, tipY: fy + tipY * FISHER_S };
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
  const baseX = 452 + frac * 262;
  const leap = G.screen === 'fight'
    ? Math.max(0, Math.sin(G.t * 1.7)) ** 2
    : 0.55;
  const fy = 524 - leap * 104 - (sp.rarity === 'legendary' ? 24 : 0);
  const len = sp.rarity === 'legendary' ? 548 : sp.rarity === 'epic' ? 462 : sp.rarity === 'rare' ? 392 : 318;
  // splash crown + spray + ember sparks under the boss
  for (let i = 0; i < 44; i++) {
    const sx = baseX + (pseudo(i * 17 + Math.floor(G.t * 6)) - 0.5) * len * 0.80;
    const sy = 532 - pseudo(i * 23 + Math.floor(G.t * 6)) * (30 + leap * 92);
    ctx.fillStyle = i % 5 === 0 && sp.pattern === 'crown'
      ? 'rgba(255,190,90,0.95)' : 'rgba(226,244,252,0.85)';
    ctx.beginPath(); ctx.arc(sx, sy, 1.8 + pseudo(i) * 4.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(226,244,252,0.75)';
  ctx.lineWidth = 3.5;
  for (const [rx, ry, a] of [[0.46, 16, 0.8], [0.34, 11, 0.55], [0.58, 21, 0.35]]) {
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.ellipse(baseX, 538, len * rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // dripping water off the belly
  ctx.strokeStyle = 'rgba(200,232,245,0.7)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 9; i++) {
    const dx = baseX + (pseudo(i * 41 + Math.floor(G.t * 4)) - 0.5) * len * 0.6;
    const dy = fy + len * 0.15 + pseudo(i * 13) * 26;
    ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx, dy + 13 + pseudo(i) * 16); ctx.stroke();
  }
  // wavy reflection shadow under the leaping fish
  ctx.save();
  ctx.globalAlpha = 0.15;
  drawFish(ctx, sp, baseX + Math.sin(G.t * 3.1) * 7, 592, len * 0.94, -1, G.t * 0.8, { silhouette: true });
  ctx.restore();
  const mouth = drawFish(ctx, sp, baseX, fy, len, -1, G.t, { tilt: -0.07 - leap * 0.13 });
  G.bobber = { active: true, x: mouth.mouthX, y: mouth.mouthY };
  // name banner
  const rar = rarityOf(sp.rarity);
  const phase = bossPhase(f);
  const label = phase ? `${sp.name.toUpperCase()}  •  ${G.fightKg.toFixed(1)} kg  •  PHASE ${phase}/3${phase >= 2 ? ' ENRAGED' : ''}` : `${sp.name.toUpperCase()}  •  ${rar.label}${G.fightKg ? `  •  ${G.fightKg.toFixed(1)} kg` : ''}`;
  ctx.font = '800 22px "Trebuchet MS", Verdana, sans-serif';
  const tw = ctx.measureText(label).width + 48;
  const bx = clamp(baseX - tw / 2, 390, 992 - tw);
  const by = Math.max(202, fy - len * 0.30 - 62);
  panel(ctx, bx, by, tw, 46, 'rgba(16,20,42,0.90)', rar.color);
  text(ctx, label, bx + tw / 2, by + 24, 22, rar.color, 'center');
  if (phase) {
    // boss phase pips + stamina arc under the banner
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < phase ? '#ff7a6b' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(bx + tw / 2 - 26 + i * 26, by + 58, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  return mouth;
}

function drawTopBar(ctx, G) {
  panel(ctx, 14, 12, 1252, 62);
  text(ctx, 'EMBERWICK ANGLER', 34, 34, 25, '#ffb84d');
  const rank0 = anglerRank(G.save.leaguePts || 0);
  text(ctx, `lantern lake • 24 species • ${rank0.name}`, 34, 58, 13, '#b9c2d8');
  const stats = [
    [`DAY ${G.save.day}`, dayClock(G.dayT)],
    [`${G.weather.icon} ${G.weather.label}`, `${G.phase.label} • ${moonPhase(G.save.day).icon} ${moonPhase(G.save.day).name}`],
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
    const half = masteryState(G.save.masteryXp || 0).perfectHalf;
    ctx.fillStyle = 'rgba(127,208,138,0.55)';
    ctx.fillRect(bx + bw * (0.82 - half), by, bw * half * 2, 15); // perfect zone (mastery widens)
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#5fb6e8'); grad.addColorStop(0.8, '#7fd08a'); grad.addColorStop(1, '#ffb84d');
    rr(ctx, bx, by, Math.max(10, bw * G.power), 15, 7); ctx.fillStyle = grad; ctx.fill();
    text(ctx, 'PERFECT', bx + bw * 0.82, by + 26, 11, '#7fd08a', 'center');
    text(ctx, `ROD ${SHOP.rod[G.save.tiers.rod].name} • MASTERY Lv${masteryState(G.save.masteryXp || 0).level} • G sonar`, bx, by + 26, 12, '#b9c2d8');
  } else {
    text(ctx, G.screen === 'bite' ? '★ BITE! HOOK NOW! ★' : 'WATCH THE BOBBER…', x + w / 2, y + 20, 21,
      G.screen === 'bite' ? '#ffd76b' : '#b9c2d8', 'center');
    text(ctx, G.screen === 'bite' ? 'SPACE / CLICK — before it spits the bait' : 'nibbles lie • the big dip tells the truth',
      x + w / 2, y + 42, 13, '#9fb4cc', 'center');
  }
}


function drawSidePanel(ctx, G) {
  const x = 1004, y = 122, w = 262, h = 524;
  panel(ctx, x, y, w, h);
  text(ctx, 'CATCH LOG', x + 18, y + 24, 19, '#ffb84d');
  pill(ctx, `${G.dayStats.caught} TODAY`, x + w - 118, y + 24, '#2e7d7b', '#f7ecd4', 13);
  const log = G.dayStats.log;
  if (log.length === 0) {
    text(ctx, 'No fish yet today.', x + 18, y + 58, 15, '#9fb4cc');
    text(ctx, 'Cast into the lantern light.', x + 18, y + 80, 13, '#7e90ac');
  }
  log.slice(0, 3).forEach((entry, i) => {
    const sp = SPECIES.find((s) => s.id === entry.speciesId);
    const ry = y + 54 + i * 38;
    rr(ctx, x + 12, ry - 16, w - 24, 34, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    drawFish(ctx, sp, x + 52, ry + 1, 48, 1, G.t + i);
    text(ctx, sp.name, x + 80, ry - 6, 14.5, rarityOf(sp.rarity).color);
    text(ctx, `${entry.kg.toFixed(1)} kg • ${entry.value}c`, x + 80, ry + 11, 12.5, '#b9c2d8');
  });
  // FISHDEX ODDS: exact pool at spot+bait+phase+weather+tide+moon+sonar
  const bait = BAITS.find((b) => b.id === G.baitId) || BAITS[0];
  const tide = tideAt(G.save.day, G.dayT);
  const moon = moonPhase(G.save.day);
  const odds = poolOdds({
    phase: G.phase.id, weather: G.weather.id, baitPower: bait.power,
    depth: spotById(G.spotId).depth, spotId: G.spotId, shoal: G.shoal?.active,
    tideMult: tide.rareMult, moonMult: moon.epicMult,
    sonarMatch: Boolean(G.sonarHit),
    bossWhisperer: masteryState(G.save.masteryXp || 0).bossWhisperer,
  });
  const dexY = y + 152;
  ctx.strokeStyle = 'rgba(255,184,77,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + 16, dexY - 12); ctx.lineTo(x + w - 16, dexY - 12); ctx.stroke();
  text(ctx, 'FISHDEX ODDS', x + 18, dexY + 2, 15.5, '#7fe0d4');
  text(ctx, spotById(G.spotId).name, x + w - 18, dexY + 2, 12, '#9fb4cc', 'right');
  text(ctx, `common ${(odds.byRarity.common * 100).toFixed(0)}% · uncommon ${(odds.byRarity.uncommon * 100).toFixed(0)}%`,
    x + 18, dexY + 21, 12.5, '#b9c2d8');
  ['rare', 'epic', 'legendary'].forEach((rid, i) => {
    const rar = rarityOf(rid);
    const pct = odds.byRarity[rid] * 100;
    const ry = dexY + 38 + i * 18;
    text(ctx, rar.label, x + 18, ry, 12, rar.color);
    rr(ctx, x + 96, ry - 6, 104, 11, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
    rr(ctx, x + 96, ry - 6, Math.max(5, 104 * Math.min(1, pct / 40)), 11, 5);
    ctx.fillStyle = rar.color; ctx.fill();
    text(ctx, `${pct.toFixed(pct < 10 ? 1 : 0)}%`, x + w - 18, ry, 13, '#f7ecd4', 'right');
  });
  text(ctx, `top: ${odds.top[0].species.name} ${odds.top[0].pct.toFixed(0)}% · rare+ ${odds.rarePlusPct.toFixed(0)}%`,
    x + 18, dexY + 96, 12.5, '#ffd76b');
  // TROPHY WALL (2 rows, no overlap)
  const troY = dexY + 114;
  ctx.beginPath(); ctx.moveTo(x + 16, troY - 12); ctx.lineTo(x + w - 16, troY - 12); ctx.stroke();
  text(ctx, 'TROPHY WALL', x + 18, troY + 2, 15.5, '#ffb84d');
  text(ctx, 'personal bests', x + w - 18, troY + 2, 12, '#9fb4cc', 'right');
  const trophies = trophyWall(G.save, 2);
  if (!trophies.length) text(ctx, 'Land a fish to start the wall.', x + 18, troY + 24, 13, '#9fb4cc');
  trophies.forEach((tr, i) => {
    const ry = troY + 22 + i * 27;
    drawFish(ctx, tr.species, x + 50, ry, 44, 1, G.t + i * 0.8);
    text(ctx, tr.species.name, x + 84, ry - 6, 13.5, rarityOf(tr.rarity).color);
    text(ctx, `${tr.kg.toFixed(1)} kg · ${tr.pctOfMax}% of max · x${tr.count}`, x + 84, ry + 10, 11.5, '#b9c2d8');
    pill(ctx, tr.grade, x + w - 46, ry, tr.grade === 'S' ? '#ffb84d' : '#39406b',
      tr.grade === 'S' ? '#1c1830' : '#f7ecd4', 14);
  });
  // RIVAL LEAGUE mini + rank progress + derby line
  const leagueY = troY + 74;
  ctx.beginPath(); ctx.moveTo(x + 16, leagueY - 12); ctx.lineTo(x + w - 16, leagueY - 12); ctx.stroke();
  text(ctx, 'RIVAL LEAGUE  [L]', x + 18, leagueY + 2, 15.5, '#ffb84d');
  leagueStandings(G.save.leaguePts || 0, G.rivals || []).slice(0, 5).forEach((r, i) => {
    text(ctx, `${r.rank}. ${r.you ? '★ You' : r.name}`, x + 18, leagueY + 21 + i * 17, 13.5, r.you ? '#ffd76b' : '#c9d4e8');
    text(ctx, `${r.pts} pts`, x + w - 18, leagueY + 21 + i * 17, 13, r.you ? '#ffd76b' : '#9fb4cc', 'right');
  });
  const rank = anglerRank(G.save.leaguePts || 0);
  const rankY = leagueY + 108;
  text(ctx, `RANK ${rank.name}`, x + 18, rankY, 13, '#7fe0d4');
  text(ctx, rank.next ? `${rank.toNext}→${rank.next.name}` : 'MAX', x + w - 18, rankY, 11.5, '#9fb4cc', 'right');
  rr(ctx, x + 18, rankY + 10, w - 36, 9, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
  rr(ctx, x + 18, rankY + 10, Math.max(8, (w - 36) * rank.progress), 9, 4);
  ctx.fillStyle = '#7fe0d4'; ctx.fill();
  const derby = derbyStandings(G.save.day, G.dayStats.biggestKg, G.dayT);
  const youRow = derby.rows.find((r) => r.you);
  text(ctx, `DERBY #${youRow.rank}/9 · prize ${derby.prize}c · best ${G.dayStats.biggestKg.toFixed(1)}kg`,
    x + 18, rankY + 32, 12.5, '#ffd76b');
  rr(ctx, x + 14, y + h - 34, w - 28, 28, 10);
  ctx.fillStyle = 'rgba(255,184,77,0.18)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `DAY WORTH  ${G.dayStats.worth}c`, x + w / 2, y + h - 19, 17, '#ffd76b', 'center');
}

function drawQuestAndPrompt(ctx, G) {
  const q = G.quest;
  const prog = questProgress(q, G.dayStats);
  const done = G.dayStats.questPaid;
  panel(ctx, 14, 556, 470, 52, done ? 'rgba(30,70,46,0.88)' : 'rgba(16,20,42,0.85)');
  text(ctx, done ? '★ QUEST DONE · S shop+lab · G sonar' : 'QUEST · S shop+lab · J fishdex · L derby · G sonar', 32, 574, 13.5, done ? '#7fd08a' : '#ffb84d');
  text(ctx, q.label, 32, 595, 16.5, '#f7ecd4');
  const shown = q.kind === 'big' ? prog.toFixed(1) : Math.floor(prog);
  text(ctx, `${shown}/${q.target}  •  +${q.reward}c`, 466, 584, 16, '#ffd76b', 'right');
  // prompt
  const prompts = {
    title: 'ENTER / CLICK — start fishing',
    idle: 'HOLD SPACE cast • G sonar • 1-6 spots • Q/W/E/R bait • L derby',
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
    panel(ctx, 758 - tw / 2, 614, tw, 38, 'rgba(16,20,42,0.88)');
    text(ctx, prompt, 758, 634, 15, '#f7ecd4', 'center');
  }
  if (G.message && G.t < G.messageUntil) {
    ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(G.message).width + 48;
    panel(ctx, 640 - tw / 2, 198, tw, 46, 'rgba(60,32,20,0.9)', '#ffb84d');
    text(ctx, G.message, 640, 222, 24, '#ffd76b', 'center');
  }
}

function drawJournalStrip(ctx, G) {
  panel(ctx, 14, 696, 1252, 90);
  text(ctx, `FISHDEX JOURNAL ${journalCount(G.save)}/24  [J]`, 32, 714, 16.5, '#ffb84d');
  text(ctx, 'common → legendary · count under each fish', 1248, 714, 12.5, '#9fb4cc', 'right');
  SPECIES.forEach((sp, i) => {
    const cx = 52 + i * 50.5;
    const cy = 754;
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
  // foreground reed banks, 2 depths: dark near blades frame the shot
  for (const [side, depth] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    for (let i = 0; i < 15; i++) {
      const spread = depth ? (side ? 118 : 86) : 66;
      const bx = side ? W - pseudo(i * 31 + side * 3 + depth * 7) * spread
        : pseudo(i * 31 + depth * 7) * spread;
      const bh = (depth ? 150 : 96) + pseudo(i * 47 + depth) * (depth ? 190 : 120);
      const sway = Math.sin(G.t * 1.6 + i + depth) * (depth ? 11 : 7);
      ctx.strokeStyle = depth
        ? (i % 3 ? 'rgba(24,58,44,0.98)' : 'rgba(36,84,56,0.98)')
        : (i % 3 ? 'rgba(46,92,66,0.9)' : 'rgba(70,124,84,0.9)');
      ctx.lineWidth = depth ? 7 : 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, H - 92);
      ctx.quadraticCurveTo(bx + sway * 0.4, H - 92 - bh * 0.6, bx + sway, H - 92 - bh);
      ctx.stroke();
      if (i % 4 === 0) {
        ctx.fillStyle = '#6e4e2e';
        const cw = depth ? 11 : 8;
        rr(ctx, bx + sway - cw / 2, H - 92 - bh - (depth ? 34 : 22), cw, depth ? 38 : 26, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(90,64,36,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + sway, H - 92 - bh - (depth ? 34 : 22));
        ctx.lineTo(bx + sway + sway * 0.2, H - 92 - bh - (depth ? 52 : 34));
        ctx.stroke();
      }
    }
  }
  // floating lanterns + shimmering reflection columns
  for (let i = 0; i < 4; i++) {
    const lx = 520 + i * 150 + Math.sin(G.t * 0.6 + i * 2.2) * 12;
    const ly = 586 + (i % 2) * 34 + Math.sin(G.t * 1.8 + i) * 3;
    for (let r = 0; r < 6; r++) {
      const wdt = 30 - r * 3.4 + Math.sin(G.t * 3.4 + i * 2 + r * 1.7) * 8;
      ctx.fillStyle = `rgba(255,180,80,${0.26 - r * 0.035})`;
      rr(ctx, lx - wdt / 2, ly + 18 + r * 11, wdt, 4, 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,180,80,0.16)';
    ctx.beginPath(); ctx.ellipse(lx, ly + 20, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawLantern(ctx, lx, ly, 0.72, G.t, i + 8);
  }
}

function drawVignette(ctx) {
  const v = ctx.createRadialGradient(640, 390, 420, 640, 400, 860);
  v.addColorStop(0, 'rgba(6,8,24,0)');
  v.addColorStop(1, 'rgba(6,8,24,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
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
  drawWeatherFront(ctx, G);
  drawComboPanel(ctx, G);
}

// WEATHER FRONT: next 3 front segments with the exact rare+ odds each one
// gives at this spot + bait (logic.weatherForecast, same pool as the roll).
function drawWeatherFront(ctx, G) {
  const bait = BAITS.find((b) => b.id === G.baitId) || BAITS[0];
  const fc = weatherForecast(G.save.day, G.dayT, {
    spotId: G.spotId, baitPower: bait.power, shoal: G.shoal?.active,
  });
  panel(ctx, 14, 122, 364, 66, 'rgba(14,18,40,0.90)', 'rgba(127,224,212,0.65)');
  text(ctx, 'WEATHER FRONT', 28, 137, 14.5, '#7fe0d4');
  text(ctx, G.market ? `Market ${G.market.name} x${G.market.mult}` : `@ ${spotById(G.spotId).name}`, 364, 137, 11.5, '#ffd76b', 'right');
  fc.forEach((seg, i) => {
    const x = 24 + i * 120;
    const hot = seg.rarePlusPct >= Math.max(...fc.map((s) => s.rarePlusPct));
    rr(ctx, x, 148, 112, 32, 8);
    ctx.fillStyle = i === 0 ? 'rgba(255,184,77,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = hot ? '#7fd08a' : 'rgba(150,165,190,0.4)';
    ctx.lineWidth = hot ? 2 : 1.2;
    ctx.stroke();
    text(ctx, `${seg.when} ${seg.weather.icon} ${seg.weather.label.replace(' WIND', '')}`,
      x + 56, 158, 12, i === 0 ? '#ffd76b' : '#e8e2d0', 'center');
    text(ctx, `rare+${seg.rarePlusPct.toFixed(0)}% ★5 ${seg.legendaryPct.toFixed(1)}%`,
      x + 56, 172, 11.5, hot ? '#7fd08a' : '#9fb4cc', 'center');
  });
}

// COMBO: the open payout math for the fish on the line (or the streak you
// are protecting), itemised exactly as landFish will pay it.

function drawComboPanel(ctx, G) {
  const onLine = G.screen === 'fight' && G.fishOn;
  const streakNext = (G.streak || 0) + (onLine ? 1 : 0);
  const combo = comboBreakdown({
    baseValue: onLine ? G.fightValue : 100,
    streak: streakNext,
    marketMult: onLine && G.market?.speciesId === G.fishOn.id ? G.market.mult : 1,
    hookGrade: onLine ? G.hookGrade : null,
    shoal: Boolean(G.shoal?.active),
    masteryMult: masteryState(G.save.masteryXp || 0).masteryMult,
    rankMult: anglerRank(G.save.leaguePts || 0).rankMult,
  });
  panel(ctx, 14, 194, 364, 74, 'rgba(14,18,40,0.90)', 'rgba(255,184,77,0.7)');
  text(ctx, onLine ? 'COMBO PAYOUT' : 'COMBO', 28, 208, 14.5, '#ffb84d');
  text(ctx, `×${combo.mult.toFixed(2)} → ${combo.total}c`, 364, 209, 17, '#ffd76b', 'right');
  text(ctx, combo.formula, 28, 228, 11.5, '#e8e2d0');
  const tide = tideAt(G.save.day, G.dayT);
  const moon = moonPhase(G.save.day);
  const topBlip = (G.sonar || [])[0];
  text(ctx, `tide ${tide.label} ${tide.height >= 0 ? '+' : ''}${tide.height.toFixed(1)}m rare×${tide.rareMult.toFixed(2)} · ${moon.icon} epic×${moon.epicMult.toFixed(2)}${topBlip ? ` · sonar ${topBlip.size} ${topBlip.depthM}m` : ''}`,
    28, 248, 11.5, '#7fe0d4');
}

function drawBaitHotbar(ctx, G) {
  BAITS.forEach((b, i) => {
    const x = 14 + i * 118, y = 614, w = 110, h = 38;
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


// SONAR scene layer: ping rings from the dock buoy + blip shadows at
// their real depth bands, labelled by size/depth. Cast into a band to match.
function drawSonar(ctx, G) {
  const blips = G.sonar || [];
  if (!blips.length) return;
  const ox = 436, oy = 548;
  for (let i = 0; i < 3; i++) {
    const r = ((G.t * 90 + i * 130) % 390) + 20;
    ctx.strokeStyle = `rgba(127,224,212,${0.30 * (1 - r / 430)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(ox, oy, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // sonar buoy
  ctx.fillStyle = '#2e7d7b';
  ctx.beginPath(); ctx.arc(ox, oy - 6, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7fe0d4';
  ctx.beginPath(); ctx.arc(ox, oy - 18, 3.4 + Math.sin(G.t * 6) * 1.2, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'SONAR [G]', ox, oy + 16, 11, '#7fe0d4', 'center');
  blips.forEach((b, i) => {
    const bx = 612 + b.x * 348;
    const by = 386 + b.depth * 226;
    const col = RARITIES[b.rarityIdx].color;
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(G.t * 4 + i * 1.6);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(bx, by, 30 + b.rarityIdx * 7, 11 + b.rarityIdx * 2.4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    const sp = SPECIES[Math.min(SPECIES.length - 1, 4 + b.rarityIdx * 5)];
    ctx.save();
    ctx.globalAlpha = 0.42;
    drawFish(ctx, sp, bx, by, 52 + b.rarityIdx * 13, i % 2 ? 1 : -1, G.t + i, { silhouette: true });
    ctx.restore();
    if (i < 3) {
      text(ctx, `${b.size} ${b.depthM}m`, bx, by - 22 - b.rarityIdx * 2, 11.5, col, 'center');
    }
  });
}

// SYSTEMS RIBBON: tide chart, moon, sonar, rank, derby, mastery —
// 6 live systems in 1 strip, every number from logic.js.
function drawSystemsRibbon(ctx, G) {
  const y = 658, h = 34;
  panel(ctx, 14, y, 1252, h, 'rgba(12,16,38,0.92)', 'rgba(127,224,212,0.55)');
  const tide = tideAt(G.save.day, G.dayT);
  const chart = tideChart(G.save.day, G.dayT, 7);
  const moon = moonPhase(G.save.day);
  const rank = anglerRank(G.save.leaguePts || 0);
  const derby = derbyStandings(G.save.day, G.dayStats.biggestKg, G.dayT);
  const youRow = derby.rows.find((r) => r.you);
  const mast = masteryState(G.save.masteryXp || 0);
  const topBlip = (G.sonar || [])[0];
  const cells = [
    [`TIDE ${tide.label} ${tide.height >= 0 ? '+' : ''}${tide.height.toFixed(1)}m`, `rare×${tide.rareMult.toFixed(2)}`, '#7fe0d4'],
    [`${moon.icon} ${moon.name.toUpperCase()}`, `epic×${moon.epicMult.toFixed(2)}`, '#e9e4cf'],
    [topBlip ? `SONAR ${topBlip.size} ${topBlip.depthM}m` : 'SONAR —', `${(G.sonar || []).length} blips · G ping`, '#5fb6e8'],
    [`RANK ${rank.name.toUpperCase()}`, rank.next ? `${rank.toNext} pts → ${rank.next.name}` : 'max rank', '#7fd08a'],
    [`DERBY #${youRow.rank}/9`, `prize ${derby.prize}c · ${G.dayStats.biggestKg.toFixed(1)}kg`, '#ffd76b'],
    [`MASTERY Lv${mast.level}/5`, mast.next ? `${mast.toNext}xp → ${mast.next.name}` : 'tree complete', '#c792ea'],
  ];
  const cw = 1252 / 6;
  cells.forEach(([a, b, col], i) => {
    const cx = 14 + i * cw;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, y + 6); ctx.lineTo(cx, y + h - 6); ctx.stroke();
    }
    if (i === 0) {
      // mini tide chart sparkline behind the tide cell
      ctx.strokeStyle = 'rgba(127,224,212,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      chart.forEach((pt, k) => {
        const px = cx + 154 + k * 8;
        const py = y + 17 - pt.height * 6;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    text(ctx, a, cx + 12, y + 12, 12.5, col);
    text(ctx, b, cx + 12, y + 26, 11, '#b9c2d8');
  });
}


function drawLeague(ctx, G) {
  dim(ctx);
  panel(ctx, 150, 78, 980, 570, 'rgba(14,18,40,0.96)');
  const rank = anglerRank(G.save.leaguePts || 0);
  const derby = derbyStandings(G.save.day, G.dayStats.biggestKg, G.dayT);
  text(ctx, 'LANTERN DERBY — RIVAL LEAGUE + DAILY BRACKET', 640, 112, 27, '#ffb84d', 'center');
  const tide = tideAt(G.save.day, G.dayT);
  const moon = moonPhase(G.save.day);
  text(ctx, `Day ${G.save.day} · ${spotById(G.spotId).name} · tide ${tide.label} rare×${tide.rareMult.toFixed(2)} · ${moon.icon} ${moon.name} epic×${moon.epicMult.toFixed(2)} · market ${G.market?.name} ×${G.market?.mult}`,
    640, 138, 14.5, '#7fe0d4', 'center');
  // left: rival league
  text(ctx, 'RIVAL LEAGUE', 400, 166, 17, '#ffb84d', 'center');
  leagueStandings(G.save.leaguePts || 0, G.rivals || []).forEach((r, i) => {
    const y = 196 + i * 42;
    rr(ctx, 196, y - 19, 408, 38, 10);
    ctx.fillStyle = r.you ? 'rgba(255,184,77,0.22)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = r.you ? '#ffb84d' : 'rgba(150,165,190,0.35)';
    ctx.lineWidth = r.you ? 2.4 : 1.4;
    ctx.stroke();
    text(ctx, `#${r.rank}`, 226, y, 19, r.you ? '#ffd76b' : '#9fb4cc', 'center');
    text(ctx, r.you ? '★ You — Emberwick Angler' : r.name, 256, y, 17, r.you ? '#ffd76b' : '#f7ecd4');
    text(ctx, `${r.pts} pts`, 586, y, 17, r.you ? '#ffd76b' : '#c9d4e8', 'right');
  });
  // rank ladder under league
  text(ctx, `ANGLER RANK — ${rank.name} (${rank.perk})`, 400, 462, 15.5, '#7fe0d4', 'center');
  RANKS.forEach((rk, i) => {
    const cx = 232 + i * 56;
    const got = i <= rank.index;
    ctx.fillStyle = got ? '#7fe0d4' : '#39406b';
    ctx.beginPath(); ctx.arc(cx, 490, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}`, cx, 491, 12, got ? '#1c1830' : '#9fb4cc', 'center');
    if (i < RANKS.length - 1) {
      ctx.strokeStyle = i < rank.index ? '#7fe0d4' : 'rgba(150,165,190,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + 14, 490); ctx.lineTo(cx + 42, 490); ctx.stroke();
    }
  });
  text(ctx, rank.next ? `${G.save.leaguePts} pts · ${rank.toNext} pts to ${rank.next.name} (${rank.next.perk})` : `${G.save.leaguePts} pts · top of the ladder`,
    400, 518, 13.5, '#b9c2d8', 'center');
  const trophies = trophyWall(G.save, 3);
  if (trophies.length) {
    text(ctx, `TROPHY WALL  ${trophies.map((t) => `${t.grade} ${t.species.name} ${t.kg.toFixed(1)}kg`).join('  ·  ')}`,
      400, 546, 12.5, '#ffd76b', 'center');
  }
  // right: derby bracket 9 entrants, biggest fish wins prize
  text(ctx, `DAILY DERBY — biggest fish wins ${derby.prize}c`, 878, 166, 17, '#ffd76b', 'center');
  derby.rows.forEach((r, i) => {
    const y = 192 + i * 34;
    rr(ctx, 636, y - 15, 484, 30, 9);
    ctx.fillStyle = r.you ? 'rgba(255,215,107,0.24)' : i === 0 ? 'rgba(255,184,77,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = r.you ? '#ffd76b' : 'rgba(150,165,190,0.32)';
    ctx.lineWidth = r.you ? 2.2 : 1.2;
    ctx.stroke();
    text(ctx, `#${r.rank}`, 664, y, 15, r.you ? '#ffd76b' : '#9fb4cc', 'center');
    ctx.fillStyle = r.color || '#c9d4e8';
    ctx.beginPath(); ctx.arc(692, y, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, r.you ? '★ You' : r.name, 708, y, 15.5, r.you ? '#ffd76b' : '#f7ecd4');
    // kg bar vs leader
    const lead = Math.max(0.1, derby.rows[0].kg);
    rr(ctx, 856, y - 6, 150, 11, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
    rr(ctx, 856, y - 6, Math.max(5, 150 * (r.kg / lead)), 11, 5);
    ctx.fillStyle = r.you ? '#ffd76b' : '#5fb6e8'; ctx.fill();
    text(ctx, `${r.kg.toFixed(1)} kg`, 1102, y, 15, r.you ? '#ffd76b' : '#c9d4e8', 'right');
  });
  text(ctx, `derby wins: ${G.save.derbyWins || 0} · rivals grow through the day — land a monster before dusk`,
    878, 518, 13, '#b9c2d8', 'center');
  // contracts bottom
  text(ctx, 'DAY CONTRACTS', 640, 582, 15, '#ffb84d', 'center');
  (G.contracts || []).forEach((c, i) => {
    const prog = Math.min(contractProgress(c, G.dayStats, G.streak || 0), c.target);
    text(ctx, `${prog >= c.target ? '✓' : '○'} ${c.label} ${prog}/${c.target} +${c.reward}c`,
      330 + i * 310, 608, 14, prog >= c.target ? '#7fd08a' : '#e8e2d0', 'center');
  });
}

// ---------- overlays ----------
function dim(ctx) {
  ctx.fillStyle = 'rgba(8,10,26,0.55)';
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, G) {
  dim(ctx);
  panel(ctx, 300, 96, 680, 470, 'rgba(14,18,40,0.92)');
  text(ctx, 'EMBERWICK', 640, 182, 64, '#ffb84d', 'center');
  text(ctx, 'A N G L E R', 640, 232, 34, '#f7ecd4', 'center');
  text(ctx, 'Cast by lantern light. Fight the line, not the fish.', 640, 272, 17, '#b9c2d8', 'center');
  const rows = [
    ['HOLD + RELEASE', 'charge the cast — land in PERFECT'],
    ['SPACE on the dip', 'hook the bite before it spits'],
    ['HOLD / RELEASE', 'reel the tension, ease off in the red'],
    ['← → lean', 'counter the surge or the line snaps'],
    ['1-6 spots • Q/W/E/R bait', '6 spots, 4 baits, shoal rushes'],
    ['G sonar • tide + moon', 'ping blips, cast their depth band'],
    ['L derby • S shop + bait lab', '9-entrant bracket, craft boss bait'],
    ['WEATHER FRONT strip', 'next 3 fronts, exact rare+ odds'],
  ];
  rows.forEach(([a, b], i) => {
    const y = 302 + i * 29;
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
  panel(ctx, 150, 84, 980, 566, 'rgba(14,18,40,0.96)');
  text(ctx, 'EMBERWICK TACKLE SHOP + BAIT LAB', 640, 120, 32, '#ffb84d', 'center');
  text(ctx, `COINS ${G.save.coins}c   •   day worth banks at dusk   •   1/2/3 gear · 4-7 restock · 8/9/0 craft`, 640, 150, 15.5, '#b9c2d8', 'center');
  const kinds = [['rod', 'ROD — cast range', '1'], ['line', 'LINE — tension limit', '2'], ['bait', 'BAIT — rare odds', '3']];
  kinds.forEach(([kind, label, key], col) => {
    const x = 196 + col * 308;
    const tier = G.save.tiers[kind];
    const next = tier + 1 < SHOP[kind].length ? SHOP[kind][tier + 1] : null;
    panel(ctx, x, 172, 284, 252, 'rgba(255,255,255,0.05)', next && G.save.coins >= next.cost ? '#7fd08a' : 'rgba(150,165,190,0.4)');
    text(ctx, label, x + 142, 198, 17, '#f7ecd4', 'center');
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p <= tier ? '#ffb84d' : '#39406b';
      ctx.beginPath(); ctx.arc(x + 82 + p * 30, 228, 9, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${p + 1}`, x + 82 + p * 30, 229, 11, p <= tier ? '#1c1830' : '#9fb4cc', 'center');
    }
    text(ctx, 'NOW', x + 142, 256, 12, '#9fb4cc', 'center');
    text(ctx, SHOP[kind][tier].name, x + 142, 280, 19, '#ffd76b', 'center');
    text(ctx, SHOP[kind][tier].note, x + 142, 304, 14, '#b9c2d8', 'center');
    if (next) {
      text(ctx, 'NEXT', x + 142, 334, 12, '#9fb4cc', 'center');
      text(ctx, next.name, x + 142, 358, 18, '#7fd08a', 'center');
      text(ctx, next.note, x + 142, 380, 14, '#b9c2d8', 'center');
      pill(ctx, `[${key}] BUY — ${next.cost}c`, x + 142 - 78, 406, G.save.coins >= next.cost ? '#ffb84d' : '#39406b',
        G.save.coins >= next.cost ? '#1c1830' : '#9fb4cc', 16);
    } else {
      pill(ctx, '★ MAX TIER ★', x + 142 - 70, 386, '#ffb84d', '#1c1830', 16);
    }
  });
  text(ctx, 'BAIT RESTOCK +5:', 196, 452, 14, '#ffb84d');
  BAITS.forEach((b, i) => {
    pill(ctx, `[${4 + i}] ${b.name} ×${G.save.baits?.[b.id] ?? 0} · ${b.cost * 5}c`, 330 + i * 196, 452, '#2e7d7b', '#f7ecd4', 12);
  });
  // BAIT LAB: craft better bait from cheaper bait
  text(ctx, '⚗ BAIT LAB — craft, don\'t buy:', 196, 492, 15, '#7fe0d4');
  RECIPES.forEach((r, i) => {
    const ok = canCraft(G.save, r);
    const x = 196 + i * 308;
    rr(ctx, x, 506, 284, 52, 10);
    ctx.fillStyle = ok ? 'rgba(46,125,123,0.35)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = ok ? '#7fe0d4' : 'rgba(150,165,190,0.35)';
    ctx.lineWidth = ok ? 2.2 : 1.3;
    ctx.stroke();
    text(ctx, `[${r.key}] ${r.label}`, x + 142, 524, 13.5, ok ? '#d8fff4' : '#9fb4cc', 'center');
    text(ctx, ok ? `${r.note} — ready to craft` : `${r.note} — need more bait`, x + 142, 544, 12, ok ? '#7fd08a' : '#7e90ac', 'center');
  });
  // ROD MASTERY TREE
  const mast = masteryState(G.save.masteryXp || 0);
  text(ctx, `ROD MASTERY Lv${mast.level}/5 · ${mast.xp}xp${mast.next ? ` · ${mast.toNext}xp to ${mast.next.name}` : ' · tree complete'}`,
    640, 584, 15, '#c792ea', 'center');
  MASTERY_NODES.forEach((node, i) => {
    const cx = 300 + i * 170;
    const got = mast.xp >= node.xp;
    ctx.fillStyle = got ? '#c792ea' : '#39406b';
    ctx.beginPath(); ctx.arc(cx, 612, 14, 0, Math.PI * 2); ctx.fill();
    text(ctx, got ? '✓' : `${node.xp}`, cx, 613, got ? 14 : 10.5, got ? '#1c1830' : '#9fb4cc', 'center');
    if (i < MASTERY_NODES.length - 1) {
      ctx.strokeStyle = mast.xp >= MASTERY_NODES[i + 1].xp ? '#c792ea' : 'rgba(150,165,190,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + 15, 612); ctx.lineTo(cx + 155, 612); ctx.stroke();
    }
    text(ctx, node.name, cx, 636, 12.5, got ? '#e8d8fc' : '#9fb4cc', 'center');
  });
  text(ctx, 'S / ESC — back to the dock', 1084, 636, 13, '#9fb4cc', 'right');
}

function drawJournal(ctx, G) {
  dim(ctx);
  panel(ctx, 120, 84, 1040, 540, 'rgba(14,18,40,0.95)');
  text(ctx, `SPECIES JOURNAL — ${journalCount(G.save)}/24 LOGGED`, 640, 124, 30, '#ffb84d', 'center');
  const odds = poolOdds({ phase: G.phase.id, weather: G.weather.id, baitPower: (BAITS.find((b) => b.id === G.baitId) || BAITS[0]).power, depth: spotById(G.spotId).depth, spotId: G.spotId, shoal: G.shoal?.active, tideMult: tideAt(G.save.day, G.dayT).rareMult, moonMult: moonPhase(G.save.day).epicMult, sonarMatch: Boolean(G.sonarHit) });
  const tideJ = tideAt(G.save.day, G.dayT);
  const moonJ = moonPhase(G.save.day);
  text(ctx, `At ${spotById(G.spotId).name}: rare ${(odds.byRarity.rare * 100).toFixed(0)}% · epic ${(odds.byRarity.epic * 100).toFixed(1)}% · legendary ${odds.legendaryPct.toFixed(1)}% — tide ${tideJ.label} rare×${tideJ.rareMult.toFixed(2)}, ${moonJ.icon} epic×${moonJ.epicMult.toFixed(2)}, sonar match rare×1.45.`,
    640, 154, 14, '#b9c2d8', 'center');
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
  text(ctx, 'J / ESC — back to the dock', 640, 614, 15, '#9fb4cc', 'center');
}

function drawCaught(ctx, G) {
  if (!G.caughtCard) return;
  const { sp, kg, value, isNew, grade, combo, isPersonalBest } = G.caughtCard;
  dim(ctx);
  const rar = rarityOf(sp.rarity);
  panel(ctx, 330, 150, 620, 400, 'rgba(14,18,40,0.94)', rar.color);
  text(ctx, grade || 'LANDED!', 640, 192, 24, '#7fd08a', 'center');
  drawFish(ctx, sp, 640, 292, sp.rarity === 'legendary' ? 430 : 360, 1, G.t);
  text(ctx, sp.name.toUpperCase(), 640, 398, 36, rar.color, 'center');
  text(ctx, `${rar.label}  •  ${'★'.repeat(rar.stars)}${'☆'.repeat(5 - rar.stars)}  •  ${kg.toFixed(1)} kg  •  ${value}c`, 640, 434, 19, '#f7ecd4', 'center');
  text(ctx, sp.blurb, 640, 466, 15.5, '#b9c2d8', 'center');
  if (combo) {
    const line = `COMBO ${combo.formula}  =  ×${combo.mult.toFixed(2)} → ${combo.total}c`;
    text(ctx, line, 640, 490, line.length > 72 ? 13 : 15.5, '#7fe0d4', 'center');
  }
  const derbyC = derbyStandings(G.save.day, G.dayStats.biggestKg, G.dayT);
  text(ctx, `+${G.lastXpGain || 0} mastery xp · derby #${derbyC.rows.find((r) => r.you).rank}/9 (prize ${derbyC.prize}c) · rank ${anglerRank(G.save.leaguePts || 0).name}`,
    640, 512, 13.5, '#c792ea', 'center');
  if (isNew) pill(ctx, '★ NEW SPECIES LOGGED ★', 640 - 118, 534, '#ffb84d', '#1c1830', 16);
  else if (isPersonalBest) pill(ctx, '★ PERSONAL BEST — TROPHY WALL ★', 640 - 148, 534, '#ffb84d', '#1c1830', 16);
  text(ctx, `CAUGHT TODAY ${G.dayStats.caught}   •   DAY WORTH ${G.dayStats.worth}c`, 640, 546, 16, '#ffd76b', 'center');
}

function drawDayEnd(ctx, G) {
  dim(ctx);
  panel(ctx, 360, 120, 560, 500, 'rgba(14,18,40,0.95)');
  text(ctx, `DAY ${G.save.day - 1} — LANTERNS OUT`, 640, 204, 32, '#ffb84d', 'center');
  const rows = [
    ['Fish caught', `${G.lastDay?.caught ?? 0}`],
    ['Day worth banked', `${G.lastDay?.worth ?? 0}c`],
    ['Biggest fish', `${(G.lastDay?.biggestKg ?? 0).toFixed(1)} kg`],
    ['Species today', `${G.lastDay?.species ?? 0}`],
    ['Coins now', `${G.save.coins}c`],
    ['Journal', `${journalCount(G.save)}/24`],
    ['Derby', G.derbyResult ? `#${G.derbyResult.rows.find((r) => r.you).rank}/9 · prize ${G.derbyResult.prize}c` : '—'],
    ['Rank / Mastery', `${anglerRank(G.save.leaguePts || 0).name} · Lv${masteryState(G.save.masteryXp || 0).level}`],
  ];
  rows.forEach(([a, b], i) => {
    const y = 256 + i * 40;
    text(ctx, a, 440, y, 18, '#b9c2d8');
    text(ctx, b, 840, y, 20, '#f7ecd4', 'right');
  });
  pill(ctx, `▶ ENTER — DAY ${G.save.day}`, 640 - 104, 588, '#ffb84d', '#1c1830', 18);
}

export function draw(ctx, G) {
  const pal = PALETTES[G.phase.id] || PALETTES.dusk;
  drawSky(ctx, G, pal);
  drawWater(ctx, G, pal);
  drawSonar(ctx, G);
  const mouth = drawFightFish(ctx, G);
  const tip = drawDockAndFisher(ctx, G);
  if (G.screen === 'fight' || G.screen === 'waiting' || G.screen === 'bite' || G.screen === 'casting') {
    drawLineAndBobber(ctx, G, tip);
  }
  drawReeds(ctx, G);
  drawParticles(ctx, G);
  drawVignette(ctx);
  drawTopBar(ctx, G);
  drawSpotTabs(ctx, G);
  drawMeter(ctx, G);
  drawBaitHotbar(ctx, G);
  drawSidePanel(ctx, G);
  drawQuestAndPrompt(ctx, G);
  drawSystemsRibbon(ctx, G);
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
