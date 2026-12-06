const CACHE_NAME = "p2p-desk-shell-v3";
const PRECACHE_URLS = [
  "/offline.html",
  "/icon.svg",
  "/brand/p2p-desk-icon.jpg",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Solo interceptar peticiones GET del mismo origen
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // REGLA CRÍTICA: Jamás cachear APIs (/api/*), autenticación ni datos en vivo de Binance
  if (url.pathname.startsWith("/api/")) return;

  // Navegaciones de página: siempre ir fresco a red (middleware envía Cache-Control: no-store),
  // mostrando /offline.html únicamente si el teléfono pierde internet.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match("/offline.html");
        if (cachedOffline) return cachedOffline;
        return new Response("Sin conexión a internet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })
    );
    return;
  }

  // Íconos estáticos, logo de marca y página offline: stale-while-revalidate
  // (carga instantánea desde caché y actualiza en segundo plano para reflejar rebrandings).
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/offline.html"
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse.ok) {
              void cache.put(request, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(
            () =>
              cached ||
              new Response("Recurso no disponible sin conexión.", {
                status: 504,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              })
          );

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        return networkPromise;
      })
    );
  }
});
