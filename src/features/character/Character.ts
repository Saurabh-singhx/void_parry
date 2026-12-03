import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ModelLoader } from '@core/assets/ModelLoader.ts';
import type { MapId, SwingType, TransformOffset, Vec3Like } from '@shared/types.ts';
import { AnimationController, type RigAnimationBinding } from './animation/AnimationController.ts';
import { stripHorizontalHipTranslation, type LocomotionWeights } from './animation/locomotion.ts';
import { mirrorClipSagittal } from './animation/mirror.ts';
import {
  applyOffset,
  attachProceduralHelicalWire,
  createBatMount,
  createHatMount,
  findBoneOptional,
  findBoneOrThrow,
  normalizeProp,
} from './attachments.ts';
import { AWAKENED_THEME_BY_MAP, CHARACTER_CONFIG } from './config.ts';
import { smoothHeroNormals } from './geometry.ts';
import { cleanHeroMaterial } from './materials.ts';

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
  private currentMapId: MapId = 'void';

  private readonly awakenedEyesGroup = new THREE.Group();
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: 0xe0fbff });
  private readonly awakenedAuraGroup = new THREE.Group();
  private readonly auraGroundDisc: THREE.Mesh;
  private readonly auraMotes: THREE.Points;
  private readonly auraGroundMat: THREE.MeshBasicMaterial;
  private readonly auraMoteMat: THREE.PointsMaterial;

  private readonly tmpBase = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();

  constructor() {
    this.group.add(this.createContactShadow());

    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.015), this.eyeMat);
    lEye.position.set(-0.042, 0.03, 0.11);
    lEye.rotation.z = -0.15;
    const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.015), this.eyeMat);
    rEye.position.set(0.042, 0.03, 0.11);
    rEye.rotation.z = 0.15;
    this.awakenedEyesGroup.add(lEye, rEye);
    this.awakenedEyesGroup.visible = false;

    const glowTex = this.createSoftGlowTexture();
    this.auraGroundMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.auraGroundDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), this.auraGroundMat);
    this.auraGroundDisc.rotation.x = -Math.PI / 2;
    this.auraGroundDisc.position.y = 0.022;

    this.auraMoteMat = new THREE.PointsMaterial({
      map: glowTex,
      color: 0xa855f7,
      size: 0.11,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.auraMotes = this.createAwakenedMotes(this.auraMoteMat);

    this.awakenedAuraGroup.add(this.auraGroundDisc, this.auraMotes);
    this.awakenedAuraGroup.visible = false;
    this.group.add(this.awakenedAuraGroup);
    this.setMapTheme(this.currentMapId);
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
        smoothHeroNormals(mesh.geometry);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          cleanHeroMaterial(std);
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
    let parry1CleanClip: THREE.AnimationClip | null = null;
    for (const clip of gltf.animations) {
      const cleanClip = stripHorizontalHipTranslation(clip, CHARACTER_CONFIG.bones.hips, 0, 0);
      const lower = cleanClip.name.toLowerCase();
      if (lower === 'parry_1') parry1CleanClip = cleanClip;
      actions.set(lower, mixer.clipAction(cleanClip));
    }
    if (parry1CleanClip) {
      const mirroredParry2 = mirrorClipSagittal(parry1CleanClip, 'parry_2');
      actions.set('parry_2', mixer.clipAction(mirroredParry2));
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

  public setMapTheme(mapId: MapId): void {
    this.currentMapId = mapId;
    const theme = AWAKENED_THEME_BY_MAP[mapId] ?? AWAKENED_THEME_BY_MAP.void;
    this.eyeMat.color.setHex(theme.eyeHex);
    this.auraGroundMat.color.setHex(theme.primaryHex);
    this.auraMoteMat.color.setHex(theme.secondaryHex);
    this.applyAwakenedBodyTint(this.isAwakenedVisual, theme.emissiveHex);
  }

  private applyAwakenedBodyTint(active: boolean, emissiveHex: number): void {
    if (!this.heroForm || this.awakenedForm) return;
    this.heroForm.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std.isMeshStandardMaterial) continue;
        std.color.setHex(active ? 0x262d3d : 0xffffff);
        std.emissive.setHex(active ? emissiveHex : 0x000000);
        std.emissiveIntensity = active ? 0.58 : 0;
      }
    });
  }

  public setAwakened(active: boolean): void {
    this.isAwakenedVisual = active;
    const theme = AWAKENED_THEME_BY_MAP[this.currentMapId] ?? AWAKENED_THEME_BY_MAP.void;
    if (this.heroForm && this.awakenedForm) {
      this.heroForm.root.visible = !active;
      this.awakenedForm.root.visible = active;
      this.activeForm = active ? this.awakenedForm : this.heroForm;
      this.anim.bind(this.activeForm);
    } else {
      this.applyAwakenedBodyTint(active, theme.emissiveHex);
    }
    this.awakenedEyesGroup.visible = active;
    this.awakenedAuraGroup.visible = active;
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

  public getAnimState(): string {
    return this.anim.getState();
  }

  public getActiveOverrideClipName(): string | null {
    return this.anim.getActiveOverrideClipName();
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

    if (this.awakenedAuraGroup.visible) {
      this.auraGroundDisc.scale.setScalar(0.95 + Math.sin(elapsedSec * 3.8) * 0.08);

      const p = this.auraMotes.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (p) {
        for (let i = 0; i < p.count; i++) {
          let y = p.getY(i) + dtSec * (0.75 + (i % 5) * 0.2);
          const a = elapsedSec * (1.4 + (i % 3) * 0.35) + i * 0.75;
          const r = 0.45 + (i % 4) * 0.11;
          if (y > 2.2) y = 0.12;
          p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
        }
        p.needsUpdate = true;
      }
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

  private createSoftGlowTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    return new THREE.CanvasTexture(c);
  }

  private createAwakenedMotes(mat: THREE.PointsMaterial): THREE.Points {
    const count = 40;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 0.45 + (i % 4) * 0.11;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.12 + ((i * 0.37) % 2.0);
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(geo, mat);
  }
}
