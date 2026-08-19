/**
 * ═══════════════════════════════════════════════════════════════
 * BUNDLE.JS — Standalone Application Bundle
 * Maheen Juveria Birthday Experience
 * Works natively on file:// and http:// protocols without CORS errors.
 * ═══════════════════════════════════════════════════════════════
 */

(function() {
  'use strict';

  // ─── Webfont-Ready Flag ────────────────────────────────────────
  // Marks <html class="fonts-ready"> once the Great Vibes/Cormorant
  // Garamond webfonts are actually loaded, so CSS (see .loading-title in
  // components.css) can hold the loading-screen title hidden until then
  // instead of briefly flashing the browser's generic cursive fallback.
  // A 1.2s safety timeout guarantees the title still appears even if
  // the Font Loading API is unsupported or document.fonts.ready never
  // settles, so this can only ever delay the title, never hide it.
  (function markFontsReady() {
    var reveal = function() { document.documentElement.classList.add('fonts-ready'); };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(reveal).catch(reveal);
    } else {
      reveal();
    }
    setTimeout(reveal, 1200);
  })();

  // ─── Math Utilities ──────────────────────────────────────────
  function lerp(start, end, amt) { return (1 - amt) * start + amt * end; }
  function clamp(val, min, max) { return Math.min(Math.max(val, min), max); }
  function randomRange(min, max) { return min + Math.random() * (max - min); }
  function randomInt(min, max) { return Math.floor(randomRange(min, max + 1)); }
  function randomPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function degreesToRadians(deg) { return (deg * Math.PI) / 180; }

  // Spreads `count` points across a 0-100% x 0-100% area using a coarse
  // grid with per-cell random jitter, then shuffles the order. Pure
  // Math.random() over a large area routinely leaves noticeable empty
  // patches purely by chance (that's what "gap in the field" bugs were);
  // a jittered grid guarantees roughly even coverage everywhere while
  // still reading as organic/scattered rather than a rigid grid.
  function jitteredGrid(count) {
    const cols = Math.max(1, Math.round(Math.sqrt(count)));
    const rows = Math.max(1, Math.ceil(count / cols));
    const cellW = 100 / cols;
    const cellH = 100 / rows;
    const points = [];
    outer:
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (points.length >= count) break outer;
        const jitterX = (Math.random() - 0.5) * cellW * 0.85;
        const jitterY = (Math.random() - 0.5) * cellH * 0.85;
        points.push({
          x: clamp(c * cellW + cellW / 2 + jitterX, 1, 99),
          y: clamp(r * cellH + cellH / 2 + jitterY, 1, 99)
        });
      }
    }
    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [points[i], points[j]] = [points[j], points[i]];
    }
    return points;
  }

  // Generates N points evenly spaced — by actual arc length, not just by
  // angle — around a mathematical heart curve, normalized (aspect-ratio
  // preserved) into 0-100% coordinates ready for left/top percentages.
  // Equal steps in the curve parameter bunch up near the top cleft (the
  // curvature is much sharper there), which is what made the old
  // hand-placed layout look lopsided; walking equal *distance* instead
  // keeps every heart evenly spaced all the way around.
  function heartCurvePositions(n, paddingPct = 13) {
    function heartXY(t) {
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      return { x, y };
    }

    const SAMPLES = 2000;
    const curve = [];
    for (let i = 0; i <= SAMPLES; i++) curve.push(heartXY((i / SAMPLES) * Math.PI * 2));

    const cumLen = [0];
    for (let i = 1; i < curve.length; i++) {
      cumLen.push(cumLen[i - 1] + Math.hypot(curve[i].x - curve[i - 1].x, curve[i].y - curve[i - 1].y));
    }
    const total = cumLen[cumLen.length - 1];

    const raw = [];
    let idx = 0;
    for (let k = 0; k < n; k++) {
      const targetLen = (k / n) * total;
      while (idx < cumLen.length - 1 && cumLen[idx] < targetLen) idx++;
      raw.push(curve[idx]);
    }

    const xs = raw.map(p => p.x), ys = raw.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const range = Math.max(maxX - minX, maxY - minY) || 1;
    const usable = 100 - paddingPct * 2;
    const scale = usable / range;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    return raw.map(p => [50 + (p.x - cx) * scale, 50 + (p.y - cy) * scale]);
  }

  // ─── DOM Utilities ───────────────────────────────────────────
  function $(selector, context = document) { return context.querySelector(selector); }
  function $$(selector, context = document) { return Array.from(context.querySelectorAll(selector)); }
  function prefersReducedMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function isTouchDevice() { return 'ontouchstart' in window || navigator.maxTouchPoints > 0; }

  // ─── Performance Utilities ───────────────────────────────────
  class FPSMonitor {
    constructor(options = {}) {
      this.targetFPS = options.targetFPS || 60;
      this.lowFPSThreshold = options.lowFPSThreshold || 25;
      this.onLowFPS = options.onLowFPS || null;
      this._frameCount = 0;
      this._lastCheckTime = performance.now();
      this._currentFPS = 60;
      this._lowFPSCount = 0;
      this._running = false;
    }
    start() { this._running = true; this._lastCheckTime = performance.now(); }
    stop() { this._running = false; }
    tick(now = performance.now()) {
      if (!this._running) return;
      this._frameCount++;
      const delta = now - this._lastCheckTime;
      if (delta >= 1000) {
        this._currentFPS = Math.round((this._frameCount * 1000) / delta);
        this._frameCount = 0;
        this._lastCheckTime = now;
        if (this._currentFPS < this.lowFPSThreshold) {
          this._lowFPSCount++;
          if (this._lowFPSCount >= 3 && this.onLowFPS) {
            this.onLowFPS(this._currentFPS);
            this._lowFPSCount = 0;
          }
        } else {
          this._lowFPSCount = 0;
        }
      }
    }
    get fps() { return this._currentFPS; }
  }

  function createLoadingTracker(totalSteps, onProgress) {
    let currentStep = 0;
    return {
      step(name = '') {
        currentStep++;
        const progress = Math.min(currentStep / totalSteps, 1);
        if (onProgress) onProgress(progress, name);
      }
    };
  }

  // ─── SVG Assets ──────────────────────────────────────────────
  function moonSvg() {
    // Moonlight silver/cream/grey palette (was pink) to match the fixed
    // .moon-3d CSS background — the two layers stack on top of each other.
    // Replaces the old flat 3-circle version: feTurbulence lays down fine
    // regolith grain, a scatter of soft maria (the real moon's dark
    // "seas") plus crisp rimmed craters and a Tycho-style ray crater give
    // it an actual textured, photographic read instead of a plain grey
    // ball, and a radial terminator gradient shades one edge so it still
    // reads as a lit sphere rather than a flat disc.
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="moon-gradient" cx="38%" cy="35%" r="55%">
          <stop offset="0%" stop-color="#FFFFFF" />
          <stop offset="40%" stop-color="#F0EDE3" />
          <stop offset="70%" stop-color="#D6D0BC" />
          <stop offset="100%" stop-color="#A39C82" />
        </radialGradient>
        <radialGradient id="moon-terminator" cx="72%" cy="68%" r="62%">
          <stop offset="0%" stop-color="#4A4436" stop-opacity="0" />
          <stop offset="68%" stop-color="#4A4436" stop-opacity="0" />
          <stop offset="100%" stop-color="#403A2E" stop-opacity="0.45" />
        </radialGradient>
        <filter id="moon-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
        <filter id="moon-texture" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="4" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="
            0 0 0 0 0.53
            0 0 0 0 0.50
            0 0 0 0 0.42
            0 0 0 0.55 0" />
        </filter>
        <clipPath id="moon-clip">
          <circle cx="50" cy="50" r="40" />
        </clipPath>
      </defs>

      <circle cx="50" cy="50" r="40" fill="url(#moon-gradient)" filter="url(#moon-glow)" />

      <g clip-path="url(#moon-clip)">
        <rect x="10" y="10" width="80" height="80" filter="url(#moon-texture)" opacity="0.5" />

        <!-- broad maria, loosely echoing the real near-side face -->
        <ellipse cx="38" cy="34" rx="13" ry="10" fill="#9C9478" opacity="0.32" />
        <ellipse cx="58" cy="29" rx="9" ry="7" fill="#9C9478" opacity="0.26" />
        <ellipse cx="63" cy="46" rx="12" ry="9" fill="#948C70" opacity="0.3" />
        <ellipse cx="39" cy="60" rx="10" ry="8" fill="#948C70" opacity="0.24" />
        <ellipse cx="56" cy="67" rx="8" ry="6" fill="#9C9478" opacity="0.22" />

        <!-- crisp rimmed craters -->
        <circle cx="29" cy="48" r="4" fill="#8A8266" opacity="0.28" />
        <circle cx="29" cy="48" r="4.6" fill="none" stroke="#FFFFFF" stroke-width="0.4" opacity="0.25" />
        <circle cx="67" cy="60" r="5.5" fill="#8A8266" opacity="0.3" />
        <circle cx="67" cy="60" r="6.2" fill="none" stroke="#FFFFFF" stroke-width="0.5" opacity="0.3" />
        <circle cx="48" cy="73" r="3" fill="#8A8266" opacity="0.3" />
        <circle cx="23" cy="33" r="2.4" fill="#8A8266" opacity="0.25" />
        <circle cx="71" cy="37" r="2" fill="#8A8266" opacity="0.22" />

        <!-- bright ray crater, Tycho-style -->
        <circle cx="45" cy="79" r="2.6" fill="#F4F1E6" opacity="0.5" />
        <g stroke="#F4F1E6" stroke-width="0.35" opacity="0.22">
          <line x1="45" y1="79" x2="37" y2="89" />
          <line x1="45" y1="79" x2="53" y2="91" />
          <line x1="45" y1="79" x2="33" y2="77" />
          <line x1="45" y1="79" x2="57" y2="81" />
          <line x1="45" y1="79" x2="43" y2="67" />
        </g>

        <!-- soft terminator shading so the disc still reads as a lit sphere -->
        <circle cx="50" cy="50" r="40" fill="url(#moon-terminator)" />
      </g>
    </svg>`;
  }

  function treeSvg() {
    return `<svg viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="treeTrunkGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#6B2438" />
          <stop offset="50%" stop-color="#8C3050" />
          <stop offset="100%" stop-color="#5C1F30" />
        </linearGradient>
        <radialGradient id="treeCanopyGrad" cx="50%" cy="38%" r="65%">
          <stop offset="0%" stop-color="#FFD1DC" stop-opacity="0.95" />
          <stop offset="55%" stop-color="#FF8FA3" stop-opacity="0.8" />
          <stop offset="100%" stop-color="#E63946" stop-opacity="0.45" />
        </radialGradient>
      </defs>
      <ellipse cx="150" cy="128" rx="138" ry="106" fill="url(#treeCanopyGrad)" />
      <ellipse cx="82" cy="168" rx="82" ry="66" fill="url(#treeCanopyGrad)" opacity="0.85" />
      <ellipse cx="220" cy="162" rx="86" ry="70" fill="url(#treeCanopyGrad)" opacity="0.85" />
      <path d="M150 218 C118 202 92 206 66 195" stroke="#6B2438" stroke-width="9" fill="none" stroke-linecap="round" />
      <path d="M150 218 C182 202 208 206 236 193" stroke="#6B2438" stroke-width="9" fill="none" stroke-linecap="round" />
      <path d="M138 400 C136 322 140 262 146 212 L154 212 C160 262 164 322 162 400 Z" fill="url(#treeTrunkGrad)" />
    </svg>`;
  }

  // ─── GLSL Shaders ────────────────────────────────────────────
  const StarfieldVertexShader = `
    attribute float aSize;
    attribute float aSeed;
    attribute vec2 aLife;
    attribute vec3 aColor;

    uniform float uTime;
    uniform float uPixelRatio;

    varying float vAlpha;
    varying vec3 vColor;
    varying float vTwinkle;

    void main() {
      vColor = aColor;
      float lifeRatio = aLife.x / max(aLife.y, 0.001);
      float fadeIn = smoothstep(0.0, 0.1, lifeRatio);
      float fadeOut = smoothstep(1.0, 0.85, lifeRatio);
      vAlpha = fadeIn * fadeOut;

      if (aLife.x <= 0.0) {
        vAlpha = 0.0;
        gl_PointSize = 0.0;
        gl_Position = vec4(9999.0, 9999.0, 9999.0, 1.0);
        return;
      }

      vec3 pos = position;
      vTwinkle = 0.7 + 0.3 * sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 6.28);

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = aSize * uPixelRatio * (20.0 / -mvPosition.z);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const StarfieldFragmentShader = `
    varying float vAlpha;
    varying vec3 vColor;
    varying float vTwinkle;

    void main() {
      if (vAlpha <= 0.001) discard;
      vec2 p = gl_PointCoord - vec2(0.5);

      // Heart distance function
      p.y += 0.1;
      float x = p.x * 2.2;
      float y = p.y * 2.2;
      float a = x * x + y * y - 0.3;
      float h = a * a * a - x * x * y * y * y;

      float heart = smoothstep(0.02, -0.02, h);
      float glow = smoothstep(0.4, 0.0, length(p));

      if (heart <= 0.0 && glow <= 0.0) discard;

      vec3 color = mix(vColor * vTwinkle, vec3(1.0, 0.35, 0.55), 0.4);
      float alpha = vAlpha * (heart * 0.9 + glow * 0.3);
      gl_FragColor = vec4(color, alpha);
    }
  `;

  // ─── Cute GIF Companions (local assets) ───────────────────────
  const GIFS = {
    teddy: 'assets/gifs/virtual-hug-sending-my-love.gif',
    catHug: 'assets/gifs/cat-farsi-hug.gif',
    wave: 'assets/gifs/hug.gif',
    blush: 'assets/gifs/roiroi.gif'
  };

  // ─── Content Engine ──────────────────────────────────────────
  class ContentEngine {
    constructor() {
      this._config = this._getDefaults();
      this._loaded = true;
    }

    get recipientName() { return this._config.meta.recipientName; }
    get senderName() { return this._config.meta.senderName; }
    get title() { return this._config.meta.title; }
    get description() { return this._config.meta.description; }

    getColor(name, fallback = '#E63946') { return this._config.colors[name] ?? fallback; }
    get colors() { return this._config.colors; }
    getFont(type) { return this._config.fonts[type] ?? 'sans-serif'; }
    getTiming(name, fallback = 1) { return this._config.timing[name] ?? fallback; }

    getParticleCount(name, isMobile = false) {
      const particles = this._config.particles;
      if (isMobile) return Math.floor((particles[name] ?? 1000) * 0.4);
      return particles[name] ?? 1000;
    }

    getChapter(key) { return this._config.chapters[key] ?? {}; }
    getChapterMessage(chapterKey, messageKey) { return this._config.chapters[chapterKey]?.[messageKey] ?? ''; }

    get teddyMessages() { return this._config.teddy.companionMessages; }
    get teddyInterval() { return this._config.teddy.appearInterval; }
    get teddyMessageDuration() { return this._config.teddy.messageDuration; }
    get teddyColors() { return this._config.teddy.colors; }

    get konamiCode() { return this._config.easterEggs.konamiCode; }
    get secretMessages() { return this._config.easterEggs.secretMessages; }
    get longPressThreshold() { return this._config.easterEggs.longPressThreshold; }
    get idleTimeout() { return this._config.easterEggs.idleTimeout; }
    get audioConfig() { return this._config.audio; }

    _getDefaults() {
      return {
        meta: {
          recipientName: 'Maheen Juveria',
          senderName: 'With all my love',
          title: 'A Birthday Made of Stars for Maheen',
          description: 'An unforgettable birthday experience crafted with love'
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
        timing: { starFadeInDuration: 4, letterAssembleDuration: 1.5, chapterTransitionDuration: 2 },
        particles: { starCount: 2000, starCountMobile: 800 },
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
              "May love wrap around Maheen like warm sunlight",
              "May every path Juveria walks be lined with flowers",
              "May the stars always whisper sweet blessings to Maheen"
            ]
          },
          chapter5: {
            title: "Garden of Love Notes",
            pages: [
              { title: "For Dearest Maheen", text: "Your presence brings a quiet peace and radiance that fills every room with pure warmth.", quote: "✨ You are a rare kind of magic, Maheen." },
              { title: "Sweet Juveria", text: "The world becomes brighter and softer whenever your smile lights up the room.", quote: "💖 Keep shining your beautiful light, Juveria." },
              { title: "A Heart of Pure Gold", text: "Your kindness, empathy, and gentle spirit touch the lives of everyone around you.", quote: "🌹 Maheen, your heart is your greatest gift." },
              { title: "Endless Radiance", text: "Like a blooming flower in spring, your joy and grace bring happiness wherever you go.", quote: "🌸 Juveria, you are truly one of a kind." },
              { title: "A Birthday Blessing", text: "May every single day of this new year be filled with laughter, love, and sweet surprises.", quote: "🎂 Happy Birthday, Maheen Juveria! ♡" }
            ]
          },
          chapter6: {
            title: "18 Hearts of Compliments",
            instruction: "Click each of the 18 hearts to reveal a special compliment for Maheen & Juveria",
            compliments: [
              "1. Maheen, your smile is brighter than any morning sun ☀️",
              "2. Juveria, your gentle heart brings peace to me ❤️",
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
              "13. Maheen, you light up my darkest days with your presence 🕯️",
              "14. Juveria, I wonder if you've ever felt how much you mean to me 💭",
              "15. Maheen, your creativity and vision make the world prettier 🎨",
              "16. Juveria, your positivity is like a warm ray of sunshine 🌈",
              "17. Maheen, your genuine soul is loved beyond words 💕",
              "18. Maheen, you are simply unforgettable in every way 🎂"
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
              "The gentle warmth in Juveria's laughter"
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
              "Dearest Maheen,",
              "",
              "If I could gather every star in the night sky, they still wouldn't be enough to spell out how truly special you are.",
              "",
              "Maheen, you are not just a person—you are a sweet feeling. The kind that fills my heart with warmth and pure joy.",
              "",
              "Juveria, on this day, the day the universe decided to gift the world with your presence, I want you to know:",
              "",
              "You are loved. Deeply. Completely. Unconditionally.",
              "",
              "Happy Birthday, Maheen! May this year bring you every dream your beautiful heart can hold.",
              "",
              "With all the love in every heart,",
              "Forever Yours ♡"
            ],
            finalMessage: "Happy Birthday Maheen! 🎂"
          },
          giftBox: {
            compliment: "You are the kindest, most radiant soul I know — the world simply shines brighter with you in it.",
            message: "This little box can't hold what I really want to give you: my promise to be there for every big moment and every quiet ordinary one, to celebrate you loudly, and to remind you — today and on every day after — just how deeply and completely you are loved. Happy 18th birthday, Maheen. Here's to every beautiful chapter still to come. 🎁💗"
          }
        },
        teddy: {
          companionMessages: [
            "Something magical is waiting for Maheen ❤️",
            "Follow me, Juveria, I have a surprise 🧸",
            "Another heart appeared because Maheen smiled ✨",
            "Keep scrolling Juveria, the best is yet to come 💫",
            "This next part is dedicated to Maheen! 🌟",
            "You're the reason this universe exists, Juveria 💕",
            "Did you see that? Magic for Maheen! ✨",
            "I've been waiting to celebrate Juveria 🎀"
          ],
          appearInterval: 25000,
          messageDuration: 5000,
          colors: {}
        },
        easterEggs: { konamiCode: [38,38,40,40,37,39,37,39,66,65], secretMessages: ["Hidden heart found!"], longPressThreshold: 3000, idleTimeout: 10000 },
        audio: { masterVolume: 0.3, enabled: true }
      };
    }

    applyCSSColors() {
      const root = document.documentElement;
      for (const [name, value] of Object.entries(this.colors)) {
        const cssName = name.replace(/([A-Z])/g, '-$1').toLowerCase();
        root.style.setProperty(`--color-${cssName}`, value);
      }
    }
  }

  // ─── Audio Engine ────────────────────────────────────────────
  class AudioEngine {
    constructor(config = {}) {
      this._ctx = null;
      this._masterGain = null;
      this._initialized = false;
      this._muted = false;
      this.config = config;
    }
    async init() {
      if (this._initialized) return;
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        this._ctx = new AudioContext();
        this._masterGain = this._ctx.createGain();
        this._masterGain.gain.value = this.config.masterVolume || 0.3;
        this._masterGain.connect(this._ctx.destination);
        this._initialized = true;
      } catch(e) {}
    }
    toggleMute() {
      if (!this._masterGain) return false;
      this._muted = !this._muted;
      this._masterGain.gain.value = this._muted ? 0 : (this.config.masterVolume || 0.3);
      return this._muted;
    }
    playChime() { this._playNote(783.99, 0.8); }
    playSparkle() { this._playNote(1046.50, 0.4); }
    playPageTurn() { this._playNote(440, 0.2); }
    playMagic() { this._playNote(880, 1.0); }
    playHeartbeat() { this._playNote(150, 0.5); }

    _playNote(freq, duration) {
      if (!this._ctx || this._muted) return;
      try {
        const osc = this._ctx.createOscillator();
        const gain = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this._ctx.currentTime);
        gain.gain.setValueAtTime(0.1, this._ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this._ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this._masterGain);
        osc.start();
        osc.stop(this._ctx.currentTime + duration);
      } catch(e) {}
    }
  }

  // ─── Interaction Engine ──────────────────────────────────────
  class InteractionEngine {
    constructor() {
      this._events = {};
      this._mouse = { x: 0, y: 0 };
    }
    init() {
      window.addEventListener('mousemove', (e) => {
        this._mouse.x = e.clientX;
        this._mouse.y = e.clientY;
        this.emit('mousemove', { x: e.clientX, y: e.clientY });
      });
      window.addEventListener('click', (e) => {
        this.emit('click', { x: e.clientX, y: e.clientY });
      });
    }
    on(event, cb) {
      if (!this._events[event]) this._events[event] = [];
      this._events[event].push(cb);
    }
    emit(event, data) {
      if (this._events[event]) this._events[event].forEach(cb => cb(data));
    }
    setIdleTimeout() {}
    setLongPressThreshold() {}
  }

  // ─── Particle Engine ─────────────────────────────────────────
  class ParticleEngine {
    constructor(three) {
      this.THREE = three;
      this.systems = new Map();
    }
    createSystem(id, options = {}) {
      const THREE = this.THREE;
      const count = options.count || 500;
      const geometry = new THREE.BufferGeometry();
      const positions = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const seeds = new Float32Array(count);
      const lives = new Float32Array(count * 2);
      const colors = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        positions[i * 3] = randomRange(-40, 40);
        positions[i * 3 + 1] = randomRange(-40, 40);
        positions[i * 3 + 2] = randomRange(-30, 10);
        sizes[i] = randomRange(4, 10);
        seeds[i] = Math.random();
        lives[i * 2] = randomRange(1, 10);
        lives[i * 2 + 1] = lives[i * 2];
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = randomRange(0.3, 0.7);
        colors[i * 3 + 2] = randomRange(0.4, 0.8);
      }

      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
      geometry.setAttribute('aLife', new THREE.BufferAttribute(lives, 2));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

      const material = new THREE.ShaderMaterial({
        vertexShader: StarfieldVertexShader,
        fragmentShader: StarfieldFragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: window.devicePixelRatio || 1 }
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending
      });

      const points = new THREE.Points(geometry, material);
      if (options.scene) options.scene.add(points);

      const system = { id, points, material, geometry, update: (dt, time) => { material.uniforms.uTime.value = time; } };
      this.systems.set(id, system);
      return system;
    }
    getSystem(id) { return this.systems.get(id); }
    update(dt, time) { this.systems.forEach(s => s.update(dt, time)); }
  }

  // ─── Animation Engine ────────────────────────────────────────
  class AnimationEngine {
    init() {}
    fadeIn(el, options = {}) {
      if (!el) return;
      if (window.gsap) {
        gsap.fromTo(el, { opacity: 0, y: 15 }, { opacity: 1, y: 0, duration: options.duration || 1.5, delay: options.delay || 0, ease: 'power2.out' });
      } else {
        el.style.opacity = '1';
      }
    }
    stampSeal(sealEl) {
      if (!sealEl) return;
      if (window.gsap) gsap.fromTo(sealEl, { scale: 2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.8, ease: 'back.out(1.7)' });
    }
  }

  // ─── Scene Manager ───────────────────────────────────────────
  class SceneManager {
    constructor(container, three) {
      this.container = container;
      this.THREE = three;
      this.scenes = new Map();
      this.activeScene = null;
      this.renderer = null;

      try {
        this.renderer = new three.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.domElement.style.position = 'fixed';
        this.renderer.domElement.style.inset = '0';
        this.renderer.domElement.style.pointerEvents = 'none';
        this.renderer.domElement.style.zIndex = '0';
        container.insertBefore(this.renderer.domElement, container.firstChild);
      } catch(e) {}

      window.addEventListener('resize', () => this._onResize());
    }

    createChapterScene(id, options = {}) {
      const THREE = this.THREE;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
      camera.position.z = options.cameraZ || 30;
      this.scenes.set(id, { id, scene, camera });
      return { scene, camera };
    }

    setActiveScene(id) { this.activeScene = this.scenes.get(id); }

    render() {
      if (this.renderer && this.activeScene) {
        this.renderer.render(this.activeScene.scene, this.activeScene.camera);
      }
    }

    screenToWorld(x, y) {
      if (!this.activeScene) return { x: 0, y: 0, z: 0 };
      const THREE = this.THREE;
      const vector = new THREE.Vector3(
        (x / window.innerWidth) * 2 - 1,
        -(y / window.innerHeight) * 2 + 1,
        0.5
      );
      vector.unproject(this.activeScene.camera);
      const dir = vector.sub(this.activeScene.camera.position).normalize();
      const distance = -this.activeScene.camera.position.z / dir.z;
      return this.activeScene.camera.position.clone().add(dir.multiplyScalar(distance));
    }

    getVisibleSize() { return { width: 40, height: 30 }; }
    _onResize() {
      if (this.renderer) this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.scenes.forEach(s => {
        s.camera.aspect = window.innerWidth / window.innerHeight;
        s.camera.updateProjectionMatrix();
      });
    }
  }

  // ─── Main Application Class ──────────────────────────────────
  class BirthdayExperience {
    constructor() {
      this.content = new ContentEngine();
      this.audio = new AudioEngine(this.content.audioConfig);
      this.interaction = new InteractionEngine();
      this.particles = new ParticleEngine(THREE);
      this.animation = new AnimationEngine();
      this.scene = new SceneManager(document.body, THREE);
      this.fps = new FPSMonitor();
      this.currentChapter = 1;
    }

    init() {
      console.log('✨ Birthday Experience — Initializing Standalone...');

      try {
        this.content.applyCSSColors();
        this.interaction.init();
      } catch (e) {
        console.warn('Init basic error:', e);
      }

      try {
        if (typeof THREE !== 'undefined' && THREE && this.scene && this.particles) {
          const { scene } = this.scene.createChapterScene('ch1', { cameraZ: 30 });
          this.scene.setActiveScene('ch1');
          this.particles.createSystem('ch1-stars', { count: 1200, scene });
        }
      } catch (e) {
        console.warn('Three.js scene init skipped:', e);
      }

      try {
        this._populateContent();
      } catch (e) {
        console.error('Error in _populateContent:', e);
      }

      try {
        this._setupControls();
      } catch (e) {}

      try {
        this.fps.start();
        this._startLoop();
      } catch (e) {}

      // Always dismiss loading screen after 1 second
      setTimeout(() => this._dismissLoading(), 1000);
    }

    _populateContent() {
      const c = this.content;

      try {
        const ch1Msg = $('#ch1-message');
        if (ch1Msg) ch1Msg.textContent = c.getChapterMessage('chapter1', 'message');

        const ch1PromptText = $('#ch1-prompt-text');
        if (ch1PromptText) ch1PromptText.textContent = c.getChapterMessage('chapter1', 'continuePrompt');

        const ch1Continue = $('#ch1-continue');
        if (ch1Continue && !ch1Continue.querySelector('.ch1-greeting-gif')) {
          const gif = document.createElement('img');
          gif.className = 'ch1-greeting-gif';
          gif.src = GIFS.wave;
          gif.alt = 'A sweet little character waving hello';
          gif.loading = 'lazy';
          ch1Continue.insertBefore(gif, ch1Continue.firstChild);
        }

        const pulse = document.querySelector('#chapter-1 .pulse-circle');
        if (pulse && !pulse.dataset.wired) {
          pulse.dataset.wired = '1';
          const goNext = () => $('#chapter-2')?.scrollIntoView({ behavior: 'smooth' });
          pulse.addEventListener('click', goNext);
          pulse.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goNext(); }
          });
        }
      } catch(e) {}

      try {
        const ch2Msgs = $('#ch2-messages');
        if (ch2Msgs) {
          const msgs = c.getChapterMessage('chapter2', 'messages') || [];
          ch2Msgs.innerHTML = msgs.map(m => `<p class="constellation-message">${m}</p>`).join('');
        }
      } catch(e) {}

      try {
        const ch3Msg = $('#ch3-message');
        if (ch3Msg) ch3Msg.textContent = c.getChapterMessage('chapter3', 'message');
        this._buildBouquets();
      } catch(e) { console.error('Bouquets error:', e); }

      try {
        const ch4Title = $('#ch4-title');
        if (ch4Title) ch4Title.textContent = c.getChapterMessage('chapter4', 'title');
        this._buildAirplane();
      } catch(e) { console.error('Airplane error:', e); }

      try {
        const ch5Title = $('#ch5-title');
        if (ch5Title) ch5Title.textContent = c.getChapterMessage('chapter5', 'title');
        this._buildEnvelopes();
      } catch(e) { console.error('Envelopes error:', e); }

      try {
        const ch6Inst = $('#ch6-instruction');
        if (ch6Inst) ch6Inst.textContent = c.getChapterMessage('chapter6', 'instruction');
        this._setupInteractiveHearts();
      } catch(e) { console.error('Hearts grid error:', e); }

      try {
        const ch8Msg = $('#ch8-message');
        if (ch8Msg) ch8Msg.textContent = c.getChapterMessage('chapter8', 'message');
        this._buildLilyField();
      } catch(e) { console.error('Lily field error:', e); }

      try {
        this._setupScrollFireworks();
      } catch(e) { console.error('Fireworks error:', e); }

      try {
        const ch9Msg = $('#ch9-message');
        if (ch9Msg) ch9Msg.textContent = c.getChapterMessage('chapter9', 'message');
      } catch(e) {}

      try {
        const letterText = $('#ch10-letter-text');
        if (letterText) {
          const lines = c.getChapterMessage('chapter10', 'letterContent') || [];
          letterText.innerHTML = lines.map(line => line === '' ? '<br>' : `<p>${line}</p>`).join('');
        }
        const finalMsg = $('#ch10-final');
        if (finalMsg) finalMsg.textContent = c.getChapterMessage('chapter10', 'finalMessage');

        const mjBg = $('#mj-background');
        if (mjBg) {
          mjBg.innerHTML = `<span class="mj-background-sub">Happy Birthday</span><span class="mj-background-main">MJ</span>`;
        }

        const moonEl = $('#ch10-moon');
        if (moonEl) moonEl.innerHTML = moonSvg();

        const treeContainer = $('#tree-container');
        if (treeContainer && treeContainer.children.length === 0) {
          const treeBg = document.createElement('div');
          treeBg.className = 'tree-svg-base';
          treeBg.innerHTML = treeSvg();
          treeBg.style.cssText = 'position:absolute; bottom:0; left:50%; transform:translateX(-50%); width:min(90%, 380px); opacity:0.85; pointer-events:none; z-index:1;';
          treeContainer.appendChild(treeBg);
          this._buildMagicalTree();
        }

        const sealEl = $('.wax-seal');
        if (sealEl && sealEl.children.length === 0) {
          sealEl.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40">
            <circle cx="20" cy="20" r="18" fill="var(--color-rose-gold)" />
            <circle cx="20" cy="20" r="14" fill="var(--color-rose-gold-light)" />
          </svg>`;
        }
      } catch(e) { console.error('Ch10 text error:', e); }

      try {
        this._buildHeartGiftBox();
      } catch(e) { console.error('Gift box error:', e); }

      try {
        this._buildChocolateCake();
        this._setupCakeCelebration();
        this._addCelebrationGif();
      } catch(e) { console.error('Cake error:', e); }

      try {
        this._setupTeddyCompanion();
      } catch(e) { console.error('Teddy companion error:', e); }

      try {
        this._setupChapterNav();
      } catch(e) { console.error('Chapter nav error:', e); }

      document.title = `${c.title} ✨`;
    }

    // ─── Chapter 3: 3D Bouquets ──────────────────────────────
    _buildBouquets() {
      const ch3 = $('#chapter-3');
      if (!ch3 || ch3.querySelector('.bouquet-field')) return;

      const field = document.createElement('div');
      field.className = 'bouquet-field';

      // A jittered grid instead of pure Math.random() for x/y — random
      // placement over the whole section routinely left visible empty
      // patches purely by chance; the grid guarantees even coverage.
      const bouquetCount = 46;
      const positions = jitteredGrid(bouquetCount);
      for (let i = 0; i < bouquetCount; i++) {
        const bouquet = document.createElement('div');
        bouquet.className = 'bouquet';
        const isBlack = Math.random() > 0.5;
        const gid = `bqGrad${i}`;
        const petalTop = isBlack ? '#4A4A4A' : '#FFFFFF';
        const petalBottom = isBlack ? '#161616' : '#F3E7EB';
        const petalStroke = isBlack ? '#0d0d0d' : '#E8C9D2';
        const centerColor = isBlack ? '#E8C9A0' : '#FFD700';
        const leafColor = '#4A7C59';
        const ribbonColor = isBlack ? '#9A9A9A' : '#D4AF37';

        // Bias size/opacity by distance from the message text so flowers
        // near the words feel soft-focus while the border of the garden
        // reads bold and lush — a simple depth-of-field trick.
        const x = positions[i].x;
        const y = 6 + (positions[i].y / 100) * 86;
        const dist = Math.hypot(x - 50, y - 42);
        const focus = clamp(dist / 45, 0.45, 1);
        const size = (48 + Math.random() * 36) * focus;
        const opacity = (0.55 + 0.45 * focus).toFixed(2);

        const delay = Math.random() * 4;
        const dur = 3 + Math.random() * 3;

        bouquet.style.cssText = `left:${x}%;top:${y}%;opacity:${opacity};animation-delay:${delay}s;animation-duration:${dur}s;`;
        bouquet.innerHTML = `
          <svg width="${size}" height="${size * 1.4}" viewBox="0 0 80 112">
            <defs>
              <linearGradient id="${gid}" x1="0" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stop-color="${petalTop}" />
                <stop offset="100%" stop-color="${petalBottom}" />
              </linearGradient>
            </defs>
            <path d="M40 55 Q34 78 37 105" stroke="${leafColor}" stroke-width="3" fill="none" stroke-linecap="round" />
            <ellipse cx="26" cy="88" rx="13" ry="6" fill="${leafColor}" opacity="0.75" transform="rotate(-32 26 88)" />
            <ellipse cx="53" cy="86" rx="13" ry="6" fill="${leafColor}" opacity="0.75" transform="rotate(28 53 86)" />
            <ellipse cx="40" cy="24" rx="15" ry="17" fill="url(#${gid})" stroke="${petalStroke}" stroke-width="0.8" />
            <ellipse cx="23" cy="34" rx="14" ry="15" fill="url(#${gid})" stroke="${petalStroke}" stroke-width="0.8" />
            <ellipse cx="57" cy="34" rx="14" ry="15" fill="url(#${gid})" stroke="${petalStroke}" stroke-width="0.8" />
            <ellipse cx="28" cy="48" rx="13" ry="14" fill="url(#${gid})" stroke="${petalStroke}" stroke-width="0.8" />
            <ellipse cx="52" cy="48" rx="13" ry="14" fill="url(#${gid})" stroke="${petalStroke}" stroke-width="0.8" />
            <ellipse cx="40" cy="42" rx="13" ry="13" fill="url(#${gid})" stroke="${petalStroke}" stroke-width="0.7" opacity="0.9" />
            <circle cx="40" cy="38" r="6.5" fill="${centerColor}" />
            <circle cx="40" cy="38" r="6.5" fill="none" stroke="${isBlack ? '#000' : '#fff'}" stroke-width="0.6" opacity="0.5" />
            <circle cx="31" cy="41" r="2" fill="${centerColor}" opacity="0.85" />
            <circle cx="49" cy="41" r="2" fill="${centerColor}" opacity="0.85" />
            <path d="M34 58 Q40 66 46 58" stroke="${ribbonColor}" stroke-width="3" fill="none" stroke-linecap="round" />
            <path d="M32 60 Q29 70 27 76" stroke="${ribbonColor}" stroke-width="2" fill="none" stroke-linecap="round" />
            <path d="M48 60 Q51 70 53 76" stroke="${ribbonColor}" stroke-width="2" fill="none" stroke-linecap="round" />
          </svg>`;
        field.appendChild(bouquet);
      }
      ch3.appendChild(field);
    }

    // ─── Chapter 4: Airplane + Falling Hearts ────────────────
    _buildAirplane() {
      const container = $('#airplane-container');
      const heartsContainer = $('#confetti-container');
      if (!container || container.children.length > 0) return;

      const airplane = document.createElement('div');
      airplane.className = 'airplane';
      airplane.innerHTML = `
        <svg viewBox="0 0 120 60" width="120" height="60">
          <path d="M8 30 L42 24 L88 8 L94 20 L52 27 L114 27 L119 34 L52 34 L94 40 L88 53 L42 37 L8 32 Z" fill="#E63946" stroke="#900C3F" stroke-width="1.2" />
          <path d="M70 19 L76 6 L84 8 L79 21 Z" fill="#FF758F" stroke="#900C3F" stroke-width="0.6" />
          <path d="M70 41 L76 54 L84 52 L79 39 Z" fill="#FF758F" stroke="#900C3F" stroke-width="0.6" />
          <circle cx="44" cy="30.5" r="3.4" fill="#FFF5F7" opacity="0.85" />
          <circle cx="55" cy="30.5" r="3.4" fill="#FFF5F7" opacity="0.85" />
          <circle cx="66" cy="30.5" r="3.4" fill="#FFF5F7" opacity="0.85" />
          <path d="M8 30 C0 30 -6 33 -10 37 L-10 25 C-6 28 0 29 8 30 Z" fill="#FFD1DC" opacity="0.9" />
        </svg>`;
      container.appendChild(airplane);

      // The plane drops a steady stream of little hearts instead of confetti.
      const heartColors = ['#E63946', '#FF4D6D', '#FF758F', '#FFC2D1', '#D4AF37'];
      const spawnHearts = () => {
        if (!heartsContainer) return;
        for (let i = 0; i < 4; i++) {
          const piece = document.createElement('div');
          piece.className = 'falling-heart';
          const size = 14 + Math.random() * 18;
          const color = randomPick(heartColors);
          const x = 8 + Math.random() * 84;
          const y = 10 + Math.random() * 16;
          const drift = Math.round((Math.random() - 0.5) * 200);
          const dur = (3.6 + Math.random() * 2.4).toFixed(2);
          const delay = (Math.random() * 0.6).toFixed(2);

          piece.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="${color}"/>
          </svg>`;
          piece.style.left = x + '%';
          piece.style.top = y + '%';
          piece.style.setProperty('--drift', drift + 'px');
          piece.style.animationDuration = dur + 's';
          piece.style.animationDelay = delay + 's';
          heartsContainer.appendChild(piece);

          setTimeout(() => piece.remove(), (parseFloat(dur) + 1) * 1000);
        }
      };

      // Use IntersectionObserver to only run when visible
      let heartsInterval = null;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting && !heartsInterval) {
            heartsInterval = setInterval(spawnHearts, 550);
          } else if (!e.isIntersecting && heartsInterval) {
            clearInterval(heartsInterval);
            heartsInterval = null;
          }
        });
      }, { threshold: 0.2 });
      const ch4Target = $('#chapter-4');
      if (ch4Target) observer.observe(ch4Target);
    }

    // ─── Chapter 5: Envelope Love Notes ──────────────────────
    _buildEnvelopes() {
      const carousel = $('#envelope-carousel');
      if (!carousel || carousel.children.length > 0) return;

      // One shared, reusable heart clip-path (objectBoundingBox units, so
      // it automatically fits whatever element it's applied to) built
      // from the same proven heart path used elsewhere on the site. The
      // path's own coordinates are 0-24; scale(1/24) on the inner <path>
      // — rather than hand-converting every number — maps that straight
      // onto the 0-1 objectBoundingBox space with zero arithmetic risk.
      if (!document.getElementById('heartCardClipDefs')) {
        const defsSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        defsSvg.setAttribute('id', 'heartCardClipDefs');
        defsSvg.setAttribute('width', '0');
        defsSvg.setAttribute('height', '0');
        defsSvg.style.cssText = 'position:absolute; overflow:hidden;';
        defsSvg.innerHTML = `<defs><clipPath id="heartCardClip" clipPathUnits="objectBoundingBox"><path transform="scale(0.0416667)" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></clipPath></defs>`;
        document.body.appendChild(defsSvg);
      }

      const pages = this.content.getChapter('chapter5').pages ?? [];

      // Nothing on screen told visitors there was more than one letter —
      // easy to open the first envelope, read it, and never notice
      // "Next" reveals the rest of the set. One line above the envelope
      // spells it out up front.
      if (!$('#envelope-instruction')) {
        const instruction = document.createElement('p');
        instruction.id = 'envelope-instruction';
        instruction.className = 'envelope-instruction';
        instruction.textContent = `💌 ${pages.length || 'several'} love notes are tucked in here — open one, then tap Next to read the rest 💌`;
        carousel.insertAdjacentElement('beforebegin', instruction);
      }

      let currentPage = 0;
      // Once you've opened the very first envelope, treat the rest of the
      // set as an already-open deck: Next/Prev just flips to the next
      // letter instead of making you click to re-open every single one.
      let deckOpened = false;

      const spawnHearts = (envelopeEl) => {
        const rect = envelopeEl.getBoundingClientRect();
        const parentRect = envelopeEl.closest('.envelope-wrapper').getBoundingClientRect();
        for (let i = 0; i < 10; i++) {
          const heart = document.createElement('div');
          heart.className = 'popping-heart';
          const size = 16 + Math.random() * 20;
          const hue = Math.random() > 0.5 ? '#E63946' : '#FF4D6D';
          heart.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="${hue}"/></svg>`;
          heart.style.left = (40 + Math.random() * 20) + '%';
          heart.style.top = (15 + Math.random() * 20) + '%';
          heart.style.animationDelay = (Math.random() * 0.5) + 's';
          envelopeEl.closest('.envelope-wrapper').appendChild(heart);
          setTimeout(() => heart.remove(), 2000);
        }
      };

      pages.forEach((p, i) => {
        const wrapper = document.createElement('div');
        wrapper.className = `envelope-wrapper ${i > 0 ? 'hidden' : ''}`;

        const envelope = document.createElement('div');
        envelope.className = 'envelope';
        envelope.innerHTML = `
          <div class="envelope-flap"></div>
          <div class="envelope-seal"></div>
          <div class="envelope-body"></div>
          <img class="envelope-cute-gif" src="${GIFS.catHug}" alt="Two little cats hugging" loading="lazy">
          <div class="envelope-letter">
            <div class="envelope-letter-inner">
              <h3 class="envelope-letter-title">${p.title}</h3>
              <p class="envelope-letter-text">${p.text}</p>
              <p class="envelope-letter-quote">${p.quote}</p>
            </div>
          </div>`;

        envelope.addEventListener('click', () => {
          if (!envelope.classList.contains('opened')) {
            envelope.classList.add('opened');
            deckOpened = true;
            this.audio.playChime();
            spawnHearts(envelope);
          }
        });

        wrapper.appendChild(envelope);
        carousel.appendChild(wrapper);
      });

      const prevBtn = $('#book-prev');
      const nextBtn = $('#book-next');
      const wrappers = carousel.querySelectorAll('.envelope-wrapper');

      const updateNav = () => {
        if (prevBtn) prevBtn.disabled = currentPage === 0;
        if (nextBtn) nextBtn.disabled = currentPage === pages.length - 1;
      };
      updateNav();

      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          if (currentPage < pages.length - 1) {
            wrappers[currentPage].classList.add('hidden');
            currentPage++;
            wrappers[currentPage].classList.remove('hidden');
            // Once the deck has been opened once, keep flipping through
            // already-open letters instead of forcing another click.
            const env = wrappers[currentPage].querySelector('.envelope');
            if (env) env.classList.toggle('opened', deckOpened);
            updateNav();
            this.audio.playPageTurn();
          }
        });
      }

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (currentPage > 0) {
            wrappers[currentPage].classList.add('hidden');
            currentPage--;
            wrappers[currentPage].classList.remove('hidden');
            const env = wrappers[currentPage].querySelector('.envelope');
            if (env) env.classList.toggle('opened', deckOpened);
            updateNav();
            this.audio.playPageTurn();
          }
        });
      }
    }

    // ─── Chapter 6: Heart-Shaped Grid ────────────────────────
    _setupInteractiveHearts() {
      const container = $('#ch6-hearts-grid');
      if (!container || container.children.length > 0) return;

      const compliments = this.content.getChapter('chapter6').compliments ?? [];

      // Heart shape positions (x%, y%): 18 points sampled evenly around a
      // true parametric heart curve, so the layout is perfectly symmetric
      // no matter how many compliments are configured.
      const heartPositions = heartCurvePositions(compliments.length || 18);

      let modal = $('#compliment-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'compliment-modal';
        modal.className = 'compliment-modal';
        modal.innerHTML = `
          <div class="compliment-modal-text" id="compliment-modal-text"></div>
          <button class="compliment-modal-close" id="compliment-modal-close">Close ♥</button>
        `;
        document.body.appendChild(modal);

        const closeBtn = $('#compliment-modal-close');
        closeBtn?.addEventListener('click', () => {
          modal.classList.remove('active');
        });
      }

      compliments.forEach((comp, i) => {
        // Real SVG heart (same path used for the gift box and falling
        // hearts) instead of the old border-radius+rotate(-45deg) trick —
        // that trick reads as a rounded shield/pick, not a heart.
        const heart = document.createElement('div');
        heart.className = 'compliment-heart';
        heart.innerHTML = `
          <svg class="compliment-heart-svg" viewBox="0 0 24 24">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="currentColor"/>
          </svg>
          <span class="compliment-heart-num">${i + 1}</span>`;

        const pos = heartPositions[i % heartPositions.length];
        heart.style.left = `calc(${pos[0]}% - 24px)`;
        heart.style.top = `calc(${pos[1]}% - 24px)`;

        heart.addEventListener('click', () => {
          heart.classList.add('opened');
          this.audio.playChime();
          const modalText = $('#compliment-modal-text');
          if (modalText) modalText.textContent = comp;
          modal.classList.add('active');
        });

        container.appendChild(heart);
      });
    }

    // ─── Chapter 8: 3D Lily Field ────────────────────────────────
    _buildLilyField() {
      const container = $('#ch8-field');
      if (!container || container.children.length > 0) return;

      const lilyColors = [
        { petal: '#FFFFFF', stamen: '#FFD700', accent: '#FFF5F7' },
        { petal: '#FFF0F3', stamen: '#FF8C00', accent: '#FFE6EA' },
        { petal: '#FFE6EA', stamen: '#FFD700', accent: '#FFD1DC' },
        { petal: '#FAFAFA', stamen: '#DAA520', accent: '#F5F5F5' },
        { petal: '#FFF5F7', stamen: '#FF6347', accent: '#FFD1DC' }
      ];

      // Spread flowers across the FULL viewport width with left/bottom
      // percentages (instead of a single flex row, which let most of the
      // 60 flowers overflow off-screen and get clipped, and instead of a
      // narrow centered column, which left two big empty margins on wide
      // screens). Slight depth banding gives a lusher, layered field.
      const count = 120;
      for (let i = 0; i < count; i++) {
        const lily = document.createElement('div');
        lily.className = 'lily-flower';
        lily.style.animationDelay = `${Math.random() * 3}s`;

        const depth = Math.random(); // 0 = back row, 1 = front row
        const stemH = 36 + depth * 130 + Math.random() * 18;
        const rotY = -20 + Math.random() * 40;
        lily.style.setProperty('--lily-rotate', rotY + 'deg');

        const x = clamp((i / count) * 100 + (Math.random() * 7 - 3.5), 0, 98);
        lily.style.left = `${x}%`;
        lily.style.bottom = `${depth * 18}px`;
        lily.style.zIndex = String(10 + Math.round(depth * 20));

        const c = randomPick(lilyColors);
        const flowerSize = (24 + depth * 20) + Math.random() * 8;

        lily.innerHTML = `
          <svg width="${flowerSize}" height="${flowerSize}" viewBox="0 0 60 60" style="transform:rotateX(15deg) rotateY(${rotY}deg)">
            <ellipse cx="30" cy="15" rx="8" ry="18" fill="${c.petal}" stroke="${c.accent}" stroke-width="0.5" transform="rotate(0 30 30)" />
            <ellipse cx="30" cy="15" rx="8" ry="18" fill="${c.petal}" stroke="${c.accent}" stroke-width="0.5" transform="rotate(60 30 30)" />
            <ellipse cx="30" cy="15" rx="8" ry="18" fill="${c.petal}" stroke="${c.accent}" stroke-width="0.5" transform="rotate(120 30 30)" />
            <ellipse cx="30" cy="15" rx="8" ry="18" fill="${c.petal}" stroke="${c.accent}" stroke-width="0.5" transform="rotate(180 30 30)" />
            <ellipse cx="30" cy="15" rx="8" ry="18" fill="${c.petal}" stroke="${c.accent}" stroke-width="0.5" transform="rotate(240 30 30)" />
            <ellipse cx="30" cy="15" rx="8" ry="18" fill="${c.petal}" stroke="${c.accent}" stroke-width="0.5" transform="rotate(300 30 30)" />
            <circle cx="30" cy="30" r="5" fill="${c.stamen}" />
            <line x1="30" y1="25" x2="28" y2="18" stroke="${c.stamen}" stroke-width="1" />
            <line x1="30" y1="25" x2="32" y2="18" stroke="${c.stamen}" stroke-width="1" />
            <line x1="30" y1="25" x2="25" y2="20" stroke="${c.stamen}" stroke-width="1" />
            <circle cx="28" cy="17" r="2" fill="#8B4513" />
            <circle cx="32" cy="17" r="2" fill="#8B4513" />
            <circle cx="25" cy="19" r="2" fill="#8B4513" />
          </svg>
          <div class="lily-stem" style="width:3px;height:${stemH}px;background:linear-gradient(to bottom, #6B8E4E, #4A7C59);border-radius:2px;"></div>
        `;
        container.appendChild(lily);
      }
    }

    // ─── Chapter 9: Scroll-Triggered Fireworks ───────────────
    _setupScrollFireworks() {
      const ch9 = $('#chapter-9');
      if (!ch9) return;

      let fwContainer = ch9.querySelector('.fireworks-canvas-overlay');
      if (!fwContainer) {
        fwContainer = document.createElement('div');
        fwContainer.className = 'fireworks-canvas-overlay';
        ch9.appendChild(fwContainer);
      }

      const colors = ['#FF4D6D', '#FFD700', '#FF758F', '#E63946', '#FFC2D1', '#FF85A1', '#D4AF37', '#FF6B8B', '#FFFFFF'];

      const launchFirework = () => {
        const cx = 10 + Math.random() * 80;
        const cy = 10 + Math.random() * 50;
        const particleCount = 25 + Math.floor(Math.random() * 20);
        const color = randomPick(colors);

        for (let i = 0; i < particleCount; i++) {
          const particle = document.createElement('div');
          particle.className = 'firework-burst';
          const angle = (Math.PI * 2 * i) / particleCount;
          const dist = 60 + Math.random() * 120;
          const dx = Math.cos(angle) * dist;
          const dy = Math.sin(angle) * dist;

          particle.style.cssText = `
            left: ${cx}%; top: ${cy}%;
            background: ${color};
            box-shadow: 0 0 6px ${color};
            --fw-x: ${dx}px; --fw-y: ${dy}px;
            animation-delay: ${Math.random() * 0.15}s;
            animation-duration: ${1 + Math.random() * 0.8}s;
          `;
          fwContainer.appendChild(particle);
          setTimeout(() => particle.remove(), 2500);
        }
      };

      let fwInterval = null;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting && !fwInterval) {
            for (let i = 0; i < 3; i++) setTimeout(() => launchFirework(), i * 300);
            fwInterval = setInterval(launchFirework, 1200);
          } else if (!e.isIntersecting && fwInterval) {
            clearInterval(fwInterval);
            fwInterval = null;
          }
        });
      }, { threshold: 0.15 });
      observer.observe(ch9);
    }

    // ─── Chapter 10: 3D Chocolate Cake ──────────────────────
    _buildChocolateCake() {
      const cakeEl = $('#cake-3d');
      if (!cakeEl || cakeEl.children.length > 0) return;

      cakeEl.innerHTML = `
        <div class="cake-layer cake-layer-1"></div>
        <div class="cake-layer cake-layer-2"></div>
        <div class="cake-layer cake-layer-3"></div>
        <div class="cake-frosting cake-frosting-1"></div>
        <div class="cake-frosting cake-frosting-2"></div>
        <div class="cake-frosting cake-frosting-3"></div>
        <div class="cake-candle">
          <div class="cake-flame"></div>
        </div>
        <div class="cake-topper">\u2728 MJ \u2728</div>
      `;

      const dripPositions = [15, 30, 55, 70, 85];
      dripPositions.forEach(left => {
        const drip = document.createElement('div');
        drip.className = 'cake-drip';
        drip.style.cssText = `left:${left}%;top:${63 - Math.random() * 5}%;height:${15 + Math.random() * 20}px;`;
        cakeEl.appendChild(drip);
      });
    }

    // ─── Chapter 10: Cake Celebration ────────────────────────
    _setupCakeCelebration() {
      const cakeEl = $('#cake-3d');
      const overlay = $('#cake-celebration-overlay');
      if (!cakeEl || !overlay) return;

      cakeEl.addEventListener('click', () => {
        this.audio.playMagic();
        overlay.classList.add('active');

        const canvas = $('#cake-fireworks-canvas');
        if (canvas) {
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
          this._runCakeFireworks(canvas);
        }

        setTimeout(() => {
          const mj = $('#mj-background');
          if (mj) mj.classList.add('visible');
        }, 500);

        setTimeout(() => {
          const card = $('#birthday-compliment-card');
          if (card) card.classList.add('visible');
        }, 3000);
      });

      const closeBtn = $('#compliment-close-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          overlay.classList.remove('active');
          const mj = $('#mj-background');
          const card = $('#birthday-compliment-card');
          if (mj) mj.classList.remove('visible');
          if (card) card.classList.remove('visible');
          this._cakeFireworksRunning = false;
        });
      }
    }

    _runCakeFireworks(canvas) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      this._cakeFireworksRunning = true;

      const particles = [];
      const colors = ['#FF4D6D', '#FFD700', '#FF758F', '#E63946', '#D4AF37', '#FFC2D1', '#FF85A1', '#FFFFFF'];

      const createBurst = () => {
        const cx = Math.random() * canvas.width;
        const cy = Math.random() * canvas.height * 0.6;
        const color = randomPick(colors);
        const count = 40 + Math.floor(Math.random() * 30);

        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const speed = 2 + Math.random() * 4;
          particles.push({
            x: cx, y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.01 + Math.random() * 0.02,
            size: 2 + Math.random() * 3,
            color: color
          });
        }
      };

      let burstTimer = 0;
      const animate = () => {
        if (!this._cakeFireworksRunning) return;
        ctx.fillStyle = 'rgba(10, 2, 5, 0.15)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        burstTimer++;
        if (burstTimer % 40 === 0) createBurst();

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.05;
          p.life -= p.decay;

          if (p.life <= 0) { particles.splice(i, 1); continue; }

          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 8;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;

        requestAnimationFrame(animate);
      };

      for (let i = 0; i < 5; i++) setTimeout(createBurst, i * 200);
      animate();
    }

    _buildMagicalTree() {
      const container = $('#tree-container');
      if (!container) return;

      // Instruction line + ambient falling petals — added once, kept
      // separate from the blossom-existence guard below so they still
      // get set up even if this is ever called more than once.
      const ch7 = $('#chapter-7');
      if (ch7 && !$('#ch7-instruction')) {
        const instruction = document.createElement('p');
        instruction.id = 'ch7-instruction';
        instruction.className = 'tree-instruction';
        instruction.textContent = '🌸 Click on the flowers to see why you’re loved 🌸';
        ch7.insertBefore(instruction, container);

        const petalLayer = document.createElement('div');
        petalLayer.className = 'tree-petal-layer';
        petalLayer.id = 'tree-petal-layer';
        ch7.appendChild(petalLayer);
        this._startTreePetalFall(ch7, petalLayer);
      }

      if (container.querySelector('.tree-blossom')) return;

      const reasons = this.content.getChapter('chapter7').reasons ?? [];
      const blossomColors = ['#FF4D6D', '#FF758F', '#FF85A1', '#FFC2D1', '#E63946', '#FFFFFF'];

      // Scatter blossoms only inside the canopy ellipse — measured from
      // the ACTUAL rendered tree graphic, not assumed as a flat % of the
      // full #tree-container. The tree image itself is capped at
      // min(90%, 380px) and bottom-anchored, so on a wide/desktop
      // container it only occupies the center; a canopy expressed as a
      // flat percentage of the whole (much wider) container scattered
      // blossoms well past the visible tree's edges — the stray floating
      // flower cluster off to the side.
      const containerRect = container.getBoundingClientRect();
      const treeImg = container.querySelector('.tree-svg-base');
      let canopy = { cx: 50, cy: 28, rx: 30, ry: 18 };
      if (treeImg && containerRect.width > 0 && containerRect.height > 0) {
        const treeRect = treeImg.getBoundingClientRect();
        const relLeft = ((treeRect.left - containerRect.left) / containerRect.width) * 100;
        const relWidth = (treeRect.width / containerRect.width) * 100;
        const relTop = ((treeRect.top - containerRect.top) / containerRect.height) * 100;
        const relHeight = (treeRect.height / containerRect.height) * 100;
        // The leafy canopy fills the tree graphic's own width and the
        // top ~58% of its height (see the three canopy ellipses in
        // treeSvg()'s 300x400 viewBox).
        canopy = {
          cx: relLeft + relWidth * 0.5,
          cy: relTop + relHeight * 0.30,
          rx: relWidth * 0.49,
          ry: relHeight * 0.27
        };
      }

      for (let i = 0; i < 40; i++) {
        const blossom = document.createElement('div');
        blossom.className = 'tree-blossom';
        const color = randomPick(blossomColors);
        const size = 15 + Math.random() * 15;
        const angle = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()); // uniform distribution across the disc
        const x = canopy.cx + Math.cos(angle) * canopy.rx * r;
        const y = canopy.cy + Math.sin(angle) * canopy.ry * r;
        const rotation = Math.floor(Math.random() * 72);
        const swayDelay = (Math.random() * 3).toFixed(2);

        blossom.style.cssText = `left:${x}%; top:${y}%; width:${size}px; height:${size}px; animation-delay:${swayDelay}s; z-index:${10 + Math.round(r * 10)};`;
        blossom.innerHTML = `
          <svg viewBox="0 0 24 24" width="100%" height="100%">
            <g transform="rotate(${rotation} 12 12)">
              <ellipse cx="12" cy="6.5" rx="4.4" ry="5.6" fill="${color}" />
              <ellipse cx="12" cy="6.5" rx="4.4" ry="5.6" fill="${color}" transform="rotate(72 12 12)" />
              <ellipse cx="12" cy="6.5" rx="4.4" ry="5.6" fill="${color}" transform="rotate(144 12 12)" />
              <ellipse cx="12" cy="6.5" rx="4.4" ry="5.6" fill="${color}" transform="rotate(216 12 12)" />
              <ellipse cx="12" cy="6.5" rx="4.4" ry="5.6" fill="${color}" transform="rotate(288 12 12)" />
              <circle cx="12" cy="12" r="2.6" fill="#FFD700" />
            </g>
          </svg>`;

        const text = document.createElement('div');
        text.className = 'tree-blossom-text';
        text.textContent = reasons[i % reasons.length] || '';
        blossom.appendChild(text);

        blossom.addEventListener('click', () => {
          blossom.classList.toggle('active');
          this.audio.playSparkle();
        });

        container.appendChild(blossom);
      }
    }

    // Ambient 3D-tilted petals drifting down from the tree, echoing the
    // Chapter 4 falling-hearts effect. Only runs while Chapter 7 is
    // actually on screen.
    _startTreePetalFall(ch7, layer) {
      const petalColors = ['#FF4D6D', '#FF758F', '#FFC2D1', '#FFFFFF', '#FF85A1'];

      const spawnPetal = () => {
        const petal = document.createElement('div');
        petal.className = 'falling-petal';
        const size = 10 + Math.random() * 10;
        const color = randomPick(petalColors);
        const x = 12 + Math.random() * 76;
        const drift = Math.round((Math.random() - 0.5) * 180);
        const dur = (5 + Math.random() * 3).toFixed(2);
        const tiltY = Math.round(Math.random() * 360);
        const spinDir = Math.random() > 0.5 ? 1 : -1;

        petal.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 16" style="transform:rotateY(${tiltY}deg)">
          <ellipse cx="12" cy="8" rx="10" ry="6.5" fill="${color}" opacity="0.9" />
        </svg>`;
        petal.style.left = x + '%';
        petal.style.setProperty('--petal-drift', drift + 'px');
        petal.style.setProperty('--petal-spin', (360 * spinDir) + 'deg');
        petal.style.animationDuration = dur + 's';
        layer.appendChild(petal);

        setTimeout(() => petal.remove(), (parseFloat(dur) + 0.5) * 1000);
      };

      let petalInterval = null;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting && !petalInterval) {
            petalInterval = setInterval(spawnPetal, 420);
          } else if (!e.isIntersecting && petalInterval) {
            clearInterval(petalInterval);
            petalInterval = null;
          }
        });
      }, { threshold: 0.15 });
      observer.observe(ch7);
    }

    // ─── Chapter 10: Heart-Shaped Gift Box ────────────────────
    _buildHeartGiftBox() {
      const letterContainer = $('#ch10-letter');
      if (!letterContainer || $('#heart-gift-box')) return;

      // Real SVG heart (same proven path used for the falling-heart pieces
      // in Chapter 4) instead of the old border-radius+rotate(-45deg) hack —
      // that hack rotated its ribbon pseudo-elements right along with it,
      // turning the "+" ribbon into a diagonal "X" and reading as a
      // shield/diamond instead of a heart. Ribbon + bow are now drawn as
      // real SVG shapes in the same unrotated coordinate space as the
      // heart path, clipped to its exact outline.
      const wrap = document.createElement('div');
      wrap.className = 'heart-gift-wrap';
      wrap.innerHTML = `
        <p class="heart-gift-instruction">✨ There's one more gift waiting for you ✨</p>
        <div class="heart-gift-box" id="heart-gift-box" role="button" tabindex="0" aria-label="Open your special gift">
          <svg class="heart-gift-svg" viewBox="0 0 24 24" width="100%" height="100%">
            <defs>
              <linearGradient id="giftHeartGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#FF6B8B"/>
                <stop offset="55%" stop-color="#E63946"/>
                <stop offset="100%" stop-color="#900C3F"/>
              </linearGradient>
              <clipPath id="giftHeartClip">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
              </clipPath>
            </defs>
            <path class="heart-gift-fill" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="url(#giftHeartGrad)" stroke="#7A1C30" stroke-width="0.35"/>
            <g clip-path="url(#giftHeartClip)">
              <rect x="10.8" y="2" width="2.4" height="20" fill="#FFD700" opacity="0.85"/>
              <rect x="2" y="10.3" width="20" height="2.4" fill="#FFD700" opacity="0.85"/>
            </g>
            <circle cx="9.3" cy="4.3" r="2" fill="#FFF3B0" stroke="#D4AF37" stroke-width="0.35"/>
            <circle cx="14.7" cy="4.3" r="2" fill="#FFF3B0" stroke="#D4AF37" stroke-width="0.35"/>
            <circle cx="12" cy="4.6" r="1.1" fill="#D4AF37"/>
          </svg>
        </div>
        <p class="heart-gift-hint">Tap the heart</p>
      `;
      letterContainer.insertAdjacentElement('afterend', wrap);

      const modal = document.createElement('div');
      modal.className = 'gift-reveal-modal';
      modal.id = 'gift-reveal-modal';
      modal.innerHTML = `
        <div class="gift-reveal-card">
          <div class="gift-reveal-heart">♡</div>
          <h3 class="gift-reveal-title">A Little Something For You</h3>
          <p class="gift-reveal-compliment" id="gift-reveal-compliment"></p>
          <p class="gift-reveal-message" id="gift-reveal-message"></p>
          <button class="gift-reveal-close" id="gift-reveal-close">Close with love ♡</button>
        </div>`;
      document.body.appendChild(modal);

      const box = $('#heart-gift-box');
      const openGift = () => {
        if (!box || box.classList.contains('opened')) return;
        box.classList.add('opened');
        this.audio.playMagic();

        const compEl = $('#gift-reveal-compliment');
        const msgEl = $('#gift-reveal-message');
        if (compEl) compEl.textContent = this.content.getChapterMessage('giftBox', 'compliment');
        if (msgEl) msgEl.textContent = this.content.getChapterMessage('giftBox', 'message');

        setTimeout(() => modal.classList.add('active'), 450);
      };

      if (box) {
        box.addEventListener('click', openGift);
        box.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGift(); }
        });
      }

      const closeBtn = $('#gift-reveal-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => modal.classList.remove('active'));
      }
    }

    // ─── Teddy Companion (floating guide, real gif) ──────────
    _setupTeddyCompanion() {
      const companion = $('#teddy-companion');
      const mainEl = $('#teddy-main');
      const speechEl = $('#teddy-speech');
      if (!companion || !mainEl || mainEl.querySelector('img')) return;

      const img = document.createElement('img');
      img.src = GIFS.teddy;
      img.alt = 'A little teddy bear companion sending love';
      img.loading = 'lazy';
      mainEl.appendChild(img);

      const messages = this.content.teddyMessages || [];
      let msgIndex = 0;

      const showMessage = () => {
        if (!speechEl || !messages.length) return;
        speechEl.textContent = messages[msgIndex % messages.length];
        msgIndex++;
        speechEl.classList.add('visible');
        setTimeout(() => speechEl.classList.remove('visible'), this.content.teddyMessageDuration);
      };

      setTimeout(() => {
        companion.classList.add('visible');
        showMessage();
        setInterval(showMessage, this.content.teddyInterval);
      }, 3500);

      mainEl.addEventListener('click', () => {
        mainEl.classList.remove('teddy-jump');
        void mainEl.offsetWidth; // restart the animation
        mainEl.classList.add('teddy-jump');
        this.audio.playSparkle();
        showMessage();
      });
    }

    // ─── Chapter 10: little blush sticker on the finale card ─
    _addCelebrationGif() {
      const card = $('#birthday-compliment-card');
      if (!card || card.querySelector('.compliment-gif')) return;

      const gif = document.createElement('img');
      gif.className = 'compliment-gif';
      gif.src = GIFS.blush;
      gif.alt = 'A shy little cat blushing with joy';
      gif.loading = 'lazy';

      const title = card.querySelector('.compliment-title');
      if (title) title.insertAdjacentElement('afterend', gif);
      else card.insertBefore(gif, card.firstChild);
    }

    // ─── Chapter progress dots: click-to-scroll + active state ─
    _setupChapterNav() {
      const dots = $$('.chapter-dot');
      if (!dots.length) return;

      dots.forEach(dot => {
        const target = $(`#chapter-${dot.dataset.chapter}`);
        if (!target) return;
        const go = () => target.scrollIntoView({ behavior: 'smooth' });
        dot.addEventListener('click', go);
        dot.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        });
      });

      const sections = $$('.chapter');
      if (!sections.length) return;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const num = entry.target.dataset.chapter;
          dots.forEach(d => d.classList.toggle('active', d.dataset.chapter === num));
        });
      }, { threshold: 0.5 });
      sections.forEach(s => observer.observe(s));
    }

    _setupControls() {
      const audioBtn = $('#btn-audio');
      if (audioBtn) {
        audioBtn.addEventListener('click', async () => {
          await this.audio.init();
          const muted = this.audio.toggleMute();
          audioBtn.classList.toggle('muted', muted);
        });
      }

      const fsBtn = $('#btn-fullscreen');
      if (fsBtn) {
        fsBtn.addEventListener('click', () => {
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.();
          } else {
            document.exitFullscreen?.();
          }
        });
      }
    }

    _dismissLoading() {
      const screen = $('#loading-screen');
      if (screen) {
        screen.classList.add('hidden');
        setTimeout(() => { screen.style.display = 'none'; }, 1000);
      }

      const controls = $('#ui-controls');
      if (controls) controls.classList.add('visible');

      const progress = $('#chapter-progress');
      if (progress) progress.classList.add('visible');

      const msg = $('#ch1-message');
      if (msg) this.animation.fadeIn(msg);

      const continuePrompt = $('#ch1-continue');
      if (continuePrompt) continuePrompt.classList.add('visible');

      const scrollPrompt = $('#scroll-prompt');
      if (scrollPrompt) scrollPrompt.classList.add('visible');
    }

    _startLoop() {
      const render = (time) => {
        this.fps.tick(time);
        this.particles.update(0.016, time * 0.001);
        this.scene.render();
        requestAnimationFrame(render);
      };
      requestAnimationFrame(render);
    }
  }

  // Auto-init on DOMContentLoaded
  window.addEventListener('DOMContentLoaded', () => {
    window.app = new BirthdayExperience();
    window.app.init();
  });
})();
