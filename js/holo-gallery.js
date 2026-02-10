/* ═══════════════════════════════════════════════════════════════════════════
   HOLOGALLERY - Gallery Layouts & Transitions
   Dynamic gallery layouts with tetris grid, carousel, and transitions.
   ═══════════════════════════════════════════════════════════════════════════ */

const HoloGallery = (function () {
    'use strict';

    // ─────────────────────────────────────────────────────────────────────────
    // CONFIGURATION
    // ─────────────────────────────────────────────────────────────────────────

    const CONFIG = {
        lazyLoadThreshold: '200px',
        placeholderColor: 'rgba(var(--holo-primary-rgb, 0, 229, 255), 0.1)',
    };

    // ─────────────────────────────────────────────────────────────────────────
    // LAZY LOADING WITH BLUR PLACEHOLDER
    // ─────────────────────────────────────────────────────────────────────────

    function initLazyLoading() {
        const lazyImages = document.querySelectorAll('img[data-src]');

        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        loadImage(img);
                        imageObserver.unobserve(img);
                    }
                });
            }, {
                rootMargin: CONFIG.lazyLoadThreshold
            });

            lazyImages.forEach(img => imageObserver.observe(img));
        } else {
            // Fallback: load all images
            lazyImages.forEach(loadImage);
        }
    }

    function loadImage(img) {
        const src = img.dataset.src;
        if (!src) return;

        // Add loading state
        img.classList.add('holo-img--loading');

        // Create temp image to preload
        const tempImg = new Image();
        tempImg.onload = () => {
            img.src = src;
            img.classList.remove('holo-img--loading');
            img.classList.add('holo-img--loaded');
        };
        tempImg.onerror = () => {
            img.classList.remove('holo-img--loading');
            img.classList.add('holo-img--error');
        };
        tempImg.src = src;

        // Clean up data attribute
        delete img.dataset.src;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // HORIZONTAL CAROUSEL
    // ─────────────────────────────────────────────────────────────────────────

    function initCarousels() {
        document.querySelectorAll('.holo-carousel').forEach(carousel => {
            // Add navigation buttons if not present
            if (!carousel.querySelector('.holo-carousel__nav')) {
                const nav = document.createElement('div');
                nav.className = 'holo-carousel__nav';
                nav.innerHTML = `
          <button class="holo-carousel__btn holo-carousel__btn--prev" aria-label="Previous">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M15 19l-7-7 7-7"/>
            </svg>
          </button>
          <button class="holo-carousel__btn holo-carousel__btn--next" aria-label="Next">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 5l7 7-7 7"/>
            </svg>
          </button>
        `;
                carousel.parentElement.appendChild(nav);
            }

            const prevBtn = carousel.parentElement.querySelector('.holo-carousel__btn--prev');
            const nextBtn = carousel.parentElement.querySelector('.holo-carousel__btn--next');

            const scrollAmount = carousel.querySelector('.holo-carousel__item')?.offsetWidth + 24 || 400;

            prevBtn?.addEventListener('click', () => {
                carousel.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
            });

            nextBtn?.addEventListener('click', () => {
                carousel.scrollBy({ left: scrollAmount, behavior: 'smooth' });
            });

            // Update button visibility based on scroll position
            function updateNavVisibility() {
                if (prevBtn) prevBtn.disabled = carousel.scrollLeft <= 0;
                if (nextBtn) nextBtn.disabled = carousel.scrollLeft >= carousel.scrollWidth - carousel.clientWidth - 10;
            }

            carousel.addEventListener('scroll', updateNavVisibility, { passive: true });
            updateNavVisibility();
        });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TETRIS GRID LAYOUT
    // ─────────────────────────────────────────────────────────────────────────

    function initTetrisGrid() {
        // Add carousel nav styles if not present
        addCarouselStyles();
    }

    function addCarouselStyles() {
        if (document.getElementById('holo-gallery-styles')) return;

        const style = document.createElement('style');
        style.id = 'holo-gallery-styles';
        style.textContent = `
      /* Carousel navigation */
      .holo-carousel-wrapper {
        position: relative;
      }
      
      .holo-carousel__nav {
        position: absolute;
        top: 50%;
        left: 0;
        right: 0;
        transform: translateY(-50%);
        display: flex;
        justify-content: space-between;
        pointer-events: none;
        padding: 0 0.5rem;
      }
      
      .holo-carousel__btn {
        width: 48px;
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--holo-surface);
        border: 1px solid var(--holo-border);
        border-radius: 50%;
        color: var(--holo-text);
        cursor: pointer;
        pointer-events: auto;
        transition: all var(--holo-duration) var(--holo-ease);
        opacity: 0.8;
      }
      
      .holo-carousel__btn:hover {
        background: var(--holo-primary);
        color: #000;
        opacity: 1;
      }
      
      .holo-carousel__btn:disabled {
        opacity: 0.3;
        cursor: not-allowed;
      }
      
      /* Image loading states */
      .holo-img--loading {
        background: linear-gradient(
          90deg,
          var(--holo-surface) 0%,
          var(--holo-bg-elevated) 50%,
          var(--holo-surface) 100%
        );
        background-size: 200% 100%;
        animation: shimmer 1.5s infinite;
      }
      
      @keyframes shimmer {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }
      
      .holo-img--loaded {
        animation: fadeIn var(--holo-duration) var(--holo-ease);
      }
      
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      
      .holo-img--error {
        background: var(--holo-surface);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .holo-img--error::after {
        content: '⚠️ Failed to load';
        color: var(--holo-text-muted);
        font-size: 0.875rem;
      }
    `;
        document.head.appendChild(style);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // CARD INTERACTIONS
    // ─────────────────────────────────────────────────────────────────────────

    function initCardInteractions() {
        document.querySelectorAll('.holo-card').forEach(card => {
            // Add holographic hover effect
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;

                card.style.setProperty('--mouse-x', `${x}%`);
                card.style.setProperty('--mouse-y', `${y}%`);
            });
        });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PROJECT CLICK TO READER
    // ─────────────────────────────────────────────────────────────────────────

    function initProjectLinks() {
        document.addEventListener('click', (e) => {
            const projectCard = e.target.closest('[data-project-id]');
            if (!projectCard) return;

            const projectId = projectCard.dataset.projectId;
            if (!projectId) return;

            // Dispatch event for main app to handle
            window.dispatchEvent(new CustomEvent('holo:open-project', {
                detail: { projectId }
            }));
        });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // INITIALIZATION
    // ─────────────────────────────────────────────────────────────────────────

    function init() {
        initLazyLoading();
        initCarousels();
        initTetrisGrid();
        initCardInteractions();
        initProjectLinks();

        console.log('[HoloGallery] Initialized');
    }

    // Auto-init on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PUBLIC API
    // ─────────────────────────────────────────────────────────────────────────

    return {
        init,
        loadImage,
        initCarousels,
    };
})();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HoloGallery;
}
