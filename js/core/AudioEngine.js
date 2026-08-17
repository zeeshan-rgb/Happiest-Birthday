/**
 * ═══════════════════════════════════════════════════════════════
 * AUDIO ENGINE
 * Procedural audio synthesis using Web Audio API.
 * All sounds are generated from scratch — no audio files needed.
 * Includes wind, chimes, sparkles, magic, page turns, and more.
 * ═══════════════════════════════════════════════════════════════
 */

import { randomRange, randomPick } from '../utils/math.js';

export class AudioEngine {
  /**
   * @param {Object} config - Audio configuration from ContentEngine
   */
  constructor(config = {}) {
    /** @type {AudioContext|null} */
    this.ctx = null;

    /** @type {GainNode|null} Master gain node */
    this.masterGain = null;

    /** @type {boolean} Whether audio has been initialized by user gesture */
    this._initialized = false;

    /** @type {boolean} Whether audio is muted */
    this._muted = false;

    /** @type {number} Master volume (0–1) */
    this._masterVolume = config.masterVolume ?? 0.3;

    /** @type {boolean} Whether audio is enabled in config */
    this._enabled = config.enabled ?? true;

    /** @type {Map<string, {source: AudioNode, gain: GainNode}>} Active ambient loops */
    this._ambients = new Map();

    /** @type {number[]} Musical notes for chimes (Hz) */
    this._chimeNotes = config.chimeNotes ?? [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

    /** @type {ConvolverNode|null} Reverb convolver */
    this._reverb = null;
  }

  // ─── Initialization ─────────────────────────────────────────

  /**
   * Initialize the AudioContext. MUST be called from a user gesture.
   * @returns {Promise<void>}
   */
  async init() {
    if (this._initialized || !this._enabled) return;

    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();

      // Create master gain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._masterVolume;
      this.masterGain.connect(this.ctx.destination);

      // Create reverb
      await this._createReverb();

      // Resume if suspended
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      this._initialized = true;
      console.log('[AudioEngine] Initialized successfully');
    } catch (error) {
      console.warn('[AudioEngine] Failed to initialize:', error);
    }
  }

  /**
   * Create an impulse response for reverb effect.
   * @private
   */
  async _createReverb() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2; // 2 second reverb tail
    const impulse = this.ctx.createBuffer(2, length, sampleRate);

    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        // Exponential decay with some randomness for diffusion
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.5);
      }
    }

    this._reverb = this.ctx.createConvolver();
    this._reverb.buffer = impulse;

    // Reverb send chain: dry/wet mix
    this._reverbGain = this.ctx.createGain();
    this._reverbGain.gain.value = 0.3;
    this._reverb.connect(this._reverbGain);
    this._reverbGain.connect(this.masterGain);
  }

  // ─── Controls ───────────────────────────────────────────────

  /**
   * Toggle mute state.
   * @returns {boolean} New mute state
   */
  toggleMute() {
    this._muted = !this._muted;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this._muted ? 0 : this._masterVolume,
        this.ctx.currentTime,
        0.1
      );
    }
    return this._muted;
  }

  /** @returns {boolean} Current mute state */
  get isMuted() {
    return this._muted;
  }

  /**
   * Set master volume.
   * @param {number} volume - Volume (0–1)
   */
  setVolume(volume) {
    this._masterVolume = volume;
    if (this.masterGain && !this._muted) {
      this.masterGain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.1);
    }
  }

  // ─── Ambient Sounds ─────────────────────────────────────────

  /**
   * Start a wind ambience sound.
   * Uses filtered white noise with LFO modulation.
   * @param {number} [volume=0.15]
   * @returns {string} Ambient ID for stopping later
   */
  startWind(volume = 0.15) {
    if (!this._initialized) return null;

    const id = 'wind';
    if (this._ambients.has(id)) return id;

    // White noise source
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    // Bandpass filter for wind character
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 400;
    filter.Q.value = 0.5;

    // LFO to modulate filter frequency (wind gusts)
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.15; // Slow sweep
    lfoGain.gain.value = 200; // Sweep range
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // Second LFO for volume modulation
    const lfo2 = this.ctx.createOscillator();
    const lfo2Gain = this.ctx.createGain();
    lfo2.frequency.value = 0.08;
    lfo2Gain.gain.value = volume * 0.3;
    lfo2.connect(lfo2Gain);

    // Output gain
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    lfo2Gain.connect(gain.gain);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    source.start();

    // Fade in
    gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 1);

    this._ambients.set(id, { source, gain, extras: [lfo, lfo2] });
    return id;
  }

  /**
   * Start nature ambience (layered wind + subtle tones).
   * @param {number} [volume=0.1]
   * @returns {string} Ambient ID
   */
  startNatureAmbience(volume = 0.1) {
    if (!this._initialized) return null;

    const id = 'nature';
    if (this._ambients.has(id)) return id;

    // Base wind layer
    this.startWind(volume * 0.6);

    // Subtle harmonic drone
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.value = 174.61; // F3
    osc2.frequency.value = 261.63; // C4

    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0;

    osc1.connect(droneGain);
    osc2.connect(droneGain);
    droneGain.connect(this._reverb);

    osc1.start();
    osc2.start();

    // Fade in very subtly
    droneGain.gain.setTargetAtTime(volume * 0.05, this.ctx.currentTime, 2);

    this._ambients.set(id, { source: osc1, gain: droneGain, extras: [osc2] });
    return id;
  }

  /**
   * Stop an ambient sound with fade out.
   * @param {string} id - Ambient ID
   * @param {number} [fadeTime=2] - Fade out duration in seconds
   */
  stopAmbient(id, fadeTime = 2) {
    const ambient = this._ambients.get(id);
    if (!ambient) return;

    const { source, gain, extras } = ambient;
    const now = this.ctx.currentTime;

    gain.gain.setTargetAtTime(0, now, fadeTime / 4);

    setTimeout(() => {
      try {
        source.stop?.();
        source.disconnect?.();
        gain.disconnect();
        extras?.forEach(e => {
          e.stop?.();
          e.disconnect?.();
        });
      } catch (_) { /* Already stopped */ }
      this._ambients.delete(id);
    }, fadeTime * 1000);
  }

  /**
   * Stop all ambient sounds.
   * @param {number} [fadeTime=2]
   */
  stopAllAmbients(fadeTime = 2) {
    for (const id of this._ambients.keys()) {
      this.stopAmbient(id, fadeTime);
    }
  }

  // ─── One-Shot Sound Effects ─────────────────────────────────

  /**
   * Play a sparkle/shimmer sound.
   * High-frequency sine burst with rapid decay.
   */
  playSparkle() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;
    const freq = randomRange(2000, 5000);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.1);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this._reverb);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Play a soft chime sound.
   * FM synthesis with harmonics and ADSR envelope.
   */
  playChime() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;
    const freq = randomPick(this._chimeNotes);

    // Carrier oscillator
    const carrier = this.ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = freq;

    // Modulator for metallic quality
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    mod.type = 'sine';
    mod.frequency.value = freq * 3.5;
    modGain.gain.value = freq * 0.5;
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    // Second harmonic
    const harmonic = this.ctx.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.value = freq * 2;

    // ADSR envelope
    const envelope = this.ctx.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(0.12, now + 0.01);    // Attack
    envelope.gain.linearRampToValueAtTime(0.06, now + 0.1);     // Decay
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 2);  // Release

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.value = 0.03;

    carrier.connect(envelope);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(envelope);
    envelope.connect(this._reverb);
    envelope.connect(this.masterGain);

    carrier.start(now);
    mod.start(now);
    harmonic.start(now);

    carrier.stop(now + 2);
    mod.stop(now + 2);
    harmonic.stop(now + 2);
  }

  /**
   * Play a page turn sound.
   * Filtered noise burst with frequency sweep.
   */
  playPageTurn() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;
    const duration = 0.4;

    // Create noise burst
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    // Highpass filter sweep
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(200, now);
    filter.frequency.exponentialRampToValueAtTime(3000, now + duration * 0.3);
    filter.frequency.exponentialRampToValueAtTime(1000, now + duration);
    filter.Q.value = 1;

    // Envelope
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
    gain.gain.linearRampToValueAtTime(0.04, now + duration * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    source.start(now);
    source.stop(now + duration);
  }

  /**
   * Play a magic/reveal sound.
   * Layered rising harmonics with reverb.
   */
  playMagic() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;
    const baseFreq = 300;

    // Layer multiple rising tones
    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      const startFreq = baseFreq * (i + 1);
      osc.frequency.setValueAtTime(startFreq, now + i * 0.05);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 1.5, now + 0.5 + i * 0.05);

      const gain = this.ctx.createGain();
      const vol = 0.06 / (i + 1);
      gain.gain.setValueAtTime(0, now + i * 0.05);
      gain.gain.linearRampToValueAtTime(vol, now + 0.05 + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

      osc.connect(gain);
      gain.connect(this._reverb);
      gain.connect(this.masterGain);

      osc.start(now + i * 0.05);
      osc.stop(now + 1.5);
    }
  }

  /**
   * Play a water ripple sound.
   * Filtered noise with resonance modulation.
   */
  playWaterRipple() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;
    const duration = 0.6;

    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(200, now + duration);
    filter.Q.value = 8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this._reverb);
    gain.connect(this.masterGain);

    source.start(now);
    source.stop(now + duration);
  }

  /**
   * Play a soft heartbeat/pulse sound.
   * Low sine with gentle attack.
   */
  playHeartbeat() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;

    // Two beats: thump-thump
    for (let beat = 0; beat < 2; beat++) {
      const offset = beat * 0.2;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(60 - beat * 10, now + offset);
      osc.frequency.exponentialRampToValueAtTime(30, now + offset + 0.3);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(0.15 - beat * 0.04, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.3);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now + offset);
      osc.stop(now + offset + 0.3);
    }
  }

  /**
   * Play a transition sweep sound.
   * Filtered noise sweep for cinematic chapter transitions.
   */
  playTransition() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;
    const duration = 1.2;

    // White noise source
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    // Sweeping bandpass filter
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(200, now);
    filter.frequency.exponentialRampToValueAtTime(2000, now + duration * 0.4);
    filter.frequency.exponentialRampToValueAtTime(300, now + duration);
    filter.Q.value = 3;

    // Soft rising tone overlay
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + duration * 0.7);
    osc.frequency.exponentialRampToValueAtTime(200, now + duration);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0, now);
    oscGain.gain.linearRampToValueAtTime(0.03, now + 0.2);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    // Noise gain envelope
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this._reverb);
    gain.connect(this.masterGain);

    osc.connect(oscGain);
    oscGain.connect(this._reverb);
    oscGain.connect(this.masterGain);

    source.start(now);
    source.stop(now + duration);
    osc.start(now);
    osc.stop(now + duration);
  }

  /**
   * Play a lantern whoosh sound.
   * Rising filtered noise.
   */
  playLanternRelease() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;
    const duration = 1.2;

    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(100, now);
    filter.frequency.exponentialRampToValueAtTime(600, now + duration * 0.6);
    filter.frequency.exponentialRampToValueAtTime(200, now + duration);
    filter.Q.value = 2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this._reverb);
    gain.connect(this.masterGain);

    source.start(now);
    source.stop(now + duration);
  }

  /**
   * Play a firework explosion sound.
   * Burst of noise with frequency sweep and crackle.
   */
  playFireworkBurst() {
    if (!this._initialized) return;

    const now = this.ctx.currentTime;

    // Initial burst
    const burstLen = this.ctx.sampleRate * 0.1;
    const burstBuf = this.ctx.createBuffer(1, burstLen, this.ctx.sampleRate);
    const burstData = burstBuf.getChannelData(0);
    for (let i = 0; i < burstLen; i++) {
      burstData[i] = (Math.random() * 2 - 1) * (1 - i / burstLen);
    }

    const burstSource = this.ctx.createBufferSource();
    burstSource.buffer = burstBuf;

    const burstGain = this.ctx.createGain();
    burstGain.gain.setValueAtTime(0.15, now);
    burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    burstSource.connect(burstGain);
    burstGain.connect(this.masterGain);
    burstSource.start(now);
    burstSource.stop(now + 0.3);

    // Crackle tail
    const crackleLen = this.ctx.sampleRate * 1.5;
    const crackleBuf = this.ctx.createBuffer(1, crackleLen, this.ctx.sampleRate);
    const crackleData = crackleBuf.getChannelData(0);
    for (let i = 0; i < crackleLen; i++) {
      crackleData[i] = Math.random() < 0.02
        ? (Math.random() * 2 - 1) * 0.5 * (1 - i / crackleLen)
        : 0;
    }

    const crackleSource = this.ctx.createBufferSource();
    crackleSource.buffer = crackleBuf;

    const crackleFilter = this.ctx.createBiquadFilter();
    crackleFilter.type = 'highpass';
    crackleFilter.frequency.value = 2000;

    const crackleGain = this.ctx.createGain();
    crackleGain.gain.setValueAtTime(0.08, now + 0.1);
    crackleGain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    crackleSource.connect(crackleFilter);
    crackleFilter.connect(crackleGain);
    crackleGain.connect(this._reverb);
    crackleGain.connect(this.masterGain);

    crackleSource.start(now + 0.1);
    crackleSource.stop(now + 1.5);
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Dispose all audio resources.
   */
  dispose() {
    this.stopAllAmbients(0.5);

    setTimeout(() => {
      if (this.ctx && this.ctx.state !== 'closed') {
        this.ctx.close();
      }
      this.ctx = null;
      this.masterGain = null;
      this._reverb = null;
      this._initialized = false;
      console.log('[AudioEngine] Disposed');
    }, 600);
  }
}
