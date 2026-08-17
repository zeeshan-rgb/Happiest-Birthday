/**
 * ═══════════════════════════════════════════════════════════════
 * CHAPTER TRANSITIONS
 * Custom visual transitions between chapters. Uses GSAP timelines
 * and CSS overlays to create cinematic scene changes:
 * fade-to-black, starfield warp, petal dissolve, ripple reveal.
 * ═══════════════════════════════════════════════════════════════
 */

import { $ } from '../utils/dom.js';
import { randomRange, randomPick } from '../utils/math.js';

/**
 * Available transition types.
 * @readonly
 */
export const TransitionType = {
  FADE: 'fade',
  STARFIELD_WARP: 'starfieldWarp',
  PETAL_DISSOLVE: 'petalDissolve',
  RIPPLE: 'ripple',
  CONSTELLATION_DRAW: 'constellationDraw',
  CURTAIN: 'curtain',
  NONE: 'none'
};

/**
 * Mapping from chapter pairs to transition types.
 * Key format: "fromChapter-toChapter"
 */
const CHAPTER_TRANSITIONS = {
  '1-2': TransitionType.STARFIELD_WARP,
  '2-3': TransitionType.PETAL_DISSOLVE,
  '3-4': TransitionType.FADE,
  '4-5': TransitionType.CONSTELLATION_DRAW,
  '5-6': TransitionType.FADE,
  '6-7': TransitionType.RIPPLE,
  '7-8': TransitionType.PETAL_DISSOLVE,
  '8-9': TransitionType.FADE,
  '9-10': TransitionType.CURTAIN
};


export class ChapterTransitions {
  /**
   * @param {Object} [deps={}]
   * @param {Object} [deps.audio] — AudioEngine reference
   */
  constructor(deps = {}) {
    this.audio = deps.audio ?? null;

    /** @type {boolean} Whether a transition is currently playing */
    this._isTransitioning = false;

    /** @type {HTMLElement|null} Transition overlay element */
    this._overlayEl = null;

    /** @type {HTMLCanvasElement|null} Transition canvas for particle effects */
    this._canvas = null;
    this._ctx = null;

    this._initialized = false;
  }

  // ─── Initialization ─────────────────────────────────────────

  /**
   * Initialize the transition system.
   */
  init() {
    if (this._initialized) return;

    this._overlayEl = $('#chapter-transition');

    // Create a canvas for advanced transitions
    this._canvas = document.createElement('canvas');
    this._canvas.style.cssText = `
      position: fixed; inset: 0; z-index: 25;
      pointer-events: none; opacity: 0;
      width: 100%; height: 100%;
    `;
    document.body.appendChild(this._canvas);
    this._ctx = this._canvas.getContext('2d');

    this._resizeCanvas();
    window.addEventListener('resize', () => this._resizeCanvas());

    this._initialized = true;
    console.log('[ChapterTransitions] Initialized');
  }

  /** @private Resize the canvas to match viewport. */
  _resizeCanvas() {
    if (this._canvas) {
      this._canvas.width = window.innerWidth;
      this._canvas.height = window.innerHeight;
    }
  }

  // ─── Public API ─────────────────────────────────────────────

  /**
   * Play a transition between chapters.
   * @param {number} fromChapter
   * @param {number} toChapter
   * @returns {Promise<void>} Resolves when transition is complete
   */
  async play(fromChapter, toChapter) {
    if (this._isTransitioning) return;
    this._isTransitioning = true;

    const key = `${fromChapter}-${toChapter}`;
    const type = CHAPTER_TRANSITIONS[key] ?? TransitionType.FADE;

    this.audio?.playTransition?.();

    try {
      switch (type) {
        case TransitionType.FADE:
          await this._playFade();
          break;
        case TransitionType.STARFIELD_WARP:
          await this._playStarfieldWarp();
          break;
        case TransitionType.PETAL_DISSOLVE:
          await this._playPetalDissolve();
          break;
        case TransitionType.RIPPLE:
          await this._playRipple();
          break;
        case TransitionType.CONSTELLATION_DRAW:
          await this._playConstellationDraw();
          break;
        case TransitionType.CURTAIN:
          await this._playCurtain();
          break;
        default:
          break;
      }
    } catch (e) {
      console.warn('[ChapterTransitions] Transition error:', e);
    }

    this._isTransitioning = false;
  }

  /**
   * Check if a transition is currently playing.
   * @returns {boolean}
   */
  get isTransitioning() {
    return this._isTransitioning;
  }

  // ─── Transition Implementations ─────────────────────────────

  /** @private Simple fade to black and back. */
  async _playFade() {
    return new Promise(resolve => {
      if (!this._overlayEl || typeof gsap === 'undefined') {
        resolve();
        return;
      }

      const tl = gsap.timeline({ onComplete: resolve });

      tl.to(this._overlayEl, {
        opacity: 1,
        duration: 0.6,
        ease: 'power2.in',
        onStart: () => {
          this._overlayEl.style.pointerEvents = 'all';
        }
      });

      tl.to(this._overlayEl, {
        opacity: 0,
        duration: 0.8,
        delay: 0.3,
        ease: 'power2.out',
        onComplete: () => {
          this._overlayEl.style.pointerEvents = 'none';
        }
      });
    });
  }

  /** @private Starfield warp speed effect. */
  async _playStarfieldWarp() {
    return new Promise(resolve => {
      const canvas = this._canvas;
      const ctx = this._ctx;
      if (!canvas || !ctx) { resolve(); return; }

      canvas.style.opacity = '1';
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      // Create stars
      const stars = Array.from({ length: 200 }, () => ({
        x: randomRange(-w * 0.5, w * 0.5),
        y: randomRange(-h * 0.5, h * 0.5),
        z: randomRange(1, 100),
        color: `rgba(255, ${Math.floor(randomRange(240, 255))}, ${Math.floor(randomRange(230, 250))}, 1)`
      }));

      let frame = 0;
      const totalFrames = 60; // ~1 second at 60fps

      const animate = () => {
        frame++;

        // Clear with trail effect
        ctx.fillStyle = 'rgba(5, 8, 22, 0.3)';
        ctx.fillRect(0, 0, w, h);

        // Accelerating warp speed
        const speed = 2 + (frame / totalFrames) * 30;

        stars.forEach(star => {
          // Move star toward viewer
          star.z -= speed;

          // Wrap around
          if (star.z <= 0) {
            star.z = 100;
            star.x = randomRange(-w * 0.5, w * 0.5);
            star.y = randomRange(-h * 0.5, h * 0.5);
          }

          // Project to 2D
          const scale = 100 / star.z;
          const sx = cx + star.x * scale;
          const sy = cy + star.y * scale;

          // Trail (previous position)
          const prevZ = star.z + speed;
          const prevScale = 100 / prevZ;
          const prevSx = cx + star.x * prevScale;
          const prevSy = cy + star.y * prevScale;

          // Draw streak
          const streakLength = Math.min(Math.hypot(sx - prevSx, sy - prevSy), 100);
          const alpha = Math.min(1, streakLength / 20);

          ctx.strokeStyle = star.color;
          ctx.lineWidth = Math.max(0.5, 2 * scale);
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.moveTo(prevSx, prevSy);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        });

        ctx.globalAlpha = 1;

        if (frame < totalFrames) {
          requestAnimationFrame(animate);
        } else {
          // Fade out the canvas
          const fadeOut = () => {
            ctx.fillStyle = 'rgba(5, 8, 22, 0.15)';
            ctx.fillRect(0, 0, w, h);
            const opacity = parseFloat(canvas.style.opacity) - 0.05;
            canvas.style.opacity = Math.max(0, opacity);
            if (opacity > 0) {
              requestAnimationFrame(fadeOut);
            } else {
              ctx.clearRect(0, 0, w, h);
              canvas.style.opacity = '0';
              resolve();
            }
          };
          fadeOut();
        }
      };

      animate();
    });
  }

  /** @private Petal dissolve — petals drift across the screen. */
  async _playPetalDissolve() {
    return new Promise(resolve => {
      const canvas = this._canvas;
      const ctx = this._ctx;
      if (!canvas || !ctx) { resolve(); return; }

      canvas.style.opacity = '1';
      const w = canvas.width;
      const h = canvas.height;

      // Create petals
      const petals = Array.from({ length: 40 }, () => ({
        x: randomRange(-50, w + 50),
        y: randomRange(-50, -200),
        size: randomRange(8, 20),
        rotation: randomRange(0, 360),
        rotSpeed: randomRange(-3, 3),
        speedX: randomRange(-1, 2),
        speedY: randomRange(2, 5),
        color: randomPick([
          'rgba(244, 160, 192, 0.7)',
          'rgba(232, 160, 191, 0.6)',
          'rgba(212, 160, 167, 0.5)',
          'rgba(196, 183, 213, 0.5)'
        ]),
        phase: randomRange(0, Math.PI * 2)
      }));

      let frame = 0;
      const totalFrames = 90;

      const animate = () => {
        frame++;

        // Clear
        ctx.clearRect(0, 0, w, h);

        // Background fade overlay
        const overlayAlpha = Math.sin((frame / totalFrames) * Math.PI) * 0.3;
        ctx.fillStyle = `rgba(5, 8, 22, ${overlayAlpha})`;
        ctx.fillRect(0, 0, w, h);

        petals.forEach(petal => {
          petal.x += petal.speedX + Math.sin(frame * 0.02 + petal.phase) * 1.5;
          petal.y += petal.speedY;
          petal.rotation += petal.rotSpeed;

          ctx.save();
          ctx.translate(petal.x, petal.y);
          ctx.rotate((petal.rotation * Math.PI) / 180);
          ctx.fillStyle = petal.color;
          ctx.beginPath();

          // Draw petal shape
          ctx.ellipse(0, 0, petal.size, petal.size * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();

          // Reset when off screen
          if (petal.y > h + 50) {
            petal.y = -50;
            petal.x = randomRange(-50, w + 50);
          }
        });

        if (frame < totalFrames) {
          requestAnimationFrame(animate);
        } else {
          ctx.clearRect(0, 0, w, h);
          canvas.style.opacity = '0';
          resolve();
        }
      };

      animate();
    });
  }

  /** @private Ripple expand from center. */
  async _playRipple() {
    return new Promise(resolve => {
      const canvas = this._canvas;
      const ctx = this._ctx;
      if (!canvas || !ctx) { resolve(); return; }

      canvas.style.opacity = '1';
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const maxRadius = Math.hypot(cx, cy);

      let frame = 0;
      const totalFrames = 50;

      const animate = () => {
        frame++;
        ctx.clearRect(0, 0, w, h);

        const progress = frame / totalFrames;
        const radius = maxRadius * progress;

        // Ripple rings
        for (let i = 0; i < 3; i++) {
          const ringRadius = radius - i * 30;
          if (ringRadius < 0) continue;

          const alpha = (1 - progress) * (0.3 - i * 0.08);
          ctx.strokeStyle = `rgba(183, 110, 121, ${Math.max(0, alpha)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Inner glow
        const glowAlpha = Math.sin(progress * Math.PI) * 0.15;
        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.5);
        gradient.addColorStop(0, `rgba(183, 110, 121, ${glowAlpha})`);
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);

        if (frame < totalFrames) {
          requestAnimationFrame(animate);
        } else {
          ctx.clearRect(0, 0, w, h);
          canvas.style.opacity = '0';
          resolve();
        }
      };

      animate();
    });
  }

  /** @private Constellation lines drawing across the screen. */
  async _playConstellationDraw() {
    return new Promise(resolve => {
      const canvas = this._canvas;
      const ctx = this._ctx;
      if (!canvas || !ctx) { resolve(); return; }

      canvas.style.opacity = '1';
      const w = canvas.width;
      const h = canvas.height;

      // Generate random constellation points
      const points = Array.from({ length: 12 }, () => ({
        x: randomRange(w * 0.1, w * 0.9),
        y: randomRange(h * 0.1, h * 0.9)
      }));

      let frame = 0;
      const totalFrames = 70;

      const animate = () => {
        frame++;
        ctx.clearRect(0, 0, w, h);

        const progress = frame / totalFrames;
        const visibleLines = Math.floor(progress * (points.length - 1));

        // Background dim
        const dimAlpha = Math.sin(progress * Math.PI) * 0.4;
        ctx.fillStyle = `rgba(5, 8, 22, ${dimAlpha})`;
        ctx.fillRect(0, 0, w, h);

        // Draw lines
        for (let i = 0; i < visibleLines && i < points.length - 1; i++) {
          const lineProgress = i < visibleLines - 1 ? 1 :
            (progress * (points.length - 1)) - visibleLines + 1;

          const from = points[i];
          const to = points[i + 1];

          const endX = from.x + (to.x - from.x) * lineProgress;
          const endY = from.y + (to.y - from.y) * lineProgress;

          ctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          // Draw star points
          [from, { x: endX, y: endY }].forEach(p => {
            const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 8);
            glow.addColorStop(0, 'rgba(255, 248, 240, 0.8)');
            glow.addColorStop(1, 'transparent');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FFF8F0';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        if (frame < totalFrames) {
          requestAnimationFrame(animate);
        } else {
          // Fade out
          let fadeFrame = 0;
          const fade = () => {
            fadeFrame++;
            canvas.style.opacity = `${1 - fadeFrame / 20}`;
            if (fadeFrame < 20) {
              requestAnimationFrame(fade);
            } else {
              ctx.clearRect(0, 0, w, h);
              canvas.style.opacity = '0';
              resolve();
            }
          };
          fade();
        }
      };

      animate();
    });
  }

  /** @private Curtain close and open (for the grand finale entry). */
  async _playCurtain() {
    return new Promise(resolve => {
      if (typeof gsap === 'undefined') { resolve(); return; }

      // Create curtain elements
      const left = document.createElement('div');
      const right = document.createElement('div');

      const curtainStyle = `
        position: fixed; top: 0; width: 50%; height: 100%;
        z-index: 25; pointer-events: none;
        background: linear-gradient(to right, #050816, #0A0E27);
      `;

      left.style.cssText = curtainStyle + 'left: -50%;';
      right.style.cssText = curtainStyle + 'right: -50%;';

      document.body.appendChild(left);
      document.body.appendChild(right);

      const tl = gsap.timeline({
        onComplete: () => {
          left.remove();
          right.remove();
          resolve();
        }
      });

      // Close curtains
      tl.to(left, { left: '0%', duration: 0.8, ease: 'power2.in' }, 0);
      tl.to(right, { right: '0%', duration: 0.8, ease: 'power2.in' }, 0);

      // Brief pause
      tl.addPause('+=0.5');

      // Open curtains
      tl.to(left, { left: '-50%', duration: 1, ease: 'power2.out' });
      tl.to(right, { right: '-50%', duration: 1, ease: 'power2.out' }, '<');
    });
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Dispose resources.
   */
  dispose() {
    if (this._canvas) {
      this._canvas.remove();
    }
    console.log('[ChapterTransitions] Disposed');
  }
}
