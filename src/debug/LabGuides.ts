import * as THREE from 'three';
import { COMBAT_CONFIG, getTimingWindow, isWithinFacingCone } from '@features/combat';
import type { DebugPressRecord, PlatformMode, ProjectileSnapshot, Vec3Like } from '@shared/types.ts';

/**
 * Renders 3D spatial gameplay guides in the arena:
 * - Arena boundary (4.0m)
 * - Player strike-zone radius (1.55m)
 * - ±70° smash facing cone
 * - Incoming projectile vector to strike point (cyan if in cone, red if out-of-cone)
 * - Active bat tip & base markers
 */
export class LabGuides3D {
  public readonly group = new THREE.Group();
  private readonly playerGroup = new THREE.Group();
  private readonly coneMat: THREE.MeshBasicMaterial;
  private readonly targetLine: THREE.Line;
  private readonly targetLineMat: THREE.LineBasicMaterial;
  private readonly strikeMarker: THREE.Mesh;
  private readonly batBaseDot: THREE.Mesh;
  private readonly batTipDot: THREE.Mesh;

  constructor() {
    this.group.visible = false;

    const arenaRing = new THREE.Mesh(
      new THREE.RingGeometry(
        COMBAT_CONFIG.arena.platformRadiusM - 0.04,
        COMBAT_CONFIG.arena.platformRadiusM,
        64,
      ),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.y = 0.025;
    this.group.add(arenaRing);

    const strikeRing = new THREE.Mesh(
      new THREE.RingGeometry(
        COMBAT_CONFIG.arena.strikeZoneOffsetM - 0.03,
        COMBAT_CONFIG.arena.strikeZoneOffsetM,
        48,
      ),
      new THREE.MeshBasicMaterial({
        color: 0xffd600,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    strikeRing.rotation.x = -Math.PI / 2;
    strikeRing.position.y = 0.032;
    this.playerGroup.add(strikeRing);

    // ±70° facing cone sector around local -Z (facingRad = 0)
    const halfConeRad = (COMBAT_CONFIG.arena.smashFacingConeDeg * Math.PI) / 180;
    const coneRadius = 3.2;
    const coneShape = new THREE.Shape();
    coneShape.moveTo(0, 0);
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const a = -halfConeRad + (i / segs) * (halfConeRad * 2);
      coneShape.lineTo(Math.sin(a) * coneRadius, Math.cos(a) * coneRadius);
    }
    coneShape.closePath();

    this.coneMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const coneMesh = new THREE.Mesh(new THREE.ShapeGeometry(coneShape), this.coneMat);
    coneMesh.rotation.x = -Math.PI / 2;
    coneMesh.position.y = 0.028;
    this.playerGroup.add(coneMesh);

    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-Math.sin(halfConeRad) * coneRadius, 0.04, -Math.cos(halfConeRad) * coneRadius),
      new THREE.Vector3(0, 0.04, 0),
      new THREE.Vector3(Math.sin(halfConeRad) * coneRadius, 0.04, -Math.cos(halfConeRad) * coneRadius),
      new THREE.Vector3(0, 0.04, 0),
      new THREE.Vector3(0, 0.04, -coneRadius),
    ]);
    const rayLine = new THREE.Line(
      rayGeo,
      new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.8 }),
    );
    this.playerGroup.add(rayLine);
    this.group.add(this.playerGroup);

    this.targetLineMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.9 });
    this.targetLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      this.targetLineMat,
    );
    this.targetLine.visible = false;
    this.group.add(this.targetLine);

    this.strikeMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.24, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd600, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.strikeMarker.visible = false;
    this.group.add(this.strikeMarker);

    const dotGeo = new THREE.SphereGeometry(0.055, 10, 10);
    this.batBaseDot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffd600 }));
    this.batTipDot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0x00f0ff }));
    this.batBaseDot.visible = false;
    this.batTipDot.visible = false;
    this.group.add(this.batBaseDot, this.batTipDot);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public update(params: {
    playerPos: Vec3Like;
    playerFacingRad: number;
    projectiles: readonly ProjectileSnapshot[];
    earliestId: number | null;
    batSample: { base: THREE.Vector3; tip: THREE.Vector3; active: boolean } | null;
    camera: THREE.Camera;
  }): void {
    if (!this.group.visible) return;

    this.playerGroup.position.set(params.playerPos.x, 0, params.playerPos.z);
    this.playerGroup.rotation.y = -params.playerFacingRad;

    const target =
      params.earliestId !== null
        ? params.projectiles.find((p) => p.id === params.earliestId && p.state === 'incoming')
        : params.projectiles.find((p) => p.state === 'incoming');

    if (target) {
      const dx = target.startPos.x - params.playerPos.x;
      const dz = target.startPos.z - params.playerPos.z;
      const len = Math.hypot(dx, dz) || 1;
      const sx = params.playerPos.x + (dx / len) * COMBAT_CONFIG.arena.strikeZoneOffsetM;
      const sy = target.targetHeightM;
      const sz = params.playerPos.z + (dz / len) * COMBAT_CONFIG.arena.strikeZoneOffsetM;

      const targetAngleRad = Math.atan2(target.pos.x - params.playerPos.x, -(target.pos.z - params.playerPos.z));
      const inCone = isWithinFacingCone(
        params.playerFacingRad,
        targetAngleRad,
        COMBAT_CONFIG.arena.smashFacingConeDeg,
      );

      this.targetLineMat.color.setHex(inCone ? 0x00f0ff : 0xff2e4c);
      this.coneMat.color.setHex(inCone ? 0x00f0ff : 0xff2e4c);

      const posAttr = this.targetLine.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, target.pos.x, target.pos.y, target.pos.z);
      posAttr.setXYZ(1, sx, sy, sz);
      posAttr.needsUpdate = true;
      this.targetLine.visible = true;

      this.strikeMarker.position.set(sx, sy, sz);
      this.strikeMarker.lookAt(params.camera.position);
      this.strikeMarker.visible = true;
    } else {
      this.targetLine.visible = false;
      this.strikeMarker.visible = false;
      this.coneMat.color.setHex(0x00f0ff);
    }

    if (params.batSample && params.batSample.active) {
      this.batBaseDot.position.copy(params.batSample.base);
      this.batTipDot.position.copy(params.batSample.tip);
      this.batBaseDot.visible = true;
      this.batTipDot.visible = true;
    } else {
      this.batBaseDot.visible = false;
      this.batTipDot.visible = false;
    }
  }
}

/**
 * Compact horizontal timing window visualizer showing Parry / Block / Late Grace windows,
 * the live incoming projectile delta needle, and the last Smash press judgement marker.
 */
export class TimingBarView {
  public readonly root: HTMLDivElement;
  private readonly track: HTMLDivElement;
  private readonly lateZone: HTMLDivElement;
  private readonly parryZone: HTMLDivElement;
  private readonly blockZone: HTMLDivElement;
  private readonly incomingNeedle: HTMLDivElement;
  private readonly pressMarker: HTMLDivElement;
  private readonly legend: HTMLSpanElement;

  private readonly minMs = -60;
  private readonly maxMs = 360;

  constructor() {
    this.root = document.createElement('div');
    this.root.style.cssText = 'display:flex;flex-direction:column;gap:4px;width:100%;';

    const header = document.createElement('div');
    header.style.cssText =
      'display:flex;justify-content:space-between;align-items:center;font-family:monospace;font-size:11px;color:#b8d4e8;';
    this.legend = document.createElement('span');
    const title = document.createElement('span');
    title.textContent = 'TIMING WINDOW (EARLY +360ms  ←  0ms IMPACT  →  LATE -60ms)';
    title.style.color = '#7dd3fc';
    header.append(title, this.legend);

    this.track = document.createElement('div');
    this.track.style.cssText =
      'position:relative;height:14px;border-radius:5px;background:#11192d;border:1px solid rgba(0,240,255,0.35);overflow:hidden;';

    this.blockZone = document.createElement('div');
    this.blockZone.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(255,214,0,0.42);';

    this.parryZone = document.createElement('div');
    this.parryZone.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(0,240,255,0.52);';

    this.lateZone = document.createElement('div');
    this.lateZone.style.cssText = 'position:absolute;top:0;bottom:0;background:rgba(255,46,76,0.48);';

    const zeroLine = document.createElement('div');
    zeroLine.style.cssText = `position:absolute;top:0;bottom:0;width:2px;background:#ffffff;opacity:0.85;left:${this.toPct(0)}%;`;

    this.incomingNeedle = document.createElement('div');
    this.incomingNeedle.style.cssText =
      'position:absolute;top:0;bottom:0;width:3px;background:#ffffff;box-shadow:0 0 6px #00f0ff;display:none;';

    this.pressMarker = document.createElement('div');
    this.pressMarker.style.cssText =
      'position:absolute;top:1px;bottom:1px;width:5px;border-radius:2px;background:#ffd600;border:1px solid #04070f;display:none;transform:translateX(-50%);';

    this.track.append(this.blockZone, this.parryZone, this.lateZone, zeroLine, this.incomingNeedle, this.pressMarker);
    this.root.append(header, this.track);
  }

  public setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
  }

  private toPct(deltaMs: number): number {
    // Left = +360ms (early), Right = -60ms (late) so needle travels left-to-right toward impact
    const clamped = Math.max(this.minMs, Math.min(this.maxMs, deltaMs));
    return ((this.maxMs - clamped) / (this.maxMs - this.minMs)) * 100;
  }

  public update(params: {
    platform: PlatformMode;
    isAwakened: boolean;
    gameTimeMs: number;
    earliestIncoming: ProjectileSnapshot | undefined;
    lastPressDebug: DebugPressRecord | null;
  }): void {
    const win = getTimingWindow(params.platform);

    // Parry window: parryMinMs..parryMaxMs
    const parryLeft = this.toPct(win.parryMaxMs);
    const parryRight = this.toPct(win.parryMinMs);
    this.parryZone.style.left = `${parryLeft}%`;
    this.parryZone.style.width = `${Math.max(0, parryRight - parryLeft)}%`;

    // Block window: parryMaxMs..blockMaxMs (turns cyan-tinted if Awakened!)
    const blockLeft = this.toPct(win.blockMaxMs);
    const blockRight = this.toPct(win.parryMaxMs);
    this.blockZone.style.left = `${blockLeft}%`;
    this.blockZone.style.width = `${Math.max(0, blockRight - blockLeft)}%`;
    this.blockZone.style.background = params.isAwakened ? 'rgba(0,240,255,0.28)' : 'rgba(255,214,0,0.42)';

    // Late miss zone: < -lateGraceMs
    const lateLeft = this.toPct(-win.lateGraceMs);
    this.lateZone.style.left = `${lateLeft}%`;
    this.lateZone.style.width = `${Math.max(0, 100 - lateLeft)}%`;

    if (params.earliestIncoming) {
      const rem = params.earliestIncoming.arrivalTimeMs - params.gameTimeMs;
      if (rem <= this.maxMs && rem >= this.minMs) {
        this.incomingNeedle.style.display = 'block';
        this.incomingNeedle.style.left = `${this.toPct(rem)}%`;
      } else {
        this.incomingNeedle.style.display = 'none';
      }
    } else {
      this.incomingNeedle.style.display = 'none';
    }

    const last = params.lastPressDebug;
    if (last && last.deltaMs !== null) {
      this.pressMarker.style.display = 'block';
      this.pressMarker.style.left = `${this.toPct(last.deltaMs)}%`;
      this.pressMarker.style.background =
        last.outcome === 'parry' ? '#00f0ff' : last.outcome === 'block' ? '#ffd600' : '#ff2e4c';
      this.legend.textContent = `LAST PRESS: ${last.outcome.toUpperCase()} (${last.deltaMs >= 0 ? '+' : ''}${Math.round(last.deltaMs)}ms)`;
    } else if (last) {
      this.pressMarker.style.display = 'none';
      this.legend.textContent = `LAST: ${last.outcome.toUpperCase()}`;
    } else {
      this.pressMarker.style.display = 'none';
      this.legend.textContent = `${params.platform.toUpperCase()} · PARRY ${win.parryMinMs}..+${win.parryMaxMs}ms · BLOCK +${win.blockMaxMs}ms`;
    }
  }
}
