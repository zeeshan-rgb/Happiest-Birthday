/**
 * ═══════════════════════════════════════════════════════════════
 * SCENE MANAGER
 * Three.js WebGL scene lifecycle management.
 * Handles renderer, camera, post-processing (bloom),
 * resize, and per-chapter scene switching.
 * ═══════════════════════════════════════════════════════════════
 */

import { detectGPUTier } from '../utils/performance.js';

export class SceneManager {
  /**
   * @param {HTMLElement} container - DOM element to attach the renderer
   * @param {THREE} THREE - Three.js library reference
   */
  constructor(container, THREE) {
    this.container = container;
    this.THREE = THREE;

    /** @type {THREE.WebGLRenderer} */
    this.renderer = null;
    /** @type {THREE.Scene} Main scene */
    this.scene = null;
    /** @type {THREE.PerspectiveCamera} */
    this.camera = null;

    /** Quality settings from GPU detection */
    this.quality = detectGPUTier();

    /** @type {Map<string, {scene: THREE.Scene, camera: THREE.Camera}>} Chapter scenes */
    this._chapterScenes = new Map();

    /** Currently active chapter scene name */
    this._activeScene = null;

    /** Render size cache */
    this._width = window.innerWidth;
    this._height = window.innerHeight;

    /** Post-processing */
    this._composer = null;
    this._bloomPass = null;

    this._init();
  }

  /** @private Initialize the renderer and default scene. */
  _init() {
    const THREE = this.THREE;

    // ─── Renderer ────────────────────────────────────────────
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.quality.tier >= 2,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false
    });

    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(this._width, this._height);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    // Append to container
    this.renderer.domElement.style.position = 'fixed';
    this.renderer.domElement.style.top = '0';
    this.renderer.domElement.style.left = '0';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.zIndex = '0';
    this.renderer.domElement.style.pointerEvents = 'none';
    this.container.appendChild(this.renderer.domElement);

    // ─── Default Scene & Camera ──────────────────────────────
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      60,                              // FOV
      this._width / this._height,      // Aspect
      0.1,                             // Near
      1000                             // Far
    );
    this.camera.position.set(0, 0, 30);
    this.camera.lookAt(0, 0, 0);

    // ─── Post-Processing (Bloom) ─────────────────────────────
    this._setupPostProcessing();

    // ─── Resize Handler ──────────────────────────────────────
    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);

    console.log(`[SceneManager] Initialized (Quality: ${['LOW','MEDIUM','HIGH','ULTRA'][this.quality.tier]}, GPU: ${this.quality.gpuInfo})`);
  }

  /** @private Setup UnrealBloom post-processing. */
  _setupPostProcessing() {
    // Post-processing requires additional Three.js addons.
    // We'll use a simple bloom simulation via a second render pass if available,
    // otherwise fall back to CSS filter glow.
    // For CDN setups, we'll check if EffectComposer is available.

    if (!this.quality.bloomEnabled) return;

    try {
      // Check if Three.js addons are available (loaded via importmap or CDN)
      if (typeof THREE.EffectComposer !== 'undefined') {
        const renderScene = new THREE.RenderPass(this.scene, this.camera);
        this._bloomPass = new THREE.UnrealBloomPass(
          new this.THREE.Vector2(this._width, this._height),
          0.8,  // Bloom strength
          0.4,  // Bloom radius
          0.85  // Bloom threshold
        );

        this._composer = new THREE.EffectComposer(this.renderer);
        this._composer.addPass(renderScene);
        this._composer.addPass(this._bloomPass);
      }
    } catch (e) {
      // Post-processing addons not available — fallback to standard rendering
      console.log('[SceneManager] Post-processing not available, using standard rendering');
    }
  }

  // ─── Chapter Scene Management ───────────────────────────────

  /**
   * Create a scene for a specific chapter.
   * @param {string} name - Chapter name
   * @param {Object} [options={}]
   * @returns {{scene: THREE.Scene, camera: THREE.PerspectiveCamera}}
   */
  createChapterScene(name, options = {}) {
    const THREE = this.THREE;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      options.fov ?? 60,
      this._width / this._height,
      options.near ?? 0.1,
      options.far ?? 1000
    );

    camera.position.set(
      options.cameraX ?? 0,
      options.cameraY ?? 0,
      options.cameraZ ?? 30
    );
    camera.lookAt(
      options.lookAtX ?? 0,
      options.lookAtY ?? 0,
      options.lookAtZ ?? 0
    );

    this._chapterScenes.set(name, { scene, camera });
    return { scene, camera };
  }

  /**
   * Switch to a chapter scene for rendering.
   * @param {string} name - Chapter name
   */
  setActiveScene(name) {
    if (this._chapterScenes.has(name)) {
      const { scene, camera } = this._chapterScenes.get(name);
      this.scene = scene;
      this.camera = camera;
      this._activeScene = name;
    }
  }

  /**
   * Get a chapter scene by name.
   * @param {string} name
   * @returns {{scene: THREE.Scene, camera: THREE.PerspectiveCamera}|undefined}
   */
  getChapterScene(name) {
    return this._chapterScenes.get(name);
  }

  /**
   * Dispose a chapter scene and all its children.
   * @param {string} name
   */
  disposeChapterScene(name) {
    const chapterScene = this._chapterScenes.get(name);
    if (!chapterScene) return;

    const { scene } = chapterScene;

    // Traverse and dispose all objects
    scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    // Clear children
    while (scene.children.length > 0) {
      scene.remove(scene.children[0]);
    }

    this._chapterScenes.delete(name);
  }

  // ─── Rendering ──────────────────────────────────────────────

  /**
   * Render a frame. Call once per RAF loop.
   */
  render() {
    if (this._composer) {
      this._composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // ─── Camera Utilities ───────────────────────────────────────

  /**
   * Convert screen coordinates to world coordinates.
   * @param {number} screenX - Screen X (pixels)
   * @param {number} screenY - Screen Y (pixels)
   * @param {number} [targetZ=0] - World Z to project onto
   * @returns {{x: number, y: number, z: number}}
   */
  screenToWorld(screenX, screenY, targetZ = 0) {
    const THREE = this.THREE;
    const vec = new THREE.Vector3(
      (screenX / this._width) * 2 - 1,
      -(screenY / this._height) * 2 + 1,
      0.5
    );

    vec.unproject(this.camera);
    const dir = vec.sub(this.camera.position).normalize();
    const distance = (targetZ - this.camera.position.z) / dir.z;

    return this.camera.position.clone().add(dir.multiplyScalar(distance));
  }

  /**
   * Get the visible width/height at a given distance from camera.
   * Useful for placing particles within the visible frustum.
   * @param {number} [depth=0] - Distance from camera
   * @returns {{width: number, height: number}}
   */
  getVisibleSize(depth = 0) {
    const cameraZ = this.camera.position.z;
    const dist = cameraZ - depth;
    const fovRad = this.camera.fov * Math.PI / 180;
    const height = 2 * Math.tan(fovRad / 2) * dist;
    const width = height * this.camera.aspect;
    return { width, height };
  }

  // ─── Resize ─────────────────────────────────────────────────

  /** @private Handle window resize. */
  _onResize() {
    this._width = window.innerWidth;
    this._height = window.innerHeight;

    // Update camera
    this.camera.aspect = this._width / this._height;
    this.camera.updateProjectionMatrix();

    // Update all chapter cameras
    for (const { camera } of this._chapterScenes.values()) {
      camera.aspect = this._width / this._height;
      camera.updateProjectionMatrix();
    }

    // Update renderer
    this.renderer.setSize(this._width, this._height);

    // Update composer
    if (this._composer) {
      this._composer.setSize(this._width, this._height);
    }
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Dispose all resources.
   */
  dispose() {
    window.removeEventListener('resize', this._onResize);

    // Dispose all chapter scenes
    for (const name of this._chapterScenes.keys()) {
      this.disposeChapterScene(name);
    }

    // Dispose renderer
    this.renderer.dispose();
    this.renderer.domElement.remove();

    // Dispose composer
    if (this._composer) {
      this._composer.dispose?.();
    }

    console.log('[SceneManager] Disposed');
  }
}
