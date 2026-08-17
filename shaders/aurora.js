/**
 * ═══════════════════════════════════════════════════════════════
 * AURORA SHADER
 * Northern lights / aurora borealis effect.
 * Procedural flowing curtains of light using layered noise.
 * Used as background atmosphere in several chapters.
 * ═══════════════════════════════════════════════════════════════
 */

export const AuroraVertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const AuroraFragmentShader = `
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec3 uColor1;   // Primary aurora color (rose gold)
  uniform vec3 uColor2;   // Secondary color (lavender)
  uniform vec3 uColor3;   // Accent color (soft pink)
  uniform float uIntensity;
  uniform float uSpeed;
  uniform float uScroll;

  varying vec2 vUv;

  // ─── Noise Functions ──────────────────────────────────────
  // Simplex-like 2D noise for smooth flowing motion

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,   // (3.0 - sqrt(3.0)) / 6.0
      0.366025403784439,   // 0.5 * (sqrt(3.0) - 1.0)
      -0.577350269189626,  // -1.0 + 2.0 * C.x
      0.024390243902439    // 1.0 / 41.0
    );

    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  // Fractal Brownian Motion
  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    for (int i = 0; i < 5; i++) {
      value += amplitude * snoise(p * frequency);
      frequency *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  // ─── Main ─────────────────────────────────────────────────

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / uResolution.y;
    uv.x *= aspect;

    float t = uTime * uSpeed;

    // Layer 1: Primary aurora curtain
    float n1 = fbm(vec2(
      uv.x * 1.5 + t * 0.15,
      uv.y * 0.8 + sin(t * 0.1) * 0.3 + uScroll * 0.1
    ));

    // Layer 2: Secondary flow
    float n2 = fbm(vec2(
      uv.x * 2.0 - t * 0.1,
      uv.y * 1.2 + cos(t * 0.08) * 0.5
    ));

    // Layer 3: Fine detail
    float n3 = fbm(vec2(
      uv.x * 3.0 + t * 0.05,
      uv.y * 2.0 + sin(t * 0.2) * 0.2
    ));

    // Vertical gradient — aurora is stronger at top
    float verticalMask = smoothstep(0.1, 0.7, uv.y);
    verticalMask *= smoothstep(1.0, 0.8, uv.y);

    // Combine noise layers
    float aurora = (n1 * 0.5 + n2 * 0.3 + n3 * 0.2);
    aurora = aurora * 0.5 + 0.5; // Remap to 0..1
    aurora *= verticalMask;

    // Create flowing curtain shapes
    float curtain1 = smoothstep(0.3, 0.7, aurora + n1 * 0.3);
    float curtain2 = smoothstep(0.4, 0.8, aurora + n2 * 0.2);
    float curtain3 = smoothstep(0.5, 0.9, aurora + n3 * 0.15);

    // Color mixing
    vec3 color = vec3(0.0);
    color += uColor1 * curtain1 * 0.4;
    color += uColor2 * curtain2 * 0.3;
    color += uColor3 * curtain3 * 0.2;

    // Add bright edge highlights
    float edge = abs(dFdx(aurora)) + abs(dFdy(aurora));
    edge = smoothstep(0.0, 0.15, edge);
    color += vec3(1.0, 0.95, 0.9) * edge * 0.1;

    // Overall intensity
    float alpha = length(color) * uIntensity;
    alpha = clamp(alpha, 0.0, 0.35); // Keep it subtle

    gl_FragColor = vec4(color, alpha);
  }
`;


/**
 * Helper to create an aurora mesh for a Three.js scene.
 * @param {THREE} THREE - Three.js library reference
 * @param {THREE.Scene} scene - Scene to add the aurora to
 * @param {Object} [options={}]
 * @returns {{mesh: THREE.Mesh, material: THREE.ShaderMaterial}}
 */
export function createAuroraMesh(THREE, scene, options = {}) {
  const geometry = new THREE.PlaneGeometry(
    options.width ?? 100,
    options.height ?? 60,
    1, 1
  );

  const material = new THREE.ShaderMaterial({
    vertexShader: AuroraVertexShader,
    fragmentShader: AuroraFragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uColor1: { value: new THREE.Color(options.color1 ?? '#FF4D6D') }, // Red/Crimson
      uColor2: { value: new THREE.Color(options.color2 ?? '#FF758F') }, // Rose Pink
      uColor3: { value: new THREE.Color(options.color3 ?? '#FFC2D1') }, // Soft Blush Pink
      uIntensity: { value: options.intensity ?? 1.0 },
      uSpeed: { value: options.speed ?? 0.3 },
      uScroll: { value: 0 }
    }
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = options.z ?? -20;
  scene.add(mesh);

  return { mesh, material };
}
