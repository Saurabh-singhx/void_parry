import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ModelLoader } from '@core/assets/ModelLoader.ts';
import type { SwingType, TransformOffset, Vec3Like } from '@shared/types.ts';
import { AnimationController, type RigAnimationBinding } from './animation/AnimationController.ts';
import { stripHorizontalHipTranslation, type LocomotionWeights } from './animation/locomotion.ts';
import {
  applyOffset,
  attachProceduralHelicalWire,
  createBatMount,
  createHatMount,
  findBoneOptional,
  findBoneOrThrow,
  normalizeProp,
} from './attachments.ts';
import { CHARACTER_CONFIG } from './config.ts';

interface LoadedForm extends RigAnimationBinding {
  hatAnchor: THREE.Group;
}

export class CharacterController {
  public readonly group = new THREE.Group();
  public hatOffset: TransformOffset = {
    position: [...CHARACTER_CONFIG.hatOffset.position],
    rotation: [...CHARACTER_CONFIG.hatOffset.rotation],
    scale: [...CHARACTER_CONFIG.hatOffset.scale],
  };
  public batOffset: TransformOffset = {
    position: [...CHARACTER_CONFIG.batOffset.position],
    rotation: [...CHARACTER_CONFIG.batOffset.rotation],
    scale: [...CHARACTER_CONFIG.batOffset.scale],
  };

  private readonly loader = new ModelLoader();
  private readonly anim = new AnimationController();

  private heroForm: LoadedForm | null = null;
  private awakenedForm: LoadedForm | null = null;
  private activeForm: LoadedForm | null = null;
  private isAwakenedVisual = false;

  private readonly awakenedEyesGroup = new THREE.Group();
  private readonly awakenedSmokePoints: THREE.Points;
  private readonly awakenedFragments: THREE.Group;

  private readonly tmpBase = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();

  constructor() {
    this.group.add(this.createContactShadow());

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.015), eyeMat);
    lEye.position.set(-0.042, 0.03, 0.11);
    lEye.rotation.z = -0.15;
    const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.015), eyeMat);
    rEye.position.set(0.042, 0.03, 0.11);
    rEye.rotation.z = 0.15;
    this.awakenedEyesGroup.add(lEye, rEye);
    this.awakenedEyesGroup.visible = false;

    this.awakenedSmokePoints = this.createAwakenedSmoke();
    this.awakenedSmokePoints.visible = false;
    this.group.add(this.awakenedSmokePoints);

    this.awakenedFragments = this.createAwakenedFragments();
    this.awakenedFragments.visible = false;
    this.group.add(this.awakenedFragments);
  }

  public async preloadAssets(onProgress: (fraction: number, label: string) => void): Promise<void> {
    const missing: string[] = [];
    const req = async (url: string): Promise<GLTF | null> => {
      const gltf = await this.loader.loadGlb(url);
      if (!gltf) missing.push(url);
      return gltf;
    };

    onProgress(0.2, 'Loading public/models/hero.glb...');
    const heroGltf = await req(CHARACTER_CONFIG.models.hero);
    let hatModel: THREE.Object3D | null = null;
    if (CHARACTER_CONFIG.useHat) {
      onProgress(0.5, 'Loading public/models/hat.glb...');
      const hatGltf = await req(CHARACTER_CONFIG.models.hat);
      if (hatGltf) hatModel = normalizeProp(hatGltf.scene, CHARACTER_CONFIG.proportions.targetHatWidthM, 'width');
    }
    onProgress(0.75, 'Loading public/models/bat.glb...');
    const batGltf = await req(CHARACTER_CONFIG.models.bat);

    if (missing.length > 0 || !heroGltf || !batGltf) {
      throw new Error(
        `Missing required 3D character asset(s): ${missing.join(', ')}. ` +
          `Place rigged GLB files in public/models/. No substitute geometry will be generated.`,
      );
    }

    const batModel = normalizeProp(batGltf.scene, CHARACTER_CONFIG.proportions.targetBatLengthM, 'length');
    if (CHARACTER_CONFIG.addHelicalWireToBat) {
      attachProceduralHelicalWire(batModel, CHARACTER_CONFIG.proportions.targetBatLengthM);
    }

    this.heroForm = this.buildRiggedForm(heroGltf, hatModel, batModel, true);
    this.group.add(this.heroForm.root);
    this.activeForm = this.heroForm;
    this.anim.bind(this.heroForm);

    this.applyAttachmentOffsets();
    onProgress(1.0, 'Ready');
  }

  private buildRiggedForm(
    gltf: GLTF,
    hatModel: THREE.Object3D | null,
    batModel: THREE.Object3D,
    isAwakened: boolean,
  ): LoadedForm {
    const root = new THREE.Group();
    const model = gltf.scene;
    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          for (const tex of [std.map, std.roughnessMap, std.metalnessMap, std.normalMap]) {
            if (!tex) continue;
            tex.anisotropy = 8;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;
          }
        }
      }
    });

    model.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    if (size.y > 0.001) model.scale.setScalar(CHARACTER_CONFIG.proportions.targetHeightM / size.y);
    model.updateMatrixWorld(true);
    model.position.y -= new THREE.Box3().setFromObject(model).min.y;
    model.rotation.y = Math.PI;
    root.add(model);

    const headBone = findBoneOrThrow(model, CHARACTER_CONFIG.bones.head, 'Head');
    const rightHandBone = findBoneOrThrow(model, CHARACTER_CONFIG.bones.rightHand, 'RightHand');
    const spineBone = findBoneOptional(model, CHARACTER_CONFIG.bones.spine);
    const leftArmBone = findBoneOptional(model, CHARACTER_CONFIG.bones.leftArm);
    const leftForeArmBone = findBoneOptional(model, CHARACTER_CONFIG.bones.leftForeArm);
    const leftHandBone = findBoneOptional(model, CHARACTER_CONFIG.bones.leftHand);

    const hatAnchor = createHatMount(headBone, hatModel);
    if (isAwakened) headBone.add(this.awakenedEyesGroup);
    const batAnchor = createBatMount(rightHandBone, batModel);

    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map<string, THREE.AnimationAction>();
    for (const clip of gltf.animations) {
      const cleanClip = stripHorizontalHipTranslation(clip);
      actions.set(cleanClip.name.toLowerCase(), mixer.clipAction(cleanClip));
    }

    return {
      root,
      mixer,
      actions,
      headBone,
      spineBone,
      leftArmBone,
      leftForeArmBone,
      leftHandBone,
      rightHandBone,
      hatAnchor,
      batAnchor,
    };
  }

  public applyAttachmentOffsets(): void {
    for (const form of [this.heroForm, this.awakenedForm]) {
      if (!form) continue;
      applyOffset(form.hatAnchor, this.hatOffset);
      applyOffset(form.batAnchor, this.batOffset);
    }
  }

  public setAwakened(active: boolean): void {
    this.isAwakenedVisual = active;
    if (this.heroForm && this.awakenedForm) {
      this.heroForm.root.visible = !active;
      this.awakenedForm.root.visible = active;
      this.activeForm = active ? this.awakenedForm : this.heroForm;
      this.anim.bind(this.activeForm);
    } else if (this.heroForm) {
      // Same hero model for Awakened: shift material into shadowed void silhouette + cyan-white emissive glow
      this.heroForm.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          std.color.setHex(active ? 0x262d3d : 0xffffff);
          std.emissive.setHex(active ? 0x2088aa : 0x000000);
          std.emissiveIntensity = active ? 0.55 : 0;
        }
      });
    }
    this.awakenedEyesGroup.visible = active;
    this.awakenedSmokePoints.visible = active;
    this.awakenedFragments.visible = active;
    if (active) this.anim.triggerReaction('awaken');
  }

  public startSwing(swingType: SwingType, windupMs: number, isWhiff: boolean): void {
    this.anim.startSwing(swingType, windupMs, isWhiff);
  }

  public triggerParryFollowThrough(): void {
    this.anim.triggerReaction('parry_follow');
  }

  public triggerBlockStagger(): void {
    this.anim.triggerReaction('block_stagger');
  }

  public triggerMissReaction(): void {
    this.anim.triggerReaction('miss');
  }

  public triggerDefeat(): void {
    this.anim.triggerReaction('defeat');
  }

  public getLocomotionWeights(): Readonly<LocomotionWeights> {
    return this.anim.getLocomotionWeights();
  }

  public resetPose(): void {
    this.setAwakened(false);
    this.anim.reset();
  }

  public getBatWorldEndpoints(): { base: THREE.Vector3; tip: THREE.Vector3; active: boolean; isWhiff: boolean; isAwakened: boolean } | null {
    if (!this.activeForm) return null;
    this.activeForm.batAnchor.updateWorldMatrix(true, false);
    this.tmpBase.set(0, 0.2, 0).applyMatrix4(this.activeForm.batAnchor.matrixWorld);
    this.tmpTip.set(0, CHARACTER_CONFIG.proportions.targetBatLengthM, 0).applyMatrix4(this.activeForm.batAnchor.matrixWorld);
    return {
      base: this.tmpBase,
      tip: this.tmpTip,
      active: this.anim.isSwingActive(),
      isWhiff: this.anim.getState() === 'whiff',
      isAwakened: this.isAwakenedVisual,
    };
  }

  public update(dtSec: number, elapsedSec: number, pos: Vec3Like, facingRad: number, moveX: number, moveZ: number): void {
    this.group.position.set(pos.x, pos.y, pos.z);
    this.group.rotation.y = -facingRad;
    this.anim.update(dtSec, facingRad, moveX, moveZ);

    if (this.awakenedSmokePoints.visible) {
      const p = this.awakenedSmokePoints.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (p) {
        for (let i = 0; i < p.count; i++) {
          let y = p.getY(i) + dtSec * (0.8 + (i % 5) * 0.22);
          const a = elapsedSec * 1.9 + i * 0.7;
          const r = 0.35 + (i % 4) * 0.12;
          if (y > 2.15) y = 0.3;
          p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
        }
        p.needsUpdate = true;
      }
      this.awakenedFragments.rotation.y += dtSec * 1.1;
    }
  }

  private createContactShadow(): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.68, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.018;
    return mesh;
  }

  private createAwakenedSmoke(): THREE.Points {
    const positions = new Float32Array(48 * 3);
    for (let i = 0; i < 48; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.85;
      positions[i * 3 + 1] = 0.3 + Math.random() * 1.7;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.85;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x090c12, size: 0.34, transparent: true, opacity: 0.8, depthWrite: false }));
  }

  private createAwakenedFragments(): THREE.Group {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x10141f });
    const geo = new THREE.TetrahedronGeometry(0.06, 0);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(geo, mat);
      const a = (i / 10) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.7, 0.85 + (i % 3) * 0.32, Math.sin(a) * 0.7);
      grp.add(m);
    }
    return grp;
  }
}
