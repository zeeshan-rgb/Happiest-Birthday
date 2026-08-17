/**
 * ═══════════════════════════════════════════════════════════════
 * PERFORMANCE UTILITIES
 * GPU detection, quality scaling, FPS monitoring, and
 * deferred loading for optimal performance across devices.
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Quality tiers for device capability scaling.
 * @readonly
 * @enum {number}
 */
export const QualityTier = {
  LOW: 0,      // Low-end mobile, old hardware
  MEDIUM: 1,   // Average mobile, tablets
  HIGH: 2,     // Desktop, modern mobile
  ULTRA: 3     // High-end desktop with dedicated GPU
};

/**
 * Detect the GPU tier and recommended quality settings.
 * Uses WebGL renderer info and screen resolution heuristics.
 * @returns {{tier: number, pixelRatio: number, particleScale: number, postProcessing: boolean, shadows: boolean}}
 */
export function detectGPUTier() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');

  let gpuInfo = 'unknown';
  let tier = QualityTier.MEDIUM;

  if (gl) {
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      gpuInfo = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL).toLowerCase();
    }

    // Detect low-end GPUs
    const lowEndKeywords = ['intel', 'mesa', 'swiftshader', 'llvmpipe', 'mali-4', 'adreno 3', 'powervr sgx'];
    const highEndKeywords = ['nvidia', 'geforce', 'radeon', 'rx ', 'rtx', 'gtx', 'adreno 6', 'adreno 7', 'apple gpu', 'apple m'];

    if (lowEndKeywords.some(k => gpuInfo.includes(k))) {
      tier = QualityTier.LOW;
    } else if (highEndKeywords.some(k => gpuInfo.includes(k))) {
      tier = window.devicePixelRatio > 1.5 ? QualityTier.HIGH : QualityTier.ULTRA;
    }
  }

  // Mobile detection override
  const isMobile = /Android|iPhone|iPad|iPod|Opera Mini/i.test(navigator.userAgent);
  if (isMobile && tier > QualityTier.MEDIUM) {
    tier = QualityTier.MEDIUM;
  }

  // Small screen override
  if (window.innerWidth < 768) {
    tier = Math.min(tier, QualityTier.MEDIUM);
  }

  // Quality settings per tier
  const settings = {
    [QualityTier.LOW]: {
      tier: QualityTier.LOW,
      pixelRatio: 1,
      particleScale: 0.3,
      postProcessing: false,
      shadows: false,
      maxParticles: 500,
      bloomEnabled: false
    },
    [QualityTier.MEDIUM]: {
      tier: QualityTier.MEDIUM,
      pixelRatio: Math.min(window.devicePixelRatio, 1.5),
      particleScale: 0.6,
      postProcessing: true,
      shadows: false,
      maxParticles: 1500,
      bloomEnabled: true
    },
    [QualityTier.HIGH]: {
      tier: QualityTier.HIGH,
      pixelRatio: Math.min(window.devicePixelRatio, 2),
      particleScale: 1,
      postProcessing: true,
      shadows: true,
      maxParticles: 3000,
      bloomEnabled: true
    },
    [QualityTier.ULTRA]: {
      tier: QualityTier.ULTRA,
      pixelRatio: Math.min(window.devicePixelRatio, 2),
      particleScale: 1,
      postProcessing: true,
      shadows: true,
      maxParticles: 5000,
      bloomEnabled: true
    }
  };

  // Clean up test canvas
  canvas.remove();

  return { ...settings[tier], gpuInfo };
}


/**
 * FPS Monitor — tracks frame rate and triggers quality adaptation.
 */
export class FPSMonitor {
  /**
   * @param {Object} options
   * @param {number} [options.sampleSize=60] - Frames to average over
   * @param {number} [options.lowFPSThreshold=30] - FPS below which to reduce quality
   * @param {Function} [options.onLowFPS] - Callback when FPS drops below threshold
   */
  constructor(options = {}) {
    this.sampleSize = options.sampleSize ?? 60;
    this.lowFPSThreshold = options.lowFPSThreshold ?? 30;
    this.onLowFPS = options.onLowFPS ?? null;

    this._frameTimes = [];
    this._lastFrameTime = 0;
    this._fps = 60;
    this._lowFPSCount = 0;
    this._enabled = false;
  }

  /** Current smoothed FPS value. */
  get fps() {
    return this._fps;
  }

  /** Start monitoring. */
  start() {
    this._enabled = true;
    this._lastFrameTime = performance.now();
  }

  /** Stop monitoring. */
  stop() {
    this._enabled = false;
    this._frameTimes = [];
  }

  /**
   * Call this every frame to update the FPS counter.
   * @param {number} [now] - Current time (performance.now)
   */
  update(now) {
    if (!this._enabled) return;

    now = now ?? performance.now();
    const delta = now - this._lastFrameTime;
    this._lastFrameTime = now;

    if (delta <= 0) return;

    this._frameTimes.push(delta);
    if (this._frameTimes.length > this.sampleSize) {
      this._frameTimes.shift();
    }

    // Calculate average FPS
    const avgDelta = this._frameTimes.reduce((a, b) => a + b, 0) / this._frameTimes.length;
    this._fps = Math.round(1000 / avgDelta);

    // Check for sustained low FPS
    if (this._fps < this.lowFPSThreshold) {
      this._lowFPSCount++;
      if (this._lowFPSCount > this.sampleSize && this.onLowFPS) {
        this.onLowFPS(this._fps);
        this._lowFPSCount = 0; // Reset after triggering
      }
    } else {
      this._lowFPSCount = Math.max(0, this._lowFPSCount - 1);
    }
  }
}


/**
 * Deferred loading manager — lazy load assets as they approach the viewport.
 */
export class DeferredLoader {
  constructor() {
    this._loadQueue = new Map();
    this._observer = null;
    this._init();
  }

  /** Initialize the IntersectionObserver. */
  _init() {
    this._observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const id = entry.target.dataset.loadId;
            const loader = this._loadQueue.get(id);
            if (loader) {
              loader();
              this._loadQueue.delete(id);
              this._observer.unobserve(entry.target);
            }
          }
        });
      },
      {
        rootMargin: '200px 0px', // Preload 200px before visible
        threshold: 0
      }
    );
  }

  /**
   * Register an element for deferred loading.
   * @param {Element} element - Element to observe
   * @param {Function} loadFn - Function to call when element approaches viewport
   */
  register(element, loadFn) {
    const id = `load_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    element.dataset.loadId = id;
    this._loadQueue.set(id, loadFn);
    this._observer.observe(element);
  }

  /** Dispose the observer. */
  dispose() {
    this._observer?.disconnect();
    this._loadQueue.clear();
  }
}


/**
 * Memory usage tracker (development mode only).
 * @returns {{usedJSHeapSize: number, totalJSHeapSize: number, jsHeapSizeLimit: number}|null}
 */
export function getMemoryUsage() {
  if (performance.memory) {
    return {
      usedMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
      totalMB: Math.round(performance.memory.totalJSHeapSize / 1048576),
      limitMB: Math.round(performance.memory.jsHeapSizeLimit / 1048576)
    };
  }
  return null;
}


/**
 * Create a simple loading progress tracker.
 * @param {number} totalSteps - Total number of loading steps
 * @param {Function} onProgress - Called with progress (0–1) and step name
 * @returns {{step: Function, complete: Function}}
 */
export function createLoadingTracker(totalSteps, onProgress) {
  let completed = 0;

  return {
    /**
     * Mark a loading step as complete.
     * @param {string} [name=''] - Description of what loaded
     */
    step(name = '') {
      completed++;
      const progress = Math.min(completed / totalSteps, 1);
      onProgress(progress, name);
    },

    /** Mark loading as fully complete. */
    complete() {
      onProgress(1, 'Complete');
    }
  };
}
