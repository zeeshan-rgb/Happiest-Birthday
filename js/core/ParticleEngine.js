/**
 * ═══════════════════════════════════════════════════════════════
 * PARTICLE ENGINE
 * GPU-accelerated particle system using Three.js Points with
 * custom shaders. Supports multiple particle types, physics,
 * cursor interaction, and efficient pool/recycle patterns.
 * ═══════════════════════════════════════════════════════════════
 */

import { randomRange, noise2D, lerp, TWO_PI } from '../utils/math.js';

/**
 * Particle type definitions for visual configuration.
 * @readonly
 */
export const ParticleType = {
  STAR: 'star',
  FIREFLY: 'firefly',
  PETAL: 'petal',
  SPARKLE: 'sparkle',
  HEART: 'heart',
  LANTERN_GLOW: 'lanternGlow',
  DUST: 'dust',
  EMBER: 'ember',
  SNOW_GLOW: 'snowGlow'
};


/**
 * A single GPU particle system rendered as THREE.Points.
 */
export class ParticleSystem {
  /**
   * @param {Object} options
   * @param {number} options.count - Maximum particle count
   * @param {THREE.Scene} options.scene - Three.js scene to add to
   * @param {THREE} options.THREE - Three.js library reference
   * @param {string} [options.type='star'] - Particle type
   * @param {Object} [options.physics={}] - Physics configuration
   */
  constructor(options) {
    const {
      count,
      scene,
      THREE,
      type = ParticleType.STAR,
      physics = {}
    } = options;

    this.THREE = THREE;
    this.count = count;
    this.scene = scene;
    this.type = type;
    this.alive = 0; // Currently active particles

    // Physics config
    this.gravity = physics.gravity ?? 0;
    this.wind = { x: physics.windX ?? 0, y: physics.windY ?? 0 };
    this.turbulence = physics.turbulence ?? 0;
    this.friction = physics.friction ?? 0.98;
    this.cursorForce = physics.cursorForce ?? 0;

    // Cursor position (updated externally)
    this.cursorPos = { x: 0, y: 0, z: 0 };

    // Time tracker
    this._time = 0;

    // Build the geometry and material
    this._buildGeometry();
    this._buildMaterial();
    this._buildMesh();
  }

  /** @private Create BufferGeometry with per-particle attributes. */
  _buildGeometry() {
    const THREE = this.THREE;
    this.geometry = new THREE.BufferGeometry();

    // Position (x, y, z)
    this._positions = new Float32Array(this.count * 3);
    // Velocity (vx, vy, vz)
    this._velocities = new Float32Array(this.count * 3);
    // Life (current, max) — packed as x=current, y=max
    this._lives = new Float32Array(this.count * 2);
    // Color (r, g, b)
    this._colors = new Float32Array(this.count * 3);
    // Size
    this._sizes = new Float32Array(this.count);
    // Random seed per particle (for unique noise offsets)
    this._seeds = new Float32Array(this.count);

    // Initialize seeds
    for (let i = 0; i < this.count; i++) {
      this._seeds[i] = Math.random() * 1000;
      this._lives[i * 2] = 0;     // current life = 0 (dead)
      this._lives[i * 2 + 1] = 1; // max life
    }

    this.geometry.setAttribute('position',
      new THREE.BufferAttribute(this._positions, 3));
    this.geometry.setAttribute('aVelocity',
      new THREE.BufferAttribute(this._velocities, 3));
    this.geometry.setAttribute('aLife',
      new THREE.BufferAttribute(this._lives, 2));
    this.geometry.setAttribute('aColor',
      new THREE.BufferAttribute(this._colors, 3));
    this.geometry.setAttribute('aSize',
      new THREE.BufferAttribute(this._sizes, 1));
    this.geometry.setAttribute('aSeed',
      new THREE.BufferAttribute(this._seeds, 1));
  }

  /** @private Create ShaderMaterial. */
  _buildMaterial() {
    const THREE = this.THREE;

    // Determine shape type for fragment shader
    let shapeCode;
    switch (this.type) {
      case ParticleType.HEART:
      case ParticleType.STAR:
        shapeCode = `
          vec2 p = gl_PointCoord - 0.5;
          p.y += 0.1;
          p.x *= 1.2;
          float a = atan(p.x, p.y) / 3.141593;
          float r = length(p);
          float h = abs(a);
          float d = (1.0 - h) * sqrt(abs(h)) + h * 0.4;
          float heart = smoothstep(0.35, 0.05, r / d);
          float glow = smoothstep(0.5, 0.0, r) * 0.4;
          if (heart + glow < 0.02) discard;
          alpha *= (heart + glow);
        `;
        break;
      case ParticleType.SPARKLE:
        shapeCode = `
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          float angle = atan(uv.y, uv.x);
          float star = 0.2 + 0.15 * abs(cos(angle * 2.0));
          float shape = smoothstep(star, 0.0, d);
          if (shape < 0.01) discard;
          alpha *= shape;
        `;
        break;
      default:
        shapeCode = `
          vec2 p = gl_PointCoord - 0.5;
          p.y += 0.08;
          float r = length(p);
          float shape = smoothstep(0.45, 0.05, r);
          if (shape < 0.01) discard;
          alpha *= shape;
        `;
    }

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,

      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
      },

      vertexShader: `
        attribute vec2 aLife;
        attribute float aSize;
        attribute float aSeed;
        attribute vec3 aColor;

        uniform float uTime;
        uniform float uPixelRatio;

        varying float vAlpha;
        varying vec3 vColor;

        void main() {
          vColor = aColor;

          // Life-based alpha (fade in, hold, fade out)
          float lifeRatio = aLife.x / aLife.y;
          float fadeIn = smoothstep(0.0, 0.1, lifeRatio);
          float fadeOut = smoothstep(1.0, 0.8, lifeRatio);
          vAlpha = fadeIn * fadeOut;

          // Hide dead particles
          if (aLife.x <= 0.0) {
            vAlpha = 0.0;
          }

          // Size with life curve
          float sizeMultiplier = fadeIn * (1.0 - lifeRatio * 0.3);
          float finalSize = aSize * sizeMultiplier;

          // Twinkle for stars
          float twinkle = 1.0 + 0.3 * sin(uTime * 2.0 + aSeed * 10.0);
          finalSize *= twinkle;

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = finalSize * uPixelRatio * (200.0 / -mvPosition.z);
          gl_PointSize = clamp(gl_PointSize, 1.0, 80.0);
        }
      `,

      fragmentShader: `
        varying float vAlpha;
        varying vec3 vColor;

        void main() {
          float alpha = vAlpha;
          ${shapeCode}
          gl_FragColor = vec4(vColor, alpha);
        }
      `
    });
  }

  /** @private Create the Points mesh and add to scene. */
  _buildMesh() {
    this.mesh = new this.THREE.Points(this.geometry, this.material);
    this.mesh.frustumCulled = false; // Particles can be anywhere
    this.scene.add(this.mesh);
  }

  // ─── Emission ───────────────────────────────────────────────

  /**
   * Emit a single particle.
   * @param {Object} config
   * @param {number} config.x - Start X position
   * @param {number} config.y - Start Y position
   * @param {number} [config.z=0] - Start Z position
   * @param {number} [config.vx=0] - Velocity X
   * @param {number} [config.vy=0] - Velocity Y
   * @param {number} [config.vz=0] - Velocity Z
   * @param {number} [config.life=2] - Lifetime in seconds
   * @param {number} [config.size=5] - Particle size
   * @param {number[]} [config.color=[1,1,1]] - RGB color (0–1 range)
   * @returns {number} Particle index, or -1 if pool is full
   */
  emit(config) {
    // Find a dead particle to reuse
    let index = -1;
    for (let i = 0; i < this.count; i++) {
      if (this._lives[i * 2] <= 0) {
        index = i;
        break;
      }
    }

    if (index === -1) return -1; // Pool exhausted

    const i3 = index * 3;
    const i2 = index * 2;

    // Position
    this._positions[i3] = config.x ?? 0;
    this._positions[i3 + 1] = config.y ?? 0;
    this._positions[i3 + 2] = config.z ?? 0;

    // Velocity
    this._velocities[i3] = config.vx ?? 0;
    this._velocities[i3 + 1] = config.vy ?? 0;
    this._velocities[i3 + 2] = config.vz ?? 0;

    // Life
    const life = config.life ?? 2;
    this._lives[i2] = life;
    this._lives[i2 + 1] = life;

    // Size
    this._sizes[index] = config.size ?? 5;

    // Color
    const color = config.color ?? [1, 1, 1];
    this._colors[i3] = color[0];
    this._colors[i3 + 1] = color[1];
    this._colors[i3 + 2] = color[2];

    this.alive = Math.min(this.alive + 1, this.count);
    return index;
  }

  /**
   * Emit a burst of particles.
   * @param {number} count - Number of particles to emit
   * @param {Object} config - Base config (each particle gets randomized offsets)
   */
  burst(count, config) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TWO_PI;
      const speed = randomRange(config.minSpeed ?? 0.5, config.maxSpeed ?? 2);

      this.emit({
        x: (config.x ?? 0) + randomRange(-config.spread ?? 0, config.spread ?? 0),
        y: (config.y ?? 0) + randomRange(-config.spread ?? 0, config.spread ?? 0),
        z: config.z ?? 0,
        vx: Math.cos(angle) * speed + (config.vx ?? 0),
        vy: Math.sin(angle) * speed + (config.vy ?? 0),
        vz: randomRange(-0.5, 0.5) * speed,
        life: randomRange(config.minLife ?? 0.5, config.maxLife ?? 2),
        size: randomRange(config.minSize ?? 2, config.maxSize ?? 6),
        color: config.color ?? [1, 0.9, 0.8]
      });
    }
  }

  // ─── Preset Emitters ────────────────────────────────────────

  /**
   * Fill the system with static stars.
   * @param {number} count
   * @param {number} spread - Spatial spread
   */
  fillStars(count, spread = 50) {
    for (let i = 0; i < Math.min(count, this.count); i++) {
      this.emit({
        x: randomRange(-spread, spread),
        y: randomRange(-spread, spread),
        z: randomRange(-spread * 0.5, -1),
        vx: 0,
        vy: 0,
        vz: 0,
        life: 99999, // Effectively infinite
        size: randomRange(1, 4),
        color: [
          randomRange(0.9, 1),
          randomRange(0.88, 1),
          randomRange(0.85, 1)
        ]
      });
    }
  }

  // ─── Update ─────────────────────────────────────────────────

  /**
   * Update all particles. Call once per frame.
   * @param {number} delta - Time since last frame in seconds
   */
  update(delta) {
    this._time += delta;
    this.material.uniforms.uTime.value = this._time;

    let aliveCount = 0;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const i2 = i * 2;

      // Skip dead particles
      if (this._lives[i2] <= 0) continue;

      aliveCount++;

      // Decrement life
      this._lives[i2] -= delta;

      if (this._lives[i2] <= 0) {
        // Kill particle
        this._lives[i2] = 0;
        this._positions[i3 + 1] = -9999; // Move off-screen
        continue;
      }

      // Apply gravity
      this._velocities[i3 + 1] += this.gravity * delta;

      // Apply wind
      this._velocities[i3] += this.wind.x * delta;
      this._velocities[i3 + 1] += this.wind.y * delta;

      // Apply turbulence (noise-based)
      if (this.turbulence > 0) {
        const seed = this._seeds[i];
        const nx = noise2D(
          this._positions[i3] * 0.01 + this._time * 0.3,
          seed
        ) * this.turbulence * delta;
        const ny = noise2D(
          seed,
          this._positions[i3 + 1] * 0.01 + this._time * 0.3
        ) * this.turbulence * delta;

        this._velocities[i3] += nx;
        this._velocities[i3 + 1] += ny;
      }

      // Cursor interaction force
      if (this.cursorForce !== 0) {
        const dx = this._positions[i3] - this.cursorPos.x;
        const dy = this._positions[i3 + 1] - this.cursorPos.y;
        const distSq = dx * dx + dy * dy;
        const minDist = 2;

        if (distSq < 25 && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const force = this.cursorForce / Math.max(dist, minDist);
          this._velocities[i3] += (dx / dist) * force * delta;
          this._velocities[i3 + 1] += (dy / dist) * force * delta;
        }
      }

      // Apply friction
      this._velocities[i3] *= this.friction;
      this._velocities[i3 + 1] *= this.friction;
      this._velocities[i3 + 2] *= this.friction;

      // Update position
      this._positions[i3] += this._velocities[i3] * delta;
      this._positions[i3 + 1] += this._velocities[i3 + 1] * delta;
      this._positions[i3 + 2] += this._velocities[i3 + 2] * delta;
    }

    this.alive = aliveCount;

    // Mark attributes as needing GPU upload
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aLife.needsUpdate = true;
  }

  /**
   * Set the cursor position for interaction forces.
   * @param {number} x - World-space X
   * @param {number} y - World-space Y
   * @param {number} [z=0] - World-space Z
   */
  setCursorPosition(x, y, z = 0) {
    this.cursorPos.x = x;
    this.cursorPos.y = y;
    this.cursorPos.z = z;
  }

  /**
   * Kill all particles immediately.
   */
  killAll() {
    for (let i = 0; i < this.count; i++) {
      this._lives[i * 2] = 0;
      this._positions[i * 3 + 1] = -9999;
    }
    this.alive = 0;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aLife.needsUpdate = true;
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Remove from scene and dispose GPU resources.
   */
  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}


/**
 * ParticleEngine manages multiple ParticleSystems.
 * Provides a high-level API for creating and controlling particle effects.
 */
export class ParticleEngine {
  /**
   * @param {THREE} THREE - Three.js library reference
   */
  constructor(THREE) {
    this.THREE = THREE;
    /** @type {Map<string, ParticleSystem>} Named particle systems */
    this.systems = new Map();
  }

  /**
   * Create a new particle system.
   * @param {string} name - Unique name for the system
   * @param {Object} options - ParticleSystem options
   * @returns {ParticleSystem}
   */
  createSystem(name, options) {
    if (this.systems.has(name)) {
      this.systems.get(name).dispose();
    }

    const system = new ParticleSystem({
      ...options,
      THREE: this.THREE
    });

    this.systems.set(name, system);
    return system;
  }

  /**
   * Get a named particle system.
   * @param {string} name
   * @returns {ParticleSystem|undefined}
   */
  getSystem(name) {
    return this.systems.get(name);
  }

  /**
   * Update all particle systems.
   * @param {number} delta - Time since last frame in seconds
   */
  update(delta) {
    for (const system of this.systems.values()) {
      system.update(delta);
    }
  }

  /**
   * Set cursor position for all systems that use cursor interaction.
   * @param {number} x
   * @param {number} y
   * @param {number} [z=0]
   */
  setCursorPosition(x, y, z = 0) {
    for (const system of this.systems.values()) {
      if (system.cursorForce !== 0) {
        system.setCursorPosition(x, y, z);
      }
    }
  }

  /**
   * Remove a named system.
   * @param {string} name
   */
  removeSystem(name) {
    const system = this.systems.get(name);
    if (system) {
      system.dispose();
      this.systems.delete(name);
    }
  }

  /**
   * Dispose all systems.
   */
  dispose() {
    for (const [name, system] of this.systems) {
      system.dispose();
    }
    this.systems.clear();
  }
}
