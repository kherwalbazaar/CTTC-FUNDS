const CACHE_NAME = "cttc-funds-shell-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const response = await fetch("/", { cache: "reload" });
      if (!response.ok) {
        throw new Error(`Unable to cache the application shell (${response.status}).`);
      }

      await cache.put("/", response.clone());
      const html = await response.text();
      const assets = Array.from(
        html.matchAll(/(?:src|href)="([^"]*\/_next\/static\/[^"]+)"/g),
        (match) => new URL(match[1], self.location.origin).href
      );
      await Promise.all(
        assets.map((asset) => cache.add(asset).catch(() => undefined))
      );
      await cache.addAll([
        "/manifest.webmanifest",
        "/icons/cttc-funds-192.png",
        "/icons/cttc-funds-512.png",
      ]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (cacheName) =>
              cacheName.startsWith("cttc-funds-shell-") &&
              cacheName !== CACHE_NAME
          )
          .map((cacheName) => caches.delete(cacheName))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    if (url.pathname.startsWith("/admin")) {
      return;
    }
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("/", response.clone());
          }
          return response;
        } catch {
          const cached = await caches.match(request);
          if (cached) return cached;
          const shell = await caches.match("/");
          if (shell) return shell;
          throw new Error("The CTTC FUNDS application shell is not cached.");
        }
      })()
    );
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      })()
    );
  }
});
