import * as THREE from 'three';
import './styles/hud.css';

import { POWER_MAP, waterWorldY } from './config';
import { eventBus } from './events';
import {
  BrushConfig,
  BrushShape,
  EngineController,
  EngineStats,
  KingdomModifiers,
  KingdomTraitId,
  PowerId,
  RenderSettings,
  SelectionTarget,
  UnitTrait,
  WorldGenOptions,
} from './types';

import { generateWorld, TerrainMeshManager, TerrainRaycastHit, WaterMeshManager, WorldGrid } from './world';
import { Simulation } from './sim';
import { GodPowerController, SoundEngine, VfxRenderer } from './powers';
import { SceneManager } from './render';
import { HudManager } from './ui';

declare global {
  interface Window {
    __WORLDBOX__?: EngineController;
    __STEP_FRAME__?: (dt?: number) => void;
    __CAM_CTRL__?: import('./render').CameraController;
    __HUD__?: HudManager;
  }
}

class WorldBoxEngine implements EngineController {
  private world: WorldGrid;
  private worldName: string;
  private sim: Simulation;
  private sceneManager: SceneManager;
  private terrainMesh: TerrainMeshManager;
  private waterMesh: WaterMeshManager;
  private powers: GodPowerController;
  private vfx: VfxRenderer;
  private sound: SoundEngine;
  private hud: HudManager;

  private activePower: PowerId = 'inspect';
  private brush: BrushConfig = { size: 3, shape: 'circle' };
  private paused = false;
  private speed = 1;
  private selection: SelectionTarget = null;
  private followedUnitId: number | null = null;

  private renderSettings: RenderSettings = {
    showBorders: true,
    showLabels: true,
    showShadows: true,
    timeMode: 'cycle',
    timeOfDay: 0.38, // Crisp golden late morning on startup
  };

  private raycaster = new THREE.Raycaster();
  private hoverHit: TerrainRaycastHit | null = null;
  private lastPointerClient: { x: number; y: number } | null = null;
  private isPainting = false;
  private paintingPower: PowerId | null = null;

  private rafId = 0;
  private lastFrameTime = performance.now();
  private elapsedTime = 0;
  private hudUpdateAccum = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  private unsubscribers: (() => void)[] = [];

  constructor() {
    const canvasHost = document.getElementById('canvas-host');
    const labelsLayer = document.getElementById('labels-layer');
    const hudRoot = document.getElementById('hud-root');

    if (!canvasHost || !labelsLayer || !hudRoot) {
      throw new Error('WorldBox 3D root DOM containers missing');
    }

    // 1. Generate a vibrant initial 96x96 continents world
    const initialSeed = 42817;
    const generated = generateWorld({
      preset: 'continents',
      size: 96,
      seed: initialSeed,
      autoPopulate: true,
    });
    this.world = generated.grid;
    this.worldName = generated.worldName;

    // 2. Initialize 3D Scene, Terrain, Water, Simulation, Powers, VFX, Audio
    this.sceneManager = new SceneManager(canvasHost, labelsLayer, this.world.width);
    this.sceneManager.cameraController.setGroundHeightProvider((wx, wz) => {
      const { gx, gz } = this.world.worldToGrid(wx, wz);
      if (!this.world.inBounds(gx, gz)) return waterWorldY();
      return Math.max(this.world.getInterpolatedY(gx, gz), waterWorldY());
    });
    this.terrainMesh = new TerrainMeshManager(this.sceneManager.scene, this.world);
    this.waterMesh = new WaterMeshManager(this.sceneManager.scene, this.world);

    this.sound = new SoundEngine();
    this.sim = new Simulation(this.world);
    this.powers = new GodPowerController(this.world, this.sim);
    this.vfx = new VfxRenderer(this.sceneManager.scene, this.world);

    // 3. Seed starting civilizations and pre-warm so towns, roads, and farms exist on frame 1
    this.sound.setMuted(true);
    this.sim.reset(this.world, this.worldName);
    this.sim.seedStartingCivilizations(4);
    for (let i = 0; i < 48; i++) {
      this.sim.update(0.1);
    }
    this.sound.setMuted(false);

    // Ensure terrain & water & borders are freshly built before first render
    this.terrainMesh.rebuildDirtyChunks();
    this.waterMesh.refreshDepthTexture();
    this.sceneManager.props.sync(this.world, 0);
    this.sceneManager.overlays.syncBorders(this.world, this.sim, this.renderSettings.showBorders);

    // 4. Wire EventBus
    this.unsubscribers.push(
      eventBus.on('vfx', (ev) => {
        this.vfx.handleEvent(ev);
        if (ev.kind === 'camera_shake') {
          this.sceneManager.cameraController.addShake(ev.intensity, ev.duration);
        }
      }),
      eventBus.on('sound', (ev) => {
        this.sound.play(ev);
      }),
    );

    // 5. Initialize WorldBox HUD
    this.hud = new HudManager(hudRoot, this);
    for (const ev of this.sim.history.slice(-6)) {
      this.hud.pushHistory(ev);
    }
    this.hud.update(this.getStats());

    // 6. Bind canvas pointer interactions
    this.bindPointerEvents();

    // Expose controller for QA/dev inspection
    window.__WORLDBOX__ = this;
    window.__CAM_CTRL__ = this.sceneManager.cameraController;
    window.__HUD__ = this.hud;

    const captureMode = new URLSearchParams(window.location.search).get('capture') === '1';
    window.__STEP_FRAME__ = (dt = 1 / 60) => {
      this.stepFrame(dt, Math.round(1 / Math.max(dt, 0.001)));
    };

    // 7. Start main loop (deterministic manual stepping when ?capture=1)
    this.lastFrameTime = performance.now();
    if (captureMode) {
      this.stepFrame(1 / 60, 60);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private bindPointerEvents(): void {
    const dom = this.sceneManager.renderer.domElement;

    const unlockAudio = (e: Event): void => {
      if (!e.isTrusted) return;
      this.sound.unlock();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    dom.addEventListener('pointermove', (e: PointerEvent) => {
      this.lastPointerClient = { x: e.clientX, y: e.clientY };
      this.updateHoverFromClient(e.clientX, e.clientY);
    });

    dom.addEventListener('pointerleave', () => {
      if (!this.isPainting) {
        this.hoverHit = null;
      }
    });

    dom.addEventListener('pointerdown', (e: PointerEvent) => {
      // Only LMB without Alt invokes god powers (RMB / Alt+LMB orbits, MMB pans)
      if (e.button !== 0 || e.altKey) return;
      if (this.sceneManager.cameraController.isPointerDraggingCamera()) return;

      this.sound.unlock();
      this.lastPointerClient = { x: e.clientX, y: e.clientY };
      this.updateHoverFromClient(e.clientX, e.clientY);
      if (!this.hoverHit) return;

      this.isPainting = true;
      this.paintingPower = this.activePower;

      const res = this.powers.applyPower(
        this.activePower,
        this.hoverHit.gx,
        this.hoverHit.gz,
        this.brush,
        false,
        0.016,
      );

      if (this.activePower === 'inspect') {
        this.setSelection(res.selection ?? null);
      } else if (res.selection !== undefined) {
        this.setSelection(res.selection);
      }
    });

    const endPaint = (): void => {
      if (!this.isPainting) return;
      const finishedPower = this.paintingPower ?? this.activePower;
      this.isPainting = false;
      this.paintingPower = null;
      const gx = this.hoverHit ? this.hoverHit.gx : Math.floor(this.world.width / 2);
      const gz = this.hoverHit ? this.hoverHit.gz : Math.floor(this.world.height / 2);
      this.powers.releasePower(finishedPower, gx, gz);
    };

    window.addEventListener('pointerup', endPaint);
    window.addEventListener('pointercancel', endPaint);
  }

  private updateHoverFromClient(clientX: number, clientY: number): void {
    const ndc = this.sceneManager.getNDC(clientX, clientY);
    this.raycaster.setFromCamera(ndc, this.sceneManager.camera);
    this.hoverHit = this.terrainMesh.raycast(this.raycaster);
  }

  private tick = (now: number): void => {
    this.rafId = requestAnimationFrame(this.tick);

    const rawDt = Math.min(Math.max((now - this.lastFrameTime) / 1000, 0.001), 0.05);
    this.lastFrameTime = now;
    this.stepFrame(rawDt);
  };

  private stepFrame(rawDt: number, fixedFps?: number): void {
    this.elapsedTime += rawDt;

    // FPS tracking
    if (fixedFps !== undefined) {
      this.currentFps = fixedFps;
    } else {
      this.fpsFrames++;
      this.fpsAccum += rawDt;
      if (this.fpsAccum >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsFrames = 0;
        this.fpsAccum = 0;
      }
    }

    // Re-raycast if painting or camera moving over pointer
    if (this.lastPointerClient && (this.isPainting || this.hoverHit)) {
      this.updateHoverFromClient(this.lastPointerClient.x, this.lastPointerClient.y);
    }

    // Continuous brush / magnet drag application
    if (this.isPainting && this.hoverHit) {
      const power = this.paintingPower ?? this.activePower;
      const def = POWER_MAP[power];
      const isSpawnBrush = power.startsWith('spawn_') && power !== 'spawn_dragon';
      if (def.continuous || isSpawnBrush) {
        this.powers.applyPower(
          power,
          this.hoverHit.gx,
          this.hoverHit.gz,
          this.brush,
          true,
          rawDt,
        );
      }
    }

    // Advance simulation
    const simDt = this.paused ? 0 : rawDt * this.speed;
    if (simDt > 0) {
      this.sim.update(simDt);
    }

    // Advance weather, god projectiles, and magnet physics (keep dramatic strikes alive even if paused)
    const powerDt = this.paused ? rawDt : rawDt * Math.min(this.speed, 3);
    this.powers.update(powerDt);

    // Follow-unit tracking
    if (this.followedUnitId !== null) {
      const unit = this.sim.units.get(this.followedUnitId);
      if (unit && unit.alive) {
        const wp = this.world.gridToWorld(unit.x, unit.z);
        this.sceneManager.cameraController.setFollowTarget({
          x: wp.x,
          y: unit.y,
          z: wp.z,
        });
      } else {
        this.followedUnitId = null;
        this.sceneManager.cameraController.setFollowTarget(null);
      }
    }

    // Rebuild any dirty terrain/water/props/border meshes
    if (this.world.dirtyChunks.size > 0) {
      this.terrainMesh.rebuildDirtyChunks();
    }
    if (this.world.waterDirty) {
      this.waterMesh.refreshDepthTexture();
    }

    // Update camera & lighting
    this.sceneManager.cameraController.update(rawDt);
    this.sceneManager.lighting.update(rawDt, this.renderSettings, this.world.width);
    const sunDir = this.sceneManager.lighting.getSunDirection();
    const nightFactor = this.sceneManager.lighting.getNightFactor();

    // Update terrain lava pulse, ocean shader, props, buildings/units, VFX, overlays
    this.terrainMesh.update(this.elapsedTime);
    this.waterMesh.update(this.elapsedTime, sunDir, nightFactor);
    this.sceneManager.props.sync(this.world, this.elapsedTime);
    this.sceneManager.entities.sync(this.world, this.sim, this.elapsedTime, nightFactor);

    this.vfx.update(
      rawDt,
      this.elapsedTime,
      this.powers.getActiveWeather(),
      this.sim.projectiles,
      this.powers.getActiveProjectiles(),
      this.powers.getMagnetState(),
    );

    this.sceneManager.overlays.syncBorders(this.world, this.sim, this.renderSettings.showBorders);

    const activeDef = POWER_MAP[this.activePower];
    const showCursor = this.hoverHit !== null && !this.sceneManager.cameraController.isPointerDraggingCamera();
    const effectiveBrush: BrushConfig = activeDef.usesBrush
      ? this.brush
      : { size: 1, shape: 'circle' };
    this.sceneManager.overlays.updateBrushCursor(
      this.world,
      this.hoverHit,
      effectiveBrush,
      activeDef.accentColor,
      showCursor,
      this.elapsedTime,
    );

    const viewport = this.sceneManager.getSize();
    this.sceneManager.overlays.updateLabels(
      this.world,
      this.sim,
      this.sceneManager.camera,
      viewport.width,
      viewport.height,
      this.renderSettings.showLabels,
      (kingdomId) => {
        this.setSelection({ kind: 'kingdom', id: kingdomId });
        const kingdom = this.sim.kingdoms.get(kingdomId);
        if (kingdom && kingdom.capitalVillageId) {
          const cap = this.sim.villages.get(kingdom.capitalVillageId);
          if (cap) this.focusOn(cap.centerX, cap.centerZ, 38);
        }
      },
    );

    // Render frame
    this.sceneManager.render();

    // Throttled HUD refresh (~8Hz)
    this.hudUpdateAccum += rawDt;
    if (this.hudUpdateAccum >= 0.125) {
      this.hudUpdateAccum = 0;
      this.hud.update(this.getStats());
    }
  }

  // === EngineController Implementation ===

  getWorld(): WorldGrid {
    return this.world;
  }

  getSim(): Simulation {
    return this.sim;
  }

  getStats(): EngineStats {
    return this.sim.getStats(this.worldName, this.paused, this.speed, this.currentFps);
  }

  getActivePower(): PowerId {
    return this.activePower;
  }

  setActivePower(power: PowerId): void {
    if (this.activePower === power) return;
    if (this.isPainting && this.paintingPower === 'magnet') {
      const gx = this.hoverHit ? this.hoverHit.gx : Math.floor(this.world.width / 2);
      const gz = this.hoverHit ? this.hoverHit.gz : Math.floor(this.world.height / 2);
      this.powers.releasePower('magnet', gx, gz);
    }
    this.activePower = power;
    eventBus.emit('powerChanged', { powerId: power });
  }

  getBrush(): BrushConfig {
    return { ...this.brush };
  }

  setBrushSize(size: number): void {
    this.brush = { ...this.brush, size: Math.max(1, Math.min(16, size)) };
    this.hud.syncPowerUI();
  }

  setBrushShape(shape: BrushShape): void {
    this.brush = { ...this.brush, shape };
    this.hud.syncPowerUI();
  }

  isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.hud.update(this.getStats());
  }

  togglePause(): void {
    this.setPaused(!this.paused);
  }

  getSpeed(): number {
    return this.speed;
  }

  setSpeed(speed: number): void {
    this.speed = Math.max(1, Math.min(10, speed));
    if (this.paused) this.paused = false;
    this.hud.update(this.getStats());
  }

  getSelection(): SelectionTarget {
    return this.selection;
  }

  setSelection(target: SelectionTarget): void {
    this.selection = target;
    if (!target || target.kind !== 'unit' || target.id !== this.followedUnitId) {
      if (!target) {
        this.followUnit(null);
      }
    }
    eventBus.emit('selectionChanged', {
      kind: target ? target.kind : null,
      id: target ? target.id : null,
    });
  }

  getFollowedUnitId(): number | null {
    return this.followedUnitId;
  }

  followUnit(unitId: number | null): void {
    this.followedUnitId = unitId;
    if (unitId === null) {
      this.sceneManager.cameraController.setFollowTarget(null);
    } else {
      const u = this.sim.units.get(unitId);
      if (u && u.alive) {
        const wp = this.world.gridToWorld(u.x, u.z);
        this.sceneManager.cameraController.focusBattleView(wp.x, u.y + 0.45, wp.z, 8.2, 1.26);
        this.sceneManager.cameraController.setFollowTarget({ x: wp.x, y: u.y + 0.45, z: wp.z });
      }
    }
    this.hud.syncSelectionUI();
  }

  focusOn(gx: number, gz: number, zoom = 36): void {
    this.followUnit(null);
    const wp = this.world.gridToWorld(gx, gz);
    if (zoom <= 14) {
      this.sceneManager.cameraController.focusBattleView(wp.x, wp.y + 0.5, wp.z, zoom, 1.26);
    } else {
      this.sceneManager.cameraController.focusOn(wp.x, wp.y, wp.z, zoom);
    }
  }

  focusBattle(): boolean {
    this.followUnit(null);
    const battle = this.sim.findActiveBattle();
    if (battle) {
      const wp = this.world.gridToWorld(battle.gx, battle.gz);
      this.sceneManager.cameraController.focusBattleView(wp.x, wp.y + 0.6, wp.z, 9.8, 1.24);
      return true;
    }
    const villages = Array.from(this.sim.villages.values()).filter((v) => v.alive);
    villages.sort((a, b) => b.population - a.population);
    const best = villages[0];
    if (best) {
      const wp = this.world.gridToWorld(best.centerX, best.centerZ);
      this.sceneManager.cameraController.focusBattleView(wp.x, wp.y + 0.6, wp.z, 10.5, 1.24);
      return true;
    }
    return false;
  }

  enterStreetView(): void {
    const u = this.selection?.kind === 'unit' ? this.sim.units.get(this.selection.id) : null;
    if (u && u.alive) {
      const wp = this.world.gridToWorld(u.x, u.z);
      this.sceneManager.cameraController.focusBattleView(wp.x, u.y + 0.45, wp.z, 6.2, 1.32);
      return;
    }
    const currentDist = this.sceneManager.cameraController.getDistance();
    if (currentDist <= 12) {
      // Already in street view -> swoop smoothly out to tactical overview
      this.sceneManager.cameraController.reset(this.world.width);
      return;
    }
    const battle = this.sim.findActiveBattle();
    if (battle) {
      const wp = this.world.gridToWorld(battle.gx, battle.gz);
      this.sceneManager.cameraController.focusBattleView(wp.x, wp.y + 0.5, wp.z, 8.2, 1.30);
      return;
    }
    const villages = Array.from(this.sim.villages.values()).filter((v) => v.alive);
    villages.sort((a, b) => b.population - a.population);
    if (villages[0]) {
      const wp = this.world.gridToWorld(villages[0].centerX, villages[0].centerZ);
      this.sceneManager.cameraController.focusBattleView(wp.x, wp.y + 0.5, wp.z, 8.0, 1.32);
    } else {
      this.sceneManager.cameraController.enterStreetView(1.32, 7.5);
    }
  }

  sparkEpicWar(): void {
    this.followUnit(null);
    const res = this.sim.sparkEpicWar();
    if (res) {
      if (this.paused) this.paused = false;
      if (this.speed > 2) this.speed = 1;
      const wp = this.world.gridToWorld(res.gx, res.gz);
      this.sceneManager.cameraController.focusBattleView(wp.x, wp.y + 0.6, wp.z, 11.5, 1.24);
    }
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }

  resetCamera(): void {
    this.followUnit(null);
    this.sceneManager.cameraController.reset(this.world.width);
  }

  getRenderSettings(): RenderSettings {
    return { ...this.renderSettings };
  }

  updateRenderSettings(partial: Partial<RenderSettings>): void {
    this.renderSettings = { ...this.renderSettings, ...partial };
    if (partial.showShadows !== undefined) {
      this.sceneManager.renderer.shadowMap.enabled = partial.showShadows;
    }
    if (partial.showBorders !== undefined) {
      this.world.bordersDirty = true;
    }
  }

  isMuted(): boolean {
    return this.sound.isMuted();
  }

  toggleMute(): void {
    this.sound.setMuted(!this.sound.isMuted());
  }

  generateWorld(options: WorldGenOptions): void {
    this.followUnit(null);
    this.setSelection(null);
    this.isPainting = false;
    this.paintingPower = null;
    this.hoverHit = null;

    const generated = generateWorld(options);
    this.world = generated.grid;
    this.worldName = generated.worldName;

    this.terrainMesh.setGrid(this.world);
    this.waterMesh.setGrid(this.world);
    this.powers.setWorld(this.world);
    this.vfx.setWorld(this.world);

    const prevMuted = this.sound.isMuted();
    this.sound.setMuted(true);
    this.sim.reset(this.world, this.worldName);
    if (options.autoPopulate) {
      this.sim.seedStartingCivilizations(4);
      for (let i = 0; i < 20; i++) {
        this.sim.update(0.1);
      }
    }
    this.sound.setMuted(prevMuted);

    this.terrainMesh.rebuildDirtyChunks();
    this.waterMesh.refreshDepthTexture();
    this.world.propsDirty = true;
    this.world.bordersDirty = true;
    this.sceneManager.props.sync(this.world, this.elapsedTime);
    this.sceneManager.overlays.syncBorders(this.world, this.sim, this.renderSettings.showBorders);
    this.sceneManager.cameraController.reset(this.world.width);

    eventBus.emit('worldRegenerated', {
      width: this.world.width,
      height: this.world.height,
      name: this.worldName,
    });
    this.hud.update(this.getStats());
  }

  triggerWar(kA: number, kB: number): void {
    this.sim.declareWar(kA, kB, 'Divine decree');
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }

  triggerPeace(kA: number, kB: number): void {
    this.sim.makePeace(kA, kB, 'Divine decree');
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }

  smiteUnit(unitId: number): void {
    const unit = this.sim.units.get(unitId);
    if (!unit || !unit.alive) return;
    this.powers.applyPower(
      'lightning',
      Math.round(unit.x),
      Math.round(unit.z),
      { size: 1, shape: 'circle' },
      false,
      0.016,
    );
    this.hud.syncSelectionUI();
  }

  blessUnit(unitId: number): void {
    const unit = this.sim.units.get(unitId);
    if (!unit || !unit.alive) return;
    this.powers.applyPower(
      'blessing',
      Math.round(unit.x),
      Math.round(unit.z),
      { size: 2, shape: 'circle' },
      false,
      0.016,
    );
    this.hud.syncSelectionUI();
  }

  toggleUnitTrait(unitId: number, trait: UnitTrait): void {
    const simApi = this.sim as import('./types').ISimulation;
    simApi.toggleUnitTrait?.(unitId, trait);
    this.hud.syncSelectionUI();
  }

  toggleKingdomTrait(kingdomId: number, trait: KingdomTraitId): void {
    const simApi = this.sim as import('./types').ISimulation;
    simApi.toggleKingdomTrait?.(kingdomId, trait);
    this.world.bordersDirty = true;
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }

  updateKingdomModifiers(kingdomId: number, partial: Partial<KingdomModifiers>): void {
    const simApi = this.sim as import('./types').ISimulation;
    simApi.updateKingdomModifiers?.(kingdomId, partial);
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }

  applyKingdomPreset(kingdomId: number, presetId: string): void {
    const simApi = this.sim as import('./types').ISimulation;
    simApi.applyKingdomPreset?.(kingdomId, presetId);
    this.world.bordersDirty = true;
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }

  customizeKingdomIdentity(kingdomId: number, name?: string, color?: string): void {
    const simApi = this.sim as import('./types').ISimulation;
    simApi.customizeKingdomIdentity?.(kingdomId, name, color);
    this.world.bordersDirty = true;
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }

  boostKingdom(kingdomId: number, action: 'citizens' | 'tech' | 'heal' | 'champion'): void {
    const simApi = this.sim as import('./types').ISimulation;
    simApi.boostKingdom?.(kingdomId, action);
    this.hud.syncSelectionUI();
    this.hud.update(this.getStats());
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new WorldBoxEngine();
});
