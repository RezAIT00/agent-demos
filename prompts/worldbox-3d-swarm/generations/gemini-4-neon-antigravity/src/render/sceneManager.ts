import * as THREE from 'three';
import { CameraController } from './cameraController';
import { EntityRenderer } from './entityRenderer';
import { LightingManager } from './lighting';
import { OverlayRenderer } from './overlays';
import { PropsRenderer } from './propsRenderer';

export class SceneManager {
  public readonly hostElement: HTMLElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  public readonly cameraController: CameraController;
  public readonly lighting: LightingManager;
  public readonly props: PropsRenderer;
  public readonly entities: EntityRenderer;
  public readonly overlays: OverlayRenderer;

  private width: number;
  private height: number;
  private readonly resizeObserver: ResizeObserver | null;

  constructor(canvasHost: HTMLElement, labelsContainer: HTMLElement, worldSize = 96) {
    this.hostElement = canvasHost;
    const rect = canvasHost.getBoundingClientRect();
    this.width = Math.max(1, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(1, Math.floor(rect.height || window.innerHeight));

    // Crisp sunlit PBR renderer with Filmic tone mapping & soft shadows
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvasHost.appendChild(canvas);

    this.scene = new THREE.Scene();

    // True close-up 3D camera: near = 0.15 so soldiers 2.5 units away NEVER clip,
    // far = 1600 so the infinite horizon ocean and sky dome blend seamlessly!
    this.camera = new THREE.PerspectiveCamera(46, this.width / this.height, 0.15, 1600);

    // Instantiate owned rendering subsystems
    this.cameraController = new CameraController(this.camera, canvas, worldSize);
    this.lighting = new LightingManager(this.scene, this.camera);
    this.props = new PropsRenderer(this.scene);
    this.entities = new EntityRenderer(this.scene);
    this.entities.setCamera(this.camera);
    this.overlays = new OverlayRenderer(this.scene, labelsContainer);

    // Keep renderer & camera smoothly sized to host container
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.hostElement);
    } else {
      this.resizeObserver = null;
    }
    window.addEventListener('resize', this.handleWindowResize);
  }

  private readonly handleWindowResize = (): void => {
    this.resize();
  };

  public resize(): void {
    const rect = this.hostElement.getBoundingClientRect();
    const nextW = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const nextH = Math.max(1, Math.floor(rect.height || window.innerHeight));
    if (nextW === this.width && nextH === this.height) return;

    this.width = nextW;
    this.height = nextH;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
  }

  public render(): void {
    // Feed camera focus & night factor smoothly to lighting (close-up shadow cascade),
    // street lanterns, and close-up sightline tree clearing!
    const target = this.cameraController.getTarget();
    const camDist = this.cameraController.getDistance();
    this.lighting.setFocusHint(target.x, target.z, camDist);
    this.props.setNightFactor(this.lighting.getNightFactor());
    this.props.updateCameraSightline(this.camera.position, target, camDist);
    this.renderer.render(this.scene, this.camera);
  }

  public getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  public getNDC(clientX: number, clientY: number): THREE.Vector2 {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const x = ((clientX - rect.left) / w) * 2 - 1;
    const y = -((clientY - rect.top) / h) * 2 + 1;
    return new THREE.Vector2(x, y);
  }

  public dispose(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    window.removeEventListener('resize', this.handleWindowResize);

    this.cameraController.dispose();
    this.lighting.dispose();
    this.props.dispose();
    this.entities.dispose();
    this.overlays.dispose();

    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
