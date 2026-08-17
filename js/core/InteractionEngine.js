/**
 * ═══════════════════════════════════════════════════════════════
 * INTERACTION ENGINE
 * Unified input handling for mouse, touch, and keyboard.
 * Provides physics-based cursor tracking, magnetic button forces,
 * gesture recognition, parallax depth, and idle detection.
 * ═══════════════════════════════════════════════════════════════
 */

import { lerp, distance, clamp, normalize2D } from '../utils/math.js';

export class InteractionEngine {
  constructor() {
    // ─── Cursor State ────────────────────────────────────────
    /** Current smoothed cursor position */
    this.cursor = { x: 0, y: 0 };
    /** Raw (un-smoothed) cursor position */
    this.rawCursor = { x: 0, y: 0 };
    /** Cursor velocity */
    this.velocity = { x: 0, y: 0 };
    /** Previous frame cursor position */
    this._prevCursor = { x: 0, y: 0 };
    /** Cursor speed (magnitude of velocity) */
    this.speed = 0;
    /** Normalized cursor position (-1 to 1 from center) */
    this.normalized = { x: 0, y: 0 };

    // ─── Touch State ─────────────────────────────────────────
    /** Whether the current input is touch */
    this.isTouch = false;
    /** Whether a touch/click is currently active */
    this.isPressed = false;
    /** Position where press started */
    this.pressStart = { x: 0, y: 0 };
    /** Duration of current press in ms */
    this.pressDuration = 0;
    /** Timestamp of press start */
    this._pressStartTime = 0;

    // ─── Idle Detection ──────────────────────────────────────
    /** Time since last interaction in ms */
    this.idleTime = 0;
    /** Whether the user is currently idle */
    this.isIdle = false;
    /** @private */
    this._lastActivityTime = Date.now();

    // ─── Parallax ────────────────────────────────────────────
    /** Smoothed parallax offset for depth layers */
    this.parallax = { x: 0, y: 0 };

    // ─── Event Listeners Storage ─────────────────────────────
    /** @private */
    this._listeners = [];
    /** @private Callback registrations */
    this._callbacks = {
      move: [],
      click: [],
      doubleClick: [],
      longPress: [],
      swipe: [],
      idle: [],
      active: [],
      scroll: []
    };

    // ─── Gesture Recognition ─────────────────────────────────
    /** @private Double-click tracking */
    this._lastClickTime = 0;
    /** @private Long press timer */
    this._longPressTimer = null;
    /** @private Long press threshold (ms) */
    this._longPressThreshold = 3000;
    /** @private Idle timeout (ms) */
    this._idleTimeout = 10000;

    // ─── Magnetic Buttons ────────────────────────────────────
    /** @private Registered magnetic elements */
    this._magneticElements = [];

    // ─── Viewport ────────────────────────────────────────────
    this._viewportWidth = window.innerWidth;
    this._viewportHeight = window.innerHeight;
  }

  // ─── Initialization ─────────────────────────────────────────

  /**
   * Initialize event listeners.
   */
  init() {
    // Mouse events
    this._addListener(window, 'mousemove', this._onMouseMove.bind(this));
    this._addListener(window, 'mousedown', this._onPointerDown.bind(this));
    this._addListener(window, 'mouseup', this._onPointerUp.bind(this));
    this._addListener(window, 'click', this._onClick.bind(this));
    this._addListener(window, 'dblclick', this._onDoubleClick.bind(this));

    // Touch events
    this._addListener(window, 'touchstart', this._onTouchStart.bind(this), { passive: false });
    this._addListener(window, 'touchmove', this._onTouchMove.bind(this), { passive: false });
    this._addListener(window, 'touchend', this._onTouchEnd.bind(this));

    // Resize
    this._addListener(window, 'resize', this._onResize.bind(this));

    // Keyboard (for easter eggs)
    this._addListener(window, 'keydown', this._onKeyDown.bind(this));

    // Scroll
    this._addListener(window, 'scroll', this._onScroll.bind(this), { passive: true });

    // Set initial cursor to center
    this.rawCursor.x = this._viewportWidth / 2;
    this.rawCursor.y = this._viewportHeight / 2;
    this.cursor.x = this.rawCursor.x;
    this.cursor.y = this.rawCursor.y;

    console.log('[InteractionEngine] Initialized');
  }

  /**
   * Add an event listener and track it for cleanup.
   * @private
   */
  _addListener(target, event, handler, options) {
    target.addEventListener(event, handler, options);
    this._listeners.push({ target, event, handler, options });
  }

  // ─── Event Handlers ─────────────────────────────────────────

  /** @private */
  _onMouseMove(e) {
    this.isTouch = false;
    this.rawCursor.x = e.clientX;
    this.rawCursor.y = e.clientY;
    this._onActivity();
    this._fireCallbacks('move', { x: e.clientX, y: e.clientY, isTouch: false });
  }

  /** @private */
  _onTouchStart(e) {
    this.isTouch = true;
    const touch = e.touches[0];
    this.rawCursor.x = touch.clientX;
    this.rawCursor.y = touch.clientY;
    this._onPointerDown({ clientX: touch.clientX, clientY: touch.clientY });
    this._onActivity();
  }

  /** @private */
  _onTouchMove(e) {
    const touch = e.touches[0];
    this.rawCursor.x = touch.clientX;
    this.rawCursor.y = touch.clientY;
    this._onActivity();
    this._fireCallbacks('move', { x: touch.clientX, y: touch.clientY, isTouch: true });
  }

  /** @private */
  _onTouchEnd() {
    this._onPointerUp();
  }

  /** @private */
  _onPointerDown(e) {
    this.isPressed = true;
    this.pressStart.x = e.clientX;
    this.pressStart.y = e.clientY;
    this._pressStartTime = Date.now();
    this.pressDuration = 0;

    // Start long press timer
    this._longPressTimer = setTimeout(() => {
      if (this.isPressed) {
        this._fireCallbacks('longPress', {
          x: this.cursor.x,
          y: this.cursor.y,
          duration: this._longPressThreshold
        });
      }
    }, this._longPressThreshold);
  }

  /** @private */
  _onPointerUp() {
    if (this.isPressed) {
      // Check for swipe
      const dx = this.cursor.x - this.pressStart.x;
      const dy = this.cursor.y - this.pressStart.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const duration = Date.now() - this._pressStartTime;

      if (dist > 50 && duration < 500) {
        const direction = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? 'right' : 'left')
          : (dy > 0 ? 'down' : 'up');

        this._fireCallbacks('swipe', { direction, distance: dist, velocity: dist / duration });
      }
    }

    this.isPressed = false;
    this.pressDuration = 0;
    clearTimeout(this._longPressTimer);
  }

  /** @private */
  _onClick(e) {
    const now = Date.now();
    this._fireCallbacks('click', { x: e.clientX, y: e.clientY });

    // Double-click detection (for touch)
    if (now - this._lastClickTime < 300) {
      this._fireCallbacks('doubleClick', { x: e.clientX, y: e.clientY });
    }
    this._lastClickTime = now;
    this._onActivity();
  }

  /** @private */
  _onDoubleClick(e) {
    this._fireCallbacks('doubleClick', { x: e.clientX, y: e.clientY });
  }

  /** @private */
  _onKeyDown(e) {
    this._onActivity();
    // Key events are forwarded to the EasterEggs system via callbacks
    this._fireCallbacks('keydown', { key: e.key, keyCode: e.keyCode, event: e });
  }

  /** @private */
  _onScroll() {
    this._onActivity();
    this._fireCallbacks('scroll', {
      scrollY: window.scrollY,
      scrollX: window.scrollX
    });
  }

  /** @private */
  _onResize() {
    this._viewportWidth = window.innerWidth;
    this._viewportHeight = window.innerHeight;
  }

  /**
   * Mark user as active (reset idle timer).
   * @private
   */
  _onActivity() {
    this._lastActivityTime = Date.now();
    if (this.isIdle) {
      this.isIdle = false;
      this._fireCallbacks('active', {});
    }
  }

  // ─── Per-Frame Update ───────────────────────────────────────

  /**
   * Update cursor physics. Call once per frame.
   * @param {number} delta - Time since last frame in seconds
   */
  update(delta) {
    // Smooth cursor interpolation
    const smoothing = 0.12;
    this._prevCursor.x = this.cursor.x;
    this._prevCursor.y = this.cursor.y;

    this.cursor.x = lerp(this.cursor.x, this.rawCursor.x, smoothing);
    this.cursor.y = lerp(this.cursor.y, this.rawCursor.y, smoothing);

    // Calculate velocity
    this.velocity.x = (this.cursor.x - this._prevCursor.x) / Math.max(delta, 0.001);
    this.velocity.y = (this.cursor.y - this._prevCursor.y) / Math.max(delta, 0.001);
    this.speed = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.y * this.velocity.y);

    // Normalized position (-1 to 1)
    this.normalized.x = (this.cursor.x / this._viewportWidth) * 2 - 1;
    this.normalized.y = (this.cursor.y / this._viewportHeight) * 2 - 1;

    // Parallax (smoothed, subtle)
    this.parallax.x = lerp(this.parallax.x, this.normalized.x * 0.02, 0.05);
    this.parallax.y = lerp(this.parallax.y, this.normalized.y * 0.02, 0.05);

    // Press duration tracking
    if (this.isPressed) {
      this.pressDuration = Date.now() - this._pressStartTime;
    }

    // Idle detection
    this.idleTime = Date.now() - this._lastActivityTime;
    if (!this.isIdle && this.idleTime > this._idleTimeout) {
      this.isIdle = true;
      this._fireCallbacks('idle', { idleTime: this.idleTime });
    }

    // Update magnetic buttons
    this._updateMagnetics();
  }

  // ─── Magnetic Buttons ───────────────────────────────────────

  /**
   * Register an element as a magnetic button.
   * The element will be pulled toward the cursor when nearby.
   * @param {Element} element - DOM element
   * @param {Object} [options={}]
   * @param {number} [options.radius=100] - Attraction radius in px
   * @param {number} [options.strength=0.3] - Attraction strength (0–1)
   */
  registerMagnetic(element, options = {}) {
    this._magneticElements.push({
      el: element,
      radius: options.radius ?? 100,
      strength: options.strength ?? 0.3,
      currentX: 0,
      currentY: 0
    });
  }

  /**
   * Remove a magnetic registration.
   * @param {Element} element
   */
  unregisterMagnetic(element) {
    this._magneticElements = this._magneticElements.filter(m => m.el !== element);
    element.style.transform = '';
  }

  /**
   * Update magnetic button positions.
   * @private
   */
  _updateMagnetics() {
    for (const mag of this._magneticElements) {
      const rect = mag.el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dist = distance(this.cursor.x, this.cursor.y, centerX, centerY);

      if (dist < mag.radius) {
        const force = (1 - dist / mag.radius) * mag.strength;
        const targetX = (this.cursor.x - centerX) * force;
        const targetY = (this.cursor.y - centerY) * force;

        mag.currentX = lerp(mag.currentX, targetX, 0.15);
        mag.currentY = lerp(mag.currentY, targetY, 0.15);
      } else {
        mag.currentX = lerp(mag.currentX, 0, 0.1);
        mag.currentY = lerp(mag.currentY, 0, 0.1);
      }

      mag.el.style.transform = `translate(${mag.currentX}px, ${mag.currentY}px)`;
    }
  }

  // ─── Callback System ────────────────────────────────────────

  /**
   * Register a callback for an interaction event.
   * @param {'move'|'click'|'doubleClick'|'longPress'|'swipe'|'idle'|'active'|'scroll'|'keydown'} event
   * @param {Function} callback
   */
  on(event, callback) {
    if (this._callbacks[event]) {
      this._callbacks[event].push(callback);
    }
  }

  /**
   * Remove a callback.
   * @param {string} event
   * @param {Function} callback
   */
  off(event, callback) {
    if (this._callbacks[event]) {
      this._callbacks[event] = this._callbacks[event].filter(cb => cb !== callback);
    }
  }

  /**
   * Fire all callbacks for an event.
   * @private
   */
  _fireCallbacks(event, data) {
    if (this._callbacks[event]) {
      for (const cb of this._callbacks[event]) {
        cb(data);
      }
    }
  }

  // ─── Utility Methods ────────────────────────────────────────

  /**
   * Get cursor position relative to an element.
   * @param {Element} element
   * @returns {{x: number, y: number}}
   */
  getCursorRelativeTo(element) {
    const rect = element.getBoundingClientRect();
    return {
      x: this.cursor.x - rect.left,
      y: this.cursor.y - rect.top
    };
  }

  /**
   * Get normalized cursor position for WebGL (-1 to 1).
   * @returns {{x: number, y: number}}
   */
  getGLCursor() {
    return {
      x: (this.cursor.x / this._viewportWidth) * 2 - 1,
      y: -(this.cursor.y / this._viewportHeight) * 2 + 1
    };
  }

  /**
   * Set the idle timeout duration.
   * @param {number} ms
   */
  setIdleTimeout(ms) {
    this._idleTimeout = ms;
  }

  /**
   * Set the long press threshold.
   * @param {number} ms
   */
  setLongPressThreshold(ms) {
    this._longPressThreshold = ms;
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Remove all event listeners and cleanup.
   */
  dispose() {
    for (const { target, event, handler, options } of this._listeners) {
      target.removeEventListener(event, handler, options);
    }
    this._listeners = [];
    this._magneticElements = [];
    clearTimeout(this._longPressTimer);

    // Reset all callbacks
    for (const key of Object.keys(this._callbacks)) {
      this._callbacks[key] = [];
    }

    console.log('[InteractionEngine] Disposed');
  }
}
