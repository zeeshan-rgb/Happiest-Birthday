/**
 * ═══════════════════════════════════════════════════════════════
 * RESPONSIVE MANAGER
 * Runtime responsive adaptation. Monitors viewport, device
 * orientation, and pixel ratio changes. Adjusts particle counts,
 * animation complexity, and layout dynamically.
 * ═══════════════════════════════════════════════════════════════
 */

import { isTouchDevice } from './utils/dom.js';
import { detectGPUTier } from './utils/performance.js';

/**
 * Breakpoint definitions.
 * @readonly
 */
export const Breakpoint = {
  MOBILE_SM: 'mobile-sm',    // < 480px
  MOBILE: 'mobile',          // 480-767px
  TABLET: 'tablet',          // 768-1023px
  DESKTOP: 'desktop',        // 1024-1439px
  DESKTOP_LG: 'desktop-lg',  // 1440-2559px
  ULTRA: 'ultra'             // 2560px+
};

/**
 * Quality presets for different device capabilities.
 */
const QUALITY_PRESETS = {
  low: {
    particleMultiplier: 0.3,
    enableBloom: false,
    enableShadows: false,
    maxParticleSystems: 3,
    enableCursorTrail: false,
    enableTurbulence: false,
    transitionQuality: 'simple',
    teddyAnimations: 'basic'
  },
  medium: {
    particleMultiplier: 0.6,
    enableBloom: false,
    enableShadows: false,
    maxParticleSystems: 5,
    enableCursorTrail: true,
    enableTurbulence: true,
    transitionQuality: 'standard',
    teddyAnimations: 'full'
  },
  high: {
    particleMultiplier: 1.0,
    enableBloom: true,
    enableShadows: true,
    maxParticleSystems: 8,
    enableCursorTrail: true,
    enableTurbulence: true,
    transitionQuality: 'full',
    teddyAnimations: 'full'
  },
  ultra: {
    particleMultiplier: 1.5,
    enableBloom: true,
    enableShadows: true,
    maxParticleSystems: 12,
    enableCursorTrail: true,
    enableTurbulence: true,
    transitionQuality: 'full',
    teddyAnimations: 'full'
  }
};


export class ResponsiveManager {
  /**
   * @param {Object} [deps={}]
   * @param {Object} [deps.scene] — SceneManager reference
   * @param {Object} [deps.particles] — ParticleEngine reference
   * @param {Object} [deps.animation] — AnimationEngine reference
   */
  constructor(deps = {}) {
    this.scene = deps.scene ?? null;
    this.particles = deps.particles ?? null;
    this.animation = deps.animation ?? null;

    /** @type {Breakpoint} Current breakpoint */
    this.breakpoint = Breakpoint.DESKTOP;

    /** @type {boolean} Whether the device supports touch */
    this.isTouch = isTouchDevice();

    /** @type {'portrait'|'landscape'} Current orientation */
    this.orientation = 'portrait';

    /** @type {number} Current pixel ratio */
    this.pixelRatio = Math.min(window.devicePixelRatio, 2);

    /** @type {Object} Current quality preset */
    this.quality = QUALITY_PRESETS.high;

    /** @type {Function[]} Registered resize callbacks */
    this._callbacks = [];

    /** @type {number|null} Resize debounce timer */
    this._resizeTimer = null;

    /** @type {boolean} Whether initialized */
    this._initialized = false;

    // Detect initial state
    this._detectBreakpoint();
    this._detectOrientation();
    this._detectQuality();
  }

  // ─── Initialization ─────────────────────────────────────────

  /**
   * Initialize the responsive manager.
   */
  init() {
    if (this._initialized) return;
    this._initialized = true;

    // Resize observer (debounced)
    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);

    // Orientation change
    if ('screen' in window && 'orientation' in screen) {
      screen.orientation.addEventListener('change', () => {
        this._detectOrientation();
        this._applyAdaptations();
      });
    }

    // Media query listeners for breakpoints
    this._setupMediaQueries();

    // Apply initial adaptations
    this._applyAdaptations();

    console.log(`[ResponsiveManager] Initialized — ${this.breakpoint}, ${this.orientation}, touch: ${this.isTouch}`);
  }

  // ─── Detection ──────────────────────────────────────────────

  /** @private Detect the current breakpoint. */
  _detectBreakpoint() {
    const w = window.innerWidth;

    if (w < 480) {
      this.breakpoint = Breakpoint.MOBILE_SM;
    } else if (w < 768) {
      this.breakpoint = Breakpoint.MOBILE;
    } else if (w < 1024) {
      this.breakpoint = Breakpoint.TABLET;
    } else if (w < 1440) {
      this.breakpoint = Breakpoint.DESKTOP;
    } else if (w < 2560) {
      this.breakpoint = Breakpoint.DESKTOP_LG;
    } else {
      this.breakpoint = Breakpoint.ULTRA;
    }
  }

  /** @private Detect orientation. */
  _detectOrientation() {
    this.orientation = window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
  }

  /** @private Detect quality tier based on device capabilities. */
  _detectQuality() {
    const gpu = detectGPUTier();

    if (this.isMobile) {
      this.quality = gpu.tier >= 2 ? QUALITY_PRESETS.medium : QUALITY_PRESETS.low;
    } else {
      switch (gpu.tier) {
        case 0: this.quality = QUALITY_PRESETS.low; break;
        case 1: this.quality = QUALITY_PRESETS.medium; break;
        case 2: this.quality = QUALITY_PRESETS.high; break;
        case 3: this.quality = QUALITY_PRESETS.ultra; break;
        default: this.quality = QUALITY_PRESETS.medium;
      }
    }
  }

  // ─── Media Queries ──────────────────────────────────────────

  /** @private Setup media query listeners. */
  _setupMediaQueries() {
    const queries = [
      { query: '(max-width: 479px)', bp: Breakpoint.MOBILE_SM },
      { query: '(min-width: 480px) and (max-width: 767px)', bp: Breakpoint.MOBILE },
      { query: '(min-width: 768px) and (max-width: 1023px)', bp: Breakpoint.TABLET },
      { query: '(min-width: 1024px) and (max-width: 1439px)', bp: Breakpoint.DESKTOP },
      { query: '(min-width: 1440px) and (max-width: 2559px)', bp: Breakpoint.DESKTOP_LG },
      { query: '(min-width: 2560px)', bp: Breakpoint.ULTRA }
    ];

    queries.forEach(({ query, bp }) => {
      const mql = window.matchMedia(query);
      const handler = (e) => {
        if (e.matches) {
          this.breakpoint = bp;
          this._applyAdaptations();
        }
      };
      mql.addEventListener('change', handler);
    });

    // Reduced motion
    const rmq = window.matchMedia('(prefers-reduced-motion: reduce)');
    rmq.addEventListener('change', (e) => {
      if (e.matches) {
        this.quality = { ...this.quality, enableCursorTrail: false, enableTurbulence: false };
        this._applyAdaptations();
      }
    });
  }

  // ─── Resize Handling ────────────────────────────────────────

  /** @private Debounced resize handler. */
  _onResize() {
    if (this._resizeTimer) clearTimeout(this._resizeTimer);

    this._resizeTimer = setTimeout(() => {
      this._detectBreakpoint();
      this._detectOrientation();
      this.pixelRatio = Math.min(window.devicePixelRatio, 2);
      this._applyAdaptations();

      // Notify registered callbacks
      this._callbacks.forEach(cb => cb({
        breakpoint: this.breakpoint,
        orientation: this.orientation,
        isTouch: this.isTouch,
        quality: this.quality,
        width: window.innerWidth,
        height: window.innerHeight
      }));
    }, 150);
  }

  // ─── Adaptations ────────────────────────────────────────────

  /** @private Apply responsive adaptations based on current state. */
  _applyAdaptations() {
    // Update CSS custom property for JS-driven responsive values
    document.documentElement.style.setProperty(
      '--breakpoint',
      `"${this.breakpoint}"`
    );

    document.documentElement.style.setProperty(
      '--pixel-ratio',
      this.pixelRatio.toString()
    );

    // Set device class on body for CSS targeting
    document.body.classList.toggle('is-touch', this.isTouch);
    document.body.classList.toggle('is-mobile', this.isMobile);
    document.body.classList.toggle('is-tablet', this.breakpoint === Breakpoint.TABLET);
    document.body.classList.toggle('is-desktop', this.isDesktop);
    document.body.classList.toggle('is-landscape', this.orientation === 'landscape');
    document.body.classList.toggle('is-portrait', this.orientation === 'portrait');

    // Refresh ScrollTrigger positions
    if (this.animation) {
      this.animation.refresh();
    }
  }

  // ─── Public API ─────────────────────────────────────────────

  /**
   * Whether the current device is mobile (sm or standard).
   * @returns {boolean}
   */
  get isMobile() {
    return this.breakpoint === Breakpoint.MOBILE_SM ||
           this.breakpoint === Breakpoint.MOBILE;
  }

  /**
   * Whether the current device is desktop or larger.
   * @returns {boolean}
   */
  get isDesktop() {
    return this.breakpoint === Breakpoint.DESKTOP ||
           this.breakpoint === Breakpoint.DESKTOP_LG ||
           this.breakpoint === Breakpoint.ULTRA;
  }

  /**
   * Get the particle count multiplier for the current quality level.
   * @returns {number}
   */
  get particleMultiplier() {
    return this.quality.particleMultiplier;
  }

  /**
   * Get a scaled particle count.
   * @param {number} baseCount — Desktop base count
   * @returns {number}
   */
  scaleParticleCount(baseCount) {
    return Math.floor(baseCount * this.quality.particleMultiplier);
  }

  /**
   * Whether cursor trail effects should be enabled.
   * @returns {boolean}
   */
  get cursorTrailEnabled() {
    return this.quality.enableCursorTrail && !this.isTouch;
  }

  /**
   * Register a callback for responsive changes.
   * @param {Function} callback
   */
  onChange(callback) {
    this._callbacks.push(callback);
  }

  /**
   * Get a responsive value based on current breakpoint.
   * @param {Object} values — Map of breakpoint to value
   * @param {*} defaultValue — Default if no breakpoint matches
   * @returns {*}
   */
  getResponsiveValue(values, defaultValue) {
    return values[this.breakpoint] ?? defaultValue;
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Dispose.
   */
  dispose() {
    window.removeEventListener('resize', this._onResize);
    if (this._resizeTimer) clearTimeout(this._resizeTimer);
    this._callbacks = [];
    console.log('[ResponsiveManager] Disposed');
  }
}
