import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matDisc = new THREE.MeshStandardMaterial({
  color: 0xc8d4e3,
  roughness: 0.22,
  metalness: 0.92,
});
const matHub = new THREE.MeshStandardMaterial({
  color: 0x1a2232,
  roughness: 0.45,
  metalness: 0.78,
});
const matPlasma = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
const matCore = new THREE.MeshStandardMaterial({
  color: 0xff3b5c,
  emissive: 0xff1e42,
  emissiveIntensity: 1.4,
  roughness: 0.2,
});

const discGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.045, 24);
const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.09, 16);
const plasmaGeo = new THREE.TorusGeometry(0.47, 0.028, 8, 28);
const toothGeo = new THREE.ConeGeometry(0.085, 0.22, 4);
const coreGeo = new THREE.OctahedronGeometry(0.11, 0);

export const sawbladeDef: ProjectileTypeDef = {
  kind: 'sawblade',
  label: 'PLASMA SAWBLADE',
  isHeavyImpact: false,
  blockDamage: 7,
  missDamage: 22,
  scoreMultiplier: 1.9,
  travelTimeFactor: 0.8,
  radius: 0.58,
  weight: 0.28,
  spinSpeed: 3.2,
  curveArcHeight: 0.9,
  sideWaveAmp: 1.55,
  createMesh() {
    const g = new THREE.Group();
    const bladeRotor = new THREE.Group();
    bladeRotor.userData.localSpinZ = 18.0;

    const disc = new THREE.Mesh(discGeo, matDisc);
    disc.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(hubGeo, matHub);
    hub.rotation.x = Math.PI / 2;
    const plasma = new THREE.Mesh(plasmaGeo, matPlasma);
    const core = new THREE.Mesh(coreGeo, matCore);
    bladeRotor.add(disc, hub, plasma, core);

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, matDisc);
      tooth.position.set(Math.cos(a) * 0.51, Math.sin(a) * 0.51, 0);
      tooth.rotation.z = a - Math.PI / 2 + 0.45;
      bladeRotor.add(tooth);
    }

    g.add(bladeRotor);
    return g;
  },
};
