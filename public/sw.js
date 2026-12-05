/* Learners Connect service worker.
 * Caches only the public application shell and static assets. API responses,
 * user records, quiz content, results and submissions are never cached.
 */
const VERSION = "lc-shell-v40";
const SHELL = [
  "/",
  "/index.html",
  "/styles.css?v=40",
  "/app.js?v=40",
  "/pwa.js?v=40",
  "/mobile-bridge.js?v=40",
  "/manifest.webmanifest",
  "/logo-mark.svg?v=40",
  "/favicon.svg?v=40",
  "/login-hero.jpg?v=40",
  "/dashboard-hero.jpg?v=40",
  "/offline.html"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== VERSION).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(VERSION).then(cache => cache.put("/index.html", copy)).catch(() => {});
          return response;
        })
        .catch(async () => (await caches.match("/index.html")) || caches.match("/offline.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok && (url.pathname.endsWith(".css") || url.pathname.endsWith(".js") || url.pathname.endsWith(".png") || url.pathname.endsWith(".jpg") || url.pathname.endsWith(".svg") || url.pathname.endsWith(".webmanifest"))) {
          const copy = response.clone();
          caches.open(VERSION).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      }).catch(() => caches.match("/offline.html"));
    })
  );
});
