/*!
 * Cross-Origin Isolation Service Worker for static hosts (e.g. GitHub Pages)
 * that do not support custom COOP/COEP HTTP headers natively.
 *
 * Enables SharedArrayBuffer (`Worker + SAB` mode: instant Pause, Single-Step,
 * and live mid-run Arena Builder) automatically while doing nothing on hosts
 * that already send COOP/COEP headers (such as Vite dev server or Cloudflare Pages).
 * SPDX-License-Identifier: MIT
 */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => {
    self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
  });

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
      return;
    }

    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response.status === 0) {
            return response;
          }
          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Resource-Policy', 'same-origin');

          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch((err) => {
          console.error('[coi-serviceworker] fetch failed:', err);
          throw err;
        })
    );
  });
} else {
  (() => {
    // Already cross-origin isolated (localhost Vite dev or Cloudflare Pages) -> nothing to do!
    if (window.crossOriginIsolated) return;
    if (!('serviceWorker' in navigator)) return;

    const reloadedKey = 'maqueen_coi_reloaded_v1';
    const currentScript = document.currentScript;
    const swUrl = currentScript && currentScript.src ? currentScript.src : './coi-serviceworker.js';

    navigator.serviceWorker
      .register(swUrl)
      .then((reg) => {
        const triggerReloadOnce = () => {
          if (window.crossOriginIsolated) return;
          if (sessionStorage.getItem(reloadedKey)) return;
          sessionStorage.setItem(reloadedKey, '1');
          window.location.reload();
        };

        if (reg.active && !navigator.serviceWorker.controller) {
          triggerReloadOnce();
        } else {
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'activated') {
                triggerReloadOnce();
              }
            });
          });
        }
      })
      .catch((err) => {
        console.warn('[coi-serviceworker] registration skipped:', err);
      });
  })();
}
