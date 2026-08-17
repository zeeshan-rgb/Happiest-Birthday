/**
 * ═══════════════════════════════════════════════════════════════
 * CONTENT ENGINE — Maheen Juveria Edition
 * Loads and provides access to all configurable content
 * from config.json. Single source of truth for messages,
 * colors, timing, and personalization.
 * ═══════════════════════════════════════════════════════════════
 */

export class ContentEngine {
  constructor() {
    /** @type {Object|null} Raw config data */
    this._config = null;
    /** @type {boolean} Whether config has been loaded */
    this._loaded = false;
  }

  /**
   * Load configuration from JSON file.
   * @param {string} [path='config.json'] - Path to the config file
   * @returns {Promise<void>}
   */
  async load(path = 'config.json') {
    try {
      const response = await fetch(path);
      if (!response.ok) {
        throw new Error(`Failed to load config: ${response.status}`);
      }
      this._config = await response.json();
      this._loaded = true;
      console.log('[ContentEngine] Config loaded successfully');
    } catch (error) {
      console.warn('[ContentEngine] Failed to load config, using robust defaults:', error);
      this._config = this._getDefaults();
      this._loaded = true;
    }
  }

  /**
   * Check if the config has been loaded.
   * @returns {boolean}
   */
  get isLoaded() {
    return this._loaded;
  }

  // ─── Meta ──────────────────────────────────────────────────

  /** @returns {string} Recipient's name */
  get recipientName() {
    return this._config?.meta?.recipientName ?? 'Maheen Juveria';
  }

  /** @returns {string} Sender's name */
  get senderName() {
    return this._config?.meta?.senderName ?? 'With all my love';
  }

  /** @returns {string} Experience title */
  get title() {
    return this._config?.meta?.title ?? 'A Birthday Made of Stars for Maheen';
  }

  /** @returns {string} Experience description */
  get description() {
    return this._config?.meta?.description ?? 'An unforgettable birthday experience crafted with love for Maheen Juveria';
  }

  // ─── Colors ────────────────────────────────────────────────

  /**
   * Get a color by name from the palette.
   * @param {string} name - Color name
   * @param {string} [fallback='#E63946'] - Fallback color
   * @returns {string} Hex color string
   */
  getColor(name, fallback = '#E63946') {
    return this._config?.colors?.[name] ?? fallback;
  }

  /** @returns {Object} Full color palette */
  get colors() {
    return this._config?.colors ?? this._getDefaults().colors;
  }

  // ─── Fonts ─────────────────────────────────────────────────

  getFont(type) {
    return this._config?.fonts?.[type] ?? 'sans-serif';
  }

  // ─── Timing ────────────────────────────────────────────────

  getTiming(name, fallback = 1) {
    return this._config?.timing?.[name] ?? fallback;
  }

  // ─── Particles ─────────────────────────────────────────────

  getParticleCount(name, isMobile = false) {
    const particles = this._config?.particles ?? {};
    if (isMobile) {
      const mobileName = `${name}Mobile`;
      return particles[mobileName] ?? Math.floor((particles[name] ?? 1000) * 0.4);
    }
    return particles[name] ?? 1000;
  }

  // ─── Chapters ──────────────────────────────────────────────

  getChapter(key) {
    return this._config?.chapters?.[key] ?? this._getDefaults().chapters[key] ?? {};
  }

  getChapterMessage(chapterKey, messageKey) {
    return this._config?.chapters?.[chapterKey]?.[messageKey] ?? this._getDefaults().chapters[chapterKey]?.[messageKey] ?? '';
  }

  // ─── Teddy ─────────────────────────────────────────────────

  get teddyMessages() {
    return this._config?.teddy?.companionMessages ?? this._getDefaults().teddy.companionMessages;
  }

  get teddyInterval() {
    return this._config?.teddy?.appearInterval ?? 25000;
  }

  get teddyMessageDuration() {
    return this._config?.teddy?.messageDuration ?? 5000;
  }

  get teddyColors() {
    return this._config?.teddy?.colors ?? {};
  }

  // ─── Easter Eggs ───────────────────────────────────────────

  get konamiCode() {
    return this._config?.easterEggs?.konamiCode ?? [38,38,40,40,37,39,37,39,66,65];
  }

  get secretMessages() {
    return this._config?.easterEggs?.secretMessages ?? [];
  }

  get longPressThreshold() {
    return this._config?.easterEggs?.longPressThreshold ?? 3000;
  }

  get idleTimeout() {
    return this._config?.easterEggs?.idleTimeout ?? 10000;
  }

  // ─── Audio ─────────────────────────────────────────────────

  get audioConfig() {
    return this._config?.audio ?? { masterVolume: 0.3, enabled: true };
  }

  // ─── Robust Defaults (Used if config.json fails to load) ───

  _getDefaults() {
    return {
      meta: {
        recipientName: 'Maheen Juveria My MJ',
        senderName: 'With all my love',
        title: 'A Birthday Made of Stars for Maheen',
        description: 'An unforgettable birthday experience'
      },
      colors: {
        roseGold: '#E63946',
        roseGoldLight: '#FF758F',
        ivory: '#4A1525',
        pearlWhite: '#FFF5F7',
        softLavender: '#FFC2D1',
        warmPink: '#FF6B8B',
        champagneGold: '#FF4D6D',
        champagneLight: '#FFD1DC',
        midnightBlue: '#FFF0F3',
        deepNight: '#FFF5F7',
        starWhite: '#E63946',
        moonGlow: '#FFE6EA'
      },
      fonts: {
        heading: "'Cormorant Garamond', serif",
        body: "'Inter', sans-serif",
        calligraphy: "'Great Vibes', cursive"
      },
      timing: {
        starFadeInDuration: 4,
        letterAssembleDuration: 1.5,
        chapterTransitionDuration: 2
      },
      particles: {
        starCount: 2000,
        starCountMobile: 800
      },
      chapters: {
        chapter1: {
          title: "The Beginning",
          message: "To Maheen, the girl who brings magic into my heart...",
          continuePrompt: "Touch the hearts to begin"
        },
        chapter2: {
          title: "Written in Stars",
          messages: [
            "In a universe of endless possibilities",
            "the stars aligned to create someone as special as Maheen",
            "whose smile could outshine a thousand suns",
            "whose heart holds infinite warmth and sweet grace",
            "today, the entire cosmos celebrates you, Juveria!"
          ]
        },
        chapter3: {
          title: "A Garden of Dreams",
          message: "Every flower in this garden bloomed the moment Maheen arrived in the world"
        },
        chapter4: {
          title: "Wishes Taking Flight",
          wishes: [
            "May Maheen's dreams always find wings to soar",
            "May Juveria's laughter echo through every tomorrow",
            "May love wrap around Maheen like warm sunlight"
          ]
        },
        chapter5: {
          title: "Garden of Love Notes",
          pages: [
            {
              title: "For Dearest Maheen",
              text: "Your presence brings a quiet peace and radiance that fills every room with pure warmth.",
              quote: "✨ You are a rare kind of magic, Maheen."
            },
            {
              title: "Sweet Juveria",
              text: "The world becomes brighter and softer whenever your smile lights up the room.",
              quote: "💖 Keep shining your beautiful light, Juveria."
            },
            {
              title: "A Heart of Pure Gold",
              text: "Your kindness, empathy, and gentle spirit touch the lives of everyone around you.",
              quote: "🌹 Maheen, your heart is your greatest gift."
            },
            {
              title: "Endless Radiance",
              text: "Like a blooming flower in spring, your joy and grace bring happiness wherever you go.",
              quote: "🌸 Juveria, you are truly one of a kind."
            },
            {
              title: "A Birthday Blessing",
              text: "May every single day of this new year be filled with laughter, love, and sweet surprises.",
              quote: "🎂 Happy Birthday, Juveria! ♡"
            }
          ]
        },
        chapter6: {
          title: "18 Hearts of Compliments",
          instruction: "Click each of the 18 hearts to reveal a special compliment for Maheen & Juveria",
          compliments: [
            "1. Maheen, your smile is brighter than any morning sun ☀️",
            "2. Juveria, your gentle heart brings peace to everyone ❤️",
            "3. Maheen, your eyes hold a universe of kindness and beauty ✨",
            "4. Juveria, your laughter is the sweetest melody in the world 🎶",
            "5. Maheen, you possess a grace and elegance that is truly rare 🌹",
            "6. Juveria, your spirit is full of warmth, strength, and light 🌸",
            "7. Maheen, you make ordinary moments feel extraordinary 💖",
            "8. Juveria, your empathy and caring nature are unmatched 🕊️",
            "9. Maheen, you bring happiness wherever your steps take you 🌷",
            "10. Juveria, your wisdom and gentle words inspire everyone 💌",
            "11. Maheen, you are braver, stronger, and smarter than you know 🌟",
            "12. Juveria, your heart is made of pure sweetness and gold 💝",
            "13. Maheen, you light up the darkest days with your presence 🕯️",
            "14. Juveria, you are a true blessing in the lives of those you touch 👑",
            "15. Maheen, your creativity and vision make the world prettier 🎨",
            "16. Juveria, your positivity is like a warm ray of sunshine 🌈",
            "17. Maheen, your genuine soul is loved beyond words 💕",
            "18. Juveria & Maheen, you are simply unforgettable in every way 🎂"
          ]
        },
        chapter7: {
          title: "The Blooming Tree of Maheen",
          reasons: [
            "Maheen's kindness that knows no bounds",
            "Juveria's smile that lights up every room",
            "Maheen's strength in the face of any challenge",
            "How Juveria makes ordinary moments feel special",
            "Maheen's beautiful, compassionate heart",
            "The gentle warmth in Juveria's laughter",
            "Maheen's unwavering courage and grace",
            "The way Juveria loves with her whole soul",
            "Maheen's sweet and infectious joy",
            "How Juveria always sees the good in others"
          ]
        },
        chapter8: {
          title: "A Field of Feelings for Maheen",
          message: "If every sweet feeling I have for you became a flower, this field would stretch beyond the horizon for Maheen Juveria"
        },
        chapter9: {
          title: "A Celebration of Maheen",
          message: "Tonight, the sky lights up with fireworks for the most beautiful soul—Maheen Juveria!"
        },
        chapter10: {
          title: "Forever Yours, Maheen",
          letterContent: [
            "Dearest Juveria,",
            "",
            "If I could gather every star in the night sky, they still wouldn't be enough to spell out how truly special you are.",
            "",
            "Maheen, you are not just a person—you are a sweet feeling. The kind that fills every heart with warmth and pure joy.",
            "",
            "Juveria, on this day, the day the universe decided to gift the world with your presence, I want you to know:",
            "",
            "You are loved. Deeply. Completely. Unconditionally.",
            "",
            "Happy Birthday, Maheen Juveria! May this year bring you every dream your beautiful heart can hold.",
            "",
            "With all the love in every heart,",
            "Forever Yours ♡"
          ],
          finalMessage: "Happy Birthday Maheen Juveria! 🎂"
        }
      },
      teddy: {
        companionMessages: [
          "Something magical is waiting for Maheen ❤️",
          "Follow me, Juveria, I have a surprise 🧸",
          "Another heart appeared because Maheen smiled ✨"
        ]
      },
      easterEggs: { konamiCode: [38,38,40,40,37,39,37,39,66,65] },
      audio: { masterVolume: 0.3, enabled: true }
    };
  }

  applyCSSColors() {
    const root = document.documentElement;
    const colors = this.colors;

    for (const [name, value] of Object.entries(colors)) {
      const cssName = name.replace(/([A-Z])/g, '-$1').toLowerCase();
      root.style.setProperty(`--color-${cssName}`, value);
    }
  }
}
