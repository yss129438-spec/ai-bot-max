/**
 * widget-loader.js – Embeddable AI-CX Widget Loader
 * Drop this <script> tag on any website to load the AI support widget
 *
 * Usage:
 * <script src="https://your-api.com/widget-loader.js" data-api-url="https://your-api.com" />
 */

(function () {
  'use strict';

  // ─── Configuration from data attributes ───────────────────────────────────
  const scriptTag = document.currentScript || document.querySelector('script[data-api-url]');
  const apiUrl = (scriptTag?.dataset?.apiUrl || 'http://localhost:3001').replace(/\/$/, '');
  const bundleUrl = scriptTag?.dataset?.bundleUrl || `${apiUrl}/widget.bundle.js`;
  const companyName = scriptTag?.dataset?.companyName || 'Support';
  const primaryColor = scriptTag?.dataset?.primaryColor || '#6C63FF';
  const theme = scriptTag?.dataset?.theme || 'dark';
  const welcomeMessage =
    scriptTag?.dataset?.welcomeMessage ||
    "Hi! I'm here to help. What can I do for you today?";
  const position = scriptTag?.dataset?.position || 'bottom-right';

  const config = {
    apiUrl,
    companyName,
    primaryColor,
    theme,
    welcomeMessage,
    position,
  };

  // ─── Create Shadow DOM host ────────────────────────────────────────────────
  function initializeWidget() {
    // Create the host element
    const host = document.createElement('div');
    host.id = 'aicx-widget-host';
    host.setAttribute('data-version', '1.0.0');
    document.body.appendChild(host);

    // Attach Shadow DOM
    const shadowRoot = host.attachShadow({ mode: 'open' });

    // Inject Google Fonts
    const fontsLink = document.createElement('link');
    fontsLink.rel = 'stylesheet';
    fontsLink.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
    shadowRoot.appendChild(fontsLink);

    // Inject Tailwind CSS from CDN
    const tailwindLink = document.createElement('link');
    tailwindLink.rel = 'stylesheet';
    tailwindLink.href = 'https://cdn.tailwindcss.com';
    shadowRoot.appendChild(tailwindLink);

    // Inject base styles
    const baseStyles = document.createElement('style');
    baseStyles.textContent = `
      :host {
        all: initial;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      }
      #aicx-root {
        all: revert;
        pointer-events: auto;
      }
      * {
        box-sizing: border-box;
      }
    `;
    shadowRoot.appendChild(baseStyles);

    // Create mount point
    const root = document.createElement('div');
    root.id = 'aicx-root';
    shadowRoot.appendChild(root);

    // Expose config globally for widget to access
    window.__AICX_CONFIG__ = config;
    window.__AICX_MOUNT_POINT__ = root;
    window.__AICX_SHADOW_ROOT__ = shadowRoot;

    // Load the widget bundle
    loadWidgetBundle(bundleUrl, root, shadowRoot);
  }

  // ─── Load and initialize the widget bundle ────────────────────────────────
  function loadWidgetBundle(url, mountPoint, shadowRoot) {
    const script = document.createElement('script');
    script.src = url;
    script.type = 'module';
    script.onerror = () => {
      console.error(`[AI-CX Widget] Failed to load bundle from ${url}`);
      mountPoint.innerHTML = '<p style="color: #f87171; padding: 12px; font-size: 12px;">Widget failed to load</p>';
    };
    script.onload = () => {
      console.log('[AI-CX Widget] Bundle loaded successfully');
      // Dispatch ready event
      window.dispatchEvent(
        new CustomEvent('aicx:ready', {
          detail: { config },
        })
      );
    };
    shadowRoot.appendChild(script);
  }

  // ─── Public API ────────────────────────────────────────────────────────────
  window.AICXWidget = {
    open() {
      const host = document.getElementById('aicx-widget-host');
      if (host) host.style.display = 'block';
    },
    close() {
      const host = document.getElementById('aicx-widget-host');
      if (host) host.style.display = 'none';
    },
    toggle() {
      const host = document.getElementById('aicx-widget-host');
      if (host) host.style.display = host.style.display === 'none' ? 'block' : 'none';
    },
    sendMessage(message) {
      window.dispatchEvent(
        new CustomEvent('aicx:sendMessage', {
          detail: { message },
        })
      );
    },
    destroy() {
      const host = document.getElementById('aicx-widget-host');
      if (host) host.remove();
      delete window.__AICX_CONFIG__;
      delete window.__AICX_MOUNT_POINT__;
    },
  };

  // ─── Initialize when DOM is ready ──────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeWidget);
  } else {
    initializeWidget();
  }
})();
