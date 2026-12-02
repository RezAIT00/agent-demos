import * as THREE from 'three';
import { waterWorldY } from '../config';
import { BrushConfig, ISimulation, IWorldGrid, Kingdom } from '../types';

export interface HoverPoint {
  gx: number;
  gz: number;
  wx: number;
  wy: number;
  wz: number;
}

interface KingdomLabelNode {
  el: HTMLButtonElement;
  dot: HTMLSpanElement;
  badgeEl: HTMLSpanElement;
  nameEl: HTMLSpanElement;
  popEl: HTMLSpanElement;
  warEl: HTMLSpanElement;
  lastName: string;
  lastPop: number;
  lastColor: string;
  lastBadge: string;
  lastIsGod: boolean;
  lastAtWar: boolean;
  visible: boolean;
}

const RING_SEGMENTS = 64;
const RING_VERTS = RING_SEGMENTS * 6; // 2 triangles per quad segment

export class OverlayRenderer {
  private readonly scene: THREE.Scene;
  private readonly labelsContainer: HTMLElement;

  // --- Territory Borders ---
  private readonly borderGroup = new THREE.Group();
  private borderRibbonMesh: THREE.Mesh | null = null;
  private territoryFillMesh: THREE.Mesh | null = null;
  private readonly borderRibbonMat: THREE.MeshBasicMaterial;
  private readonly territoryFillMat: THREE.MeshBasicMaterial;
  private lastWorld: IWorldGrid | null = null;
  private lastAliveKingdomCount = -1;
  private lastBorderColorSig = '';
  private needsBorderRebuild = true;

  // --- 3D Ground Brush Cursor ---
  private readonly cursorGroup = new THREE.Group();
  private readonly outerRingMesh: THREE.Mesh;
  private readonly outerRingPositions: Float32Array;
  private readonly outerRingMat: THREE.MeshBasicMaterial;
  private readonly innerGlowMesh: THREE.Mesh;
  private readonly innerGlowPositions: Float32Array;
  private readonly innerGlowMat: THREE.MeshBasicMaterial;
  private readonly crosshairGroup = new THREE.Group();
  private readonly crosshairMat: THREE.MeshBasicMaterial;
  private readonly cursorDiamond: THREE.Mesh;
  private lastAccentColor = '';

  // --- Floating Kingdom Labels ---
  private readonly labelNodes = new Map<number, KingdomLabelNode>();
  private selectHandler: ((kingdomId: number) => void) | undefined;
  private readonly projVec = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private readonly tmpBright = new THREE.Color();

  constructor(scene: THREE.Scene, labelsContainer: HTMLElement) {
    this.scene = scene;
    this.labelsContainer = labelsContainer;

    // --- Territory border materials ---
    this.borderRibbonMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.territoryFillMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.borderGroup.renderOrder = 4;
    this.scene.add(this.borderGroup);

    // --- 3D Ground Brush Cursor (terrain-conforming glowing ribbon + center crosshair) ---
    this.outerRingPositions = new Float32Array(RING_VERTS * 3);
    const outerGeo = new THREE.BufferGeometry();
    outerGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.outerRingPositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.outerRingMesh = new THREE.Mesh(outerGeo, this.outerRingMat);
    this.outerRingMesh.frustumCulled = false;
    this.outerRingMesh.renderOrder = 12;
    this.cursorGroup.add(this.outerRingMesh);

    this.innerGlowPositions = new Float32Array(RING_VERTS * 3);
    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.innerGlowPositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.innerGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.innerGlowMesh = new THREE.Mesh(innerGeo, this.innerGlowMat);
    this.innerGlowMesh.frustumCulled = false;
    this.innerGlowMesh.renderOrder = 11;
    this.cursorGroup.add(this.innerGlowMesh);

    // Center crosshair arms + hovering diamond pip
    this.crosshairMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    const armGeoX = new THREE.BoxGeometry(0.68, 0.04, 0.09);
    const armGeoZ = new THREE.BoxGeometry(0.09, 0.04, 0.68);
    const armX = new THREE.Mesh(armGeoX, this.crosshairMat);
    const armZ = new THREE.Mesh(armGeoZ, this.crosshairMat);
    armX.renderOrder = 13;
    armZ.renderOrder = 13;
    this.crosshairGroup.add(armX, armZ);

    const diamondGeo = new THREE.OctahedronGeometry(0.16, 0);
    this.cursorDiamond = new THREE.Mesh(diamondGeo, this.outerRingMat);
    this.cursorDiamond.renderOrder = 14;
    this.crosshairGroup.add(this.cursorDiamond);

    this.cursorGroup.add(this.crosshairGroup);
    this.cursorGroup.visible = false;
    this.scene.add(this.cursorGroup);
  }

  public syncBorders(world: IWorldGrid, sim: ISimulation, visible: boolean): void {
    let aliveCount = 0;
    let colorSig = '';
    for (const k of sim.kingdoms.values()) {
      if (k.alive) {
        aliveCount++;
        colorSig += `${k.id}:${k.color}|`;
      }
    }

    if (
      world !== this.lastWorld ||
      world.bordersDirty ||
      aliveCount !== this.lastAliveKingdomCount ||
      colorSig !== this.lastBorderColorSig
    ) {
      this.lastWorld = world;
      this.lastAliveKingdomCount = aliveCount;
      this.lastBorderColorSig = colorSig;
      world.bordersDirty = false;
      this.needsBorderRebuild = true;
    }

    this.borderGroup.visible = visible;
    if (!visible || !this.needsBorderRebuild) {
      return;
    }
    this.needsBorderRebuild = false;
    this.rebuildBorderMeshes(world, sim);
  }

  private rebuildBorderMeshes(world: IWorldGrid, sim: ISimulation): void {
    if (this.borderRibbonMesh) {
      this.borderGroup.remove(this.borderRibbonMesh);
      this.borderRibbonMesh.geometry.dispose();
      this.borderRibbonMesh = null;
    }
    if (this.territoryFillMesh) {
      this.borderGroup.remove(this.territoryFillMesh);
      this.territoryFillMesh.geometry.dispose();
      this.territoryFillMesh = null;
    }

    const { width, height, ownerKingdomId } = world;
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    // Cache RGB colors per alive kingdom id
    const colorCache = new Map<number, [number, number, number]>();
    for (const k of sim.kingdoms.values()) {
      if (!k.alive) continue;
      this.tmpColor.set(k.color);
      colorCache.set(k.id, [this.tmpColor.r, this.tmpColor.g, this.tmpColor.b]);
    }
    if (colorCache.size === 0) return;

    const ribbonPos: number[] = [];
    const ribbonCol: number[] = [];
    const fillPos: number[] = [];
    const fillCol: number[] = [];

    const ribbonW = 0.18;
    const rimH = 0.22;

    const pushQuad = (
      outP: number[],
      outC: number[],
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      x3: number,
      y3: number,
      z3: number,
      r: number,
      g: number,
      b: number,
    ) => {
      outP.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x0, y0, z0, x2, y2, z2, x3, y3, z3);
      outC.push(r, g, b, r, g, b, r, g, b, r, g, b, r, g, b, r, g, b);
    };

    for (let gz = 0; gz < height; gz++) {
      const row = gz * width;
      for (let gx = 0; gx < width; gx++) {
        const kid = ownerKingdomId[row + gx];
        if (kid <= 0) continue;

        const rgb = colorCache.get(kid);
        if (!rgb) continue;
        const [r, g, b] = rgb;
        // Brighter highlight for outer glowing ribbon edge
        const br = Math.min(1, r * 1.15 + 0.08);
        const bg = Math.min(1, g * 1.15 + 0.08);
        const bb = Math.min(1, b * 1.15 + 0.08);

        const y = world.getSurfaceY(gx, gz);
        const xMin = gx - halfW;
        const xMax = xMin + 1;
        const zMin = gz - halfH;
        const zMax = zMin + 1;

        // Subtle translucent territory fill glaze
        const fy = y + 0.035;
        pushQuad(
          fillPos,
          fillCol,
          xMin,
          fy,
          zMin,
          xMin,
          fy,
          zMax,
          xMax,
          fy,
          zMax,
          xMax,
          fy,
          zMin,
          r,
          g,
          b,
        );

        const ry = y + 0.095;

        // North edge (-Z)
        if (gz === 0 || ownerKingdomId[(gz - 1) * width + gx] !== kid) {
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMin,
            ry,
            zMin,
            xMin,
            ry,
            zMin + ribbonW,
            xMax,
            ry,
            zMin + ribbonW,
            xMax,
            ry,
            zMin,
            br,
            bg,
            bb,
          );
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMin,
            ry,
            zMin + 0.01,
            xMax,
            ry,
            zMin + 0.01,
            xMax,
            ry + rimH,
            zMin + 0.01,
            xMin,
            ry + rimH,
            zMin + 0.01,
            r,
            g,
            b,
          );
        }

        // South edge (+Z)
        if (gz === height - 1 || ownerKingdomId[(gz + 1) * width + gx] !== kid) {
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMin,
            ry,
            zMax - ribbonW,
            xMin,
            ry,
            zMax,
            xMax,
            ry,
            zMax,
            xMax,
            ry,
            zMax - ribbonW,
            br,
            bg,
            bb,
          );
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMin,
            ry,
            zMax - 0.01,
            xMax,
            ry,
            zMax - 0.01,
            xMax,
            ry + rimH,
            zMax - 0.01,
            xMin,
            ry + rimH,
            zMax - 0.01,
            r,
            g,
            b,
          );
        }

        // West edge (-X)
        if (gx === 0 || ownerKingdomId[row + gx - 1] !== kid) {
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMin,
            ry,
            zMin,
            xMin,
            ry,
            zMax,
            xMin + ribbonW,
            ry,
            zMax,
            xMin + ribbonW,
            ry,
            zMin,
            br,
            bg,
            bb,
          );
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMin + 0.01,
            ry,
            zMin,
            xMin + 0.01,
            ry,
            zMax,
            xMin + 0.01,
            ry + rimH,
            zMax,
            xMin + 0.01,
            ry + rimH,
            zMin,
            r,
            g,
            b,
          );
        }

        // East edge (+X)
        if (gx === width - 1 || ownerKingdomId[row + gx + 1] !== kid) {
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMax - ribbonW,
            ry,
            zMin,
            xMax - ribbonW,
            ry,
            zMax,
            xMax,
            ry,
            zMax,
            xMax,
            ry,
            zMin,
            br,
            bg,
            bb,
          );
          pushQuad(
            ribbonPos,
            ribbonCol,
            xMax - 0.01,
            ry,
            zMin,
            xMax - 0.01,
            ry,
            zMax,
            xMax - 0.01,
            ry + rimH,
            zMax,
            xMax - 0.01,
            ry + rimH,
            zMin,
            r,
            g,
            b,
          );
        }
      }
    }

    if (fillPos.length > 0) {
      const fillGeo = new THREE.BufferGeometry();
      fillGeo.setAttribute('position', new THREE.Float32BufferAttribute(fillPos, 3));
      fillGeo.setAttribute('color', new THREE.Float32BufferAttribute(fillCol, 3));
      this.territoryFillMesh = new THREE.Mesh(fillGeo, this.territoryFillMat);
      this.territoryFillMesh.frustumCulled = false;
      this.territoryFillMesh.renderOrder = 3;
      this.borderGroup.add(this.territoryFillMesh);
    }

    if (ribbonPos.length > 0) {
      const ribbonGeo = new THREE.BufferGeometry();
      ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPos, 3));
      ribbonGeo.setAttribute('color', new THREE.Float32BufferAttribute(ribbonCol, 3));
      this.borderRibbonMesh = new THREE.Mesh(ribbonGeo, this.borderRibbonMat);
      this.borderRibbonMesh.frustumCulled = false;
      this.borderRibbonMesh.renderOrder = 4;
      this.borderGroup.add(this.borderRibbonMesh);
    }
  }

  public updateBrushCursor(
    world: IWorldGrid,
    hover: HoverPoint | null,
    brush: BrushConfig,
    accentColor: string,
    visible: boolean,
    elapsedTime: number,
  ): void {
    if (!visible || !hover) {
      this.cursorGroup.visible = false;
      return;
    }

    this.cursorGroup.visible = true;

    if (accentColor !== this.lastAccentColor) {
      this.lastAccentColor = accentColor;
      this.outerRingMat.color.set(accentColor);
      this.innerGlowMat.color.set(accentColor);
      this.tmpBright.set(accentColor).lerp(new THREE.Color(0xffffff), 0.55);
      this.crosshairMat.color.copy(this.tmpBright);
    }

    const pulse = 1 + Math.sin(elapsedTime * 5.0) * 0.025;
    const baseRadius = brush.size <= 1 ? 0.62 : brush.size + 0.35;
    const outerRadius = baseRadius * pulse;
    const bandWidth = Math.max(0.14, Math.min(0.32, outerRadius * 0.075));
    const innerOuterRadius = Math.max(0.15, outerRadius - bandWidth);

    const halfW = world.width * 0.5;
    const halfH = world.height * 0.5;
    const waterY = waterWorldY();

    const sampleY = (wx: number, wz: number): number => {
      const gx = wx + halfW - 0.5;
      const gz = wz + halfH - 0.5;
      const surf = world.getInterpolatedY(gx, gz);
      return Math.max(surf, waterY) + 0.11;
    };

    const pointOnPerimeter = (t: number, r: number): [number, number] => {
      if (brush.shape === 'square') {
        // Parameterize perimeter [0, 1) cleanly around a square of half-extent r
        const p = ((t % 1) + 1) % 1;
        const side = p * 4;
        if (side < 1) return [hover.wx + (-1 + side * 2) * r, hover.wz - r];
        if (side < 2) return [hover.wx + r, hover.wz + (-1 + (side - 1) * 2) * r];
        if (side < 3) return [hover.wx + (1 - (side - 2) * 2) * r, hover.wz + r];
        return [hover.wx - r, hover.wz + (1 - (side - 3) * 2) * r];
      }
      const angle = t * Math.PI * 2;
      return [hover.wx + Math.cos(angle) * r, hover.wz + Math.sin(angle) * r];
    };

    const isScatter = brush.shape === 'scatter';
    const rotOffset = isScatter ? elapsedTime * 0.08 : 0;

    let oIdx = 0;
    let iIdx = 0;

    for (let s = 0; s < RING_SEGMENTS; s++) {
      const t0 = s / RING_SEGMENTS + rotOffset;
      const t1 = (s + 1) / RING_SEGMENTS + rotOffset;

      // Dashed pattern for scatter brush so shape is immediately clear
      if (isScatter && s % 2 === 1) {
        for (let k = 0; k < 18; k++) {
          this.outerRingPositions[oIdx++] = 0;
          this.innerGlowPositions[iIdx++] = 0;
        }
        continue;
      }

      const [ox0, oz0] = pointOnPerimeter(t0, outerRadius);
      const [ox1, oz1] = pointOnPerimeter(t1, outerRadius);
      const [ix0, iz0] = pointOnPerimeter(t0, innerOuterRadius);
      const [ix1, iz1] = pointOnPerimeter(t1, innerOuterRadius);

      const oy0 = sampleY(ox0, oz0);
      const oy1 = sampleY(ox1, oz1);
      const iy0 = sampleY(ix0, iz0);
      const iy1 = sampleY(ix1, iz1);

      // Outer bright ribbon quad (2 triangles)
      this.outerRingPositions[oIdx++] = ix0;
      this.outerRingPositions[oIdx++] = iy0;
      this.outerRingPositions[oIdx++] = iz0;
      this.outerRingPositions[oIdx++] = ox0;
      this.outerRingPositions[oIdx++] = oy0;
      this.outerRingPositions[oIdx++] = oz0;
      this.outerRingPositions[oIdx++] = ox1;
      this.outerRingPositions[oIdx++] = oy1;
      this.outerRingPositions[oIdx++] = oz1;

      this.outerRingPositions[oIdx++] = ix0;
      this.outerRingPositions[oIdx++] = iy0;
      this.outerRingPositions[oIdx++] = iz0;
      this.outerRingPositions[oIdx++] = ox1;
      this.outerRingPositions[oIdx++] = oy1;
      this.outerRingPositions[oIdx++] = oz1;
      this.outerRingPositions[oIdx++] = ix1;
      this.outerRingPositions[oIdx++] = iy1;
      this.outerRingPositions[oIdx++] = iz1;

      // Soft inner ground fill disc wedge
      const cy = sampleY(hover.wx, hover.wz) - 0.02;
      this.innerGlowPositions[iIdx++] = hover.wx;
      this.innerGlowPositions[iIdx++] = cy;
      this.innerGlowPositions[iIdx++] = hover.wz;
      this.innerGlowPositions[iIdx++] = ix0;
      this.innerGlowPositions[iIdx++] = iy0 - 0.02;
      this.innerGlowPositions[iIdx++] = iz0;
      this.innerGlowPositions[iIdx++] = ix1;
      this.innerGlowPositions[iIdx++] = iy1 - 0.02;
      this.innerGlowPositions[iIdx++] = iz1;

      // Second triangle degenerate (zero-area) for clean fixed stride
      for (let k = 0; k < 9; k++) {
        this.innerGlowPositions[iIdx++] = 0;
      }
    }

    (this.outerRingMesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
      true;
    (this.innerGlowMesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
      true;

    // Position crisp center crosshair + gently bobbing indicator diamond
    const centerY = sampleY(hover.wx, hover.wz) + 0.03;
    this.crosshairGroup.position.set(hover.wx, centerY, hover.wz);
    this.cursorDiamond.position.set(0, 0.34 + Math.sin(elapsedTime * 6.0) * 0.08, 0);
    this.cursorDiamond.rotation.set(0, elapsedTime * 2.2, 0);
    this.innerGlowMat.opacity = 0.16 + Math.sin(elapsedTime * 4.5) * 0.05;
  }

  public updateLabels(
    world: IWorldGrid,
    sim: ISimulation,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    visible: boolean,
    onSelectKingdom?: (kingdomId: number) => void,
  ): void {
    this.selectHandler = onSelectKingdom;

    if (!visible || width <= 0 || height <= 0) {
      for (const node of this.labelNodes.values()) {
        if (node.visible) {
          node.el.style.display = 'none';
          node.visible = false;
        }
      }
      return;
    }

    const halfW = world.width * 0.5;
    const halfH = world.height * 0.5;
    const activeIds = new Set<number>();

    for (const kingdom of sim.kingdoms.values()) {
      if (!kingdom.alive) continue;

      const anchor = this.findKingdomAnchor(sim, kingdom);
      if (!anchor) continue;

      activeIds.add(kingdom.id);
      let node = this.labelNodes.get(kingdom.id);
      if (!node) {
        node = this.createLabelNode(kingdom);
        this.labelNodes.set(kingdom.id, node);
      }

      // Compute world position cleanly above the taller V2 capital spires & banners
      const wx = anchor.gx - halfW + 0.5;
      const wz = anchor.gz - halfH + 0.5;
      const wy = world.getSurfaceY(anchor.gx, anchor.gz) + 4.6;

      // Gently hide/fade labels when camera is standing right inside street level so duels stay unobstructed
      const camDist = Math.hypot(
        camera.position.x - wx,
        camera.position.y - wy,
        camera.position.z - wz,
      );
      if (camDist < 10.5) {
        if (node.visible) {
          node.el.style.display = 'none';
          node.visible = false;
        }
        continue;
      }

      this.projVec.set(wx, wy, wz).project(camera);
      const inFrustum =
        this.projVec.z >= -1 &&
        this.projVec.z <= 1 &&
        this.projVec.x >= -1.15 &&
        this.projVec.x <= 1.15 &&
        this.projVec.y >= -1.15 &&
        this.projVec.y <= 1.15;

      if (!inFrustum) {
        if (node.visible) {
          node.el.style.display = 'none';
          node.visible = false;
        }
        continue;
      }

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;

      // Enforce safe HUD margins so labels never clip behind top bar, power dock, or edges
      // Note: .kingdom-label uses translate(-50%, -100%), so sy is its bottom edge (~26px tall)
      const safeTop = 84;
      const safeBottom = height - 118;
      const safeLeft = 24;
      const safeRight = width - 24;
      const inSafeMargins =
        sy >= safeTop && sy <= safeBottom && sx >= safeLeft && sx <= safeRight;

      if (!inSafeMargins) {
        if (node.visible) {
          node.el.style.display = 'none';
          node.visible = false;
        }
        continue;
      }

      // Smooth fade near safe margins so panning feels silky rather than popping abruptly
      const fadeZone = 22;
      const edgeDist = Math.min(
        sy - safeTop,
        safeBottom - sy,
        sx - safeLeft,
        safeRight - sx,
      );
      const edgeOpacity = Math.min(1, Math.max(0.15, edgeDist / fadeZone));

      if (!node.visible) {
        node.el.style.display = '';
        node.visible = true;
      }
      node.el.style.left = `${sx.toFixed(1)}px`;
      node.el.style.top = `${sy.toFixed(1)}px`;
      node.el.style.opacity = edgeOpacity >= 0.99 ? '' : edgeOpacity.toFixed(2);

      // Update text & badges only when changed (reflects live customizer renames, colors & divine traits!)
      if (node.lastName !== kingdom.name) {
        node.nameEl.textContent = kingdom.name;
        node.el.title = `Inspect ${kingdom.name}`;
        node.lastName = kingdom.name;
      }
      if (node.lastPop !== kingdom.population) {
        node.popEl.textContent = `${kingdom.population}`;
        node.lastPop = kingdom.population;
      }
      if (node.lastColor !== kingdom.color) {
        node.dot.style.backgroundColor = kingdom.color;
        node.el.style.setProperty('--kingdom-color', kingdom.color);
        node.lastColor = kingdom.color;
      }

      const isGod = Boolean(kingdom.traits?.has('god_ascended'));
      const isSmart = Boolean(kingdom.traits?.has('ultra_smart')) || kingdom.techLevel >= 12;
      const isFast = Boolean(kingdom.traits?.has('ultra_fast'));
      const badgeText = isGod ? '✨' : isFast ? '⚡' : isSmart ? '✨' : '';

      if (node.lastBadge !== badgeText) {
        node.badgeEl.textContent = badgeText;
        node.badgeEl.style.display = badgeText ? '' : 'none';
        node.badgeEl.style.color = isGod ? '#fde047' : isFast ? '#22d3ee' : '#38bdf8';
        node.lastBadge = badgeText;
      }
      if (node.lastIsGod !== isGod) {
        node.el.classList.toggle('is-god-ascended', isGod);
        node.el.style.borderColor = isGod ? 'rgba(253, 224, 71, 0.7)' : '';
        node.el.style.boxShadow = isGod
          ? '0 0 14px rgba(250, 204, 21, 0.36), 0 4px 12px rgba(0, 0, 0, 0.45)'
          : '';
        node.lastIsGod = isGod;
      }

      const atWar = this.isKingdomAtWar(sim, kingdom);
      if (node.lastAtWar !== atWar) {
        node.warEl.style.display = atWar ? '' : 'none';
        node.el.classList.toggle('at-war', atWar);
        node.lastAtWar = atWar;
      }
    }

    // Remove labels for fallen kingdoms
    for (const [id, node] of this.labelNodes.entries()) {
      if (!activeIds.has(id)) {
        node.el.remove();
        this.labelNodes.delete(id);
      }
    }
  }

  private findKingdomAnchor(sim: ISimulation, kingdom: Kingdom): { gx: number; gz: number } | null {
    if (kingdom.capitalVillageId !== null) {
      const cap = sim.villages.get(kingdom.capitalVillageId);
      if (cap && cap.alive) {
        return { gx: cap.centerX, gz: cap.centerZ };
      }
    }
    for (const vid of kingdom.villageIds) {
      const v = sim.villages.get(vid);
      if (v && v.alive) {
        return { gx: v.centerX, gz: v.centerZ };
      }
    }
    return null;
  }

  private isKingdomAtWar(sim: ISimulation, kingdom: Kingdom): boolean {
    for (const [otherIdStr, rel] of Object.entries(kingdom.relations)) {
      if (rel !== 'war') continue;
      const other = sim.kingdoms.get(Number(otherIdStr));
      if (other && other.alive) return true;
    }
    return false;
  }

  private createLabelNode(kingdom: Kingdom): KingdomLabelNode {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'kingdom-label';
    el.style.setProperty('--kingdom-color', kingdom.color);
    el.title = `Inspect ${kingdom.name}`;

    const dot = document.createElement('span');
    dot.className = 'kingdom-dot';
    dot.style.backgroundColor = kingdom.color;

    const badgeEl = document.createElement('span');
    badgeEl.className = 'kingdom-badge';
    badgeEl.style.fontSize = '11px';
    badgeEl.style.lineHeight = '1';
    badgeEl.style.display = 'none';

    const nameEl = document.createElement('span');
    nameEl.className = 'kingdom-name';
    nameEl.textContent = kingdom.name;

    const popEl = document.createElement('span');
    popEl.className = 'kingdom-pop';
    popEl.textContent = `${kingdom.population}`;

    const warEl = document.createElement('span');
    warEl.className = 'kingdom-war';
    warEl.textContent = '⚔';
    warEl.title = 'At War!';
    warEl.style.display = 'none';

    el.append(dot, badgeEl, nameEl, popEl, warEl);

    // Prevent clicks on floating banners from falling through to canvas god powers
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selectHandler?.(kingdom.id);
    });

    this.labelsContainer.appendChild(el);

    return {
      el,
      dot,
      badgeEl,
      nameEl,
      popEl,
      warEl,
      lastName: kingdom.name,
      lastPop: kingdom.population,
      lastColor: kingdom.color,
      lastBadge: '',
      lastIsGod: false,
      lastAtWar: false,
      visible: true,
    };
  }

  public dispose(): void {
    if (this.borderRibbonMesh) {
      this.borderGroup.remove(this.borderRibbonMesh);
      this.borderRibbonMesh.geometry.dispose();
      this.borderRibbonMesh = null;
    }
    if (this.territoryFillMesh) {
      this.borderGroup.remove(this.territoryFillMesh);
      this.territoryFillMesh.geometry.dispose();
      this.territoryFillMesh = null;
    }
    this.borderRibbonMat.dispose();
    this.territoryFillMat.dispose();
    this.scene.remove(this.borderGroup);

    this.outerRingMesh.geometry.dispose();
    this.outerRingMat.dispose();
    this.innerGlowMesh.geometry.dispose();
    this.innerGlowMat.dispose();
    this.crosshairGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    this.crosshairMat.dispose();
    this.scene.remove(this.cursorGroup);

    for (const node of this.labelNodes.values()) {
      node.el.remove();
    }
    this.labelNodes.clear();
  }
}
