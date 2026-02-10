/* ═══════════════════════════════════════════════════════════════════════════
   HOLOGALLERY - HoloSequence Reader
   Beat-based reading experience for sequential art with Director & Free modes.
   ═══════════════════════════════════════════════════════════════════════════ */

const HoloReader = (function () {
    'use strict';

    // ─────────────────────────────────────────────────────────────────────────
    // CONFIGURATION
    // ─────────────────────────────────────────────────────────────────────────

    const CONFIG = {
        storageKeyPrefix: 'hologallery-reader-',
        transitionDuration: 400,
        spotlightRadius: 0.35, // 35% of viewport
        zoomLevels: [1, 1.5, 2, 3],
        swipeThreshold: 50,
        autoplayInterval: 5000,
    };

    // ─────────────────────────────────────────────────────────────────────────
    // STATE
    // ─────────────────────────────────────────────────────────────────────────

    let state = {
        mode: 'director', // 'director' | 'free'
        projectId: null,
        beats: [],
        currentBeatIndex: 0,
        visitedBeats: new Set(),
        isPlaying: false,
        autoplayTimer: null,
        zoom: 1,
        panX: 0,
        panY: 0,
        isFullscreen: false,
        touchStartX: 0,
        touchStartY: 0,
    };

    let elements = {};

    // ─────────────────────────────────────────────────────────────────────────
    // BEAT DATA STRUCTURE
    // ─────────────────────────────────────────────────────────────────────────

    /*
     * Beat structure:
     * {
     *   id: 'unique-id',
     *   title: 'Beat title (optional)',
     *   panels: ['image-url-1.jpg', 'image-url-2.jpg'],
     *   focusCrop: { x: 0.2, y: 0.3, w: 0.6, h: 0.4 }, // normalized 0-1
     *   duration: 3000, // optional auto-advance duration in ms
     * }
     */

    // ─────────────────────────────────────────────────────────────────────────
    // INITIALIZATION
    // ─────────────────────────────────────────────────────────────────────────

    function init(containerSelector, beatsData, options = {}) {
        const container = document.querySelector(containerSelector);
        if (!container) {
            console.error('[HoloReader] Container not found:', containerSelector);
            return;
        }

        // Set up state
        state.projectId = options.projectId || 'default';
        state.beats = beatsData || [];
        state.mode = options.mode || 'director';

        // Load saved progress
        loadProgress();

        // Build UI
        buildUI(container);

        // Bind events
        bindEvents();

        // Parse URL hash for deep link
        handleHashChange();

        // Initial render
        render();

        console.log('[HoloReader] Initialized with', state.beats.length, 'beats');

        return publicAPI;
    }

    function buildUI(container) {
        container.innerHTML = `
      <div class="holo-reader" role="region" aria-label="Sequential Art Reader">
        <!-- Top controls -->
        <header class="holo-reader__header">
          <button class="holo-btn holo-btn--ghost holo-reader__close" aria-label="Close reader">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M15 19l-7-7 7-7"/>
            </svg>
            <span>Back</span>
          </button>
          
          <div class="holo-reader__title">
            <span id="reader-project-title">Project Title</span>
            <span class="holo-reader__beat-label" id="reader-beat-label"></span>
          </div>
          
          <div class="holo-reader__actions">
            <button class="holo-btn holo-btn--ghost" id="reader-share" aria-label="Share this beat">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/>
                <polyline points="16,6 12,2 8,6"/>
                <line x1="12" y1="2" x2="12" y2="15"/>
              </svg>
            </button>
            <button class="holo-btn holo-btn--ghost" id="reader-fullscreen" aria-label="Toggle fullscreen">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/>
              </svg>
            </button>
          </div>
        </header>
        
        <!-- Main canvas area -->
        <div class="holo-reader__canvas" id="reader-canvas" role="img" aria-live="polite">
          <div class="holo-reader__image-container" id="reader-image-container">
            <img class="holo-reader__image" id="reader-image" src="" alt="" draggable="false">
          </div>
          
          <!-- Spotlight overlay (Director Mode) -->
          <div class="holo-reader__spotlight" id="reader-spotlight"></div>
          
          <!-- Navigation hints -->
          <button class="holo-reader__nav-hint holo-reader__nav-hint--prev" id="reader-prev-hint" aria-label="Previous beat">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M15 19l-7-7 7-7"/>
            </svg>
          </button>
          <button class="holo-reader__nav-hint holo-reader__nav-hint--next" id="reader-next-hint" aria-label="Next beat">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 5l7 7-7 7"/>
            </svg>
          </button>
        </div>
        
        <!-- Bottom controls -->
        <footer class="holo-reader__footer">
          <!-- Mode switcher -->
          <div class="holo-reader__mode-switch">
            <button class="holo-reader__mode-btn" id="mode-director" aria-pressed="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L2 19h20L12 2z"/>
              </svg>
              Director
            </button>
            <button class="holo-reader__mode-btn" id="mode-free" aria-pressed="false">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
              </svg>
              Free
            </button>
          </div>
          
          <!-- Progress dots (Director Mode) -->
          <div class="holo-reader__progress" id="reader-progress" role="tablist" aria-label="Reading progress">
          </div>
          
          <!-- Main controls -->
          <div class="holo-reader__controls">
            <button class="holo-btn" id="reader-prev" aria-label="Previous beat">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M19 12H5"/>
                <path d="M12 19l-7-7 7-7"/>
              </svg>
            </button>
            
            <button class="holo-btn holo-btn--primary" id="reader-play" aria-label="Play/Pause autoplay">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" id="play-icon">
                <polygon points="5,3 19,12 5,21"/>
              </svg>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" id="pause-icon" style="display:none;">
                <rect x="6" y="4" width="4" height="16"/>
                <rect x="14" y="4" width="4" height="16"/>
              </svg>
            </button>
            
            <button class="holo-btn" id="reader-next" aria-label="Next beat">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M5 12h14"/>
                <path d="M12 5l7 7-7 7"/>
              </svg>
            </button>
          </div>
          
          <!-- Beat counter -->
          <div class="holo-reader__counter">
            <span id="reader-current">1</span> / <span id="reader-total">1</span>
          </div>
        </footer>
        
        <!-- Share modal -->
        <div class="holo-reader__modal" id="share-modal" hidden>
          <div class="holo-reader__modal-content">
            <h3>Share this moment</h3>
            <div class="holo-share">
              <input type="text" class="holo-share__link" id="share-url" readonly>
              <button class="holo-share__btn" id="share-copy" aria-label="Copy link">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="9" y="9" width="13" height="13" rx="2"/>
                  <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
                </svg>
              </button>
            </div>
            <div class="holo-share__socials">
              <button class="holo-btn" id="share-twitter">Share on X</button>
              <button class="holo-btn" id="share-facebook">Share on Facebook</button>
            </div>
            <button class="holo-btn holo-btn--ghost" id="share-close">Close</button>
          </div>
        </div>
      </div>
    `;

        // Cache elements
        elements = {
            container: container.querySelector('.holo-reader'),
            canvas: document.getElementById('reader-canvas'),
            imageContainer: document.getElementById('reader-image-container'),
            image: document.getElementById('reader-image'),
            spotlight: document.getElementById('reader-spotlight'),
            progress: document.getElementById('reader-progress'),
            prevBtn: document.getElementById('reader-prev'),
            nextBtn: document.getElementById('reader-next'),
            playBtn: document.getElementById('reader-play'),
            prevHint: document.getElementById('reader-prev-hint'),
            nextHint: document.getElementById('reader-next-hint'),
            closeBtn: container.querySelector('.holo-reader__close'),
            shareBtn: document.getElementById('reader-share'),
            fullscreenBtn: document.getElementById('reader-fullscreen'),
            modeDirector: document.getElementById('mode-director'),
            modeFree: document.getElementById('mode-free'),
            beatLabel: document.getElementById('reader-beat-label'),
            currentCounter: document.getElementById('reader-current'),
            totalCounter: document.getElementById('reader-total'),
            shareModal: document.getElementById('share-modal'),
            shareUrl: document.getElementById('share-url'),
            shareCopy: document.getElementById('share-copy'),
            shareClose: document.getElementById('share-close'),
            shareTwitter: document.getElementById('share-twitter'),
            shareFacebook: document.getElementById('share-facebook'),
        };

        // Add reader-specific styles
        addReaderStyles();
    }

    function addReaderStyles() {
        if (document.getElementById('holo-reader-styles')) return;

        const style = document.createElement('style');
        style.id = 'holo-reader-styles';
        style.textContent = `
      .holo-reader {
        position: fixed;
        inset: 0;
        z-index: 1000;
        display: flex;
        flex-direction: column;
        background: var(--holo-bg-deep);
      }
      
      .holo-reader__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 1rem 1.5rem;
        background: rgba(0,0,0,0.5);
        backdrop-filter: blur(10px);
        z-index: 10;
      }
      
      .holo-reader__title {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.25rem;
      }
      
      .holo-reader__beat-label {
        font-size: 0.75rem;
        color: var(--holo-text-muted);
      }
      
      .holo-reader__actions {
        display: flex;
        gap: 0.5rem;
      }
      
      .holo-reader__canvas {
        flex: 1;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        cursor: grab;
      }
      
      .holo-reader__canvas:active {
        cursor: grabbing;
      }
      
      .holo-reader__image-container {
        position: relative;
        max-width: 100%;
        max-height: 100%;
        transition: transform var(--holo-duration) var(--holo-ease);
      }
      
      .holo-reader__image {
        display: block;
        max-width: 100%;
        max-height: calc(100vh - 180px);
        object-fit: contain;
        user-select: none;
        transition: opacity var(--holo-duration) var(--holo-ease);
      }
      
      .holo-reader__image--loading {
        opacity: 0.5;
      }
      
      .holo-reader__spotlight {
        position: absolute;
        inset: 0;
        pointer-events: none;
        opacity: 0;
        transition: opacity var(--holo-duration) var(--holo-ease);
        background: radial-gradient(
          ellipse var(--spot-w, 60%) var(--spot-h, 60%) at var(--spot-x, 50%) var(--spot-y, 50%),
          transparent 0%,
          transparent 60%,
          rgba(0, 0, 0, 0.85) 100%
        );
      }
      
      .holo-reader--spotlight .holo-reader__spotlight {
        opacity: 1;
      }
      
      .holo-reader__nav-hint {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        width: 60px;
        height: 120px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        color: var(--holo-text);
        opacity: 0;
        cursor: pointer;
        transition: opacity var(--holo-duration) var(--holo-ease);
      }
      
      .holo-reader__nav-hint--prev { left: 0; padding-left: 1rem; }
      .holo-reader__nav-hint--next { right: 0; padding-right: 1rem; }
      
      .holo-reader__canvas:hover .holo-reader__nav-hint {
        opacity: 0.5;
      }
      
      .holo-reader__nav-hint:hover {
        opacity: 1 !important;
      }
      
      .holo-reader__footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 1.5rem;
        padding: 1rem 1.5rem;
        background: rgba(0,0,0,0.5);
        backdrop-filter: blur(10px);
        z-index: 10;
      }
      
      .holo-reader__mode-switch {
        display: flex;
        background: var(--holo-bg);
        border-radius: var(--holo-radius-md);
        padding: 0.25rem;
      }
      
      .holo-reader__mode-btn {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 1rem;
        background: transparent;
        border: none;
        color: var(--holo-text-muted);
        font-size: 0.875rem;
        font-weight: 500;
        cursor: pointer;
        border-radius: var(--holo-radius-sm);
        transition: all var(--holo-duration) var(--holo-ease);
      }
      
      .holo-reader__mode-btn[aria-pressed="true"] {
        background: var(--holo-primary);
        color: #000;
      }
      
      .holo-reader__progress {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        max-width: 60%;
        flex-wrap: wrap;
        justify-content: center;
      }
      
      .holo-reader__dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--holo-border);
        border: none;
        cursor: pointer;
        transition: all var(--holo-duration) var(--holo-ease);
        padding: 0;
      }
      
      .holo-reader__dot:hover {
        transform: scale(1.3);
        background: var(--holo-text-muted);
      }
      
      .holo-reader__dot--active {
        background: var(--holo-primary);
        box-shadow: 0 0 12px var(--holo-primary-glow);
        transform: scale(1.2);
      }
      
      .holo-reader__dot--visited {
        background: var(--holo-accent);
      }
      
      .holo-reader__controls {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      
      .holo-reader__counter {
        font-size: 0.875rem;
        color: var(--holo-text-muted);
        font-feature-settings: "tnum";
      }
      
      .holo-reader__modal {
        position: fixed;
        inset: 0;
        z-index: 1100;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0,0,0,0.8);
        backdrop-filter: blur(8px);
      }
      
      .holo-reader__modal[hidden] {
        display: none;
      }
      
      .holo-reader__modal-content {
        background: var(--holo-surface);
        border: 1px solid var(--holo-border);
        border-radius: var(--holo-radius-lg);
        padding: 2rem;
        max-width: 400px;
        width: 90%;
        text-align: center;
      }
      
      .holo-reader__modal-content h3 {
        margin-bottom: 1.5rem;
      }
      
      .holo-reader__modal-content .holo-share {
        margin-bottom: 1rem;
      }
      
      .holo-share__socials {
        display: flex;
        gap: 0.5rem;
        justify-content: center;
        margin-bottom: 1rem;
      }
      
      /* Free mode: scrollable */
      .holo-reader--free .holo-reader__canvas {
        overflow-y: auto;
        align-items: flex-start;
      }
      
      .holo-reader--free .holo-reader__image {
        max-height: none;
      }
      
      .holo-reader--free .holo-reader__progress,
      .holo-reader--free .holo-reader__nav-hint {
        display: none;
      }
      
      @media (max-width: 640px) {
        .holo-reader__header,
        .holo-reader__footer {
          padding: 0.75rem 1rem;
        }
        
        .holo-reader__mode-switch {
          order: 3;
          width: 100%;
          justify-content: center;
        }
        
        .holo-reader__progress {
          max-width: 100%;
        }
      }
    `;
        document.head.appendChild(style);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // EVENT BINDING
    // ─────────────────────────────────────────────────────────────────────────

    function bindEvents() {
        // Navigation buttons
        elements.prevBtn.addEventListener('click', goToPrevBeat);
        elements.nextBtn.addEventListener('click', goToNextBeat);
        elements.prevHint.addEventListener('click', goToPrevBeat);
        elements.nextHint.addEventListener('click', goToNextBeat);

        // Play/Pause
        elements.playBtn.addEventListener('click', toggleAutoplay);

        // Mode switch
        elements.modeDirector.addEventListener('click', () => setMode('director'));
        elements.modeFree.addEventListener('click', () => setMode('free'));

        // Close
        elements.closeBtn.addEventListener('click', close);

        // Fullscreen
        elements.fullscreenBtn.addEventListener('click', toggleFullscreen);

        // Share
        elements.shareBtn.addEventListener('click', openShareModal);
        elements.shareClose.addEventListener('click', closeShareModal);
        elements.shareCopy.addEventListener('click', copyShareLink);
        elements.shareTwitter.addEventListener('click', shareToTwitter);
        elements.shareFacebook.addEventListener('click', shareToFacebook);

        // Keyboard navigation
        document.addEventListener('keydown', handleKeydown);

        // Touch gestures
        elements.canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
        elements.canvas.addEventListener('touchend', handleTouchEnd);

        // Click on canvas to advance (Director mode)
        elements.canvas.addEventListener('click', handleCanvasClick);

        // URL hash change
        window.addEventListener('hashchange', handleHashChange);

        // Image loading
        elements.image.addEventListener('load', () => {
            elements.image.classList.remove('holo-reader__image--loading');
        });
    }

    function handleKeydown(e) {
        if (!elements.container.parentElement) return;

        switch (e.key) {
            case 'ArrowRight':
            case ' ':
                e.preventDefault();
                goToNextBeat();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                goToPrevBeat();
                break;
            case 'Escape':
                close();
                break;
            case 'f':
                toggleFullscreen();
                break;
        }
    }

    function handleTouchStart(e) {
        state.touchStartX = e.touches[0].clientX;
        state.touchStartY = e.touches[0].clientY;
    }

    function handleTouchEnd(e) {
        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;

        const deltaX = touchEndX - state.touchStartX;
        const deltaY = touchEndY - state.touchStartY;

        // Only handle horizontal swipes
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > CONFIG.swipeThreshold) {
            if (deltaX > 0) {
                goToPrevBeat();
            } else {
                goToNextBeat();
            }
        }
    }

    function handleCanvasClick(e) {
        if (state.mode !== 'director') return;
        if (e.target.closest('button')) return;

        // Click right half to advance, left half to go back
        const rect = elements.canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;

        if (clickX > rect.width * 0.6) {
            goToNextBeat();
        } else if (clickX < rect.width * 0.4) {
            goToPrevBeat();
        }
    }

    function handleHashChange() {
        const hash = window.location.hash;
        if (hash && hash.startsWith('#beat-')) {
            const beatId = hash.replace('#beat-', '');
            const index = state.beats.findIndex(b => b.id === beatId);
            if (index !== -1) {
                goToBeat(index, false);
            }
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // NAVIGATION
    // ─────────────────────────────────────────────────────────────────────────

    function goToBeat(index, updateHash = true) {
        if (index < 0 || index >= state.beats.length) return;

        state.currentBeatIndex = index;
        state.visitedBeats.add(index);

        // Update URL hash
        if (updateHash) {
            const beat = state.beats[index];
            history.replaceState(null, '', `#beat-${beat.id}`);
        }

        // Save progress
        saveProgress();

        // Render
        render();

        // Dispatch event
        window.dispatchEvent(new CustomEvent('holo:beat-change', {
            detail: {
                index,
                beat: state.beats[index],
                total: state.beats.length
            }
        }));
    }

    function goToNextBeat() {
        if (state.currentBeatIndex < state.beats.length - 1) {
            goToBeat(state.currentBeatIndex + 1);
        } else {
            // At the end - show completion or loop
            stopAutoplay();
        }
    }

    function goToPrevBeat() {
        if (state.currentBeatIndex > 0) {
            goToBeat(state.currentBeatIndex - 1);
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // RENDERING
    // ─────────────────────────────────────────────────────────────────────────

    function render() {
        const beat = state.beats[state.currentBeatIndex];
        if (!beat) return;

        // Update image
        const imageSrc = Array.isArray(beat.panels) ? beat.panels[0] : beat.panels;
        if (elements.image.src !== imageSrc) {
            elements.image.classList.add('holo-reader__image--loading');
            elements.image.src = imageSrc;
            elements.image.alt = beat.title || `Beat ${state.currentBeatIndex + 1}`;
        }

        // Update spotlight (Director mode)
        if (state.mode === 'director' && beat.focusCrop) {
            elements.container.classList.add('holo-reader--spotlight');
            const crop = beat.focusCrop;
            elements.spotlight.style.setProperty('--spot-x', `${(crop.x + crop.w / 2) * 100}%`);
            elements.spotlight.style.setProperty('--spot-y', `${(crop.y + crop.h / 2) * 100}%`);
            elements.spotlight.style.setProperty('--spot-w', `${crop.w * 100}%`);
            elements.spotlight.style.setProperty('--spot-h', `${crop.h * 100}%`);
        } else {
            elements.container.classList.remove('holo-reader--spotlight');
        }

        // Update mode classes
        elements.container.classList.toggle('holo-reader--free', state.mode === 'free');

        // Update progress dots
        renderProgressDots();

        // Update counter
        elements.currentCounter.textContent = state.currentBeatIndex + 1;
        elements.totalCounter.textContent = state.beats.length;

        // Update beat label
        elements.beatLabel.textContent = beat.title || '';

        // Update nav button states
        elements.prevBtn.disabled = state.currentBeatIndex === 0;
        elements.nextBtn.disabled = state.currentBeatIndex === state.beats.length - 1;
    }

    function renderProgressDots() {
        elements.progress.innerHTML = state.beats.map((beat, i) => {
            const isActive = i === state.currentBeatIndex;
            const isVisited = state.visitedBeats.has(i);

            let className = 'holo-reader__dot';
            if (isActive) className += ' holo-reader__dot--active';
            else if (isVisited) className += ' holo-reader__dot--visited';

            return `<button 
        class="${className}" 
        data-index="${i}"
        role="tab"
        aria-selected="${isActive}"
        aria-label="Go to beat ${i + 1}${beat.title ? ': ' + beat.title : ''}"
      ></button>`;
        }).join('');

        // Bind click events
        elements.progress.querySelectorAll('.holo-reader__dot').forEach(dot => {
            dot.addEventListener('click', () => {
                goToBeat(parseInt(dot.dataset.index));
            });
        });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MODE SWITCHING
    // ─────────────────────────────────────────────────────────────────────────

    function setMode(mode) {
        state.mode = mode;

        elements.modeDirector.setAttribute('aria-pressed', mode === 'director');
        elements.modeFree.setAttribute('aria-pressed', mode === 'free');

        if (mode === 'free') {
            stopAutoplay();
        }

        render();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // AUTOPLAY
    // ─────────────────────────────────────────────────────────────────────────

    function toggleAutoplay() {
        if (state.isPlaying) {
            stopAutoplay();
        } else {
            startAutoplay();
        }
    }

    function startAutoplay() {
        state.isPlaying = true;
        elements.playBtn.querySelector('#play-icon').style.display = 'none';
        elements.playBtn.querySelector('#pause-icon').style.display = 'block';

        const beat = state.beats[state.currentBeatIndex];
        const interval = beat.duration || CONFIG.autoplayInterval;

        state.autoplayTimer = setInterval(() => {
            if (state.currentBeatIndex < state.beats.length - 1) {
                goToNextBeat();
            } else {
                stopAutoplay();
            }
        }, interval);
    }

    function stopAutoplay() {
        state.isPlaying = false;
        elements.playBtn.querySelector('#play-icon').style.display = 'block';
        elements.playBtn.querySelector('#pause-icon').style.display = 'none';

        if (state.autoplayTimer) {
            clearInterval(state.autoplayTimer);
            state.autoplayTimer = null;
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // FULLSCREEN
    // ─────────────────────────────────────────────────────────────────────────

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            elements.container.requestFullscreen?.() ||
                elements.container.webkitRequestFullscreen?.();
            state.isFullscreen = true;
        } else {
            document.exitFullscreen?.() || document.webkitExitFullscreen?.();
            state.isFullscreen = false;
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SHARING
    // ─────────────────────────────────────────────────────────────────────────

    function getBeatUrl() {
        const beat = state.beats[state.currentBeatIndex];
        const url = new URL(window.location.href);
        url.hash = `beat-${beat.id}`;
        return url.toString();
    }

    function openShareModal() {
        elements.shareUrl.value = getBeatUrl();
        elements.shareModal.hidden = false;
    }

    function closeShareModal() {
        elements.shareModal.hidden = true;
    }

    function copyShareLink() {
        navigator.clipboard.writeText(getBeatUrl()).then(() => {
            elements.shareCopy.textContent = '✓';
            setTimeout(() => {
                elements.shareCopy.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2"/>
          <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
        </svg>`;
            }, 2000);
        });
    }

    function shareToTwitter() {
        const beat = state.beats[state.currentBeatIndex];
        const text = encodeURIComponent(beat.title || 'Check out this moment!');
        const url = encodeURIComponent(getBeatUrl());
        window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, '_blank');
    }

    function shareToFacebook() {
        const url = encodeURIComponent(getBeatUrl());
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PROGRESS PERSISTENCE
    // ─────────────────────────────────────────────────────────────────────────

    function saveProgress() {
        const key = CONFIG.storageKeyPrefix + state.projectId;
        const data = {
            currentBeatIndex: state.currentBeatIndex,
            visitedBeats: Array.from(state.visitedBeats),
            lastRead: Date.now()
        };
        localStorage.setItem(key, JSON.stringify(data));
    }

    function loadProgress() {
        const key = CONFIG.storageKeyPrefix + state.projectId;
        const saved = localStorage.getItem(key);

        if (saved) {
            try {
                const data = JSON.parse(saved);
                state.currentBeatIndex = data.currentBeatIndex || 0;
                state.visitedBeats = new Set(data.visitedBeats || []);
            } catch (e) {
                console.warn('[HoloReader] Failed to load progress:', e);
            }
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // CLOSE / DESTROY
    // ─────────────────────────────────────────────────────────────────────────

    function close() {
        stopAutoplay();

        // Exit fullscreen if active
        if (document.fullscreenElement) {
            document.exitFullscreen?.();
        }

        // Remove container content
        if (elements.container && elements.container.parentElement) {
            elements.container.parentElement.innerHTML = '';
        }

        // Remove keyboard listener
        document.removeEventListener('keydown', handleKeydown);

        // Dispatch close event
        window.dispatchEvent(new CustomEvent('holo:reader-close'));

        // Update URL
        history.replaceState(null, '', window.location.pathname);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PUBLIC API
    // ─────────────────────────────────────────────────────────────────────────

    const publicAPI = {
        init,
        goToBeat,
        goToNextBeat,
        goToPrevBeat,
        setMode,
        getState: () => ({ ...state }),
        getCurrentBeat: () => state.beats[state.currentBeatIndex],
        close,
    };

    return publicAPI;
})();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HoloReader;
}
