/**
 * ═══════════════════════════════════════════════════════════════
 * LANTERN SHADER
 * Volumetric lantern glow effect. Creates warm, flickering
 * light spheres with soft falloff. Used in Chapter 4 for
 * floating lanterns rising into the sky.
 * ═══════════════════════════════════════════════════════════════
 */

export const LanternVertexShader = `
  attribute float aSize;
  attribute float aSeed;
  attribute vec2 aLife;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying vec3 vColor;
  varying float vFlicker;
  varying float vSeed;

  float hash(float n) {
    return fract(sin(n) * 43758.5453);
  }

  void main() {
    vColor = aColor;
    vSeed = aSeed;

    // Life-based alpha
    float lifeRatio = aLife.x / max(aLife.y, 0.001);
    float fadeIn = smoothstep(0.0, 0.15, lifeRatio);
    float fadeOut = smoothstep(1.0, 0.7, lifeRatio);
    vAlpha = fadeIn * fadeOut;

    if (aLife.x <= 0.0) {
      vAlpha = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(9999.0);
      return;
    }

    // Flicker animation (candle-like)
    float flickerSpeed = 3.0 + hash(aSeed) * 5.0;
    float flickerPhase = hash(aSeed * 13.7) * 6.283;
    vFlicker = 0.8 + 0.2 * sin(uTime * flickerSpeed + flickerPhase)
              + 0.1 * sin(uTime * flickerSpeed * 2.3 + flickerPhase * 1.7);

    // Size with gentle pulse
    float pulse = 1.0 + 0.05 * sin(uTime * 1.5 + aSeed);
    float finalSize = aSize * pulse * vFlicker;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = finalSize * uPixelRatio * (250.0 / -mvPosition.z);
    gl_PointSize = clamp(gl_PointSize, 2.0, 100.0);
  }
`;

export const LanternFragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;
  varying float vFlicker;
  varying float vSeed;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);

    // ─── Lantern Body Shape ─────────────────────────────────
    // Soft rounded rectangle approximation
    vec2 absUv = abs(uv);
    float bodyWidth = 0.18;
    float bodyHeight = 0.22;
    float roundness = 0.08;

    vec2 q = absUv - vec2(bodyWidth, bodyHeight) + roundness;
    float body = length(max(q, 0.0)) - roundness;
    float bodyMask = smoothstep(0.02, -0.02, body);

    // ─── Inner Glow (the light source) ──────────────────────
    float innerDist = length(uv + vec2(0.0, 0.02)); // Slightly offset up
    float innerGlow = exp(-innerDist * innerDist * 20.0);
    innerGlow *= vFlicker;

    // ─── Outer Volumetric Glow ──────────────────────────────
    float outerGlow = exp(-dist * dist * 6.0) * 0.5;
    outerGlow *= vFlicker;

    // ─── Combine ────────────────────────────────────────────
    // Warm gradient for the lantern paper
    vec3 paperColor = mix(
      vColor,
      vColor * 1.3, // Brighter center
      innerGlow
    );

    // Light rays
    float rays = 0.0;
    float rayAngle = atan(uv.y, uv.x);
    rays += sin(rayAngle * 6.0 + vSeed) * 0.02;
    rays *= smoothstep(0.3, 0.1, dist);

    vec3 color = paperColor * (bodyMask * 0.6 + innerGlow * 0.8 + outerGlow * 0.4);
    color += vec3(1.0, 0.9, 0.7) * rays;

    // Add warm atmospheric scatter
    color += vec3(0.15, 0.08, 0.02) * outerGlow;

    float alpha = vAlpha * (bodyMask + innerGlow + outerGlow * 0.3);
    alpha = clamp(alpha, 0.0, 1.0);

    if (alpha < 0.01) discard;

    gl_FragColor = vec4(color, alpha);
  }
`;


/**
 * ═══════════════════════════════════════════════════════════════
 * BLOOM SHADER
 * Two-pass Gaussian bloom effect.
 * Pass 1: Extract bright pixels.
 * Pass 2: Blur horizontally + vertically.
 * Composited with additive blending.
 * ═══════════════════════════════════════════════════════════════
 */

export const BloomExtractFragmentShader = `
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  uniform float uSoftKnee;

  varying vec2 vUv;

  void main() {
    vec4 color = texture2D(tDiffuse, vUv);
    float brightness = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));

    // Soft threshold
    float knee = uThreshold * uSoftKnee;
    float soft = brightness - uThreshold + knee;
    soft = clamp(soft, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 0.00001);

    float contribution = max(soft, brightness - uThreshold);
    contribution /= max(brightness, 0.00001);

    gl_FragColor = vec4(color.rgb * contribution, 1.0);
  }
`;

export const BloomBlurFragmentShader = `
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection; // (1,0) for horizontal, (0,1) for vertical
  uniform vec2 uResolution;

  varying vec2 vUv;

  void main() {
    vec2 texelSize = 1.0 / uResolution;
    vec3 result = vec3(0.0);

    // 9-tap Gaussian kernel
    float weights[5];
    weights[0] = 0.227027027;
    weights[1] = 0.1945945946;
    weights[2] = 0.1216216216;
    weights[3] = 0.0540540541;
    weights[4] = 0.0162162162;

    result += texture2D(tDiffuse, vUv).rgb * weights[0];

    for (int i = 1; i < 5; i++) {
      vec2 offset = uDirection * texelSize * float(i) * 2.0;
      result += texture2D(tDiffuse, vUv + offset).rgb * weights[i];
      result += texture2D(tDiffuse, vUv - offset).rgb * weights[i];
    }

    gl_FragColor = vec4(result, 1.0);
  }
`;

export const BloomCompositeFragmentShader = `
  uniform sampler2D tDiffuse;
  uniform sampler2D tBloom;
  uniform float uBloomStrength;

  varying vec2 vUv;

  void main() {
    vec4 original = texture2D(tDiffuse, vUv);
    vec4 bloom = texture2D(tBloom, vUv);

    gl_FragColor = original + bloom * uBloomStrength;
  }
`;


/**
 * Simple fullscreen quad vertex shader (shared by bloom passes).
 */
export const FullscreenQuadVertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;
