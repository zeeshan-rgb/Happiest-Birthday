/**
 * ═══════════════════════════════════════════════════════════════
 * DOM UTILITIES
 * Helper functions for DOM manipulation, element creation,
 * and viewport observation.
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Query a single element. Shorthand for querySelector.
 * @param {string} selector - CSS selector
 * @param {Element} [parent=document] - Parent element to query within
 * @returns {Element|null}
 */
export function $(selector, parent = document) {
  return parent.querySelector(selector);
}

/**
 * Query all matching elements. Returns a real Array.
 * @param {string} selector - CSS selector
 * @param {Element} [parent=document] - Parent element to query within
 * @returns {Element[]}
 */
export function $$(selector, parent = document) {
  return [...parent.querySelectorAll(selector)];
}

/**
 * Create a DOM element with attributes and children.
 * @param {string} tag - HTML tag name
 * @param {Object} [attrs={}] - Attributes to set
 * @param {(string|Element)[]} [children=[]] - Child elements or text
 * @returns {Element}
 */
export function createElement(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'className') {
      el.className = value;
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value);
    } else if (key === 'dataset' && typeof value === 'object') {
      Object.assign(el.dataset, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'innerHTML') {
      el.innerHTML = value;
    } else {
      el.setAttribute(key, value);
    }
  }

  for (const child of children) {
    if (typeof child === 'string') {
      el.appendChild(document.createTextNode(child));
    } else if (child instanceof Element) {
      el.appendChild(child);
    }
  }

  return el;
}

/**
 * Create an SVG element with attributes.
 * @param {string} tag - SVG tag name
 * @param {Object} [attrs={}] - Attributes to set
 * @returns {SVGElement}
 */
export function createSVG(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

/**
 * Observe when elements enter/exit the viewport.
 * @param {Element|Element[]} elements - Element(s) to observe
 * @param {Function} callback - Called with (entry, observer)
 * @param {Object} [options={}] - IntersectionObserver options
 * @returns {IntersectionObserver}
 */
export function onVisible(elements, callback, options = {}) {
  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => callback(entry, obs));
  }, {
    threshold: options.threshold ?? 0.1,
    rootMargin: options.rootMargin ?? '0px',
    ...options
  });

  const els = Array.isArray(elements) ? elements : [elements];
  els.forEach(el => observer.observe(el));

  return observer;
}

/**
 * Get an element's bounding rect relative to the viewport.
 * @param {Element} el
 * @returns {DOMRect}
 */
export function getRect(el) {
  return el.getBoundingClientRect();
}

/**
 * Get viewport dimensions.
 * @returns {{width: number, height: number}}
 */
export function getViewport() {
  return {
    width: window.innerWidth,
    height: window.innerHeight
  };
}

/**
 * Get the center point of an element.
 * @param {Element} el
 * @returns {{x: number, y: number}}
 */
export function getCenter(el) {
  const rect = el.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2
  };
}

/**
 * Set CSS custom properties on an element.
 * @param {Element} el
 * @param {Object} props - Key-value pairs of custom properties
 */
export function setCSSVars(el, props) {
  for (const [key, value] of Object.entries(props)) {
    el.style.setProperty(key.startsWith('--') ? key : `--${key}`, value);
  }
}

/**
 * Wait for all images within an element to load.
 * @param {Element} el
 * @returns {Promise<void>}
 */
export function waitForImages(el) {
  const images = el.querySelectorAll('img');
  const promises = [...images].map(img => {
    if (img.complete) return Promise.resolve();
    return new Promise(resolve => {
      img.onload = resolve;
      img.onerror = resolve;
    });
  });
  return Promise.all(promises);
}

/**
 * Split text into individual character spans for animation.
 * @param {Element} el - Element containing text
 * @param {string} [wrapperClass='char'] - Class for each character wrapper
 * @returns {Element[]} Array of character span elements
 */
export function splitTextToChars(el, wrapperClass = 'char') {
  const text = el.textContent;
  el.innerHTML = '';
  el.setAttribute('aria-label', text);

  const chars = [];
  for (const char of text) {
    const span = document.createElement('span');
    span.className = wrapperClass;
    span.textContent = char === ' ' ? '\u00A0' : char;
    span.setAttribute('aria-hidden', 'true');
    if (char === ' ') span.style.width = '0.3em';
    el.appendChild(span);
    chars.push(span);
  }

  return chars;
}

/**
 * Split text into word spans for animation.
 * @param {Element} el
 * @param {string} [wrapperClass='word']
 * @returns {Element[]}
 */
export function splitTextToWords(el, wrapperClass = 'word') {
  const text = el.textContent;
  const words = text.split(/\s+/);
  el.innerHTML = '';
  el.setAttribute('aria-label', text);

  const wordEls = [];
  words.forEach((word, i) => {
    const span = document.createElement('span');
    span.className = wrapperClass;
    span.textContent = word;
    span.setAttribute('aria-hidden', 'true');
    el.appendChild(span);
    wordEls.push(span);

    if (i < words.length - 1) {
      el.appendChild(document.createTextNode(' '));
    }
  });

  return wordEls;
}

/**
 * Check if the user prefers reduced motion.
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Check if the device supports touch.
 * @returns {boolean}
 */
export function isTouchDevice() {
  return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
}

/**
 * Debounce a function.
 * @param {Function} fn
 * @param {number} delay - Delay in ms
 * @returns {Function}
 */
export function debounce(fn, delay = 250) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Throttle a function.
 * @param {Function} fn
 * @param {number} limit - Minimum ms between calls
 * @returns {Function}
 */
export function throttle(fn, limit = 16) {
  let lastTime = 0;
  return function (...args) {
    const now = Date.now();
    if (now - lastTime >= limit) {
      lastTime = now;
      fn.apply(this, args);
    }
  };
}
