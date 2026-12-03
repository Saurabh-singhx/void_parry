import * as THREE from 'three';
import type { ProjectileTypeDef } from './base.ts';

const matTitanium = new THREE.MeshStandardMaterial({
  color: 0x94a3b8,
  roughness: 0.28,
  metalness: 0.9,
});
const matStripe = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  roughness: 0.4,
  metalness: 0.35,
});
const matGlow = new THREE.MeshStandardMaterial({
  color: 0xff7b00,
  emissive: 0xff5500,
  emissiveIntensity: 1.65,
  roughness: 0.2,
});
const matBlade = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.3,
  metalness: 0.88,
});

const cowlGeo = new THREE.CylinderGeometry(0.48, 0.44, 0.92, 20, 1, true);
const bandGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.14, 20);
const intakeRingGeo = new THREE.TorusGeometry(0.46, 0.045, 10, 22);
const burnerGeo = new THREE.TorusGeometry(0.36, 0.055, 8, 20);
const spinnerGeo = new THREE.ConeGeometry(0.14, 0.34, 12);
const fanBladeGeo = new THREE.BoxGeometry(0.76, 0.025, 0.11);

export const turbineDef: ProjectileTypeDef = {
  kind: 'turbine',
  label: 'JET TURBINE',
  isHeavyImpact: true,
  blockDamage: 10,
  missDamage: 30,
  scoreMultiplier: 2.5,
  travelTimeFactor: 1.05,
  radius: 0.65,
  weight: 0.22,
  spinSpeed: 3.8,
  curveArcHeight: 0.75,
  sideWaveAmp: 0,
  createMesh() {
    const g = new THREE.Group();
    const cowl = new THREE.Mesh(cowlGeo, matTitanium);
    cowl.rotation.x = Math.PI / 2;

    const stripe = new THREE.Mesh(bandGeo, matStripe);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.z = 0.18;

    const intake = new THREE.Mesh(intakeRingGeo, matTitanium);
    intake.position.z = 0.46;

    const burner = new THREE.Mesh(burnerGeo, matGlow);
    burner.position.z = -0.46;

    const fanGroup = new THREE.Group();
    fanGroup.position.z = 0.22;
    fanGroup.userData.localSpinZ = 22.0;

    const spinner = new THREE.Mesh(spinnerGeo, matGlow);
    spinner.rotation.x = Math.PI / 2;
    fanGroup.add(spinner);

    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(fanBladeGeo, matBlade);
      b.rotation.z = (i / 4) * Math.PI;
      b.rotation.y = 0.25;
      fanGroup.add(b);
    }

    g.add(cowl, stripe, intake, burner, fanGroup);
    return g;
  },
};
