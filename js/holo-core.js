/* ═══════════════════════════════════════════════════════════════════════════
   HOLOGALLERY - Core Utilities & Effects Engine
   Handles theme switching, WebGL detection, parallax, and reveal animations.
   ═══════════════════════════════════════════════════════════════════════════ */

const HoloCore = (function() {
  'use strict';
  
  // ─────────────────────────────────────────────────────────────────────────
  // CONFIGURATION
  // ─────────────────────────────────────────────────────────────────────────
  
  const CONFIG = {
    themes: ['museum-void', 'blueprint-nebula', 'comic-prism'],
    defaultTheme: 'museum-void',
    storageKey: 'hologallery-theme',
    motionStorageKey: 'hologallery-reduced-motion',
    revealThreshold: 0.15,
    parallaxIntensity: 0.1,
  };
  
  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────
  
  let state = {
    currentTheme: CONFIG.defaultTheme,
    reducedMotion: false,
    webglSupported: true,
    isMobile: false,
    scrollY: 0,
    mouseX: 0,
    mouseY: 0,
  };
  
  // ─────────────────────────────────────────────────────────────────────────
  // DEVICE DETECTION
  // ─────────────────────────────────────────────────────────────────────────
  
  function detectCapabilities() {
    // Mobile detection
    state.isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) 
      || window.innerWidth < 768;
    
    // WebGL detection
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      state.webglSupported = !!gl;
      
      // Check if it's a low-power device
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
          // Disable WebGL for very low-power devices
          if (/SwiftShader|llvmpipe|Software/i.test(renderer)) {
            state.webglSupported = false;
          }
        }
      }
    } catch (e) {
      state.webglSupported = false;
    }
    
    // Reduced motion preference
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    state.reducedMotion = mediaQuery.matches || localStorage.getItem(CONFIG.motionStorageKey) === 'true';
    
    // Listen for changes
    mediaQuery.addEventListener('change', (e) => {
      state.reducedMotion = e.matches;
      document.documentElement.classList.toggle('reduced-motion', state.reducedMotion);
    });
    
    // Apply classes to document
    document.documentElement.classList.toggle('webgl-supported', state.webglSupported);
    document.documentElement.classList.toggle('mobile', state.isMobile);
    document.documentElement.classList.toggle('reduced-motion', state.reducedMotion);
    
    console.log('[HoloCore] Capabilities:', {
      webgl: state.webglSupported,
      mobile: state.isMobile,
      reducedMotion: state.reducedMotion
    });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // THEME SYSTEM
  // ─────────────────────────────────────────────────────────────────────────
  
  function initTheme() {
    // Load saved theme or use default
    const saved = localStorage.getItem(CONFIG.storageKey);
    if (saved && CONFIG.themes.includes(saved)) {
      state.currentTheme = saved;
    }
    applyTheme(state.currentTheme);
  }
  
  function applyTheme(themeName) {
    if (!CONFIG.themes.includes(themeName)) {
      console.warn(`[HoloCore] Unknown theme: ${themeName}`);
      return;
    }
    
    state.currentTheme = themeName;
    document.documentElement.setAttribute('data-theme', themeName);
    localStorage.setItem(CONFIG.storageKey, themeName);
    
    // Update theme switcher buttons
    document.querySelectorAll('.holo-theme-switcher__btn').forEach(btn => {
      const isActive = btn.dataset.theme === themeName;
      btn.setAttribute('aria-pressed', isActive);
    });
    
    // Dispatch custom event
    window.dispatchEvent(new CustomEvent('holo:theme-change', { 
      detail: { theme: themeName } 
    }));
  }
  
  function cycleTheme() {
    const currentIndex = CONFIG.themes.indexOf(state.currentTheme);
    const nextIndex = (currentIndex + 1) % CONFIG.themes.length;
    applyTheme(CONFIG.themes[nextIndex]);
  }
  
  function bindThemeSwitcher() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.holo-theme-switcher__btn');
      if (btn && btn.dataset.theme) {
        applyTheme(btn.dataset.theme);
      }
    });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // SCROLL REVEAL ANIMATIONS
  // ─────────────────────────────────────────────────────────────────────────
  
  function initScrollReveal() {
    if (state.reducedMotion) {
      // Skip animations, show everything
      document.querySelectorAll('.holo-reveal, .holo-stagger').forEach(el => {
        el.classList.add('holo-reveal--visible', 'holo-stagger--visible');
      });
      return;
    }
    
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('holo-reveal--visible', 'holo-stagger--visible');
          // Optionally unobserve to only animate once
          // revealObserver.unobserve(entry.target);
        }
      });
    }, {
      threshold: CONFIG.revealThreshold,
      rootMargin: '0px 0px -50px 0px'
    });
    
    document.querySelectorAll('.holo-reveal, .holo-stagger').forEach(el => {
      revealObserver.observe(el);
    });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // PARALLAX EFFECTS
  // ─────────────────────────────────────────────────────────────────────────
  
  function initParallax() {
    if (state.reducedMotion) return;
    
    const parallaxElements = document.querySelectorAll('[data-parallax]');
    if (!parallaxElements.length) return;
    
    let ticking = false;
    
    function updateParallax() {
      const scrollY = window.scrollY;
      
      parallaxElements.forEach(el => {
        const speed = parseFloat(el.dataset.parallax) || 0.1;
        const rect = el.getBoundingClientRect();
        const elementCenter = rect.top + rect.height / 2;
        const viewportCenter = window.innerHeight / 2;
        const offset = (elementCenter - viewportCenter) * speed * CONFIG.parallaxIntensity;
        
        el.style.transform = `translate3d(0, ${offset}px, 0)`;
      });
      
      ticking = false;
    }
    
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(updateParallax);
        ticking = true;
      }
    }, { passive: true });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // 3D TILT EFFECT (for cards)
  // ─────────────────────────────────────────────────────────────────────────
  
  function initTiltEffect() {
    if (state.reducedMotion || state.isMobile) return;
    
    document.querySelectorAll('[data-tilt]').forEach(el => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        
        const tiltX = (y - 0.5) * 10; // degrees
        const tiltY = (x - 0.5) * -10;
        
        el.style.transform = `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale3d(1.02, 1.02, 1.02)`;
      });
      
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // MOBILE NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────
  
  function initMobileNav() {
    const toggle = document.querySelector('.holo-nav__toggle');
    const links = document.querySelector('.holo-nav__links');
    
    if (!toggle || !links) return;
    
    toggle.addEventListener('click', () => {
      const isOpen = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', !isOpen);
      links.classList.toggle('holo-nav__links--open', !isOpen);
      
      // Trap focus when open
      if (!isOpen) {
        links.querySelector('a')?.focus();
      }
    });
    
    // Close on escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && links.classList.contains('holo-nav__links--open')) {
        toggle.setAttribute('aria-expanded', 'false');
        links.classList.remove('holo-nav__links--open');
        toggle.focus();
      }
    });
    
    // Close on link click
    links.addEventListener('click', (e) => {
      if (e.target.matches('.holo-nav__link')) {
        toggle.setAttribute('aria-expanded', 'false');
        links.classList.remove('holo-nav__links--open');
      }
    });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // STICKY NAV ON SCROLL
  // ─────────────────────────────────────────────────────────────────────────
  
  function initStickyNav() {
    const nav = document.querySelector('.holo-nav');
    if (!nav) return;
    
    let lastScroll = 0;
    
    window.addEventListener('scroll', () => {
      const currentScroll = window.scrollY;
      
      // Add solid background after scroll threshold
      nav.classList.toggle('holo-nav--solid', currentScroll > 100);
      
      // Hide/show on scroll direction (optional)
      // if (currentScroll > lastScroll && currentScroll > 200) {
      //   nav.style.transform = 'translateY(-100%)';
      // } else {
      //   nav.style.transform = 'translateY(0)';
      // }
      
      lastScroll = currentScroll;
    }, { passive: true });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // SMOOTH SCROLL FOR ANCHOR LINKS
  // ─────────────────────────────────────────────────────────────────────────
  
  function initSmoothScroll() {
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      
      const targetId = link.getAttribute('href');
      if (targetId === '#') return;
      
      const target = document.querySelector(targetId);
      if (!target) return;
      
      e.preventDefault();
      target.scrollIntoView({ 
        behavior: state.reducedMotion ? 'auto' : 'smooth',
        block: 'start' 
      });
      
      // Update URL without scrolling
      history.pushState(null, '', targetId);
    });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // KEYBOARD NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────
  
  function initKeyboardNav() {
    // Add focus-visible class for better focus styling
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        document.body.classList.add('keyboard-nav');
      }
    });
    
    document.addEventListener('mousedown', () => {
      document.body.classList.remove('keyboard-nav');
    });
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // UTILITIES
  // ─────────────────────────────────────────────────────────────────────────
  
  function debounce(fn, delay) {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
  }
  
  function throttle(fn, limit) {
    let waiting = false;
    return (...args) => {
      if (!waiting) {
        fn.apply(this, args);
        waiting = true;
        setTimeout(() => { waiting = false; }, limit);
      }
    };
  }
  
  function lerp(start, end, factor) {
    return start + (end - start) * factor;
  }
  
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // WEBGL BACKGROUND (Fallback-aware)
  // ─────────────────────────────────────────────────────────────────────────
  
  function initBackground() {
    const canvas = document.getElementById('holo-bg');
    
    if (!canvas) {
      console.log('[HoloCore] No background canvas found');
      return;
    }
    
    if (!state.webglSupported || state.reducedMotion) {
      console.log('[HoloCore] Using 2D fallback background');
      canvas.style.display = 'none';
      document.body.classList.add('holo-fallback-mode');
      
      // Add fallback elements
      const fallbackBg = document.createElement('div');
      fallbackBg.className = 'holo-fallback-bg';
      
      const fallbackParticles = document.createElement('div');
      fallbackParticles.className = 'holo-fallback-particles';
      
      document.body.prepend(fallbackParticles);
      document.body.prepend(fallbackBg);
      return;
    }
    
    // WebGL background will be initialized by Three.js in index.html
    console.log('[HoloCore] WebGL background ready');
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // INITIALIZATION
  // ─────────────────────────────────────────────────────────────────────────
  
  function init() {
    console.log('[HoloCore] Initializing...');
    
    detectCapabilities();
    initTheme();
    bindThemeSwitcher();
    initSmoothScroll();
    initMobileNav();
    initStickyNav();
    initKeyboardNav();
    
    // Wait for DOM to be ready for these
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        initScrollReveal();
        initParallax();
        initTiltEffect();
        initBackground();
      });
    } else {
      initScrollReveal();
      initParallax();
      initTiltEffect();
      initBackground();
    }
    
    console.log('[HoloCore] Initialized successfully');
  }
  
  // ─────────────────────────────────────────────────────────────────────────
  // PUBLIC API
  // ─────────────────────────────────────────────────────────────────────────
  
  return {
    init,
    getState: () => ({ ...state }),
    setTheme: applyTheme,
    cycleTheme,
    utils: { debounce, throttle, lerp, clamp }
  };
})();

// Auto-initialize when script loads
if (typeof window !== 'undefined') {
  HoloCore.init();
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
  module.exports = HoloCore;
}
