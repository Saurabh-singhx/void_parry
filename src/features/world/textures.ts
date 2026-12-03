import * as THREE from 'three';
import type { MapId } from '@shared/types.ts';

export function createPlatformTexture(mapId: MapId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    if (mapId === 'rooftop') {
      ctx.fillStyle = '#242a38';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#ffd600';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(128, 128, 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd600';
      ctx.fillRect(88, 76, 18, 104);
      ctx.fillRect(150, 76, 18, 104);
      ctx.fillRect(88, 118, 80, 18);
    } else if (mapId === 'desert') {
      ctx.fillStyle = '#473632';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#e5a93c';
      for (let y = 16; y < 256; y += 52) ctx.fillRect(122, y, 12, 28);
    } else if (mapId === 'overpass') {
      ctx.fillStyle = '#333b4a';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255, 200, 60, 0.65)';
      ctx.lineWidth = 8;
      ctx.strokeRect(20, 20, 216, 216);
    } else if (mapId === 'arctic') {
      ctx.fillStyle = '#9ecae0';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.moveTo((i * 41) % 256, (i * 73) % 256);
        ctx.lineTo((i * 97) % 256, (i * 29) % 256);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#242d40';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 36; i++) {
        const x = (i * 53) % 256;
        const y = (i * 89) % 256;
        const g = ctx.createRadialGradient(x, y, 2, x, y, 28);
        g.addColorStop(0, 'rgba(12, 18, 30, 0.72)');
        g.addColorStop(1, 'rgba(36, 45, 64, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return new THREE.CanvasTexture(c);
}

const WINDOW_THEMES: ReadonlyArray<{
  bg: string;
  colors: readonly string[];
  mode: 'grid' | 'bands' | 'strips' | 'panoramic';
  seedOffset: number;
}> = [
  { bg: '#0a0f1e', colors: ['#00f0ff', '#ffd666', '#ff4fa8', '#4ade80', '#93c5fd'], mode: 'grid', seedOffset: 0 },
  { bg: '#111420', colors: ['#fbbf24', '#fb923c', '#fef08a', '#38bdf8'], mode: 'bands', seedOffset: 17 },
  { bg: '#100b22', colors: ['#f43f8e', '#c084fc', '#22d3ee', '#fda4af'], mode: 'strips', seedOffset: 31 },
  { bg: '#0c151f', colors: ['#34d399', '#00f0ff', '#e0f2fe', '#fb7185'], mode: 'panoramic', seedOffset: 47 },
];

export function createSkyscraperWindowTexture(variant = 0): THREE.CanvasTexture {
  const theme = WINDOW_THEMES[((variant % WINDOW_THEMES.length) + WINDOW_THEMES.length) % WINDOW_THEMES.length]!;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, 128, 256);
    const { colors, mode, seedOffset } = theme;
    if (mode === 'bands') {
      for (let y = 10; y < 248; y += 14) {
        if ((y + seedOffset) % 28 === 0) continue;
        for (let x = 6; x < 120; x += 12) {
          const h = (x * 11 + y * 7 + seedOffset) % 7;
          if (h < 3) {
            ctx.fillStyle = colors[(x + y + h) % colors.length]!;
            ctx.fillRect(x, y, 8, 6);
          }
        }
      }
    } else if (mode === 'strips') {
      for (let x = 8; x < 120; x += 16) {
        const col = Math.floor(x / 16);
        for (let y = 8; y < 246; y += 16) {
          const row = Math.floor(y / 16);
          const h = (col * 5 + row * 7 + seedOffset) % 5;
          if (h < 3) {
            ctx.fillStyle = colors[(col + row + h) % colors.length]!;
            ctx.fillRect(x, y, 9, 10);
          }
        }
      }
    } else if (mode === 'panoramic') {
      for (let y = 10; y < 246; y += 20) {
        if ((y * 3 + seedOffset) % 5 === 0) continue;
        ctx.fillStyle = colors[(Math.floor(y / 20) + seedOffset) % colors.length]!;
        ctx.fillRect(10, y, 48, 8);
        if ((y + seedOffset) % 40 !== 0) {
          ctx.fillStyle = colors[(Math.floor(y / 20) + 1) % colors.length]!;
          ctx.fillRect(70, y, 48, 8);
        }
      }
    } else {
      for (let y = 8; y < 248; y += 14) {
        for (let x = 8; x < 120; x += 14) {
          const h = (x * 7 + y * 13 + seedOffset) % 9;
          if (h < 3) {
            ctx.fillStyle = colors[(x * 3 + y + h) % colors.length]!;
            ctx.fillRect(x, y, 8, 7);
          }
        }
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createCanyonStrataTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const bands = ['#6d2c1b', '#8d3c23', '#b4562e', '#cc7341', '#7a311e', '#a44928', '#d98c54', '#5c2215'];
    let y = 0;
    let idx = 0;
    while (y < 256) {
      const h = 10 + ((idx * 7) % 16);
      ctx.fillStyle = bands[idx % bands.length]!;
      ctx.fillRect(0, y, 256, h);
      ctx.fillStyle = 'rgba(20, 8, 5, 0.16)';
      ctx.fillRect(0, y + h - 2, 256, 2);
      y += h;
      idx += 1;
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 200, 140, 0.08)' : 'rgba(30, 10, 6, 0.12)';
      ctx.fillRect((i * 43) % 256, (i * 71) % 256, 18 + (i % 24), 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createGlacierIceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#eefaff');
    grad.addColorStop(0.35, '#9edcf5');
    grad.addColorStop(0.75, '#3b8fb8');
    grad.addColorStop(1, '#154666');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.24)' : 'rgba(10, 40, 70, 0.22)';
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      const sx = (i * 53) % 256;
      const sy = (i * 37) % 256;
      ctx.moveTo(sx, sy);
      ctx.lineTo((sx + 48 + (i % 30)) % 256, (sy + 26 + (i % 40)) % 256);
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createAuroraTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(0, 255, 190, 0)');
    g.addColorStop(0.55, 'rgba(80, 255, 210, 0.78)');
    g.addColorStop(1, 'rgba(90, 150, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);

    // Soften left/right edges so aurora curtains have zero hard vertical seams
    ctx.globalCompositeOperation = 'destination-in';
    const hFade = ctx.createLinearGradient(0, 0, 256, 0);
    hFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    hFade.addColorStop(0.2, 'rgba(0, 0, 0, 1)');
    hFade.addColorStop(0.8, 'rgba(0, 0, 0, 1)');
    hFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = hFade;
    ctx.fillRect(0, 0, 256, 128);
    ctx.globalCompositeOperation = 'source-over';
  }
  return new THREE.CanvasTexture(c);
}

export function createRadialCloudTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(c);
}
