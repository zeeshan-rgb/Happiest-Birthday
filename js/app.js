/**
 * ═══════════════════════════════════════════════════════════════
 * APP.JS — Main Orchestrator
 * The heart of the birthday experience. Initializes all engines,
 * manages chapter lifecycle, coordinates the RAF loop, and
 * wires everything together into a cohesive interactive story.
 * ═══════════════════════════════════════════════════════════════
 */

import * as THREE from 'three';

import { ContentEngine } from './core/ContentEngine.js';
import { AudioEngine } from './core/AudioEngine.js';
import { InteractionEngine } from './core/InteractionEngine.js';
import { ParticleEngine } from './core/ParticleEngine.js';
import { AnimationEngine } from './core/AnimationEngine.js';
import { SceneManager } from './core/SceneManager.js';
import { TeddyCompanion } from './companions/TeddyCompanion.js';
import { EasterEggs } from './companions/EasterEggs.js';
import { ChapterTransitions } from './transitions/ChapterTransitions.js';
import { ResponsiveManager } from './ResponsiveManager.js';
import { FPSMonitor, createLoadingTracker } from './utils/performance.js';
import { $, $$, prefersReducedMotion, isTouchDevice } from './utils/dom.js';
import { randomRange, randomPick } from './utils/math.js';
import { teddySvg, moonSvg, treeSvg, leafSvg, lanternSvg, envelopeSvg } from './assets/svg.js';


/**
 * ═══════════════════════════════════════════════════════════════
 * MAIN APPLICATION CLASS
 * ═══════════════════════════════════════════════════════════════
 */
class BirthdayExperience {
  constructor() {
    // ─── Core Engines ──────────────────────────────────────
    this.content = new ContentEngine();
    this.audio = null;        // Initialized after config loads
    this.interaction = new InteractionEngine();
    this.particles = new ParticleEngine(THREE);
    this.animation = new AnimationEngine();
    this.scene = null;        // Initialized after DOM ready

    // ─── Phase 2: Support Systems ──────────────────────────
    this.teddy = null;        // TeddyCompanion (initialized after config)
    this.easterEggs = null;   // EasterEggs system
    this.transitions = null;  // ChapterTransitions
    this.responsive = null;   // ResponsiveManager

    // ─── State ─────────────────────────────────────────────
    this.currentChapter = 0;
    this.isReady = false;
    this.isStarted = false;
    this.chapters = [];       // Chapter controller instances
    this._rafId = null;
    this._lastTime = 0;

    // ─── Performance ───────────────────────────────────────
    this.fps = new FPSMonitor({
      lowFPSThreshold: 25,
      onLowFPS: (fps) => this._onLowFPS(fps)
    });

    // ─── Lenis ─────────────────────────────────────────────
    this.lenis = null;

    // ─── Teddy (legacy inline — now delegated to TeddyCompanion) ──
    this._teddyTimer = null;
    this._teddyMessageIndex = 0;

    // ─── Loading ───────────────────────────────────────────
    this._loadingBar = null;
    this._loadingStatus = null;
  }

  // ═══════════════════════════════════════════════════════════
  // INITIALIZATION
  // ═══════════════════════════════════════════════════════════

  /**
   * Boot the entire experience.
   */
  async init() {
    console.log('✨ Birthday Experience — Starting...');

    this._loadingBar = $('#loading-bar');
    this._loadingStatus = $('#loading-status');

    const tracker = createLoadingTracker(8, (progress, name) => {
      if (this._loadingBar) {
        this._loadingBar.style.width = `${progress * 100}%`;
      }
      if (this._loadingStatus && name) {
        this._loadingStatus.textContent = name;
      }
    });

    try {
      // Step 1: Load config
      this._loadingStatus.textContent = 'Loading your story...';
      await this.content.load();
      this.content.applyCSSColors();
      tracker.step('Story loaded');

      // Step 2: Initialize Audio Engine
      this.audio = new AudioEngine(this.content.audioConfig);
      tracker.step('Audio prepared');

      // Step 3: Initialize Interaction Engine
      this.interaction.init();
      this.interaction.setIdleTimeout(this.content.idleTimeout);
      this.interaction.setLongPressThreshold(this.content.longPressThreshold);
      tracker.step('Interactions ready');

      // Step 4: Initialize Scene Manager
      this.scene = new SceneManager(document.body, THREE);
      tracker.step('Universe created');

      // Step 5: Initialize Animation Engine
      this.animation.init();
      tracker.step('Animations loaded');

      // Step 6: Setup Lenis
      this._initLenis();
      tracker.step('Smooth scroll ready');

      // Step 7: Populate content
      this._populateContent();
      tracker.step('Content written');

      // Step 8: Setup initial chapter
      this._initChapter1();
      tracker.step('Stars aligned');

      // Wire up UI controls
      this._setupControls();

      // Setup teddy companion (Phase 2: TeddyCompanion AI)
      this._setupTeddyCompanion();
      this.teddy = new TeddyCompanion(
        {
          messageDuration: this.content.teddyMessageDuration,
          idleShowThreshold: 30
        },
        { audio: this.audio, animation: this.animation }
      );
      this.teddy.init();

      // Easter Eggs (Phase 2)
      this.easterEggs = new EasterEggs({
        audio: this.audio,
        animation: this.animation,
        onFound: (egg, found, total) => {
          console.log(`🥚 ${found}/${total} secrets discovered!`);
          this.teddy?.say(`You found a secret! (${found}/${total})`, 4000);
        }
      });
      this.easterEggs.init();

      // Chapter Transitions (Phase 2)
      this.transitions = new ChapterTransitions({ audio: this.audio });
      this.transitions.init();

      // Responsive Manager (Phase 2)
      this.responsive = new ResponsiveManager({
        scene: this.scene,
        particles: this.particles,
        animation: this.animation
      });
      this.responsive.init();

      // Setup loading screen stars
      this._createLoadingStars();

      // Start render loop
      this.isReady = true;
      this.fps.start();
      this._startLoop();

      // Dismiss loading screen after a brief moment
      setTimeout(() => this._dismissLoading(), 1500);

      console.log('✨ Birthday Experience — Ready!');

    } catch (error) {
      console.error('Failed to initialize:', error);
      this._dismissLoading();
    }
  }

  // ─── Lenis Setup ────────────────────────────────────────────

  /** @private Initialize Lenis smooth scroll synced with GSAP. */
  _initLenis() {
    if (typeof Lenis === 'undefined') {
      console.warn('[App] Lenis not available');
      return;
    }

    this.lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      smoothWheel: true,
      autoRaf: false
    });

    // Sync with GSAP ticker
    gsap.ticker.add((time) => {
      this.lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    // Update ScrollTrigger on Lenis scroll
    this.lenis.on('scroll', () => {
      if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.update();
      }
    });
  }

  // ─── Content Population ─────────────────────────────────────

  /** @private Fill DOM elements with content from config. */
  _populateContent() {
    const c = this.content;

    // Chapter 1
    const ch1Msg = $('#ch1-message');
    if (ch1Msg) ch1Msg.textContent = c.getChapterMessage('chapter1', 'message');
    const ch1Prompt = $('#ch1-prompt-text');
    if (ch1Prompt) ch1Prompt.textContent = c.getChapterMessage('chapter1', 'continuePrompt');

    // Chapter 2 messages
    const ch2Container = $('#ch2-messages');
    if (ch2Container) {
      const messages = c.getChapter('chapter2').messages ?? [];
      messages.forEach((msg, i) => {
        const p = document.createElement('p');
        p.className = 'constellation-message';
        p.id = `ch2-msg-${i}`;
        p.textContent = msg;
        p.style.minHeight = '60vh';
        p.style.display = 'flex';
        p.style.alignItems = 'center';
        p.style.justifyContent = 'center';
        ch2Container.appendChild(p);
      });
    }

    // Chapter 3
    const ch3Msg = $('#ch3-message');
    if (ch3Msg) ch3Msg.textContent = c.getChapterMessage('chapter3', 'message');

    // Chapter 4
    const ch4Title = $('#ch4-title');
    if (ch4Title) ch4Title.textContent = c.getChapterMessage('chapter4', 'title');

    // Chapter 5
    const ch5Title = $('#ch5-title');
    if (ch5Title) ch5Title.textContent = c.getChapterMessage('chapter5', 'title');
    this._buildMemoryBook();

    // Chapter 6
    const ch6Inst = $('#ch6-instruction');
    if (ch6Inst) ch6Inst.textContent = c.getChapterMessage('chapter6', 'instruction');
    this._setupInteractiveStars();

    // Chapter 8
    const ch8Msg = $('#ch8-message');
    if (ch8Msg) ch8Msg.textContent = c.getChapterMessage('chapter8', 'message');
    this._buildFlowerField();

    // Chapter 9
    const ch9Msg = $('#ch9-message');
    if (ch9Msg) ch9Msg.textContent = c.getChapterMessage('chapter9', 'message');

    // Chapter 10 — Letter
    const letterText = $('#ch10-letter-text');
    if (letterText) {
      const lines = c.getChapterMessage('chapter10', 'letterContent') ?? [];
      letterText.innerHTML = lines.map(line =>
        line === '' ? '<br>' : `<p>${line}</p>`
      ).join('');
    }
    const finalMsg = $('#ch10-final');
    if (finalMsg) finalMsg.textContent = c.getChapterMessage('chapter10', 'finalMessage');

    // ─── Inject SVG Assets ──────────────────────────────────
    // Moon for Chapter 10
    const moonEl = $('#ch10-moon');
    if (moonEl) moonEl.innerHTML = moonSvg();

    // Tree SVG base for Chapter 7
    const treeContainer = $('#tree-container');
    if (treeContainer && treeContainer.children.length === 0) {
      const treeBg = document.createElement('div');
      treeBg.className = 'tree-svg-base';
      treeBg.innerHTML = treeSvg();
      treeBg.style.cssText = `
        position: absolute; bottom: 0; left: 50%;
        transform: translateX(-50%);
        width: min(90%, 400px); height: auto;
        opacity: 0.85; pointer-events: none; z-index: 1;
      `;
      treeContainer.appendChild(treeBg);
    }

    // Envelope/Seal for Chapter 10
    const sealEl = $('.wax-seal');
    if (sealEl && sealEl.children.length === 0) {
      sealEl.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40">
        <circle cx="20" cy="20" r="18" fill="var(--color-rose-gold)" />
        <circle cx="20" cy="20" r="14" fill="var(--color-rose-gold-light)" />
        <path d="M16 17 Q16 13 20 13 Q24 13 24 17 L20 25 Z" fill="var(--color-ivory)" opacity="0.8" />
      </svg>`;
    }

    // Page title
    document.title = `${c.title} ✨`;
  }

  // ─── UI Controls ────────────────────────────────────────────

  /** @private Wire up UI buttons. */
  _setupControls() {
    // Audio toggle
    const audioBtn = $('#btn-audio');
    if (audioBtn) {
      audioBtn.addEventListener('click', async () => {
        if (!this.audio._initialized) {
          await this.audio.init();
          this.audio.startNatureAmbience();
        }
        const muted = this.audio.toggleMute();
        audioBtn.classList.toggle('muted', muted);
        audioBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');

        // Update icon
        const icon = $('#audio-icon');
        if (icon) {
          icon.setAttribute('d', muted
            ? 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z'
            : 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z'
          );
        }
      });
    }

    // Fullscreen toggle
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

    // Chapter 1 continue button
    const continueBtn = $('#ch1-continue .pulse-circle');
    if (continueBtn) {
      continueBtn.addEventListener('click', () => this._startExperience());
      continueBtn.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' || e.key === ' ') this._startExperience();
      });
    }
  }

  // ─── Loading Screen ─────────────────────────────────────────

  /** @private Create decorative stars in the loading screen. */
  _createLoadingStars() {
    const container = $('.loading-stars');
    if (!container) return;

    for (let i = 0; i < 30; i++) {
      const star = document.createElement('div');
      star.className = 'loading-star';
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 100}%`;
      star.style.animationDelay = `${Math.random() * 3}s`;
      star.style.width = `${1 + Math.random() * 2}px`;
      star.style.height = star.style.width;
      container.appendChild(star);
    }
  }

  /** @private Dismiss the loading screen. */
  _dismissLoading() {
    const screen = $('#loading-screen');
    if (screen) {
      screen.classList.add('hidden');
      setTimeout(() => {
        screen.style.display = 'none';
      }, 1500);
    }

    // Show UI controls
    const controls = $('#ui-controls');
    if (controls) controls.classList.add('visible');

    // Show chapter progress
    const progress = $('#chapter-progress');
    if (progress) progress.classList.add('visible');

    // Animate Chapter 1 entrance
    this._enterChapter1();
  }

  // ─── Chapter 1: Starfield ──────────────────────────────────

  /** @private Initialize Chapter 1 starfield. */
  _initChapter1() {
    const { scene, camera } = this.scene.createChapterScene('ch1', {
      cameraZ: 30
    });
    this.scene.setActiveScene('ch1');

    // Create starfield particle system
    const isMobile = isTouchDevice();
    const starCount = this.content.getParticleCount('starCount', isMobile);

    const stars = this.particles.createSystem('ch1-stars', {
      count: starCount,
      scene,
      type: 'star',
      physics: {
        turbulence: 0.1
      }
    });

    // Fill with stars/hearts using pink, red, and white palette
    const visibleSize = this.scene.getVisibleSize(0);
    stars.fillStars(starCount, Math.max(visibleSize.width, visibleSize.height) * 0.8);

    // Apply pink, red, and soft white colors to particles
    const pinkRedPalette = [
      [0.9, 0.22, 0.27],   // Crimson Red
      [1.0, 0.3, 0.55],    // Bright Pink
      [1.0, 0.52, 0.63],   // Rose Pink
      [1.0, 0.75, 0.82],   // Soft Blush Pink
      [1.0, 0.95, 0.97]    // Pearl White
    ];

    for (let i = 0; i < stars.activeCount; i++) {
      const col = randomPick(pinkRedPalette);
      stars._colors[i * 3] = col[0];
      stars._colors[i * 3 + 1] = col[1];
      stars._colors[i * 3 + 2] = col[2];
      stars._sizes[i] = randomRange(6, 16);
    }
    stars.geometry.attributes.aColor.needsUpdate = true;
    stars.geometry.attributes.aSize.needsUpdate = true;

    // Create cursor trail system
    const cursorTrail = this.particles.createSystem('ch1-cursor', {
      count: 200,
      scene,
      type: 'sparkle',
      physics: {
        gravity: -0.3,
        friction: 0.96,
        turbulence: 0.5
      }
    });

    // Emit particles at cursor position
    this.interaction.on('move', (e) => {
      if (this.currentChapter !== 1) return;

      const worldPos = this.scene.screenToWorld(e.x, e.y);
      const colors = [
        [0.9, 0.22, 0.27],    // Crimson Red
        [1.0, 0.3, 0.55],     // Bright Pink
        [1.0, 0.75, 0.82],    // Rose Pink
        [1.0, 0.95, 0.97]     // Pearl White
      ];

      cursorTrail.emit({
        x: worldPos.x + randomRange(-0.3, 0.3),
        y: worldPos.y + randomRange(-0.3, 0.3),
        z: randomRange(-1, 1),
        vx: randomRange(-0.5, 0.5),
        vy: randomRange(0.3, 1.5),
        vz: randomRange(-0.2, 0.2),
        life: randomRange(0.8, 2),
        size: randomRange(2, 5),
        color: randomPick(colors)
      });
    });
  }

  /** @private Animate Chapter 1 entrance. */
  _enterChapter1() {
    const message = $('#ch1-message');
    const continuePrompt = $('#ch1-continue');

    if (message) {
      message.classList.add('visible');
      this.animation.assembleLetters(message, {
        duration: 1.5,
        stagger: 0.03,
        delay: 0.2,
        onComplete: () => {
          if (continuePrompt) continuePrompt.classList.add('visible');
        }
      });
    }

    if (continuePrompt) {
      setTimeout(() => continuePrompt.classList.add('visible'), 1200);
    }
  }

  /** @private Start the full experience after user interaction. */
  async _startExperience() {
    if (this.isStarted) return;
    this.isStarted = true;

    // Initialize audio on first interaction
    await this.audio.init();
    this.audio.startNatureAmbience();
    this.audio.playMagic();

    // Hide continue prompt
    const continuePrompt = $('#ch1-continue');
    if (continuePrompt) {
      this.animation.fadeOut(continuePrompt, { duration: 0.8 });
    }

    // Show scroll prompt
    setTimeout(() => {
      const scrollPrompt = $('#scroll-prompt');
      if (scrollPrompt) scrollPrompt.classList.add('visible');
    }, 2000);

    // Setup scroll-triggered chapter transitions
    this._setupScrollChapters();

    // Enable Lenis scrolling
    if (this.lenis) {
      document.body.classList.remove('no-scroll');
    }

    this.currentChapter = 1;
    console.log('✨ Experience started!');
  }

  // ─── Scroll Chapter Setup ──────────────────────────────────

  /** @private Setup ScrollTrigger for each chapter. */
  _setupScrollChapters() {
    if (typeof ScrollTrigger === 'undefined') return;

    // Chapter 2: Constellation messages appear on scroll
    const ch2Messages = $$('.constellation-message');
    ch2Messages.forEach((msg, i) => {
      this.animation.createScrollAnimation(msg, {
        name: `ch2-msg-${i}`,
        start: 'top 80%',
        end: 'top 30%',
        scrub: false,
        onEnter: () => {
          this.animation.assembleLetters(msg, {
            duration: 1.5,
            stagger: 0.03
          });
          this.audio?.playChime();
          this.currentChapter = 2;
          this._updateChapterDots(2);
        }
      });
    });

    // Chapter 3–10: Simple enter triggers
    for (let i = 3; i <= 10; i++) {
      const section = $(`#chapter-${i}`);
      if (!section) continue;

      this.animation.createScrollAnimation(section, {
        name: `ch${i}-enter`,
        start: 'top 60%',
        end: 'bottom 40%',
        scrub: false,
        onEnter: () => {
          this._onChapterEnter(i);
        },
        onEnterBack: () => {
          this._onChapterEnter(i);
        }
      });
    }

    // Refresh after setup
    setTimeout(() => this.animation.refresh(), 500);
  }

  /** @private Handle entering a new chapter. */
  _onChapterEnter(chapterNum) {
    if (this.currentChapter === chapterNum) return;

    const prevChapter = this.currentChapter;
    this.currentChapter = chapterNum;
    this._updateChapterDots(chapterNum);

    console.log(`📖 Entering Chapter ${chapterNum}`);

    // Notify Phase 2 systems
    this.teddy?.onChapterChange(chapterNum);

    // Play chapter transition effect (async, non-blocking)
    if (prevChapter > 0) {
      this.transitions?.play(prevChapter, chapterNum);
    }

    // Chapter-specific entrance animations
    switch (chapterNum) {
      case 3:
        this._enterChapter3();
        break;
      case 4:
        this._enterChapter4();
        break;
      case 5:
        this._enterChapter5();
        break;
      case 6:
        this._enterChapter6();
        break;
      case 7:
        this._enterChapter7();
        break;
      case 8:
        this._enterChapter8();
        break;
      case 9:
        this._enterChapter9();
        break;
      case 10:
        this._enterChapter10();
        break;
    }
  }

  // ─── Chapter Enter Animations ────────────────────────────────

  _enterChapter3() {
    const msg = $('#ch3-message');
    if (msg) this.animation.fadeIn(msg, { delay: 0.5, duration: 2 });
    this.audio?.playMagic();
  }

  _enterChapter4() {
    const title = $('#ch4-title');
    if (title) this.animation.fadeIn(title, { delay: 0.3, duration: 1.5 });

    // Create lantern particles
    const container = $('#canvas-ch4');
    if (container) {
      const { scene } = this.scene.createChapterScene('ch4', { cameraZ: 40 });
      const lanterns = this.particles.createSystem('ch4-lanterns', {
        count: 200,
        scene,
        type: 'star',
        physics: {
          gravity: -0.5, // Rise upward
          turbulence: 0.3,
          wind: { x: 0.1, y: 0 }
        }
      });

      // Continuously emit lanterns
      const emitLantern = () => {
        if (this.currentChapter !== 4) return;
        const visibleSize = this.scene.getVisibleSize(0);
        lanterns.emit({
          x: randomRange(-visibleSize.width * 0.4, visibleSize.width * 0.4),
          y: -visibleSize.height * 0.5,
          z: randomRange(-5, 5),
          vx: randomRange(-0.2, 0.2),
          vy: randomRange(1, 3),
          life: randomRange(6, 12),
          size: randomRange(4, 8),
          color: [1, 0.75, 0.4] // Warm lantern glow
        });
        this.audio?.playSparkle();
        setTimeout(emitLantern, randomRange(200, 600));
      };
      setTimeout(emitLantern, 500);
    }
  }

  _enterChapter5() {
    const title = $('#ch5-title');
    if (title) this.animation.fadeIn(title, { delay: 0.3, duration: 1.5 });
  }

  _enterChapter6() {
    const instruction = $('#ch6-instruction');
    if (instruction) {
      this.animation.fadeIn(instruction, { delay: 0.5 });
    }

    // Setup interactive star placement
    this._setupInteractiveStars();
  }

  _enterChapter7() {
    this._buildMagicalTree();
    this.audio?.playMagic();
  }

  _enterChapter8() {
    const msg = $('#ch8-message');
    if (msg) this.animation.fadeIn(msg, { delay: 0.5, duration: 2 });
    this._buildFlowerField();

    // Create petal particles
    const { scene } = this.scene.createChapterScene('ch8', { cameraZ: 30 });
    const petals = this.particles.createSystem('ch8-petals', {
      count: 100,
      scene,
      type: 'petal',
      physics: {
        gravity: 0.3,
        turbulence: 0.8,
        windX: 0.3,
        friction: 0.99,
        cursorForce: 2
      }
    });

    // Emit petals continuously
    const emitPetal = () => {
      if (this.currentChapter !== 8) return;
      const visibleSize = this.scene.getVisibleSize(0);
      const pinkColors = [
        [0.96, 0.63, 0.75],
        [0.9, 0.7, 0.8],
        [0.95, 0.8, 0.85],
        [0.85, 0.65, 0.78]
      ];
      petals.emit({
        x: randomRange(-visibleSize.width * 0.5, visibleSize.width * 0.5),
        y: visibleSize.height * 0.5,
        z: randomRange(-3, 3),
        vx: randomRange(-0.5, 0.5),
        vy: randomRange(-0.5, -1.5),
        life: randomRange(4, 8),
        size: randomRange(3, 7),
        color: randomPick(pinkColors)
      });
      setTimeout(emitPetal, randomRange(100, 300));
    };
    emitPetal();
  }

  _enterChapter9() {
    const msg = $('#ch9-message');
    if (msg) this.animation.fadeIn(msg, { delay: 1, duration: 2 });

    // Launch fireworks periodically
    this._launchFireworks();
  }

  _enterChapter10() {
    // The Grand Finale sequence
    const moon = $('#ch10-moon');
    const letter = $('#ch10-letter');
    const seal = $('#ch10-seal');
    const finalMsg = $('#ch10-final');

    const tl = gsap.timeline({ delay: 1 });

    // Moon rises
    if (moon) {
      tl.to(moon, { opacity: 1, y: -20, duration: 3, ease: 'power2.out' });
    }

    // Letter unfolds
    if (letter) {
      tl.to(letter, {
        opacity: 1,
        scale: 1,
        duration: 2,
        ease: 'power2.out'
      }, '+=1');
    }

    // Wax seal stamps
    if (seal) {
      tl.add(() => this.animation.stampSeal(seal.querySelector('.wax-seal')), '+=0.5');
    }

    // Play heartbeat sound
    tl.add(() => this.audio?.playHeartbeat(), '-=0.5');

    // Final message appears after letter
    if (finalMsg) {
      tl.to(finalMsg, {
        opacity: 1,
        duration: 3,
        ease: 'power2.out'
      }, '+=4');

      tl.add(() => {
        this.audio?.playMagic();

        // Create finale star burst
        const { scene } = this.scene.createChapterScene('ch10', { cameraZ: 30 });
        const stars = this.particles.createSystem('ch10-stars', {
          count: 3000,
          scene,
          type: 'star',
          physics: { turbulence: 0.1 }
        });
        const visibleSize = this.scene.getVisibleSize(0);
        stars.fillStars(3000, Math.max(visibleSize.width, visibleSize.height));

        // Shooting star
        setTimeout(() => {
          const shooter = this.particles.createSystem('ch10-shooter', {
            count: 50,
            scene,
            type: 'sparkle',
            physics: { gravity: 0.5, friction: 0.95 }
          });
          for (let i = 0; i < 50; i++) {
            shooter.emit({
              x: -visibleSize.width * 0.5 + i * 0.8,
              y: visibleSize.height * 0.3 - i * 0.3,
              z: 0,
              vx: 8 - i * 0.1,
              vy: -2 + i * 0.05,
              life: 1.5 - i * 0.02,
              size: 4 - i * 0.06,
              color: [1, 0.95, 0.85]
            });
          }
          this.audio?.playSparkle();
        }, 2000);
      }, '+=1');
    }
  }

  // ─── Chapter 5: Love Notes (No Photos) ──────────────────────

  /** @private Build text love note cards for Chapter 5. */
  _buildMemoryBook() {
    const book = $('#memory-book');
    if (!book || book.children.length > 0) return;

    const pages = this.content.getChapter('chapter5').pages ?? [];
    let currentPage = 0;

    pages.forEach((p, i) => {
      const pageEl = document.createElement('div');
      pageEl.className = `book-page ${i > 0 ? 'flipped' : ''}`;
      pageEl.style.zIndex = `${pages.length - i}`;
      pageEl.innerHTML = `
        <h3 class="book-page-title">${p.title}</h3>
        <p class="book-page-text">${p.text}</p>
        <p class="book-page-quote">${p.quote}</p>
      `;
      book.appendChild(pageEl);
    });

    const prevBtn = $('#book-prev');
    const nextBtn = $('#book-next');

    const updateBtns = () => {
      if (prevBtn) prevBtn.disabled = currentPage === 0;
      if (nextBtn) nextBtn.disabled = currentPage === pages.length - 1;
    };
    updateBtns();

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (currentPage < pages.length - 1) {
          const pageEls = book.querySelectorAll('.book-page');
          if (pageEls[currentPage]) pageEls[currentPage].classList.add('flipped');
          currentPage++;
          updateBtns();
          this.audio?.playPageTurn();
        }
      });
    }

    if (prevBtn) {
      prevBtn.disabled = true;
      prevBtn.addEventListener('click', () => {
        if (currentPage > 0) {
          currentPage--;
          const pageEls = book.querySelectorAll('.book-page');
          if (pageEls[currentPage]) pageEls[currentPage].classList.remove('flipped');
          updateBtns();
          this.audio?.playPageTurn();
        }
      });
    }
  }

  // ─── Chapter 6: 18 Hearts of Compliments ─────────────────────

  /** @private Setup Chapter 6 with 18 heart compliment buttons. */
  _setupInteractiveStars() {
    const container = $('#ch6-hearts-grid');
    if (!container || container.children.length > 0) return;

    const compliments = this.content.getChapter('chapter6').compliments ?? [];

    // Create modal if not existing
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
      const heart = document.createElement('div');
      heart.className = 'compliment-heart';
      heart.innerHTML = `<span class="compliment-heart-num">${i + 1}</span>`;
      heart.setAttribute('role', 'button');
      heart.setAttribute('tabindex', '0');
      heart.setAttribute('aria-label', `Heart ${i + 1}`);

      heart.addEventListener('click', () => {
        heart.classList.add('opened');
        this.audio?.playChime();

        const modalText = $('#compliment-modal-text');
        if (modalText) modalText.textContent = comp;
        modal.classList.add('active');

        // Burst sparkles at heart position
        const rect = heart.getBoundingClientRect();
        const worldPos = this.scene.screenToWorld(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2
        );
        const cursorSystem = this.particles.getSystem('ch1-cursor');
        if (cursorSystem) {
          cursorSystem.burst(15, {
            x: worldPos.x, y: worldPos.y,
            minSpeed: 1, maxSpeed: 3,
            minLife: 0.5, maxLife: 1.5,
            minSize: 3, maxSize: 7,
            color: [1, 0.2, 0.4]
          });
        }
      });

      container.appendChild(heart);
    });
  }

  // ─── Chapter 8: 2D Flower Field ──────────────────────────────

  /** @private Build 2D SVG flower field at the bottom of Chapter 8. */
  _buildFlowerField() {
    const container = $('#ch8-field');
    if (!container || container.children.length > 0) return;

    const flowerColors = ['#E63946', '#FF758F', '#FF4D6D', '#FF85A1', '#FFC2D1'];

    for (let i = 0; i < 35; i++) {
      const flower = document.createElement('div');
      flower.className = 'field-flower';
      flower.style.animationDelay = `${Math.random() * 2}s`;
      flower.style.height = `${40 + Math.random() * 80}px`;

      const color = randomPick(flowerColors);
      flower.innerHTML = `
        <svg width="28" height="28" viewBox="0 0 40 40">
          <circle cx="20" cy="12" r="7" fill="${color}" />
          <circle cx="12" cy="20" r="7" fill="${color}" />
          <circle cx="28" cy="20" r="7" fill="${color}" />
          <circle cx="20" cy="28" r="7" fill="${color}" />
          <circle cx="20" cy="20" r="5" fill="#FFE6EA" />
        </svg>
        <div style="width:3px; height:100%; background:#4A7C59; border-radius:2px;"></div>
      `;
      container.appendChild(flower);
    }
  }

  /** @private Draw stars and connecting lines on canvas. */
  _drawInteractiveStars(ctx, stars, width, height) {
    ctx.clearRect(0, 0, width, height);

    // Draw connecting lines
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.3)';
    ctx.lineWidth = 1;
    for (let i = 1; i < stars.length; i++) {
      ctx.beginPath();
      ctx.moveTo(stars[i - 1].x, stars[i - 1].y);
      ctx.lineTo(stars[i].x, stars[i].y);
      ctx.stroke();
    }

    // Draw star points
    stars.forEach(star => {
      // Glow
      const gradient = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, 12);
      gradient.addColorStop(0, 'rgba(255, 248, 240, 0.8)');
      gradient.addColorStop(0.5, 'rgba(212, 175, 55, 0.3)');
      gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(star.x, star.y, 12, 0, Math.PI * 2);
      ctx.fill();

      // Core
      ctx.fillStyle = '#FFF8F0';
      ctx.beginPath();
      ctx.arc(star.x, star.y, 2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /** @private Build the magical tree for Chapter 7. */
  _buildMagicalTree() {
    const container = $('#tree-container');
    if (!container || container.querySelector('canvas')) return;

    const reasons = this.content.getChapter('chapter7').reasons ?? [];
    const containerRect = container.getBoundingClientRect();

    // Draw trunk and branches using canvas
    const canvas = document.createElement('canvas');
    canvas.width = containerRect.width || 800;
    canvas.height = containerRect.height || 600;
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    this._drawTree(ctx, canvas.width, canvas.height);

    // Place interactive heart leaves
    reasons.forEach((reason, i) => {
      const angle = (i / reasons.length) * Math.PI * 1.4 - Math.PI * 0.7;
      const radius = 90 + Math.random() * 140;
      const centerX = canvas.width * 0.5;
      const centerY = canvas.height * 0.35;

      const leaf = document.createElement('div');
      leaf.className = 'tree-leaf';
      leaf.style.left = `${centerX + Math.cos(angle) * radius}px`;
      leaf.style.top = `${centerY + Math.sin(angle) * radius * 0.6}px`;
      leaf.style.width = '24px';
      leaf.style.height = '24px';
      leaf.style.background = randomPick(['#FF4D6D', '#E63946', '#FF758F', '#FF85A1']);
      leaf.style.borderRadius = '50% 50% 0 50%';
      leaf.style.transform = `rotate(${Math.random() * 60 - 30}deg)`;
      leaf.setAttribute('role', 'button');
      leaf.setAttribute('tabindex', '0');
      leaf.setAttribute('aria-label', reason);

      const textEl = document.createElement('div');
      textEl.className = 'tree-leaf-text';
      textEl.textContent = reason;
      leaf.appendChild(textEl);

      leaf.addEventListener('click', () => {
        leaf.classList.toggle('active');
        this.audio?.playChime();

        // Sparkle burst at leaf position
        const rect = leaf.getBoundingClientRect();
        const worldPos = this.scene.screenToWorld(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2
        );

        const cursorSystem = this.particles.getSystem('ch1-cursor');
        if (cursorSystem) {
          cursorSystem.burst(12, {
            x: worldPos.x, y: worldPos.y,
            minSpeed: 0.5, maxSpeed: 2,
            minLife: 0.5, maxLife: 1.5,
            minSize: 3, maxSize: 7,
            color: [1, 0.3, 0.5]
          });
        }
      });

      container.appendChild(leaf);
    });
  }

  /** @private Draw a stylized cherry blossom tree trunk/branches on canvas. */
  _drawTree(ctx, width, height) {
    const centerX = width * 0.5;
    const trunkBottom = height * 0.85;
    const trunkTop = height * 0.35;

    // Trunk
    ctx.strokeStyle = '#801F38';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(centerX, trunkBottom);
    ctx.quadraticCurveTo(centerX - 5, (trunkBottom + trunkTop) * 0.5, centerX, trunkTop);
    ctx.stroke();

    // Branches
    ctx.lineWidth = 5;
    const branchAngles = [-0.8, -0.4, 0.3, 0.7, -0.6, 0.5];
    const branchHeights = [0.4, 0.45, 0.5, 0.42, 0.55, 0.48];

    branchAngles.forEach((angle, i) => {
      const startY = height * branchHeights[i];
      const len = 70 + Math.random() * 50;

      ctx.strokeStyle = randomPick(['#900C3F', '#A22C4B', '#B74352']);
      ctx.lineWidth = 4 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(centerX, startY);
      ctx.quadraticCurveTo(
        centerX + Math.cos(angle) * len * 0.5,
        startY + Math.sin(angle) * len * 0.3 - 15,
        centerX + Math.cos(angle) * len,
        startY + Math.sin(angle) * len * 0.5
      );
      ctx.stroke();
    });

    // Root pink glow
    const rootGlow = ctx.createRadialGradient(centerX, trunkBottom, 0, centerX, trunkBottom, 100);
    rootGlow.addColorStop(0, 'rgba(255, 117, 143, 0.3)');
    rootGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = rootGlow;
    ctx.beginPath();
    ctx.arc(centerX, trunkBottom, 100, 0, Math.PI * 2);
    ctx.fill();
  }

  /** @private Launch fireworks for Chapter 9. */
  _launchFireworks() {
    if (this.currentChapter !== 9) return;

    const { scene } = this.scene.createChapterScene('ch9', { cameraZ: 35 });
    const fireworks = this.particles.createSystem('ch9-fireworks', {
      count: 500,
      scene,
      type: 'sparkle',
      physics: {
        gravity: 1.5,
        friction: 0.97,
        turbulence: 0.2
      }
    });

    const colors = [
      [1, 0.85, 0.5],       // Gold
      [0.92, 0.7, 0.76],    // Rose
      [0.95, 0.9, 0.8],     // Champagne
      [0.85, 0.78, 0.9],    // Lavender
      [1, 0.95, 0.85]       // Pearl
    ];

    const launch = () => {
      if (this.currentChapter !== 9) return;

      const visibleSize = this.scene.getVisibleSize(0);
      const x = randomRange(-visibleSize.width * 0.3, visibleSize.width * 0.3);
      const y = randomRange(visibleSize.height * 0.05, visibleSize.height * 0.3);
      const color = randomPick(colors);

      fireworks.burst(randomRange(20, 40) | 0, {
        x, y,
        spread: 0.5,
        minSpeed: 2, maxSpeed: 6,
        minLife: 0.8, maxLife: 2,
        minSize: 2, maxSize: 5,
        color
      });

      this.audio?.playFireworkBurst();

      setTimeout(launch, randomRange(800, 2000));
    };

    setTimeout(launch, 500);
  }

  // ─── Teddy Companion ────────────────────────────────────────

  /** @private Setup the floating teddy companion. */
  _setupTeddyCompanion() {
    const teddyEl = $('#teddy-main');
    if (!teddyEl) return;

    // Create inline SVG teddy bear
    teddyEl.innerHTML = this._createTeddySVG();

    // Add idle animations
    const body = teddyEl.querySelector('.teddy-body-group');
    if (body) body.classList.add('teddy-breathing');

    const head = teddyEl.querySelector('.teddy-head-group');
    if (head) head.classList.add('teddy-head-move');

    const eyes = teddyEl.querySelectorAll('.teddy-eye');
    eyes.forEach(eye => eye.classList.add('teddy-blink'));

    // Click interaction
    teddyEl.addEventListener('click', () => {
      teddyEl.classList.add('teddy-jump');
      this.audio?.playSparkle();

      // Remove animation class after it plays
      setTimeout(() => teddyEl.classList.remove('teddy-jump'), 600);

      // Show a random message
      this._showTeddyMessage();
    });

    // Schedule random appearances
    this._scheduleTeddyAppearance();
  }

  /** @private Schedule periodic teddy companion appearances. */
  _scheduleTeddyAppearance() {
    const interval = this.content.teddyInterval;

    this._teddyTimer = setInterval(() => {
      if (!this.isStarted) return;
      this._showTeddyCompanion();
    }, interval);
  }

  /** @private Show the teddy companion. */
  _showTeddyCompanion() {
    const companion = $('#teddy-companion');
    if (!companion) return;

    companion.classList.add('visible');

    // Show a message
    setTimeout(() => this._showTeddyMessage(), 1000);

    // Hide after a while
    setTimeout(() => {
      companion.classList.remove('visible');
    }, this.content.teddyMessageDuration + 3000);
  }

  /** @private Show a teddy speech bubble message. */
  _showTeddyMessage() {
    const speech = $('#teddy-speech');
    if (!speech) return;

    const messages = this.content.teddyMessages;
    if (messages.length === 0) return;

    speech.textContent = messages[this._teddyMessageIndex % messages.length];
    this._teddyMessageIndex++;

    speech.classList.add('visible');

    setTimeout(() => {
      speech.classList.remove('visible');
    }, this.content.teddyMessageDuration);
  }

  /** @private Create inline SVG for teddy bear. */
  _createTeddySVG() {
    const c = this.content.teddyColors;
    return `
      <svg viewBox="0 0 80 100" xmlns="http://www.w3.org/2000/svg">
        <!-- Body -->
        <g class="teddy-body-group" transform-origin="40 70">
          <ellipse cx="40" cy="72" rx="22" ry="24" fill="${c.body || '#C4956A'}" />
          <ellipse cx="40" cy="75" rx="15" ry="16" fill="${c.belly || '#E8D5B7'}" />

          <!-- Arms -->
          <g class="teddy-arm-left">
            <ellipse cx="18" cy="68" rx="8" ry="12" fill="${c.body || '#C4956A'}" transform="rotate(-15, 18, 68)" />
          </g>
          <g class="teddy-arm-right">
            <ellipse cx="62" cy="68" rx="8" ry="12" fill="${c.body || '#C4956A'}" transform="rotate(15, 62, 68)" />
          </g>

          <!-- Legs -->
          <ellipse cx="30" cy="92" rx="10" ry="7" fill="${c.body || '#C4956A'}" />
          <ellipse cx="50" cy="92" rx="10" ry="7" fill="${c.body || '#C4956A'}" />
        </g>

        <!-- Head -->
        <g class="teddy-head-group" transform-origin="40 35">
          <!-- Ears -->
          <g class="teddy-ear-move">
            <circle cx="22" cy="18" r="10" fill="${c.body || '#C4956A'}" />
            <circle cx="22" cy="18" r="6" fill="${c.belly || '#E8D5B7'}" />
          </g>
          <g class="teddy-ear-move-left">
            <circle cx="58" cy="18" r="10" fill="${c.body || '#C4956A'}" />
            <circle cx="58" cy="18" r="6" fill="${c.belly || '#E8D5B7'}" />
          </g>

          <!-- Head shape -->
          <ellipse cx="40" cy="35" rx="20" ry="18" fill="${c.body || '#C4956A'}" />

          <!-- Eyes -->
          <g class="teddy-eye">
            <ellipse cx="33" cy="32" rx="3" ry="3.5" fill="${c.eyes || '#2D1810'}" />
            <circle cx="34" cy="31" r="1" fill="white" opacity="0.6" />
          </g>
          <g class="teddy-eye">
            <ellipse cx="47" cy="32" rx="3" ry="3.5" fill="${c.eyes || '#2D1810'}" />
            <circle cx="48" cy="31" r="1" fill="white" opacity="0.6" />
          </g>

          <!-- Nose -->
          <ellipse cx="40" cy="38" rx="4" ry="3" fill="${c.nose || '#8B4513'}" />

          <!-- Mouth -->
          <path d="M36 41 Q40 45 44 41" stroke="${c.nose || '#8B4513'}" fill="none" stroke-width="1.2" stroke-linecap="round" />

          <!-- Blush -->
          <ellipse cx="28" cy="38" rx="4" ry="2.5" fill="${c.blush || '#F4A0C0'}" opacity="0.3" />
          <ellipse cx="52" cy="38" rx="4" ry="2.5" fill="${c.blush || '#F4A0C0'}" opacity="0.3" />

          <!-- Ribbon/Bow -->
          <g transform="translate(40, 50)">
            <ellipse cx="-6" cy="0" rx="5" ry="3" fill="${c.ribbon || '#B76E79'}" transform="rotate(-20)" />
            <ellipse cx="6" cy="0" rx="5" ry="3" fill="${c.ribbon || '#B76E79'}" transform="rotate(20)" />
            <circle cx="0" cy="0" r="2.5" fill="${c.ribbon || '#B76E79'}" />
          </g>
        </g>
      </svg>
    `;
  }

  // ─── Chapter Progress Dots ──────────────────────────────────

  /** @private Update the chapter progress indicator. */
  _updateChapterDots(activeChapter) {
    const dots = $$('.chapter-dot');
    dots.forEach(dot => {
      const num = parseInt(dot.dataset.chapter);
      dot.classList.remove('active');
      if (num === activeChapter) {
        dot.classList.add('active');
      }
      if (num < activeChapter) {
        dot.classList.add('completed');
      }
    });
  }

  // ─── Performance ────────────────────────────────────────────

  /** @private Handle sustained low FPS. */
  _onLowFPS(fps) {
    console.warn(`[Performance] Low FPS detected: ${fps}. Reducing quality.`);
    // Reduce particle counts
    for (const system of this.particles.systems.values()) {
      system.count = Math.floor(system.count * 0.7);
    }
  }

  // ─── Render Loop ────────────────────────────────────────────

  /** @private Start the main RAF loop. */
  _startLoop() {
    this._lastTime = performance.now();

    const loop = (now) => {
      this._rafId = requestAnimationFrame(loop);

      const delta = Math.min((now - this._lastTime) / 1000, 0.1); // Cap at 100ms
      this._lastTime = now;

      // Update engines
      this.interaction.update(delta);
      this.particles.update(delta);
      this.fps.update(now);

      // Notify teddy of user activity (for idle detection)
      if (!this.interaction.isIdle) {
        this.teddy?.onUserActivity();
      }

      // Update cursor position for particles
      const glCursor = this.interaction.getGLCursor();
      if (this.scene) {
        const worldPos = this.scene.screenToWorld(
          this.interaction.cursor.x,
          this.interaction.cursor.y
        );
        this.particles.setCursorPosition(worldPos.x, worldPos.y, worldPos.z);
      }

      // Render Three.js
      if (this.scene) {
        this.scene.render();
      }
    };

    requestAnimationFrame(loop);
  }

  // ─── Toast Notifications ────────────────────────────────────

  /**
   * Show a toast notification.
   * @param {string} message
   * @param {number} [duration=3000]
   */
  showToast(message, duration = 3000) {
    const toast = $('#toast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('visible');

    setTimeout(() => {
      toast.classList.remove('visible');
    }, duration);
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Dispose all resources.
   */
  dispose() {
    cancelAnimationFrame(this._rafId);
    clearInterval(this._teddyTimer);

    // Dispose Phase 2 systems
    this.teddy?.dispose();
    this.easterEggs?.dispose();
    this.transitions?.dispose();
    this.responsive?.dispose();

    // Dispose core engines
    this.particles.dispose();
    this.animation.dispose();
    this.interaction.dispose();
    this.audio?.dispose();
    this.scene?.dispose();
    this.fps.stop();

    if (this.lenis) {
      this.lenis.destroy();
    }

    console.log('✨ Birthday Experience — Disposed');
  }
}


// ═══════════════════════════════════════════════════════════════
// BOOT
// ═══════════════════════════════════════════════════════════════

const app = new BirthdayExperience();

// Wait for DOM and all scripts to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    // Wait a tick for GSAP/Lenis to be available
    requestAnimationFrame(() => app.init());
  });
} else {
  requestAnimationFrame(() => app.init());
}

// Expose for debugging
window.__birthday = app;
