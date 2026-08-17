/**
 * ═══════════════════════════════════════════════════════════════
 * EASTER EGGS
 * Hidden interactive secrets scattered throughout the experience.
 * Konami code, secret clicks, long-press reveals, shake detection,
 * and hidden word discovery.
 * ═══════════════════════════════════════════════════════════════
 */

import { $ } from '../utils/dom.js';
import { randomPick, randomRange } from '../utils/math.js';

/**
 * Easter egg definitions.
 * @typedef {Object} EasterEgg
 * @property {string} id — Unique identifier
 * @property {string} type — Trigger type: 'konami', 'click', 'longpress', 'shake', 'word', 'scroll', 'time'
 * @property {string} message — Reveal message
 * @property {boolean} found — Whether it has been discovered
 */


export class EasterEggs {
  /**
   * @param {Object} [deps={}] — Dependencies
   * @param {Object} [deps.audio] — AudioEngine
   * @param {Object} [deps.animation] — AnimationEngine
   * @param {Function} [deps.onFound] — Callback when an egg is found
   */
  constructor(deps = {}) {
    this.audio = deps.audio ?? null;
    this.animation = deps.animation ?? null;
    this.onFound = deps.onFound ?? null;

    /** @type {EasterEgg[]} All easter eggs */
    this.eggs = [];

    /** @type {Set<string>} Found egg IDs */
    this.foundIds = new Set();

    /** @type {number[]} Key buffer for Konami code */
    this._keyBuffer = [];

    /** @type {number} Shake threshold */
    this._shakeThreshold = 15;

    /** @type {number|null} Long press timer */
    this._longPressTimer = null;

    /** @type {boolean} Whether initialized */
    this._initialized = false;

    // Konami Code: ↑ ↑ ↓ ↓ ← → ← → B A
    this._konamiSequence = [
      'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
      'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
      'b', 'a'
    ];

    // Define all easter eggs
    this._defineEggs();
  }

  // ─── Egg Definitions ────────────────────────────────────────

  /** @private Define all easter eggs in the experience. */
  _defineEggs() {
    this.eggs = [
      {
        id: 'konami',
        type: 'konami',
        message: '🎮 Secret unlocked! You know the code! Here\'s a bonus: You are literally the best person in the universe. Not figuratively. Literally. 💖',
        found: false
      },
      {
        id: 'moon-click',
        type: 'click',
        target: '#ch10-moon',
        message: '🌙 You clicked the moon! Fun fact: the moon shines brighter when you smile.',
        found: false
      },
      {
        id: 'wax-seal',
        type: 'click',
        target: '.wax-seal',
        message: '💌 This seal was stamped with love! Every letter I write has a piece of my heart.',
        found: false
      },
      {
        id: 'loading-title',
        type: 'click',
        target: '.loading-title',
        message: '✨ You found a secret before the experience even started! Eager, aren\'t you?',
        found: false
      },
      {
        id: 'triple-teddy',
        type: 'multi-click',
        target: '#teddy-main',
        clicksRequired: 5,
        clickWindow: 2000,
        message: '🧸 Stop! That tickles too much! Okay okay, here\'s a secret: I was made just for you!',
        found: false,
        _clicks: 0,
        _lastClick: 0
      },
      {
        id: 'long-press-star',
        type: 'longpress',
        target: '.chapter-dot[data-chapter="10"]',
        duration: 3000,
        message: '⭐ You held on! Just like I hold onto every moment with you...',
        found: false
      },
      {
        id: 'scroll-top-speed',
        type: 'scroll-speed',
        threshold: 5000, // pixels per second
        message: '🚀 Whoa, slow down! The best things in life are worth savoring...',
        found: false
      },
      {
        id: 'midnight-visit',
        type: 'time',
        hour: 0, // Midnight
        message: '🌙 A midnight visit! They say wishes made at midnight always come true...',
        found: false
      },
      {
        id: 'birthday-time',
        type: 'time',
        hour: 12, // Noon
        message: '☀️ High noon on a special day! The sun is shining just for you!',
        found: false
      },
      {
        id: 'heart-draw',
        type: 'gesture',
        message: '💖 Did you just draw a heart? I felt that!',
        found: false
      }
    ];
  }

  // ─── Initialization ─────────────────────────────────────────

  /**
   * Initialize easter egg listeners.
   */
  init() {
    if (this._initialized) return;
    this._initialized = true;

    // Keyboard listener (Konami code)
    this._onKeyDown = this._onKeyDown.bind(this);
    window.addEventListener('keydown', this._onKeyDown);

    // Click listeners for specific elements
    this._setupClickEggs();

    // Multi-click eggs
    this._setupMultiClickEggs();

    // Long-press eggs
    this._setupLongPressEggs();

    // Scroll speed detection
    this._setupScrollSpeedEgg();

    // Time-based eggs
    this._checkTimeEggs();

    // Load saved progress
    this._loadProgress();

    console.log(`[EasterEggs] Initialized with ${this.eggs.length} eggs (${this.foundIds.size} found)`);
  }

  // ─── Keyboard (Konami Code) ─────────────────────────────────

  /** @private Handle keydown for Konami code. */
  _onKeyDown(e) {
    this._keyBuffer.push(e.key);

    // Keep buffer trimmed
    if (this._keyBuffer.length > this._konamiSequence.length) {
      this._keyBuffer.shift();
    }

    // Check if buffer matches Konami code
    if (this._keyBuffer.length === this._konamiSequence.length) {
      const match = this._keyBuffer.every(
        (key, i) => key.toLowerCase() === this._konamiSequence[i].toLowerCase()
      );

      if (match) {
        this._triggerEgg('konami');
        this._keyBuffer = [];
      }
    }
  }

  // ─── Click Eggs ─────────────────────────────────────────────

  /** @private Setup click-triggered eggs. */
  _setupClickEggs() {
    const clickEggs = this.eggs.filter(e => e.type === 'click');

    clickEggs.forEach(egg => {
      // We use event delegation — check periodically for new elements
      document.addEventListener('click', (e) => {
        if (egg.found) return;
        const target = e.target.closest(egg.target);
        if (target) {
          this._triggerEgg(egg.id);
        }
      });
    });
  }

  // ─── Multi-Click Eggs ───────────────────────────────────────

  /** @private Setup multi-click eggs. */
  _setupMultiClickEggs() {
    const multiClickEggs = this.eggs.filter(e => e.type === 'multi-click');

    multiClickEggs.forEach(egg => {
      document.addEventListener('click', (e) => {
        if (egg.found) return;
        const target = e.target.closest(egg.target);
        if (!target) return;

        const now = Date.now();
        if (now - egg._lastClick > egg.clickWindow) {
          egg._clicks = 0;
        }
        egg._clicks++;
        egg._lastClick = now;

        if (egg._clicks >= egg.clicksRequired) {
          this._triggerEgg(egg.id);
          egg._clicks = 0;
        }
      });
    });
  }

  // ─── Long Press Eggs ────────────────────────────────────────

  /** @private Setup long-press eggs. */
  _setupLongPressEggs() {
    const longPressEggs = this.eggs.filter(e => e.type === 'longpress');

    longPressEggs.forEach(egg => {
      const startLongPress = (e) => {
        if (egg.found) return;
        const target = e.target.closest(egg.target);
        if (!target) return;

        this._longPressTimer = setTimeout(() => {
          this._triggerEgg(egg.id);
        }, egg.duration);
      };

      const cancelLongPress = () => {
        if (this._longPressTimer) {
          clearTimeout(this._longPressTimer);
          this._longPressTimer = null;
        }
      };

      document.addEventListener('mousedown', startLongPress);
      document.addEventListener('touchstart', startLongPress, { passive: true });
      document.addEventListener('mouseup', cancelLongPress);
      document.addEventListener('touchend', cancelLongPress);
    });
  }

  // ─── Scroll Speed Egg ──────────────────────────────────────

  /** @private Setup scroll speed detection. */
  _setupScrollSpeedEgg() {
    const egg = this.eggs.find(e => e.type === 'scroll-speed');
    if (!egg) return;

    let lastScrollY = window.scrollY;
    let lastTime = performance.now();

    window.addEventListener('scroll', () => {
      if (egg.found) return;

      const now = performance.now();
      const deltaTime = (now - lastTime) / 1000; // seconds
      if (deltaTime < 0.05) return; // Debounce

      const deltaScroll = Math.abs(window.scrollY - lastScrollY);
      const speed = deltaScroll / deltaTime;

      if (speed > egg.threshold) {
        this._triggerEgg(egg.id);
      }

      lastScrollY = window.scrollY;
      lastTime = now;
    }, { passive: true });
  }

  // ─── Time Eggs ──────────────────────────────────────────────

  /** @private Check time-based eggs. */
  _checkTimeEggs() {
    const currentHour = new Date().getHours();
    const timeEggs = this.eggs.filter(e => e.type === 'time' && !e.found);

    timeEggs.forEach(egg => {
      if (currentHour === egg.hour) {
        // Delay to not overwhelm on load
        setTimeout(() => this._triggerEgg(egg.id), 10000);
      }
    });
  }

  // ─── Trigger ────────────────────────────────────────────────

  /**
   * Trigger an easter egg discovery.
   * @param {string} eggId
   */
  _triggerEgg(eggId) {
    const egg = this.eggs.find(e => e.id === eggId);
    if (!egg || egg.found) return;

    egg.found = true;
    this.foundIds.add(eggId);

    console.log(`🥚 Easter Egg found: "${eggId}"`);

    // Play discovery sound
    this.audio?.playMagic?.();

    // Flash overlay
    this._showFlash();

    // Show message
    this._showEggMessage(egg.message);

    // Save progress
    this._saveProgress();

    // Callback
    if (this.onFound) {
      this.onFound(egg, this.foundIds.size, this.eggs.length);
    }
  }

  /** @private Show the discovery flash overlay. */
  _showFlash() {
    const flash = document.createElement('div');
    flash.className = 'easter-egg-flash active';
    document.body.appendChild(flash);

    setTimeout(() => {
      flash.classList.remove('active');
      setTimeout(() => flash.remove(), 300);
    }, 500);
  }

  /** @private Show the egg discovery message as a toast. */
  _showEggMessage(message) {
    const toast = $('#toast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('visible');
    toast.style.maxWidth = '500px';
    toast.style.whiteSpace = 'normal';
    toast.style.textAlign = 'center';
    toast.style.lineHeight = '1.5';

    setTimeout(() => {
      toast.classList.remove('visible');
      // Reset inline styles
      setTimeout(() => {
        toast.style.maxWidth = '';
        toast.style.whiteSpace = '';
        toast.style.textAlign = '';
        toast.style.lineHeight = '';
      }, 500);
    }, 6000);
  }

  // ─── Persistence ────────────────────────────────────────────

  /** @private Save found eggs to localStorage. */
  _saveProgress() {
    try {
      localStorage.setItem('birthday-eggs', JSON.stringify([...this.foundIds]));
    } catch (e) {
      // localStorage not available
    }
  }

  /** @private Load found eggs from localStorage. */
  _loadProgress() {
    try {
      const saved = localStorage.getItem('birthday-eggs');
      if (saved) {
        const ids = JSON.parse(saved);
        ids.forEach(id => {
          this.foundIds.add(id);
          const egg = this.eggs.find(e => e.id === id);
          if (egg) egg.found = true;
        });
      }
    } catch (e) {
      // localStorage not available
    }
  }

  // ─── Status ─────────────────────────────────────────────────

  /**
   * Get the number of found eggs.
   * @returns {number}
   */
  getFoundCount() {
    return this.foundIds.size;
  }

  /**
   * Get the total number of eggs.
   * @returns {number}
   */
  getTotalCount() {
    return this.eggs.length;
  }

  /**
   * Get a status string.
   * @returns {string}
   */
  getStatusText() {
    return `${this.foundIds.size}/${this.eggs.length} secrets found`;
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Dispose event listeners.
   */
  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    if (this._longPressTimer) clearTimeout(this._longPressTimer);
    console.log('[EasterEggs] Disposed');
  }
}
