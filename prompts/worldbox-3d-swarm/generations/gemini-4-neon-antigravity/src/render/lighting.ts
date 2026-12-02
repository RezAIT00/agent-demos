import * as THREE from 'three';
import { RenderSettings } from '../types';
import { buildVoxelGeometry } from './voxelGeo';

interface CloudEntry {
  x: number;
  y: number;
  z: number;
  speed: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
  bobPhase: number;
  bobSpeed: number;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uFogColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uNightFactor;
  uniform float uSunsetFactor;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.35, 1.0);

    // Three-stop zenith -> mid -> horizon gradient with seamless fog mist band at eye-level horizon
    float tLow = smoothstep(-0.02, 0.22, h);
    float tHigh = smoothstep(0.16, 0.72, h);
    vec3 col = mix(uHorizonColor, uMidColor, tLow);
    col = mix(col, uTopColor, tHigh);

    // Seamless atmospheric horizon mist matching FogExp2 so the infinite ocean melts invisibly into the sky
    float horizonMist = 1.0 - smoothstep(-0.04, 0.14, h);
    col = mix(col, uFogColor, horizonMist * 0.88);

    // Warm golden horizon band at sunset/dawn
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunsetGlow = pow(1.0 - clamp(abs(h), 0.0, 1.0), 3.4) * (0.42 + 0.58 * pow(sunDot, 2.2));
    col += vec3(1.0, 0.46, 0.19) * sunsetGlow * uSunsetFactor * 0.52;

    // Sun disc + soft atmospheric halo during day/sunset
    float dayVis = 1.0 - smoothstep(0.52, 0.9, uNightFactor);
    float sunHalo = pow(sunDot, 10.0) * 0.34 + pow(sunDot, 84.0) * 0.52;
    float sunDisc = smoothstep(0.9965, 0.9988, sunDot) * 1.18;
    col += uSunColor * (sunHalo + sunDisc) * dayVis;

    // Luminous moon disc & subtle twinkling stars at night
    vec3 moonDir = normalize(vec3(-uSunDir.x, max(0.32, abs(uSunDir.y) + 0.2), -uSunDir.z));
    float moonDot = max(dot(dir, moonDir), 0.0);
    float moonGlow = pow(moonDot, 20.0) * 0.24 + smoothstep(0.9978, 0.9992, moonDot) * 0.98;
    col += vec3(0.8, 0.9, 1.0) * moonGlow * uNightFactor;

    if (uNightFactor > 0.08 && dir.y > 0.04) {
      vec3 starCell = floor(dir * 195.0);
      float rnd = hash31(starCell);
      if (rnd > 0.993) {
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + rnd * 5.0) + rnd * 60.0);
        float starFade = smoothstep(0.04, 0.24, dir.y) * smoothstep(0.1, 0.7, uNightFactor);
        col += vec3(0.9, 0.95, 1.0) * twinkle * starFade * 0.92;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Palette stops for Day, Sunset, and Night (tuned for crisp horizon aerial perspective!)
const DAY_SKY_TOP = new THREE.Color(0x2d8be6);
const DAY_SKY_MID = new THREE.Color(0x78c4fa);
const DAY_SKY_HORIZON = new THREE.Color(0xd6eefc);
const DAY_FOG = new THREE.Color(0xc6e6fa);
const DAY_SUN_LIGHT = new THREE.Color(0xfff4da);
const DAY_HEMI_SKY = new THREE.Color(0x9bd6ff);
const DAY_HEMI_GROUND = new THREE.Color(0x5b6b42);
const DAY_RIM = new THREE.Color(0x9ad0ff);
const DAY_CLOUD = new THREE.Color(0xffffff);

const SUNSET_SKY_TOP = new THREE.Color(0x31346b);
const SUNSET_SKY_MID = new THREE.Color(0xd96b59);
const SUNSET_SKY_HORIZON = new THREE.Color(0xffc078);
const SUNSET_FOG = new THREE.Color(0xeb9e73);
const SUNSET_SUN_LIGHT = new THREE.Color(0xff9b54);
const SUNSET_HEMI_SKY = new THREE.Color(0xf7a285);
const SUNSET_HEMI_GROUND = new THREE.Color(0x54353d);
const SUNSET_RIM = new THREE.Color(0xa176cc);
const SUNSET_CLOUD = new THREE.Color(0xffd2b0);

const NIGHT_SKY_TOP = new THREE.Color(0x0a132b);
const NIGHT_SKY_MID = new THREE.Color(0x16294f);
const NIGHT_SKY_HORIZON = new THREE.Color(0x233e6b);
const NIGHT_FOG = new THREE.Color(0x1c3259);
const NIGHT_MOON_LIGHT = new THREE.Color(0x9bc4ff);
const NIGHT_HEMI_SKY = new THREE.Color(0x365996);
const NIGHT_HEMI_GROUND = new THREE.Color(0x1d2d47);
const NIGHT_RIM = new THREE.Color(0x547cc9);
const NIGHT_CLOUD = new THREE.Color(0x88a4cc);

const CLOUD_COUNT = 16;

export class LightingManager {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera | null;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;
  private readonly skyMesh: THREE.Mesh;
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly cloudMesh: THREE.InstancedMesh;
  private readonly cloudMaterial: THREE.MeshStandardMaterial;
  private readonly clouds: CloudEntry[] = [];

  private readonly sunDirection = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
  private currentTime = 0.36; // Golden mid-morning start
  private nightFactor = 0;
  private elapsedTime = 0;
  private lastShadowHalf = -1;

  // Focus tracking for crisp close-up street-level shadows
  private focusX = 0;
  private focusZ = 0;
  private focusDistance = 80;

  // Scratch colors & matrix
  private readonly tmpTop = new THREE.Color();
  private readonly tmpMid = new THREE.Color();
  private readonly tmpHorizon = new THREE.Color();
  private readonly tmpFog = new THREE.Color();
  private readonly tmpSunCol = new THREE.Color();
  private readonly tmpHemiSky = new THREE.Color();
  private readonly tmpHemiGround = new THREE.Color();
  private readonly tmpRim = new THREE.Color();
  private readonly tmpCloud = new THREE.Color();
  private readonly bgColor = new THREE.Color(0xc6e6fa);
  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene, camera?: THREE.Camera) {
    this.scene = scene;
    this.camera = camera ?? null;

    // Horizon-friendly atmospheric exponential depth fog
    this.fog = new THREE.FogExp2(DAY_FOG.getHex(), 0.0024);
    this.scene.fog = this.fog;
    this.scene.background = this.bgColor;

    // Vast sky dome (radius 980 fits inside far=1600 and encloses the 1400x1400 infinite ocean cleanly)
    const skyGeo = new THREE.SphereGeometry(980, 32, 20);
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: DAY_SKY_TOP.clone() },
        uMidColor: { value: DAY_SKY_MID.clone() },
        uHorizonColor: { value: DAY_SKY_HORIZON.clone() },
        uFogColor: { value: DAY_FOG.clone() },
        uSunDir: { value: this.sunDirection.clone() },
        uSunColor: { value: DAY_SUN_LIGHT.clone() },
        uNightFactor: { value: 0 },
        uSunsetFactor: { value: 0 },
        uTime: { value: 0 },
      },
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh);

    // Primary Sun/Moon DirectionalLight with 2048x2048 soft shadows
    this.sunLight = new THREE.DirectionalLight(DAY_SUN_LIGHT.getHex(), 2.18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.032;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Warm sunlit Hemisphere bounce light
    this.hemiLight = new THREE.HemisphereLight(
      DAY_HEMI_SKY.getHex(),
      DAY_HEMI_GROUND.getHex(),
      0.88,
    );
    this.scene.add(this.hemiLight);

    // Subtle atmospheric back/rim fill so shadowed cliffs & armored knights pop crisply
    this.rimLight = new THREE.DirectionalLight(DAY_RIM.getHex(), 0.38);
    this.rimLight.castShadow = false;
    this.rimLight.position.set(-60, 32, -55);
    this.scene.add(this.rimLight);

    // Charming compact puffy 3D voxel sky clouds drifting high above towering mountains
    const cloudGeo = buildVoxelGeometry([
      { x: 0, y: 0, z: 0, w: 3.0, h: 1.0, d: 2.1, color: 0xffffff, shade: 1.04 },
      { x: -1.2, y: -0.05, z: 0.18, w: 1.6, h: 0.8, d: 1.5, color: 0xffffff, shade: 1.02 },
      { x: 1.25, y: -0.04, z: -0.15, w: 1.7, h: 0.84, d: 1.55, color: 0xffffff, shade: 1.02 },
      { x: -0.25, y: 0.58, z: -0.08, w: 1.8, h: 0.78, d: 1.4, color: 0xffffff, shade: 1.06 },
      { x: 0.65, y: 0.46, z: 0.22, w: 1.3, h: 0.64, d: 1.15, color: 0xffffff, shade: 1.06 },
      { x: 0.0, y: 0.94, z: 0.0, w: 1.0, h: 0.44, d: 0.9, color: 0xffffff, shade: 1.08 },
    ]);
    this.cloudMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.48,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, this.cloudMaterial, CLOUD_COUNT);
    this.cloudMesh.castShadow = false;
    this.cloudMesh.receiveShadow = false;
    this.cloudMesh.frustumCulled = false;
    this.cloudMesh.renderOrder = 2;
    this.initClouds(96);
    this.scene.add(this.cloudMesh);

    this.configureShadowBounds(96 * 0.72, 96);
  }

  /**
   * Optional focus target hint (called automatically by SceneManager) so shadows tighten
   * around the active street/battlefield when zoomed in close!
   */
  public setFocusHint(x: number, z: number, distance: number): void {
    this.focusX = x;
    this.focusZ = z;
    this.focusDistance = distance;
  }

  private initClouds(worldSize: number): void {
    this.clouds.length = 0;
    const span = worldSize * 2.4;
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const a = ((i * 73 + 19) % 100) / 100;
      const b = ((i * 41 + 53) % 100) / 100;
      const c = ((i * 29 + 7) % 100) / 100;
      this.clouds.push({
        x: (a - 0.5) * span,
        y: 48.0 + c * 14.0,
        z: (b - 0.5) * span,
        speed: 0.65 + (i % 5) * 0.24,
        scaleX: 0.78 + c * 0.52,
        scaleY: 0.8 + (1 - c) * 0.36,
        scaleZ: 0.74 + a * 0.48,
        rotY: (i % 4) * (Math.PI * 0.5) + (b - 0.5) * 0.4,
        bobPhase: i * 1.7,
        bobSpeed: 0.42 + (i % 3) * 0.14,
      });
    }
  }

  private configureShadowBounds(half: number, worldSize: number): void {
    if (Math.abs(half - this.lastShadowHalf) < 1.5) return;
    this.lastShadowHalf = half;
    const cam = this.sunLight.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 10;
    cam.far = Math.max(260, worldSize * 3.4);
    cam.updateProjectionMatrix();
  }

  public update(dt: number, settings: RenderSettings, worldSize: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    this.elapsedTime += safeDt;

    // Dynamically tighten 2048x2048 shadow frustum when zoomed down to Street View / Battle Cam
    // so every soldier, shield, banner, and street cobblestone casts razor-sharp shadows!
    const overviewHalf = worldSize * 0.74;
    const closeZoomFactor = 1 - THREE.MathUtils.smoothstep(this.focusDistance, 8, 38);
    const desiredShadowHalf = THREE.MathUtils.lerp(overviewHalf, 24, closeZoomFactor);
    this.configureShadowBounds(desiredShadowHalf, worldSize);

    // Advance or smoothly ease time of day toward the active TimeOfDayMode
    if (settings.timeMode === 'cycle') {
      const cycleDurationSeconds = 150;
      this.currentTime = (this.currentTime + safeDt / cycleDurationSeconds) % 1;
      settings.timeOfDay = this.currentTime;
    } else {
      const targetTime =
        settings.timeMode === 'day' ? 0.36 : settings.timeMode === 'sunset' ? 0.742 : 0.985;
      let diff = targetTime - this.currentTime;
      if (diff > 0.5) diff -= 1;
      if (diff < -0.5) diff += 1;
      const alpha = 1 - Math.exp(-3.4 * safeDt);
      this.currentTime = (this.currentTime + diff * alpha + 1) % 1;
      settings.timeOfDay = this.currentTime;
    }

    // Compute sun arc
    const sunAngle = (this.currentTime - 0.25) * Math.PI * 2;
    const rawSunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle) * 0.88;
    const sunZ = 0.42;

    const sunsetWeight =
      Math.exp(-Math.pow((rawSunY - 0.06) / 0.24, 2)) * (rawSunY > -0.35 ? 1 : 0);
    const nightWeight = THREE.MathUtils.smoothstep(-rawSunY, -0.08, 0.34);
    this.nightFactor = nightWeight;

    this.sunDirection.set(sunX, rawSunY, sunZ).normalize();

    // Anchor shadow target smoothly near focus when zoomed in (quantized to prevent shimmer!)
    const snapStep = closeZoomFactor > 0.2 ? 2 : 8;
    const targetX = Math.round((this.focusX * closeZoomFactor) / snapStep) * snapStep;
    const targetZ = Math.round((this.focusZ * closeZoomFactor) / snapStep) * snapStep;
    this.sunLight.target.position.set(targetX, 0, targetZ);

    // Position Sun/Moon relative to shadow target
    const lightDist = Math.max(95, worldSize * 1.2);
    if (nightWeight < 0.65) {
      const elevY = Math.max(0.24, rawSunY);
      const len = Math.hypot(sunX, elevY, sunZ);
      this.sunLight.position.set(
        targetX + (sunX / len) * lightDist,
        (elevY / len) * lightDist,
        targetZ + (sunZ / len) * lightDist,
      );
    } else {
      const moonX = -sunX * 0.85;
      const moonY = Math.max(0.42, -rawSunY * 0.75 + 0.35);
      const moonZ = -sunZ * 0.8;
      const len = Math.hypot(moonX, moonY, moonZ);
      this.sunLight.position.set(
        targetX + (moonX / len) * lightDist,
        (moonY / len) * lightDist,
        targetZ + (moonZ / len) * lightDist,
      );
    }
    this.sunLight.castShadow = settings.showShadows;

    // Blend sky, fog, and lighting palettes
    this.blendThreeWay(DAY_SKY_TOP, SUNSET_SKY_TOP, NIGHT_SKY_TOP, sunsetWeight, nightWeight, this.tmpTop);
    this.blendThreeWay(DAY_SKY_MID, SUNSET_SKY_MID, NIGHT_SKY_MID, sunsetWeight, nightWeight, this.tmpMid);
    this.blendThreeWay(
      DAY_SKY_HORIZON,
      SUNSET_SKY_HORIZON,
      NIGHT_SKY_HORIZON,
      sunsetWeight,
      nightWeight,
      this.tmpHorizon,
    );
    this.blendThreeWay(DAY_FOG, SUNSET_FOG, NIGHT_FOG, sunsetWeight, nightWeight, this.tmpFog);
    this.blendThreeWay(
      DAY_SUN_LIGHT,
      SUNSET_SUN_LIGHT,
      NIGHT_MOON_LIGHT,
      sunsetWeight,
      nightWeight,
      this.tmpSunCol,
    );
    this.blendThreeWay(
      DAY_HEMI_SKY,
      SUNSET_HEMI_SKY,
      NIGHT_HEMI_SKY,
      sunsetWeight,
      nightWeight,
      this.tmpHemiSky,
    );
    this.blendThreeWay(
      DAY_HEMI_GROUND,
      SUNSET_HEMI_GROUND,
      NIGHT_HEMI_GROUND,
      sunsetWeight,
      nightWeight,
      this.tmpHemiGround,
    );
    this.blendThreeWay(DAY_RIM, SUNSET_RIM, NIGHT_RIM, sunsetWeight, nightWeight, this.tmpRim);
    this.blendThreeWay(DAY_CLOUD, SUNSET_CLOUD, NIGHT_CLOUD, sunsetWeight, nightWeight, this.tmpCloud);

    // Apply light colors & intensities
    this.sunLight.color.copy(this.tmpSunCol);
    const daySunIntensity = THREE.MathUtils.lerp(2.18, 1.78, sunsetWeight);
    this.sunLight.intensity = THREE.MathUtils.lerp(daySunIntensity, 0.96, nightWeight);

    this.hemiLight.color.copy(this.tmpHemiSky);
    this.hemiLight.groundColor.copy(this.tmpHemiGround);
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.9, 0.76, sunsetWeight),
      0.7,
      nightWeight,
    );

    this.rimLight.color.copy(this.tmpRim);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.4, 0.36, nightWeight);
    this.rimLight.position.set(
      targetX - (this.sunLight.position.x - targetX) * 0.7,
      30,
      targetZ - (this.sunLight.position.z - targetZ) * 0.7,
    );

    // Horizon-friendly aerial perspective fog:
    // Crisp from overview (0.0022), gently richer at street level (0.0038) so distant hills & infinite ocean
    // melt dreamily into layered blue/golden horizon mist!
    this.fog.color.copy(this.tmpFog);
    const camY = this.camera ? this.camera.position.y : 55;
    const streetFactor = 1 - THREE.MathUtils.smoothstep(camY, 8, 36);
    const overviewDensity = 0.0022 * (96 / Math.max(64, worldSize));
    const streetDensity = 0.0037;
    const baseDensity = THREE.MathUtils.lerp(overviewDensity, streetDensity, streetFactor);
    this.fog.density = baseDensity * (1 + sunsetWeight * 0.22 + nightWeight * 0.22);
    this.bgColor.copy(this.tmpFog);

    // Keep sky dome centered on camera XZ so horizon never shifts when panning
    if (this.camera) {
      this.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    }

    const u = this.skyMaterial.uniforms;
    u.uTopColor.value.copy(this.tmpTop);
    u.uMidColor.value.copy(this.tmpMid);
    u.uHorizonColor.value.copy(this.tmpHorizon);
    u.uFogColor.value.copy(this.tmpFog);
    u.uSunDir.value.copy(this.sunDirection);
    u.uSunColor.value.copy(this.tmpSunCol);
    u.uNightFactor.value = nightWeight;
    u.uSunsetFactor.value = sunsetWeight;
    u.uTime.value = this.elapsedTime;

    // Update drifting high-altitude sunlit 3D voxel sky clouds
    // Visible high overhead when looking up from street view OR far away at overview,
    // smoothly fading whenever close to the camera lens so nothing ever blocks a village!
    this.cloudMaterial.color.copy(this.tmpCloud);
    this.cloudMaterial.emissive.copy(this.tmpCloud);
    this.cloudMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.48, 0.16, nightWeight);

    let camX = 0;
    let camZ = 0;
    if (this.camera) {
      camX = this.camera.position.x;
      camZ = this.camera.position.z;
    }

    // At street level (camY < 16), clouds at y=48..62 are high in the sky dome overhead (super scenic!),
    // whereas at mid-altitude (camY 26..48) gently attenuate so clouds never bisect mid-zoom views.
    const midBandFade =
      camY < 20
        ? 0.72
        : camY < 48
          ? THREE.MathUtils.smoothstep(camY, 34, 52)
          : 1.0;

    const baseCloudOpacity = THREE.MathUtils.lerp(0.54, 0.28, nightWeight) * midBandFade;
    this.cloudMaterial.opacity = baseCloudOpacity;
    this.cloudMesh.visible = baseCloudOpacity > 0.02;

    const wrapHalf = worldSize * 1.25;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.x += c.speed * safeDt;
      if (c.x > wrapHalf) c.x = -wrapHalf;
      const bobY = Math.sin(this.elapsedTime * c.bobSpeed + c.bobPhase) * 0.28;
      const cy = c.y + bobY;

      let proxScale = 1;
      if (this.camera) {
        const dist = Math.hypot(c.x - camX, cy - camY, c.z - camZ);
        proxScale = THREE.MathUtils.smoothstep(dist, 36, 64);
      }

      this.dummy.position.set(c.x, cy, c.z);
      this.dummy.rotation.set(0, c.rotY, 0);
      this.dummy.scale.set(c.scaleX * proxScale, c.scaleY * proxScale, c.scaleZ * proxScale);
      this.dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;
  }

  private blendThreeWay(
    day: THREE.Color,
    sunset: THREE.Color,
    night: THREE.Color,
    sunsetWeight: number,
    nightWeight: number,
    out: THREE.Color,
  ): void {
    out.copy(day).lerp(sunset, Math.min(1, sunsetWeight));
    out.lerp(night, Math.min(1, nightWeight));
  }

  public getSunDirection(): THREE.Vector3 {
    return this.sunDirection;
  }

  public getNightFactor(): number {
    return this.nightFactor;
  }

  public dispose(): void {
    this.scene.remove(this.skyMesh);
    this.skyMesh.geometry.dispose();
    this.skyMaterial.dispose();

    this.scene.remove(this.sunLight);
    this.scene.remove(this.sunLight.target);
    this.scene.remove(this.hemiLight);
    this.scene.remove(this.rimLight);

    this.scene.remove(this.cloudMesh);
    this.cloudMesh.geometry.dispose();
    this.cloudMaterial.dispose();
    this.scene.fog = null;
  }
}
