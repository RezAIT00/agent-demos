import * as THREE from 'three';
import { waterWorldY } from '../config';

// Polar pitch angle phi from +Y zenith:
// 0.22 rad (~12.6 deg from vertical) = high top-down tactical view
// 0.84 rad (~48 deg from vertical)   = classic sunlit god-diorama angle
// 1.24 rad (~19 deg above horizon)   = dramatic low Battle Cam angle
// 1.32 rad (~14 deg above horizon)   = eye-level medieval Street View
// 1.49 rad (~4.6 deg above horizon)  = near-horizontal horizon gaze
const MIN_PITCH = 0.22;
const MAX_PITCH = 1.49;
const MIN_DISTANCE = 2.8;
const DEFAULT_OVERVIEW_PHI = 0.84;

type DragMode = 'none' | 'orbit' | 'pan';

export class CameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private worldSize: number;
  private maxDistance: number;

  // Optional terrain surface provider so camera never clips underground or underwater
  private groundHeightProvider: ((wx: number, wz: number) => number) | null = null;

  // Current critically-damped orbital state (phi = polar angle from +Y zenith)
  private target = new THREE.Vector3(0, 3.0, 0);
  private theta = Math.PI * 0.25;
  private phi = DEFAULT_OVERVIEW_PHI;
  private distance = 78;

  // Desired orbital state
  private desiredTarget = new THREE.Vector3(0, 3.0, 0);
  private desiredTheta = Math.PI * 0.25;
  private desiredPhi = DEFAULT_OVERVIEW_PHI;
  private desiredDistance = 78;

  // Follow target (unit tracking)
  private followPos: { x: number; y: number; z: number } | null = null;

  // Screen shake state
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeElapsed = 0;
  private shakeSeed = 0;

  // Input tracking
  private dragMode: DragMode = 'none';
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private readonly pressedKeys = new Set<string>();

  // Scratch vectors to avoid per-frame allocations
  private readonly forwardVec = new THREE.Vector3();
  private readonly rightVec = new THREE.Vector3();
  private readonly camUpVec = new THREE.Vector3();
  private readonly shakeOffset = new THREE.Vector3();
  private readonly lookAtPos = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement, worldSize: number) {
    this.camera = camera;
    this.domElement = domElement;
    this.worldSize = worldSize;
    this.maxDistance = Math.max(48, worldSize * 1.45);

    this.reset(worldSize);
    // Snap immediately on construction so frame 1 has no sweep-in jump
    this.target.copy(this.desiredTarget);
    this.theta = this.desiredTheta;
    this.phi = this.desiredPhi;
    this.distance = this.desiredDistance;
    this.applyCameraTransform(0);

    this.bindEvents();
  }

  public setGroundHeightProvider(fn: (wx: number, wz: number) => number): void {
    this.groundHeightProvider = fn;
  }

  public getDistance(): number {
    return this.distance;
  }

  public getPhi(): number {
    return this.phi;
  }

  public getTarget(): THREE.Vector3 {
    return this.target;
  }

  public addDesiredOrbit(deltaTheta: number, deltaPhi = 0, deltaDist = 0): void {
    this.desiredTheta += deltaTheta;
    if (deltaPhi !== 0) {
      this.desiredPhi = THREE.MathUtils.clamp(this.desiredPhi + deltaPhi, MIN_PITCH, MAX_PITCH);
    }
    if (deltaDist !== 0) {
      this.desiredDistance = THREE.MathUtils.clamp(
        this.desiredDistance + deltaDist,
        MIN_DISTANCE,
        this.maxDistance,
      );
    }
  }

  public focusOn(wx: number, wy: number, wz: number, distance?: number): void {
    this.followPos = null;
    this.desiredTarget.set(wx, wy + 0.5, wz);
    this.clampDesiredTarget();
    if (distance !== undefined) {
      this.desiredDistance = THREE.MathUtils.clamp(distance, MIN_DISTANCE, this.maxDistance);
      // If focusing closely, gently angle down toward a scenic 3D view
      if (this.desiredDistance < 24) {
        const cinematic = this.computeCinematicPhi(this.desiredDistance);
        if (this.desiredPhi < cinematic) {
          this.desiredPhi = THREE.MathUtils.lerp(this.desiredPhi, cinematic, 0.7);
        }
      }
    }
  }

  /**
   * Swoops smoothly down into a cinematic low-angle 3D battlefield perspective,
   * automatically choosing an open-valley camera azimuth clear of foreground cliffs.
   */
  public focusBattleView(
    wx: number,
    wy: number,
    wz: number,
    distance = 9.5,
    phi = 1.24,
  ): void {
    this.followPos = null;
    this.desiredTarget.set(wx, wy + 0.75, wz);
    this.clampDesiredTarget();
    const clampedDist = THREE.MathUtils.clamp(distance, MIN_DISTANCE, this.maxDistance);
    const clampedPhi = THREE.MathUtils.clamp(phi, MIN_PITCH, MAX_PITCH);
    this.desiredDistance = clampedDist;
    this.desiredPhi = clampedPhi;

    // Pick the clearest low-terrain camera azimuth so cliffs never block close-up battles
    if (this.groundHeightProvider) {
      const horiz = clampedDist * Math.sin(clampedPhi);
      const camElev = wy + 0.75 + clampedDist * Math.cos(clampedPhi);
      let bestTheta = this.desiredTheta;
      let bestScore = Infinity;

      for (let i = 0; i < 12; i++) {
        const offset = (i / 12) * Math.PI * 2;
        const candTheta = this.desiredTheta + offset;
        const sinT = Math.sin(candTheta);
        const cosT = Math.cos(candTheta);

        let maxBlock = -Infinity;
        for (const frac of [0.45, 0.75, 1.0]) {
          const sx = wx + sinT * horiz * frac;
          const sz = wz + cosT * horiz * frac;
          const gy = this.sampleGroundY(sx, sz);
          const rayY = wy + 0.75 + (camElev - (wy + 0.75)) * frac;
          const clearancePenalty = Math.max(0, gy + 0.8 - rayY) * 4.5 + (gy - wy);
          if (clearancePenalty > maxBlock) maxBlock = clearancePenalty;
        }
        // Gentle preference for keeping near the current azimuth if equally open
        const angleDist = Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset)));
        const score = maxBlock + angleDist * 0.25;
        if (score < bestScore) {
          bestScore = score;
          bestTheta = candTheta;
        }
      }

      // Shortest angular path from current desiredTheta
      const delta = Math.atan2(
        Math.sin(bestTheta - this.desiredTheta),
        Math.cos(bestTheta - this.desiredTheta),
      );
      this.desiredTheta += delta;
    }
  }

  /**
   * Drops down to ground-level medieval Street View right beside the little people.
   */
  public enterStreetView(phi = 1.32, distance = 7.5): void {
    this.followPos = null;
    const groundY = this.sampleGroundY(this.desiredTarget.x, this.desiredTarget.z);
    this.desiredTarget.y = groundY + 0.65;
    this.clampDesiredTarget();
    this.desiredDistance = THREE.MathUtils.clamp(distance, MIN_DISTANCE, this.maxDistance);
    this.desiredPhi = THREE.MathUtils.clamp(phi, MIN_PITCH, MAX_PITCH);
  }

  public setFollowTarget(pos: { x: number; y: number; z: number } | null): void {
    this.followPos = pos;
  }

  public addShake(intensity: number, duration: number): void {
    if (intensity <= 0 || duration <= 0) return;
    if (intensity >= this.shakeIntensity || this.shakeElapsed >= this.shakeDuration) {
      this.shakeIntensity = Math.max(this.shakeIntensity * 0.5, intensity);
      this.shakeDuration = Math.max(this.shakeDuration - this.shakeElapsed, duration);
      this.shakeElapsed = 0;
      this.shakeSeed = Math.random() * 1000;
    } else {
      this.shakeIntensity = Math.min(3.5, this.shakeIntensity + intensity * 0.35);
      this.shakeDuration = Math.max(this.shakeDuration, this.shakeElapsed + duration * 0.7);
    }
  }

  public reset(worldSize: number): void {
    this.worldSize = worldSize;
    this.maxDistance = Math.max(48, worldSize * 1.45);
    this.followPos = null;
    this.desiredTarget.set(0, Math.max(2.6, waterWorldY()), 0);
    this.desiredTheta = Math.PI * 0.25;
    this.desiredPhi = DEFAULT_OVERVIEW_PHI;
    this.desiredDistance = THREE.MathUtils.clamp(
      worldSize * 0.86,
      MIN_DISTANCE + 8,
      this.maxDistance,
    );
  }

  public isPointerDraggingCamera(): boolean {
    return this.dragMode !== 'none';
  }

  public update(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    // Handle keyboard panning & Q/E rotation
    if (!this.isTextInputOrModalFocused()) {
      let moveForward = 0;
      let moveRight = 0;
      let yawDelta = 0;

      if (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp')) moveForward += 1;
      if (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown')) moveForward -= 1;
      if (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight')) moveRight += 1;
      if (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft')) moveRight -= 1;
      if (this.pressedKeys.has('KeyQ')) yawDelta -= 1;
      if (this.pressedKeys.has('KeyE')) yawDelta += 1;

      if (moveForward !== 0 || moveRight !== 0) {
        this.followPos = null;
        const len = Math.hypot(moveForward, moveRight);
        moveForward /= len;
        moveRight /= len;

        // Smooth scale: gentle brisk stroll at street level (d=3..8), nimble sweep at orbit zoom
        const panSpeed = (2.8 + this.distance * 0.68) * safeDt;
        const sinT = Math.sin(this.theta);
        const cosT = Math.cos(this.theta);

        // Camera looks from (+sinT, +cosT) toward target, so screen-forward is (-sinT, -cosT)
        const fwdX = -sinT;
        const fwdZ = -cosT;
        const rightX = cosT;
        const rightZ = -sinT;

        this.desiredTarget.x += (fwdX * moveForward + rightX * moveRight) * panSpeed;
        this.desiredTarget.z += (fwdZ * moveForward + rightZ * moveRight) * panSpeed;

        // Hug terrain height smoothly when gliding at close/street zoom
        if (this.groundHeightProvider && this.desiredDistance < 30) {
          this.desiredTarget.y = this.sampleGroundY(this.desiredTarget.x, this.desiredTarget.z) + 0.65;
        }
        this.clampDesiredTarget();
      }

      if (yawDelta !== 0) {
        this.desiredTheta += yawDelta * 1.55 * safeDt;
      }
    }

    // Apply follow target smoothly while allowing free orbit & zoom
    if (this.followPos) {
      this.desiredTarget.set(this.followPos.x, this.followPos.y + 0.72, this.followPos.z);
    } else if (this.groundHeightProvider && this.distance < 18) {
      // Keep target gently grounded at eye/chest level of little people while close-up
      const groundY = this.sampleGroundY(this.desiredTarget.x, this.desiredTarget.z);
      const idealY = groundY + 0.65;
      this.desiredTarget.y = THREE.MathUtils.lerp(
        this.desiredTarget.y,
        idealY,
        1 - Math.exp(-6.5 * safeDt),
      );
    }

    // Frame-rate independent smooth critically-damped easing
    const posLambda = this.followPos ? 10.0 : 11.0;
    const rotLambda = 12.0;
    const zoomLambda = 10.5;

    const posAlpha = 1 - Math.exp(-posLambda * safeDt);
    const rotAlpha = 1 - Math.exp(-rotLambda * safeDt);
    const zoomAlpha = 1 - Math.exp(-zoomLambda * safeDt);

    this.target.lerp(this.desiredTarget, posAlpha);
    this.theta += (this.desiredTheta - this.theta) * rotAlpha;
    this.phi += (this.desiredPhi - this.phi) * rotAlpha;
    this.distance += (this.desiredDistance - this.distance) * zoomAlpha;

    this.applyCameraTransform(safeDt);
  }

  private sampleGroundY(wx: number, wz: number): number {
    const waterY = waterWorldY();
    if (!this.groundHeightProvider) return waterY;
    const h = this.groundHeightProvider(wx, wz);
    return Number.isFinite(h) ? Math.max(h, waterY) : waterY;
  }

  /**
   * Computes a cinematic street/battlefield polar pitch as the player scrolls close (< 24 units):
   * ~0.86 at d=24, ~1.18 at d=10, ~1.34 at d=4.
   */
  private computeCinematicPhi(dist: number): number {
    const t = 1 - THREE.MathUtils.clamp((dist - 3.2) / (24 - 3.2), 0, 1);
    return THREE.MathUtils.lerp(0.86, 1.35, Math.pow(t, 0.85));
  }

  private applyCameraTransform(dt: number): void {
    // Polar coordinates: phi = angle from +Y zenith (0 = straight down, PI/2 = horizontal)
    const sinPhi = Math.sin(this.phi);
    const cosPhi = Math.cos(this.phi);
    const sinTheta = Math.sin(this.theta);
    const cosTheta = Math.cos(this.theta);

    const horiz = this.distance * sinPhi;
    const camX = this.target.x + horiz * sinTheta;
    let camY = this.target.y + this.distance * cosPhi;
    const camZ = this.target.z + horiz * cosTheta;

    // Ground & ocean collision safety: ALWAYS stay at least +0.9 units above terrain/water!
    const groundAtCam = this.sampleGroundY(camX, camZ);
    const minCamY = groundAtCam + 0.9;
    if (camY < minCamY) {
      camY = minCamY;
    }

    this.camera.position.set(camX, camY, camZ);
    this.lookAtPos.copy(this.target);

    // Apply damped multi-frequency camera shake
    if (this.shakeDuration > 0 && this.shakeElapsed < this.shakeDuration) {
      this.shakeElapsed += dt;
      const t = Math.min(1, this.shakeElapsed / this.shakeDuration);
      const decay = (1 - t) * (1 - t);
      const amp = this.shakeIntensity * decay * (0.16 + this.distance * 0.012);
      const phase = this.shakeElapsed * 42 + this.shakeSeed;

      const ox = (Math.sin(phase * 1.13) + Math.cos(phase * 2.31) * 0.5) * amp;
      const oy = (Math.cos(phase * 1.47) + Math.sin(phase * 2.79) * 0.5) * amp;

      this.forwardVec.subVectors(this.lookAtPos, this.camera.position).normalize();
      this.rightVec.crossVectors(this.forwardVec, THREE.Object3D.DEFAULT_UP).normalize();
      this.camUpVec.crossVectors(this.rightVec, this.forwardVec).normalize();

      this.shakeOffset
        .set(0, 0, 0)
        .addScaledVector(this.rightVec, ox)
        .addScaledVector(this.camUpVec, oy);

      this.camera.position.add(this.shakeOffset);
      this.lookAtPos.addScaledVector(this.shakeOffset, 0.55);

      if (this.shakeElapsed >= this.shakeDuration) {
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
      }
    }

    this.camera.lookAt(this.lookAtPos);
  }

  private clampDesiredTarget(): void {
    const limit = this.worldSize * 0.62;
    this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -limit, limit);
    this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -limit, limit);
    this.desiredTarget.y = THREE.MathUtils.clamp(this.desiredTarget.y, 0, 22);
  }

  private isTextInputOrModalFocused(): boolean {
    const active = document.activeElement as HTMLElement | null;
    if (active) {
      const tag = active.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable) {
        return true;
      }
      if (active.closest('[role="dialog"]')) {
        return true;
      }
    }
    const openDialog = document.querySelector(
      '.wb-modal-backdrop.is-open, [role="dialog"]:not([hidden]):not(.hidden)',
    );
    if (openDialog) {
      const style = window.getComputedStyle(openDialog);
      if (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.pointerEvents !== 'none'
      ) {
        return true;
      }
    }
    return false;
  }

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.dragMode !== 'none') return;

    if (e.button === 2 || (e.button === 0 && e.altKey)) {
      this.dragMode = 'orbit';
    } else if (e.button === 1) {
      this.dragMode = 'pan';
      e.preventDefault();
    } else {
      return;
    }

    this.activePointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.dragMode === 'none') return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.dragMode === 'orbit') {
      const orbitSpeed = 0.0058;
      this.desiredTheta -= dx * orbitSpeed;
      // Polar phi: dragging mouse UP tilts toward horizon (larger phi); dragging DOWN tilts overhead (smaller phi)
      this.desiredPhi = THREE.MathUtils.clamp(
        this.desiredPhi - dy * orbitSpeed,
        MIN_PITCH,
        MAX_PITCH,
      );
    } else if (this.dragMode === 'pan') {
      this.followPos = null;
      const panFactor = Math.max(0.012, this.distance * 0.00175);
      const sinT = Math.sin(this.theta);
      const cosT = Math.cos(this.theta);

      const rightX = cosT;
      const rightZ = -sinT;
      const fwdX = -sinT;
      const fwdZ = -cosT;

      this.desiredTarget.x += (-rightX * dx + fwdX * dy) * panFactor;
      this.desiredTarget.z += (-rightZ * dx + fwdZ * dy) * panFactor;
      if (this.groundHeightProvider && this.desiredDistance < 30) {
        this.desiredTarget.y = this.sampleGroundY(this.desiredTarget.x, this.desiredTarget.z) + 0.65;
      }
      this.clampDesiredTarget();
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.dragMode = 'none';
    this.activePointerId = null;
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const clampedDelta = THREE.MathUtils.clamp(e.deltaY, -180, 180);
    const zoomFactor = Math.exp(clampedDelta * 0.00125);
    const prevDist = this.desiredDistance;
    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance * zoomFactor,
      MIN_DISTANCE,
      this.maxDistance,
    );

    // Smooth zoom-coupled cinematic pitch:
    // Scrolling in below 24 swoops naturally down to eye-level street view;
    // scrolling back out gently lifts toward god-diorama overview while respecting RMB tilt.
    const zoomStep = Math.abs(Math.log(this.desiredDistance / Math.max(0.1, prevDist)));
    if (clampedDelta < 0 && this.desiredDistance < 24) {
      const targetPhi = this.computeCinematicPhi(this.desiredDistance);
      if (this.desiredPhi < targetPhi) {
        const blend = THREE.MathUtils.clamp(zoomStep * 2.2, 0.06, 0.45);
        this.desiredPhi = THREE.MathUtils.lerp(this.desiredPhi, targetPhi, blend);
      }
      // Also ease target Y down onto ground level when zooming into a street
      if (!this.followPos && this.groundHeightProvider) {
        const groundY = this.sampleGroundY(this.desiredTarget.x, this.desiredTarget.z);
        this.desiredTarget.y = THREE.MathUtils.lerp(this.desiredTarget.y, groundY + 0.65, 0.35);
      }
    } else if (clampedDelta > 0 && this.desiredDistance > 20 && this.desiredPhi > DEFAULT_OVERVIEW_PHI + 0.08) {
      const blend = THREE.MathUtils.clamp(zoomStep * 1.4, 0.04, 0.3);
      this.desiredPhi = THREE.MathUtils.lerp(this.desiredPhi, DEFAULT_OVERVIEW_PHI, blend);
    }
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this.pressedKeys.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.pressedKeys.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.pressedKeys.clear();
    this.dragMode = 'none';
    this.activePointerId = null;
  };

  private bindEvents(): void {
    this.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public dispose(): void {
    this.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.pressedKeys.clear();
  }
}
