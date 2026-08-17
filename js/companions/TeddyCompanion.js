/**
 * ═══════════════════════════════════════════════════════════════
 * TEDDY COMPANION
 * Extended AI-driven teddy bear system. The teddy reacts to
 * user behavior, chapter context, idle time, and scroll position.
 * It provides contextual encouragement, hints, and emotional
 * reactions throughout the experience.
 * ═══════════════════════════════════════════════════════════════
 */

import { $, $$ } from '../utils/dom.js';
import { randomPick, randomRange } from '../utils/math.js';

/**
 * Teddy emotional states.
 * @readonly
 */
export const TeddyMood = {
  HAPPY: 'happy',
  EXCITED: 'excited',
  DREAMY: 'dreamy',
  SHY: 'shy',
  CELEBRATORY: 'celebratory',
  SLEEPY: 'sleepy',
  CURIOUS: 'curious'
};

/**
 * Teddy action types.
 * @readonly
 */
export const TeddyAction = {
  WAVE: 'wave',
  JUMP: 'jump',
  DANCE: 'dance',
  NOD: 'nod',
  PEEK: 'peek',
  HUG: 'hug',
  SPARKLE: 'sparkle'
};


export class TeddyCompanion {
  /**
   * @param {Object} config — Teddy configuration from ContentEngine
   * @param {Object} [deps={}] — Dependencies
   * @param {Object} [deps.audio] — AudioEngine reference
   * @param {Object} [deps.animation] — AnimationEngine reference
   */
  constructor(config, deps = {}) {
    this.config = config;
    this.audio = deps.audio ?? null;
    this.animation = deps.animation ?? null;

    /** @type {TeddyMood} Current emotional state */
    this.mood = TeddyMood.HAPPY;

    /** @type {number} Current chapter */
    this.currentChapter = 0;

    /** @type {number} Interaction counter (total clicks on teddy) */
    this.interactionCount = 0;

    /** @type {number} Time since last user interaction (seconds) */
    this.idleTime = 0;

    /** @type {boolean} Whether the companion is visible */
    this._visible = false;

    /** @type {number|null} Auto-hide timer */
    this._hideTimer = null;

    /** @type {number|null} Periodic check interval */
    this._tickInterval = null;

    /** @type {number} Message index for cycling through messages */
    this._msgIndex = 0;

    /** @type {boolean} Whether the teddy is currently performing an action */
    this._busy = false;

    /** @type {Map<string, number>} Cooldowns for hint categories */
    this._cooldowns = new Map();

    // DOM references
    this._companionEl = null;
    this._speechEl = null;
    this._teddyEl = null;

    // Chapter-specific messages
    this._chapterMessages = {
      1: [
        "Look at all these stars! ✨",
        "Try moving your cursor around!",
        "The universe is waiting for you..."
      ],
      2: [
        "These words are just for you...",
        "Keep scrolling, there's more! 💫",
        "Every word is a little star."
      ],
      3: [
        "A garden blooming just for you! 🌸",
        "Can you feel the magic?",
        "Nature's birthday gift..."
      ],
      4: [
        "Make a wish on each lantern! 🏮",
        "Watch them float up into the sky...",
        "Every wish is carried by the wind."
      ],
      5: [
        "Our story, one page at a time 📖",
        "Flip through the memories...",
        "Each page holds a treasure."
      ],
      6: [
        "Click to place your stars! ⭐",
        "You're writing in the sky!",
        "Connect the dots of destiny..."
      ],
      7: [
        "Click the leaves to see! 🌿",
        "Every leaf has a reason...",
        "This tree grew from love."
      ],
      8: [
        "Petals falling like feelings... 🌺",
        "So pretty, just like you!",
        "A field of dreams in bloom."
      ],
      9: [
        "Fireworks for the birthday star! 🎆",
        "The sky is celebrating YOU!",
        "What a spectacular show!"
      ],
      10: [
        "This is my favorite part... 💌",
        "Read it slowly, it's special.",
        "Happy Birthday, beautiful soul! 🎂"
      ]
    };

    // Idle prompts (shown when user hasn't interacted for a while)
    this._idlePrompts = [
      "Psst! Are you still there? 👀",
      "Don't forget to scroll down! ⬇️",
      "There's more magic waiting...",
      "I'm getting a little lonely... 🧸",
      "The story continues below!",
      "Try clicking on things!"
    ];

    // Reaction messages (shown on teddy click)
    this._clickReactions = [
      "Hehe, that tickles! 😊",
      "You found me!",
      "I love birthday hugs! 🤗",
      "*happy bear noises* 🧸",
      "You're the best!",
      "I'm your birthday companion!",
      "Keep going, the best is yet to come!",
      "✨ *sparkle sparkle* ✨",
      "One more hug? 🥺",
      "You make every day special!"
    ];
  }

  // ─── Initialization ─────────────────────────────────────────

  /**
   * Initialize the teddy companion.
   * Must be called after DOM is ready.
   */
  init() {
    this._companionEl = $('#teddy-companion');
    this._speechEl = $('#teddy-speech');
    this._teddyEl = $('#teddy-main');

    if (!this._companionEl || !this._teddyEl) {
      console.warn('[TeddyCompanion] DOM elements not found');
      return;
    }

    // Setup click handler
    this._teddyEl.addEventListener('click', () => this._onTeddyClick());
    this._teddyEl.addEventListener('mouseenter', () => this._onTeddyHover());
    this._teddyEl.addEventListener('mouseleave', () => this._onTeddyLeave());

    // Start the behavioral tick (every 2 seconds)
    this._tickInterval = setInterval(() => this._tick(), 2000);

    console.log('[TeddyCompanion] Initialized');
  }

  // ─── Public API ─────────────────────────────────────────────

  /**
   * Notify the teddy that the chapter has changed.
   * @param {number} chapter
   */
  onChapterChange(chapter) {
    const prevChapter = this.currentChapter;
    this.currentChapter = chapter;

    // Determine mood based on chapter
    this._updateMoodForChapter(chapter);

    // Show chapter-specific greeting after a delay
    if (chapter !== prevChapter && chapter > 1) {
      setTimeout(() => {
        this.show();
        this._sayChapterMessage(chapter);
        this._performAction(this._getActionForMood());
      }, 2000);
    }
  }

  /**
   * Notify the teddy that the user interacted (moved, clicked, scrolled).
   */
  onUserActivity() {
    this.idleTime = 0;
  }

  /**
   * Show the companion.
   * @param {number} [autohideMs] — Auto-hide after this many ms
   */
  show(autohideMs) {
    if (!this._companionEl) return;
    this._visible = true;
    this._companionEl.classList.add('visible');

    // Clear any existing hide timer
    if (this._hideTimer) {
      clearTimeout(this._hideTimer);
      this._hideTimer = null;
    }

    // Auto-hide
    if (autohideMs) {
      this._hideTimer = setTimeout(() => this.hide(), autohideMs);
    }
  }

  /**
   * Hide the companion.
   */
  hide() {
    if (!this._companionEl) return;
    this._visible = false;
    this._companionEl.classList.remove('visible');
    this._hideSpeech();
  }

  /**
   * Show a speech bubble message.
   * @param {string} message
   * @param {number} [duration=4000]
   */
  say(message, duration) {
    if (!this._speechEl) return;
    const dur = duration ?? this.config?.messageDuration ?? 4000;

    this._speechEl.textContent = message;
    this._speechEl.classList.add('visible');

    setTimeout(() => this._hideSpeech(), dur);
  }

  /**
   * Perform a teddy action (animation).
   * @param {TeddyAction} action
   */
  doAction(action) {
    this._performAction(action);
  }

  /**
   * Force a specific mood.
   * @param {TeddyMood} mood
   */
  setMood(mood) {
    this.mood = mood;
  }

  // ─── Behavioral Tick ────────────────────────────────────────

  /** @private Periodic behavior check. */
  _tick() {
    this.idleTime += 2;

    // Idle detection — show a prompt if idle for too long
    const idleThreshold = this.config?.idleShowThreshold ?? 30; // seconds
    if (this.idleTime >= idleThreshold && !this._visible) {
      this._showIdlePrompt();
      this.idleTime = 0; // Reset to avoid spamming
    }

    // Random peek behavior (small chance every tick)
    if (!this._visible && Math.random() < 0.02 && this.currentChapter > 0) {
      this._peekIn();
    }

    // Decay cooldowns
    for (const [key, time] of this._cooldowns) {
      this._cooldowns.set(key, time - 2);
      if (time <= 0) this._cooldowns.delete(key);
    }
  }

  // ─── Interaction Handlers ───────────────────────────────────

  /** @private Handle teddy click. */
  _onTeddyClick() {
    this.interactionCount++;
    this.idleTime = 0;

    // Play sound
    this.audio?.playSparkle?.();

    // Perform reaction animation
    const actions = [TeddyAction.JUMP, TeddyAction.DANCE, TeddyAction.WAVE];
    this._performAction(randomPick(actions));

    // Show reaction message
    const reaction = randomPick(this._clickReactions);
    this.say(reaction);

    // Easter egg: after 10 clicks, special message
    if (this.interactionCount === 10) {
      setTimeout(() => {
        this.say("You really like me! Here's a secret: you're amazing! 💖", 5000);
        this._performAction(TeddyAction.DANCE);
      }, 2000);
    }

    // Sparkle burst
    this._createSparkles();
  }

  /** @private Handle mouse enter on teddy. */
  _onTeddyHover() {
    if (!this._teddyEl) return;
    // Gentle scale up via CSS transition
    this._teddyEl.style.transform = 'scale(1.1)';
  }

  /** @private Handle mouse leave on teddy. */
  _onTeddyLeave() {
    if (!this._teddyEl) return;
    this._teddyEl.style.transform = 'scale(1)';
  }

  // ─── Mood System ────────────────────────────────────────────

  /** @private Update mood based on chapter context. */
  _updateMoodForChapter(chapter) {
    const moodMap = {
      1: TeddyMood.CURIOUS,
      2: TeddyMood.DREAMY,
      3: TeddyMood.HAPPY,
      4: TeddyMood.DREAMY,
      5: TeddyMood.SHY,
      6: TeddyMood.CURIOUS,
      7: TeddyMood.HAPPY,
      8: TeddyMood.DREAMY,
      9: TeddyMood.EXCITED,
      10: TeddyMood.CELEBRATORY
    };

    this.mood = moodMap[chapter] ?? TeddyMood.HAPPY;
  }

  /** @private Get an appropriate action for the current mood. */
  _getActionForMood() {
    const moodActions = {
      [TeddyMood.HAPPY]: [TeddyAction.WAVE, TeddyAction.NOD],
      [TeddyMood.EXCITED]: [TeddyAction.JUMP, TeddyAction.DANCE],
      [TeddyMood.DREAMY]: [TeddyAction.NOD, TeddyAction.PEEK],
      [TeddyMood.SHY]: [TeddyAction.PEEK, TeddyAction.NOD],
      [TeddyMood.CELEBRATORY]: [TeddyAction.DANCE, TeddyAction.JUMP, TeddyAction.SPARKLE],
      [TeddyMood.SLEEPY]: [TeddyAction.NOD],
      [TeddyMood.CURIOUS]: [TeddyAction.PEEK, TeddyAction.WAVE]
    };

    const actions = moodActions[this.mood] ?? [TeddyAction.WAVE];
    return randomPick(actions);
  }

  // ─── Speech ─────────────────────────────────────────────────

  /** @private Say a chapter-specific message. */
  _sayChapterMessage(chapter) {
    const messages = this._chapterMessages[chapter];
    if (!messages || messages.length === 0) return;

    const msg = randomPick(messages);
    this.say(msg);
  }

  /** @private Show an idle prompt. */
  _showIdlePrompt() {
    if (this._hasCooldown('idle')) return;
    this._setCooldown('idle', 60); // Don't show again for 60s

    this.show(8000);
    const prompt = randomPick(this._idlePrompts);
    setTimeout(() => this.say(prompt, 5000), 500);
    this._performAction(TeddyAction.WAVE);
  }

  /** @private Brief peek-in behavior. */
  _peekIn() {
    if (this._hasCooldown('peek')) return;
    this._setCooldown('peek', 45);

    this.show(5000);
    this._performAction(TeddyAction.PEEK);
  }

  /** @private Hide the speech bubble. */
  _hideSpeech() {
    if (this._speechEl) {
      this._speechEl.classList.remove('visible');
    }
  }

  // ─── Animation Actions ─────────────────────────────────────

  /** @private Perform a teddy action animation. */
  _performAction(action) {
    if (!this._teddyEl || this._busy) return;
    this._busy = true;

    const el = this._teddyEl;

    // Remove any existing action classes
    el.classList.remove('teddy-wave', 'teddy-jump', 'teddy-dance');

    switch (action) {
      case TeddyAction.WAVE:
        el.classList.add('teddy-wave');
        setTimeout(() => { el.classList.remove('teddy-wave'); this._busy = false; }, 1500);
        break;

      case TeddyAction.JUMP:
        el.classList.add('teddy-jump');
        setTimeout(() => { el.classList.remove('teddy-jump'); this._busy = false; }, 600);
        break;

      case TeddyAction.DANCE:
        el.classList.add('teddy-dance');
        setTimeout(() => { el.classList.remove('teddy-dance'); this._busy = false; }, 1000);
        break;

      case TeddyAction.NOD:
        if (typeof gsap !== 'undefined') {
          gsap.to(el, {
            y: -5,
            duration: 0.2,
            yoyo: true,
            repeat: 2,
            ease: 'power2.inOut',
            onComplete: () => { this._busy = false; }
          });
        } else {
          this._busy = false;
        }
        break;

      case TeddyAction.PEEK:
        if (typeof gsap !== 'undefined') {
          const companion = this._companionEl;
          gsap.fromTo(companion,
            { x: 60 },
            {
              x: 0,
              duration: 0.5,
              ease: 'back.out(2)',
              onComplete: () => { this._busy = false; }
            }
          );
        } else {
          this._busy = false;
        }
        break;

      case TeddyAction.SPARKLE:
        this._createSparkles();
        this._busy = false;
        break;

      default:
        this._busy = false;
    }
  }

  /** @private Create sparkle particles around the teddy. */
  _createSparkles() {
    if (!this._teddyEl) return;

    const rect = this._teddyEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // Create temporary sparkle elements
    for (let i = 0; i < 8; i++) {
      const sparkle = document.createElement('div');
      sparkle.className = 'sparkle';
      const angle = (i / 8) * Math.PI * 2;
      const distance = randomRange(20, 50);
      sparkle.style.cssText = `
        position: fixed;
        left: ${centerX}px;
        top: ${centerY}px;
        width: 4px;
        height: 4px;
        background: var(--color-champagne-gold);
        border-radius: 50%;
        pointer-events: none;
        z-index: 100;
        --sparkle-x: ${Math.cos(angle) * distance}px;
        --sparkle-y: ${Math.sin(angle) * distance}px;
        animation: sparkleBurst 0.8s ease-out forwards;
      `;
      document.body.appendChild(sparkle);
      setTimeout(() => sparkle.remove(), 800);
    }
  }

  // ─── Cooldown Management ────────────────────────────────────

  /**
   * @private Check if a cooldown is active.
   * @param {string} key
   * @returns {boolean}
   */
  _hasCooldown(key) {
    return this._cooldowns.has(key) && this._cooldowns.get(key) > 0;
  }

  /**
   * @private Set a cooldown.
   * @param {string} key
   * @param {number} seconds
   */
  _setCooldown(key, seconds) {
    this._cooldowns.set(key, seconds);
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Dispose the teddy companion.
   */
  dispose() {
    if (this._tickInterval) {
      clearInterval(this._tickInterval);
    }
    if (this._hideTimer) {
      clearTimeout(this._hideTimer);
    }
    console.log('[TeddyCompanion] Disposed');
  }
}
