/**
 * ═══════════════════════════════════════════════════════════════
 * STARFIELD SHADER
 * Parallax depth starfield with twinkling, cursor interaction,
 * and shooting stars. Used for Chapter 1 and background layers.
 * ═══════════════════════════════════════════════════════════════
 */

export const StarfieldVertexShader = `
  attribute float aSize;
  attribute float aSeed;
  attribute vec2 aLife;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uMouse;
  uniform float uMouseInfluence;
  uniform float uParallaxStrength;
  uniform float uScrollOffset;

  varying float vAlpha;
  varying vec3 vColor;
  varying float vTwinkle;

  // Simple hash for per-star randomization
  float hash(float n) {
    return fract(sin(n) * 43758.5453);
  }

  void main() {
    vColor = aColor;

    // Life-based alpha
    float lifeRatio = aLife.x / max(aLife.y, 0.001);
    float fadeIn = smoothstep(0.0, 0.1, lifeRatio);
    float fadeOut = smoothstep(1.0, 0.85, lifeRatio);
    vAlpha = fadeIn * fadeOut;

    // Hide dead particles
    if (aLife.x <= 0.0) {
      vAlpha = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(9999.0, 9999.0, 9999.0, 1.0);
      return;
    }

    // Parallax based on Z depth
    vec3 pos = position;
    float depth = (pos.z + 50.0) / 100.0; // Normalize to 0..1
    float parallax = uParallaxStrength * depth;

    // Apply scroll parallax (slower stars move less)
    pos.y += uScrollOffset * parallax * 0.1;

    // Mouse interaction - stars drift away from cursor
    vec2 mouseOffset = vec2(0.0);
    if (uMouseInfluence > 0.0) {
      vec2 toMouse = pos.xy - uMouse;
      float dist = length(toMouse);
      float influence = smoothstep(8.0, 0.0, dist) * uMouseInfluence;
      mouseOffset = normalize(toMouse) * influence;
      pos.xy += mouseOffset;
    }

    // Twinkle animation
    float twinkleSpeed = 1.0 + hash(aSeed) * 3.0;
    float twinklePhase = hash(aSeed * 7.13) * 6.283;
    vTwinkle = 0.7 + 0.3 * sin(uTime * twinkleSpeed + twinklePhase);

    // Size variation with depth (closer = bigger)
    float depthSize = mix(0.5, 2.0, 1.0 - depth);
    float finalSize = aSize * depthSize * vTwinkle;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = finalSize * uPixelRatio * (200.0 / -mvPosition.z);
    gl_PointSize = clamp(gl_PointSize, 0.5, 60.0);
  }
`;

export const StarfieldFragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    p.y += 0.08;
    p.x *= 1.25;
    float a = atan(p.x, p.y) / 3.141593;
    float r = length(p);
    float h = abs(a);
    float d = (1.0 - h) * sqrt(abs(h)) + h * 0.4;
    float heart = smoothstep(0.38, 0.05, r / d);
    float glow = smoothstep(0.5, 0.0, r) * 0.5;

    if (heart + glow < 0.01) discard;

    vec3 color = vColor * vTwinkle;
    // Add warm pink tint to particle core
    color = mix(color, vec3(1.0, 0.4, 0.6), 0.35);

    float alpha = vAlpha * (heart + glow);

    gl_FragColor = vec4(color, alpha);
  }
`;


/**
 * Shooting star vertex/fragment shaders.
 * These are rendered as line strips with trail fading.
 */
export const ShootingStarVertexShader = `
  attribute float aProgress; // 0..1 along the trail
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uTrailLength;

  varying float vProgress;
  varying vec3 vColor;

  void main() {
    vProgress = aProgress;
    vColor = aColor;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const ShootingStarFragmentShader = `
  varying float vProgress;
  varying vec3 vColor;

  void main() {
    // Trail fades toward the tail
    float alpha = smoothstep(0.0, 0.3, vProgress) *
                  smoothstep(1.0, 0.5, vProgress);
    alpha *= 0.8;

    // Brighter at the head
    vec3 color = vColor;
    color += vec3(0.2, 0.15, 0.1) * smoothstep(0.5, 1.0, vProgress);

    gl_FragColor = vec4(color, alpha);
  }
`;
