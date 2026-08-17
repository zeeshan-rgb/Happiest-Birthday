/**
 * ═══════════════════════════════════════════════════════════════
 * SVG ASSETS
 * All inline SVG assets for the birthday experience.
 * Generated procedurally — no external files needed.
 * Includes teddy variants, flowers, tree, lantern, moon, star.
 * ═══════════════════════════════════════════════════════════════
 */


/**
 * Teddy bear SVG — default happy pose.
 * @param {Object} [colors]
 * @returns {string} SVG markup
 */
export function teddySvg(colors = {}) {
  const fur = colors.fur ?? '#C49A6C';
  const belly = colors.belly ?? '#E8D5B7';
  const nose = colors.nose ?? '#5C3D2E';
  const cheek = colors.cheek ?? '#E8A0BF';
  const eye = colors.eye ?? '#2C1810';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" width="200" height="220">
    <!-- Ears -->
    <circle cx="60" cy="40" r="28" fill="${fur}" />
    <circle cx="60" cy="40" r="16" fill="${belly}" />
    <circle cx="140" cy="40" r="28" fill="${fur}" />
    <circle cx="140" cy="40" r="16" fill="${belly}" />
    <!-- Head -->
    <circle cx="100" cy="75" r="50" fill="${fur}" />
    <!-- Muzzle -->
    <ellipse cx="100" cy="90" rx="22" ry="18" fill="${belly}" />
    <!-- Eyes -->
    <circle cx="82" cy="68" r="6" fill="${eye}" />
    <circle cx="118" cy="68" r="6" fill="${eye}" />
    <!-- Eye shine -->
    <circle cx="84" cy="66" r="2" fill="white" opacity="0.8" />
    <circle cx="120" cy="66" r="2" fill="white" opacity="0.8" />
    <!-- Nose -->
    <ellipse cx="100" cy="83" rx="7" ry="5" fill="${nose}" />
    <!-- Mouth -->
    <path d="M94 90 Q100 98 106 90" stroke="${nose}" stroke-width="1.5" fill="none" stroke-linecap="round" />
    <!-- Cheeks -->
    <circle cx="72" cy="82" r="8" fill="${cheek}" opacity="0.35" />
    <circle cx="128" cy="82" r="8" fill="${cheek}" opacity="0.35" />
    <!-- Body -->
    <ellipse cx="100" cy="155" rx="45" ry="50" fill="${fur}" />
    <!-- Belly -->
    <ellipse cx="100" cy="155" rx="28" ry="32" fill="${belly}" />
    <!-- Arms -->
    <ellipse cx="50" cy="145" rx="18" ry="30" fill="${fur}" transform="rotate(-15 50 145)" />
    <ellipse cx="150" cy="145" rx="18" ry="30" fill="${fur}" transform="rotate(15 150 145)" />
    <!-- Paw pads -->
    <circle cx="44" cy="160" r="6" fill="${belly}" />
    <circle cx="156" cy="160" r="6" fill="${belly}" />
    <!-- Legs -->
    <ellipse cx="75" cy="198" rx="22" ry="16" fill="${fur}" />
    <ellipse cx="125" cy="198" rx="22" ry="16" fill="${fur}" />
    <!-- Foot pads -->
    <ellipse cx="75" cy="200" rx="12" ry="8" fill="${belly}" />
    <ellipse cx="125" cy="200" rx="12" ry="8" fill="${belly}" />
    <!-- Heart on belly -->
    <path d="M94 148 Q94 142 100 142 Q106 142 106 148 L100 158 Z" fill="${cheek}" opacity="0.6" />
  </svg>`;
}


/**
 * Flower SVG — cherry blossom style.
 * @param {Object} [opts]
 * @returns {string}
 */
export function flowerSvg(opts = {}) {
  const color = opts.color ?? '#E8A0BF';
  const center = opts.center ?? '#D4AF37';
  const size = opts.size ?? 40;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <g transform="translate(${size/2} ${size/2})">
      ${[0,72,144,216,288].map(angle => `
        <ellipse cx="0" cy="-${size*0.22}" rx="${size*0.12}" ry="${size*0.22}"
          fill="${color}" opacity="0.85"
          transform="rotate(${angle})" />
      `).join('')}
      <circle cx="0" cy="0" r="${size*0.08}" fill="${center}" />
    </g>
  </svg>`;
}


/**
 * Petal SVG — single falling petal.
 * @param {Object} [opts]
 * @returns {string}
 */
export function petalSvg(opts = {}) {
  const color = opts.color ?? '#F4A0C0';
  const size = opts.size ?? 20;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size*1.5}" width="${size}" height="${size*1.5}">
    <path d="M${size/2} 0
      Q${size} ${size*0.4} ${size*0.8} ${size}
      Q${size/2} ${size*1.5} ${size*0.2} ${size}
      Q0 ${size*0.4} ${size/2} 0Z"
      fill="${color}" opacity="0.7" />
  </svg>`;
}


/**
 * Tree SVG — love tree with bare branches for Chapter 7.
 * Leaves/decorations are overlaid dynamically.
 * @returns {string}
 */
export function treeSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">
    <!-- Trunk -->
    <path d="M185 500 L180 380 Q170 320 175 280 Q180 240 200 220
             Q220 240 225 280 Q230 320 220 380 L215 500 Z"
      fill="#6B4423" />

    <!-- Bark texture -->
    <path d="M188 450 Q195 430 192 400" stroke="#5A3A1E" stroke-width="1.5" fill="none" opacity="0.5" />
    <path d="M210 440 Q205 420 208 390" stroke="#5A3A1E" stroke-width="1.5" fill="none" opacity="0.5" />

    <!-- Main branches -->
    <g stroke="#6B4423" stroke-width="8" fill="none" stroke-linecap="round">
      <!-- Left branches -->
      <path d="M190 300 Q140 270 100 250" />
      <path d="M180 340 Q130 320 80 330" />
      <path d="M185 260 Q150 230 120 200" />
      <path d="M120 200 Q100 180 70 175" />
      <path d="M100 250 Q80 230 60 240" />

      <!-- Right branches -->
      <path d="M210 300 Q260 270 300 250" />
      <path d="M220 340 Q270 320 320 330" />
      <path d="M215 260 Q250 230 280 200" />
      <path d="M280 200 Q300 180 330 175" />
      <path d="M300 250 Q320 230 340 240" />

      <!-- Top branches -->
      <path d="M200 220 Q190 180 170 150" />
      <path d="M200 220 Q210 180 230 150" />
      <path d="M170 150 Q155 130 140 120" />
      <path d="M230 150 Q245 130 260 120" />
      <path d="M200 220 Q200 190 200 160" />
      <path d="M200 160 Q195 140 185 125" />
      <path d="M200 160 Q205 140 215 125" />
    </g>

    <!-- Thinner sub-branches -->
    <g stroke="#7A5533" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7">
      <path d="M100 250 Q90 235 95 220" />
      <path d="M80 330 Q65 315 55 320" />
      <path d="M70 175 Q55 165 45 170" />
      <path d="M300 250 Q310 235 305 220" />
      <path d="M320 330 Q335 315 345 320" />
      <path d="M330 175 Q345 165 355 170" />
      <path d="M140 120 Q130 110 125 95" />
      <path d="M260 120 Q270 110 275 95" />
    </g>
  </svg>`;
}


/**
 * Leaf SVG for the tree of reasons.
 * @param {Object} [opts]
 * @returns {string}
 */
export function leafSvg(opts = {}) {
  const color = opts.color ?? '#5FA15F';
  const size = opts.size ?? 30;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size*1.3}" width="${size}" height="${size*1.3}">
    <path d="M${size/2} 0
      Q${size} ${size*0.3} ${size*0.85} ${size*0.8}
      Q${size/2} ${size*1.3} ${size*0.15} ${size*0.8}
      Q0 ${size*0.3} ${size/2} 0Z"
      fill="${color}" opacity="0.85" />
    <!-- Vein -->
    <line x1="${size/2}" y1="${size*0.1}" x2="${size/2}" y2="${size*1}"
      stroke="${color}" stroke-width="0.8" opacity="0.5" />
  </svg>`;
}


/**
 * Lantern SVG for Chapter 4.
 * @param {Object} [opts]
 * @returns {string}
 */
export function lanternSvg(opts = {}) {
  const color = opts.color ?? '#FF9944';
  const frame = opts.frame ?? '#D4AF37';
  const size = opts.size ?? 50;
  const w = size;
  const h = size * 1.4;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <radialGradient id="lanternGlow" cx="50%" cy="40%">
        <stop offset="0%" stop-color="${color}" stop-opacity="1" />
        <stop offset="60%" stop-color="${color}" stop-opacity="0.6" />
        <stop offset="100%" stop-color="${color}" stop-opacity="0.2" />
      </radialGradient>
    </defs>
    <!-- String -->
    <line x1="${w/2}" y1="0" x2="${w/2}" y2="${h*0.12}" stroke="${frame}" stroke-width="1" />
    <!-- Top cap -->
    <rect x="${w*0.3}" y="${h*0.1}" width="${w*0.4}" height="${h*0.06}" rx="2" fill="${frame}" />
    <!-- Body -->
    <path d="M${w*0.2} ${h*0.16} Q${w*0.15} ${h*0.5} ${w*0.2} ${h*0.82}
             L${w*0.8} ${h*0.82} Q${w*0.85} ${h*0.5} ${w*0.8} ${h*0.16} Z"
      fill="url(#lanternGlow)" />
    <!-- Frame lines -->
    <line x1="${w*0.2}" y1="${h*0.16}" x2="${w*0.2}" y2="${h*0.82}" stroke="${frame}" stroke-width="1" opacity="0.5" />
    <line x1="${w*0.8}" y1="${h*0.16}" x2="${w*0.8}" y2="${h*0.82}" stroke="${frame}" stroke-width="1" opacity="0.5" />
    <line x1="${w*0.5}" y1="${h*0.16}" x2="${w*0.5}" y2="${h*0.82}" stroke="${frame}" stroke-width="0.5" opacity="0.3" />
    <!-- Bottom cap -->
    <rect x="${w*0.3}" y="${h*0.82}" width="${w*0.4}" height="${h*0.06}" rx="2" fill="${frame}" />
    <!-- Tassel -->
    <line x1="${w/2}" y1="${h*0.88}" x2="${w/2}" y2="${h}" stroke="${frame}" stroke-width="1" />
    <circle cx="${w/2}" cy="${h}" r="2" fill="${frame}" />
  </svg>`;
}


/**
 * Moon SVG for Chapter 10.
 * @returns {string}
 */
export function moonSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
    <defs>
      <radialGradient id="moonGrad" cx="40%" cy="40%">
        <stop offset="0%" stop-color="#FFF8F0" />
        <stop offset="50%" stop-color="#FFF4E6" />
        <stop offset="100%" stop-color="#E8D5B7" />
      </radialGradient>
      <filter id="moonGlow">
        <feGaussianBlur in="SourceGraphic" stdDeviation="4" />
      </filter>
    </defs>
    <!-- Glow -->
    <circle cx="60" cy="60" r="50" fill="#FFF4E6" opacity="0.2" filter="url(#moonGlow)" />
    <!-- Moon body -->
    <circle cx="60" cy="60" r="40" fill="url(#moonGrad)" />
    <!-- Craters -->
    <circle cx="48" cy="50" r="6" fill="#E8D5B7" opacity="0.3" />
    <circle cx="72" cy="42" r="4" fill="#E8D5B7" opacity="0.25" />
    <circle cx="55" cy="72" r="8" fill="#E8D5B7" opacity="0.2" />
    <circle cx="70" cy="65" r="3" fill="#E8D5B7" opacity="0.2" />
  </svg>`;
}


/**
 * Star SVG — 4-pointed decorative star.
 * @param {Object} [opts]
 * @returns {string}
 */
export function starSvg(opts = {}) {
  const color = opts.color ?? '#FFF8F0';
  const size = opts.size ?? 24;
  const c = size / 2;
  const outer = size * 0.45;
  const inner = size * 0.12;

  // Generate 4-pointed star path
  const points = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    points.push(`${c + r * Math.cos(angle)},${c + r * Math.sin(angle)}`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <polygon points="${points.join(' ')}" fill="${color}" />
  </svg>`;
}


/**
 * Firework burst SVG — decorative static burst.
 * @param {Object} [opts]
 * @returns {string}
 */
export function fireworkBurstSvg(opts = {}) {
  const color = opts.color ?? '#D4AF37';
  const size = opts.size ?? 100;
  const c = size / 2;
  const rays = opts.rays ?? 12;

  const lines = [];
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2;
    const innerR = size * 0.1;
    const outerR = size * 0.4 + Math.random() * size * 0.08;
    lines.push(`<line
      x1="${c + innerR * Math.cos(angle)}" y1="${c + innerR * Math.sin(angle)}"
      x2="${c + outerR * Math.cos(angle)}" y2="${c + outerR * Math.sin(angle)}"
      stroke="${color}" stroke-width="1.5" stroke-linecap="round" opacity="0.8" />`);

    // Dot at end
    lines.push(`<circle cx="${c + outerR * Math.cos(angle)}" cy="${c + outerR * Math.sin(angle)}"
      r="2" fill="${color}" />`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    ${lines.join('\n    ')}
  </svg>`;
}


/**
 * Envelope SVG for the final letter.
 * @returns {string}
 */
export function envelopeSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140" width="200" height="140">
    <defs>
      <linearGradient id="envGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#F5F0E8" />
        <stop offset="100%" stop-color="#E8D5B7" />
      </linearGradient>
    </defs>
    <!-- Envelope body -->
    <rect x="5" y="20" width="190" height="115" rx="4" fill="url(#envGrad)" stroke="#D4AF37" stroke-width="1.5" />
    <!-- Flap -->
    <path d="M5 20 L100 80 L195 20" fill="#F5F0E8" stroke="#D4AF37" stroke-width="1.5" stroke-linejoin="round" />
    <!-- Inner fold lines -->
    <path d="M5 135 L80 75" stroke="#D4AF37" stroke-width="0.5" opacity="0.3" />
    <path d="M195 135 L120 75" stroke="#D4AF37" stroke-width="0.5" opacity="0.3" />
    <!-- Wax seal -->
    <circle cx="100" cy="105" r="16" fill="#B76E79" />
    <circle cx="100" cy="105" r="12" fill="#C47F89" />
    <!-- Heart on seal -->
    <path d="M95 102 Q95 97 100 97 Q105 97 105 102 L100 110 Z" fill="#F5F0E8" opacity="0.8" />
  </svg>`;
}
