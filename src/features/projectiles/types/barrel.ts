import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matRed = new THREE.MeshStandardMaterial({ color: 0xc42828, roughness: 0.42, metalness: 0.55 });
const matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f7fc, roughness: 0.35 });
const matSteel = new THREE.MeshStandardMaterial({ color: 0x626e7f, roughness: 0.38, metalness: 0.82 });

export const barrelDef: ProjectileTypeDef = {
  kind: 'barrel',
  label: 'STEEL BARREL',
  isHeavyImpact: true,
  blockDamage: 10,
  missDamage: 30,
  scoreMultiplier: 2.2,
  travelTimeFactor: 1.22,
  radius: 0.72,
  weight: 0.22,
  spinSpeed: 1.6,
  curveArcHeight: 0.65,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.02, 18), matRed);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.426, 0.426, 0.22, 18), matWhite);
    const ribTop = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.03, 8, 18), matSteel);
    ribTop.rotation.x = Math.PI / 2;
    ribTop.position.y = 0.28;
    const ribBot = ribTop.clone();
    ribBot.position.y = -0.28;
    g.add(drum, stripe, ribTop, ribBot);
    return g;
  },
};
