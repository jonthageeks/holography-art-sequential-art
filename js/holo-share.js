/* ═══════════════════════════════════════════════════════════════════════════
   HOLOGALLERY - Share Utilities
   Social sharing, Open Graph meta tags, and viral distribution tools.
   ═══════════════════════════════════════════════════════════════════════════ */

const HoloShare = (function () {
    'use strict';

    // ─────────────────────────────────────────────────────────────────────────
    // CONFIGURATION
    // ─────────────────────────────────────────────────────────────────────────

    const CONFIG = {
        siteName: 'HoloGallery',
        defaultImage: '/assets/og-default.jpg',
        twitterHandle: '@hologallery',
    };

    // ─────────────────────────────────────────────────────────────────────────
    // OPEN GRAPH META TAGS
    // ─────────────────────────────────────────────────────────────────────────

    function updateMetaTags(data) {
        const {
            title = document.title,
            description = '',
            image = CONFIG.defaultImage,
            url = window.location.href,
            type = 'website'
        } = data;

        // Update or create meta tags
        setMetaTag('og:title', title);
        setMetaTag('og:description', description);
        setMetaTag('og:image', makeAbsoluteUrl(image));
        setMetaTag('og:url', url);
        setMetaTag('og:type', type);
        setMetaTag('og:site_name', CONFIG.siteName);

        // Twitter Card
        setMetaTag('twitter:card', 'summary_large_image');
        setMetaTag('twitter:title', title);
        setMetaTag('twitter:description', description);
        setMetaTag('twitter:image', makeAbsoluteUrl(image));
        setMetaTag('twitter:site', CONFIG.twitterHandle);

        // Update document title
        document.title = title ? `${title} | ${CONFIG.siteName}` : CONFIG.siteName;
    }

    function setMetaTag(property, content) {
        // Check for og: or twitter: prefix
        const isOg = property.startsWith('og:');
        const isTwitter = property.startsWith('twitter:');

        let meta;
        if (isOg) {
            meta = document.querySelector(`meta[property="${property}"]`);
        } else {
            meta = document.querySelector(`meta[name="${property}"]`);
        }

        if (meta) {
            meta.content = content;
        } else {
            meta = document.createElement('meta');
            if (isOg) {
                meta.setAttribute('property', property);
            } else {
                meta.setAttribute('name', property);
            }
            meta.content = content;
            document.head.appendChild(meta);
        }
    }

    function makeAbsoluteUrl(url) {
        if (!url) return '';
        if (url.startsWith('http://') || url.startsWith('https://')) return url;
        return new URL(url, window.location.origin).href;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SHARE ACTIONS
    // ─────────────────────────────────────────────────────────────────────────

    function shareToTwitter(data) {
        const { text = '', url = window.location.href, hashtags = '' } = data;
        const params = new URLSearchParams({
            text,
            url,
            hashtags,
        });
        window.open(`https://twitter.com/intent/tweet?${params}`, '_blank', 'width=550,height=420');
    }

    function shareToFacebook(data) {
        const { url = window.location.href } = data;
        const params = new URLSearchParams({ u: url });
        window.open(`https://www.facebook.com/sharer/sharer.php?${params}`, '_blank', 'width=550,height=420');
    }

    function shareToLinkedIn(data) {
        const { url = window.location.href, title = '', summary = '' } = data;
        const params = new URLSearchParams({ url, title, summary });
        window.open(`https://www.linkedin.com/shareArticle?mini=true&${params}`, '_blank', 'width=550,height=420');
    }

    function shareToPinterest(data) {
        const { url = window.location.href, media = '', description = '' } = data;
        const params = new URLSearchParams({ url, media, description });
        window.open(`https://pinterest.com/pin/create/button/?${params}`, '_blank', 'width=550,height=520');
    }

    async function copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (err) {
            // Fallback for older browsers
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand('copy');
                document.body.removeChild(textarea);
                return true;
            } catch (e) {
                document.body.removeChild(textarea);
                return false;
            }
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // NATIVE SHARE API
    // ─────────────────────────────────────────────────────────────────────────

    async function nativeShare(data) {
        const { title = '', text = '', url = window.location.href } = data;

        if (navigator.share) {
            try {
                await navigator.share({ title, text, url });
                return true;
            } catch (err) {
                if (err.name !== 'AbortError') {
                    console.warn('[HoloShare] Native share failed:', err);
                }
                return false;
            }
        }
        return false;
    }

    function canNativeShare() {
        return !!navigator.share;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // BEAT URL GENERATION
    // ─────────────────────────────────────────────────────────────────────────

    function generateBeatUrl(projectId, beatId) {
        const url = new URL(window.location.origin);
        url.pathname = `/project.html`;
        url.searchParams.set('id', projectId);
        url.hash = `beat-${beatId}`;
        return url.toString();
    }

    function parseBeatUrl(url = window.location.href) {
        try {
            const parsed = new URL(url);
            const projectId = parsed.searchParams.get('id');
            const beatId = parsed.hash.replace('#beat-', '');
            return { projectId, beatId };
        } catch (e) {
            return { projectId: null, beatId: null };
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SHARE PANEL COMPONENT
    // ─────────────────────────────────────────────────────────────────────────

    function createSharePanel(data) {
        const {
            url = window.location.href,
            title = '',
            description = '',
            onCopy = () => { },
        } = data;

        const panel = document.createElement('div');
        panel.className = 'holo-share-panel';
        panel.innerHTML = `
      <div class="holo-share-panel__header">
        <h4>Share this moment</h4>
        <button class="holo-share-panel__close" aria-label="Close">×</button>
      </div>
      <div class="holo-share-panel__link">
        <input type="text" value="${url}" readonly>
        <button class="holo-btn" data-action="copy">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2"/>
            <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
          </svg>
        </button>
      </div>
      <div class="holo-share-panel__buttons">
        <button class="holo-btn" data-share="twitter">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
          </svg>
        </button>
        <button class="holo-btn" data-share="facebook">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
          </svg>
        </button>
        <button class="holo-btn" data-share="linkedin">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
          </svg>
        </button>
        ${canNativeShare() ? `
        <button class="holo-btn" data-share="native">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/>
            <polyline points="16,6 12,2 8,6"/>
            <line x1="12" y1="2" x2="12" y2="15"/>
          </svg>
        </button>
        ` : ''}
      </div>
    `;

        // Add styles
        addSharePanelStyles();

        // Bind events
        panel.querySelector('.holo-share-panel__close').addEventListener('click', () => {
            panel.remove();
        });

        panel.querySelector('[data-action="copy"]').addEventListener('click', async () => {
            const success = await copyToClipboard(url);
            if (success) {
                const btn = panel.querySelector('[data-action="copy"]');
                btn.innerHTML = '✓';
                setTimeout(() => {
                    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2"/>
            <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
          </svg>`;
                }, 2000);
                onCopy();
            }
        });

        panel.querySelector('[data-share="twitter"]')?.addEventListener('click', () => {
            shareToTwitter({ text: title || description, url });
        });

        panel.querySelector('[data-share="facebook"]')?.addEventListener('click', () => {
            shareToFacebook({ url });
        });

        panel.querySelector('[data-share="linkedin"]')?.addEventListener('click', () => {
            shareToLinkedIn({ url, title, summary: description });
        });

        panel.querySelector('[data-share="native"]')?.addEventListener('click', async () => {
            await nativeShare({ title, text: description, url });
        });

        return panel;
    }

    function addSharePanelStyles() {
        if (document.getElementById('holo-share-styles')) return;

        const style = document.createElement('style');
        style.id = 'holo-share-styles';
        style.textContent = `
      .holo-share-panel {
        background: var(--holo-surface);
        border: 1px solid var(--holo-border);
        border-radius: var(--holo-radius-lg);
        padding: 1.5rem;
        width: 320px;
        max-width: 90vw;
      }
      
      .holo-share-panel__header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
      }
      
      .holo-share-panel__header h4 {
        margin: 0;
        font-size: 1rem;
      }
      
      .holo-share-panel__close {
        background: transparent;
        border: none;
        color: var(--holo-text-muted);
        font-size: 1.5rem;
        cursor: pointer;
        line-height: 1;
        padding: 0;
      }
      
      .holo-share-panel__link {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 1rem;
      }
      
      .holo-share-panel__link input {
        flex: 1;
        padding: 0.5rem 0.75rem;
        background: var(--holo-bg);
        border: 1px solid var(--holo-border);
        border-radius: var(--holo-radius-sm);
        color: var(--holo-text-muted);
        font-size: 0.875rem;
        font-family: var(--holo-font-mono);
      }
      
      .holo-share-panel__buttons {
        display: flex;
        gap: 0.5rem;
        justify-content: center;
      }
      
      .holo-share-panel__buttons .holo-btn {
        flex: 1;
        padding: 0.75rem;
      }
    `;
        document.head.appendChild(style);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PUBLIC API
    // ─────────────────────────────────────────────────────────────────────────

    return {
        updateMetaTags,
        shareToTwitter,
        shareToFacebook,
        shareToLinkedIn,
        shareToPinterest,
        copyToClipboard,
        nativeShare,
        canNativeShare,
        generateBeatUrl,
        parseBeatUrl,
        createSharePanel,
    };
})();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HoloShare;
}
