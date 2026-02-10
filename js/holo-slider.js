/* ═══════════════════════════════════════════════════════════════════════════
   HOLOGALLERY - Cinematic GSAP 3D Slider
   Z-axis depth transitions with perspective pop-out effect.
   Slides emerge from deep in 3D space toward the viewer.
   ═══════════════════════════════════════════════════════════════════════════ */

const HoloSlider = (function () {
    'use strict';

    const CONFIG = {
        autoplayDelay: 7000,
        transitionDuration: 1.6,
        perspective: 1200,
        depthDistance: -800,    // How far back slides start in Z
        popDistance: 120,       // How far toward viewer the current slide pops
        rotateAmount: 8,       // Subtle tilt in degrees
        ease: 'power4.inOut',
        contentStagger: 0.12
    };

    let state = {
        currentIndex: 0,
        slides: [],
        dots: [],
        isAnimating: false,
        autoplayTimer: null,
        progressTween: null,
        container: null,
        sliderEl: null
    };

    function init(containerSelector = '.featured-slider') {
        state.container = document.querySelector(containerSelector);
        if (!state.container) return;

        state.sliderEl = state.container.querySelector('.slider-container');
        state.slides = Array.from(state.container.querySelectorAll('.slide'));
        state.dots = Array.from(state.container.querySelectorAll('.slider-dot'));

        if (state.slides.length === 0) return;

        // Enable 3D perspective on the container
        gsap.set(state.sliderEl, {
            perspective: CONFIG.perspective,
            transformStyle: 'preserve-3d'
        });

        // Set all slides deep in Z-space, invisible
        state.slides.forEach((slide, i) => {
            gsap.set(slide, {
                opacity: 0,
                z: CONFIG.depthDistance,
                rotationX: CONFIG.rotateAmount,
                rotationY: -CONFIG.rotateAmount * 0.5,
                scale: 0.6,
                transformOrigin: '50% 50%',
                zIndex: 0,
                filter: 'blur(8px) brightness(0.3)'
            });

            // Add 3D transform style to each slide
            slide.style.transformStyle = 'preserve-3d';
            slide.style.backfaceVisibility = 'hidden';
        });

        // Bring first slide forward with pop-out
        const firstSlide = state.slides[0];
        gsap.set(firstSlide, {
            opacity: 1,
            z: CONFIG.popDistance,
            rotationX: 0,
            rotationY: 0,
            scale: 1,
            zIndex: 10,
            filter: 'blur(0px) brightness(1)'
        });

        // Bind navigation
        const prevBtn = state.container.querySelector('.slider-nav--prev');
        const nextBtn = state.container.querySelector('.slider-nav--next');
        prevBtn?.addEventListener('click', () => navigate(-1));
        nextBtn?.addEventListener('click', () => navigate(1));

        // Bind dots
        state.dots.forEach((dot, i) => {
            dot.addEventListener('click', () => goToSlide(i));
        });

        // Keyboard
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') navigate(-1);
            if (e.key === 'ArrowRight') navigate(1);
        });

        // Touch swipe
        let touchStartX = 0;
        state.container.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
        }, { passive: true });
        state.container.addEventListener('touchend', (e) => {
            const diff = touchStartX - e.changedTouches[0].clientX;
            if (Math.abs(diff) > 50) navigate(diff > 0 ? 1 : -1);
        }, { passive: true });

        // Autoplay
        startAutoplay();
        state.container.addEventListener('mouseenter', stopAutoplay);
        state.container.addEventListener('mouseleave', startAutoplay);

        // Animate first slide content
        animateSlideContent(firstSlide);
        animateCinematicEntrance(firstSlide);

        console.log('[HoloSlider] Cinematic 3D mode — ' + state.slides.length + ' slides');
    }

    /* ── Cinematic entrance on first load ── */
    function animateCinematicEntrance(slide) {
        // Letterbox bars that retract
        const topBar = state.container.querySelector('.cinema-bar--top');
        const bottomBar = state.container.querySelector('.cinema-bar--bottom');

        if (topBar && bottomBar) {
            gsap.fromTo([topBar, bottomBar],
                { scaleY: 1 },
                { scaleY: 0, duration: 1.4, delay: 0.3, ease: 'power3.inOut' }
            );
        }

        // Subtle vignette pulse
        const vignette = state.container.querySelector('.slide-vignette');
        if (vignette) {
            gsap.fromTo(vignette,
                { opacity: 0.8 },
                { opacity: 0.4, duration: 2, ease: 'power2.out' }
            );
        }
    }

    /* ── Navigation ── */
    function navigate(direction) {
        if (state.isAnimating) return;
        const newIndex = (state.currentIndex + direction + state.slides.length) % state.slides.length;
        goToSlide(newIndex);
    }

    /* ── Core 3D Z-Axis Transition ── */
    function goToSlide(index) {
        if (state.isAnimating || index === state.currentIndex) return;
        state.isAnimating = true;

        const currentSlide = state.slides[state.currentIndex];
        const nextSlide = state.slides[index];
        const direction = index > state.currentIndex ? 1 : -1;

        // Update dots
        state.dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });

        // Master timeline
        const tl = gsap.timeline({
            onComplete: () => {
                state.isAnimating = false;
                state.currentIndex = index;
                resetAutoplay();
            }
        });

        // ── Phase 1: Current slide flies FORWARD past the viewer ──
        tl.to(currentSlide, {
            z: 600,                              // Fly toward viewer and past
            rotationX: -CONFIG.rotateAmount * 0.5,
            rotationY: direction * CONFIG.rotateAmount,
            scale: 1.3,
            opacity: 0,
            filter: 'blur(12px) brightness(2)',   // Bright flash as it passes
            duration: CONFIG.transitionDuration * 0.45,
            ease: 'power3.in',
            onComplete: () => {
                gsap.set(currentSlide, {
                    z: CONFIG.depthDistance,
                    zIndex: 0,
                    filter: 'blur(8px) brightness(0.3)',
                    scale: 0.6
                });
            }
        });

        // ── Phase 2: Next slide emerges from deep Z-space ──
        // Pre-position deep in space
        tl.set(nextSlide, {
            z: CONFIG.depthDistance,
            rotationX: CONFIG.rotateAmount,
            rotationY: -direction * CONFIG.rotateAmount * 0.7,
            scale: 0.4,
            opacity: 0,
            zIndex: 10,
            filter: 'blur(15px) brightness(0.2)'
        }, CONFIG.transitionDuration * 0.2);

        // Emerge forward toward the viewer
        tl.to(nextSlide, {
            z: 0,
            rotationX: CONFIG.rotateAmount * 0.3,
            rotationY: 0,
            scale: 0.95,
            opacity: 0.7,
            filter: 'blur(3px) brightness(0.8)',
            duration: CONFIG.transitionDuration * 0.35,
            ease: 'power2.out'
        }, CONFIG.transitionDuration * 0.25);

        // ── Phase 3: Final pop-out toward viewer ──
        tl.to(nextSlide, {
            z: CONFIG.popDistance,
            rotationX: 0,
            rotationY: 0,
            scale: 1,
            opacity: 1,
            filter: 'blur(0px) brightness(1)',
            duration: CONFIG.transitionDuration * 0.35,
            ease: 'back.out(1.2)'
        });

        // Image parallax zoom for cinematic feel
        const nextImg = nextSlide.querySelector('.slide-image');
        if (nextImg) {
            tl.fromTo(nextImg,
                { scale: 1.3 },
                { scale: 1.05, duration: CONFIG.transitionDuration * 0.7, ease: 'power2.out' },
                CONFIG.transitionDuration * 0.25
            );
        }

        // Glow burst on arrival
        const glow = nextSlide.querySelector('.slide-glow');
        if (glow) {
            tl.fromTo(glow,
                { opacity: 0, scale: 0.5 },
                { opacity: 0.8, scale: 1.2, duration: 0.6, ease: 'power2.out' },
                '-=0.4'
            );
            tl.to(glow,
                { opacity: 0.5, scale: 1, duration: 1, ease: 'power2.inOut' }
            );
        }

        // Depth-of-field flash
        const dofFlash = nextSlide.querySelector('.slide-dof-flash');
        if (dofFlash) {
            tl.fromTo(dofFlash,
                { opacity: 0.6, scale: 1.5 },
                { opacity: 0, scale: 1, duration: 0.8, ease: 'power3.out' },
                CONFIG.transitionDuration * 0.5
            );
        }

        // Slide content with staggered Z-depth
        tl.add(() => animateSlideContent(nextSlide), '-=0.6');
    }

    /* ── Content animation with Z-depth stagger ── */
    function animateSlideContent(slide) {
        const content = slide.querySelector('.slide-content');
        if (!content) return;

        const elements = content.querySelectorAll(
            '.slide-category, .slide-title, .slide-desc, .slide-meta, .slide-cta'
        );

        // Each content element pops forward from its own Z depth
        gsap.fromTo(elements,
            {
                y: 60,
                z: -100,
                opacity: 0,
                rotationX: 15,
                filter: 'blur(4px)'
            },
            {
                y: 0,
                z: 0,
                opacity: 1,
                rotationX: 0,
                filter: 'blur(0px)',
                duration: 0.7,
                stagger: CONFIG.contentStagger,
                ease: 'power3.out'
            }
        );

        // Title gets extra dramatic entrance
        const title = content.querySelector('.slide-title');
        if (title) {
            gsap.fromTo(title,
                { letterSpacing: '0.2em' },
                { letterSpacing: 'normal', duration: 1, ease: 'power3.out', delay: 0.2 }
            );
        }
    }

    /* ── Autoplay with cinematic progress ── */
    function startAutoplay() {
        stopAutoplay();

        const progressBar = document.querySelector('.slider-progress__bar');
        if (progressBar) {
            state.progressTween = gsap.fromTo(progressBar,
                { scaleX: 0 },
                {
                    scaleX: 1,
                    duration: CONFIG.autoplayDelay / 1000,
                    ease: 'none',
                    onComplete: () => navigate(1)
                }
            );
        } else {
            state.autoplayTimer = setTimeout(() => navigate(1), CONFIG.autoplayDelay);
        }
    }

    function stopAutoplay() {
        if (state.autoplayTimer) {
            clearTimeout(state.autoplayTimer);
            state.autoplayTimer = null;
        }
        if (state.progressTween) {
            state.progressTween.kill();
            state.progressTween = null;
        }
    }

    function resetAutoplay() {
        stopAutoplay();
        startAutoplay();
    }

    // Auto-init
    if (typeof gsap !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => init());
        } else {
            init();
        }
    } else {
        console.warn('[HoloSlider] GSAP not found');
    }

    return { init, navigate, goToSlide };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = HoloSlider;
}
