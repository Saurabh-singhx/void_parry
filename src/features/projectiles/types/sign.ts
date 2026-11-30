import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

function createStopTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d91c24';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', 128, 132);
  }
  return new THREE.CanvasTexture(c);
}

let cachedMat: THREE.MeshStandardMaterial | null = null;
const matSteel = new THREE.MeshStandardMaterial({ color: 0x626e7f, roughness: 0.38, metalness: 0.82 });

export const signDef: ProjectileTypeDef = {
  kind: 'sign',
  label: 'STOP SIGN',
  isHeavyImpact: false,
  blockDamage: 6,
  missDamage: 20,
  scoreMultiplier: 1.6,
  travelTimeFactor: 0.86,
  radius: 0.52,
  weight: 0.28,
  spinSpeed: 8.2,
  curveArcHeight: 1.35,
  sideWaveAmp: 1.15,
  createMesh() {
    if (!cachedMat) {
      cachedMat = new THREE.MeshStandardMaterial({ map: createStopTexture(), roughness: 0.35, metalness: 0.35 });
    }
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 8), cachedMat);
    plate.rotation.x = Math.PI / 2;
    plate.rotation.y = Math.PI / 8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), matSteel);
    post.position.y = -0.42;
    g.add(plate, post);
    return g;
  },
};
