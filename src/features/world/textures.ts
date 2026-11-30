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

export function createSkyscraperWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1222';
    ctx.fillRect(0, 0, 128, 256);
    const colors = ['#00f0ff', '#ffd666', '#ff4fa8', '#8ebdff'];
    for (let y = 8; y < 248; y += 14) {
      for (let x = 8; x < 120; x += 14) {
        if ((x * 7 + y * 13) % 5 === 0) {
          ctx.fillStyle = colors[(x + y) % colors.length]!;
          ctx.fillRect(x, y, 8, 7);
        }
      }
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
    g.addColorStop(0.55, 'rgba(80, 255, 210, 0.75)');
    g.addColorStop(1, 'rgba(90, 150, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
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
