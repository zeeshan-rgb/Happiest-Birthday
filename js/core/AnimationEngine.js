/**
 * ═══════════════════════════════════════════════════════════════
 * ANIMATION ENGINE
 * GSAP timeline management, chapter sequencing, letter assembly,
 * spring physics, and ScrollTrigger coordination.
 * ═══════════════════════════════════════════════════════════════
 */

import { splitTextToChars } from '../utils/dom.js';

export class AnimationEngine {
  constructor() {
    /** @type {Map<string, gsap.core.Timeline>} Named timelines */
    this._timelines = new Map();

    /** @type {Map<string, ScrollTrigger>} Named ScrollTrigger instances */
    this._scrollTriggers = new Map();

    /** @type {boolean} Whether reduced motion is preferred */
    this._reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** @type {boolean} Whether the engine is initialized */
    this._initialized = false;
  }

  /**
   * Initialize the animation engine.
   * Must be called after GSAP and ScrollTrigger are available globally.
   */
  init() {
    if (typeof gsap === 'undefined') {
      console.error('[AnimationEngine] GSAP not found! Make sure it is loaded.');
      return;
    }

    // Register ScrollTrigger plugin
    if (typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);
    }

    // Set GSAP defaults for the romantic aesthetic
    gsap.defaults({
      ease: 'power2.out',
      duration: 1
    });

    // Configure ScrollTrigger defaults
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.defaults({
        markers: false
      });
    }

    this._initialized = true;
    console.log('[AnimationEngine] Initialized', this._reducedMotion ? '(reduced motion)' : '');
  }

  // ─── Timeline Management ────────────────────────────────────

  /**
   * Create a named GSAP timeline.
   * @param {string} name - Unique name for the timeline
   * @param {Object} [config={}] - GSAP timeline config
   * @returns {gsap.core.Timeline}
   */
  createTimeline(name, config = {}) {
    // Clean up existing timeline with same name
    if (this._timelines.has(name)) {
      this._timelines.get(name).kill();
    }

    const tl = gsap.timeline({
      paused: true,
      ...config
    });

    this._timelines.set(name, tl);
    return tl;
  }

  /**
   * Get a named timeline.
   * @param {string} name
   * @returns {gsap.core.Timeline|undefined}
   */
  getTimeline(name) {
    return this._timelines.get(name);
  }

  /**
   * Play a named timeline.
   * @param {string} name
   * @param {number} [from] - Start position
   */
  play(name, from) {
    const tl = this._timelines.get(name);
    if (tl) {
      if (from !== undefined) {
        tl.play(from);
      } else {
        tl.play();
      }
    }
  }

  /**
   * Kill a named timeline and remove it.
   * @param {string} name
   */
  killTimeline(name) {
    const tl = this._timelines.get(name);
    if (tl) {
      tl.kill();
      this._timelines.delete(name);
    }
  }

  // ─── Letter Assembly Animation ──────────────────────────────

  /**
   * Animate text by assembling individual characters.
   * Characters float in from random positions and assemble into words.
   * @param {Element} element - Text element to animate
   * @param {Object} [options={}]
   * @param {number} [options.duration=1.5] - Total duration
   * @param {number} [options.stagger=0.04] - Stagger between chars
   * @param {string} [options.ease='power3.out'] - Easing
   * @param {number} [options.delay=0] - Start delay
   * @param {Function} [options.onComplete] - Completion callback
   * @returns {gsap.core.Timeline}
   */
  assembleLetters(element, options = {}) {
    const {
      duration = 1.5,
      stagger = 0.04,
      ease = 'power3.out',
      delay = 0,
      onComplete
    } = options;

    const chars = splitTextToChars(element);

    if (this._reducedMotion) {
      // Skip animation, just show
      chars.forEach(c => {
        c.style.opacity = '1';
        c.style.transform = 'none';
      });
      if (onComplete) onComplete();
      return gsap.timeline();
    }

    const tl = gsap.timeline({
      delay,
      onComplete
    });

    tl.from(chars, {
      opacity: 0,
      y: () => gsap.utils.random(20, 50),
      x: () => gsap.utils.random(-20, 20),
      scale: () => gsap.utils.random(0.5, 0.8),
      rotateZ: () => gsap.utils.random(-15, 15),
      filter: 'blur(4px)',
      duration,
      stagger: {
        each: stagger,
        from: 'start'
      },
      ease
    });

    return tl;
  }

  /**
   * Fade in text with a gentle opacity + y-offset animation.
   * @param {Element|string} target - Element or selector
   * @param {Object} [options={}]
   * @returns {gsap.core.Tween}
   */
  fadeIn(target, options = {}) {
    if (this._reducedMotion) {
      gsap.set(target, { opacity: 1, y: 0 });
      return gsap.to(target, { duration: 0 });
    }

    return gsap.from(target, {
      opacity: 0,
      y: options.y ?? 30,
      duration: options.duration ?? 1.5,
      delay: options.delay ?? 0,
      ease: options.ease ?? 'power2.out',
      onComplete: options.onComplete
    });
  }

  /**
   * Fade out an element.
   * @param {Element|string} target
   * @param {Object} [options={}]
   * @returns {gsap.core.Tween}
   */
  fadeOut(target, options = {}) {
    return gsap.to(target, {
      opacity: 0,
      y: options.y ?? -20,
      duration: options.duration ?? 1,
      delay: options.delay ?? 0,
      ease: options.ease ?? 'power2.in',
      onComplete: options.onComplete
    });
  }

  // ─── Scroll Animations ─────────────────────────────────────

  /**
   * Create a scroll-triggered animation.
   * @param {Element|string} trigger - Trigger element
   * @param {Object} config - ScrollTrigger + animation config
   * @returns {ScrollTrigger|null}
   */
  createScrollAnimation(trigger, config) {
    if (typeof ScrollTrigger === 'undefined') return null;

    const {
      name,
      animation,
      start = 'top center',
      end = 'bottom center',
      scrub = true,
      pin = false,
      onEnter,
      onLeave,
      onEnterBack,
      onLeaveBack,
      ...rest
    } = config;

    const st = ScrollTrigger.create({
      trigger,
      start,
      end,
      scrub,
      pin,
      animation,
      onEnter,
      onLeave,
      onEnterBack,
      onLeaveBack,
      ...rest
    });

    if (name) {
      this._scrollTriggers.set(name, st);
    }

    return st;
  }

  /**
   * Pin an element during scroll.
   * @param {Element|string} element
   * @param {Object} [options={}]
   * @returns {ScrollTrigger|null}
   */
  pinElement(element, options = {}) {
    if (typeof ScrollTrigger === 'undefined') return null;

    return ScrollTrigger.create({
      trigger: element,
      start: options.start ?? 'top top',
      end: options.end ?? '+=100%',
      pin: true,
      pinSpacing: options.pinSpacing ?? true,
      ...options
    });
  }

  // ─── Special Animations ─────────────────────────────────────

  /**
   * Create a floating/hovering animation.
   * @param {Element|string} target
   * @param {Object} [options={}]
   * @returns {gsap.core.Tween}
   */
  float(target, options = {}) {
    if (this._reducedMotion) return gsap.to(target, { duration: 0 });

    return gsap.to(target, {
      y: options.distance ?? -10,
      duration: options.duration ?? 3,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true
    });
  }

  /**
   * Create a gentle rotation animation.
   * @param {Element|string} target
   * @param {Object} [options={}]
   * @returns {gsap.core.Tween}
   */
  gentleRotate(target, options = {}) {
    if (this._reducedMotion) return gsap.to(target, { duration: 0 });

    return gsap.to(target, {
      rotation: options.degrees ?? 3,
      duration: options.duration ?? 4,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true,
      transformOrigin: options.origin ?? 'center center'
    });
  }

  /**
   * Create a pulsing glow animation.
   * @param {Element|string} target
   * @param {Object} [options={}]
   * @returns {gsap.core.Tween}
   */
  pulseGlow(target, options = {}) {
    if (this._reducedMotion) return gsap.to(target, { duration: 0 });

    const color = options.color ?? 'rgba(183, 110, 121, 0.3)';
    return gsap.to(target, {
      boxShadow: `0 0 ${options.size ?? 30}px ${color}`,
      duration: options.duration ?? 2,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true
    });
  }

  /**
   * Animate a wax seal stamping effect.
   * @param {Element} seal - Wax seal element
   * @param {Object} [options={}]
   * @returns {gsap.core.Timeline}
   */
  stampSeal(seal, options = {}) {
    const tl = gsap.timeline({ delay: options.delay ?? 0 });

    if (this._reducedMotion) {
      tl.set(seal, { opacity: 1, scale: 1 });
      return tl;
    }

    tl.fromTo(seal,
      { scale: 3, opacity: 0, rotation: -45 },
      { scale: 1, opacity: 1, rotation: 0, duration: 0.6, ease: 'back.out(2)' }
    );

    return tl;
  }

  /**
   * Create a book page flip animation.
   * @param {Element} page - Page element with transform-origin: left
   * @param {string} direction - 'forward' or 'backward'
   * @param {Object} [options={}]
   * @returns {gsap.core.Tween}
   */
  flipPage(page, direction = 'forward', options = {}) {
    const target = direction === 'forward' ? -180 : 0;
    return gsap.to(page, {
      rotateY: target,
      duration: options.duration ?? 0.8,
      ease: options.ease ?? 'power2.inOut'
    });
  }

  // ─── Responsive ─────────────────────────────────────────────

  /**
   * Create responsive animation variants using gsap.matchMedia.
   * @param {Object} mediaConfig - Object mapping media queries to animation setups
   */
  responsive(mediaConfig) {
    if (typeof gsap.matchMedia === 'undefined') return;

    const mm = gsap.matchMedia();
    for (const [query, setup] of Object.entries(mediaConfig)) {
      mm.add(query, setup);
    }
    return mm;
  }

  // ─── Utility ────────────────────────────────────────────────

  /**
   * Refresh all ScrollTriggers (call after layout changes).
   */
  refresh() {
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.refresh();
    }
  }

  /**
   * Kill all timelines and ScrollTriggers.
   */
  dispose() {
    for (const tl of this._timelines.values()) {
      tl.kill();
    }
    this._timelines.clear();

    for (const st of this._scrollTriggers.values()) {
      st.kill();
    }
    this._scrollTriggers.clear();

    console.log('[AnimationEngine] Disposed');
  }
}
