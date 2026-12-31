const CACHE_NAME = "wine-log-v13";
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./favicon.png",
  "./fonts/fonts.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-192-maskable.png",
  "./icons/icon-512-maskable.png",
  "./icons/apple-touch-icon.png",
  "./icons/logo-192.png",
  "./assets/index-CKuUmiLi.js",
  "./assets/index-BnOCaoJY.css",
  "./assets/winelog-updates-2026-12-27.js",
  "./assets/winelog-updates-2026-12-27.css",
  "./assets/pairing-guide-2026-12-31.js",
  "./assets/pairing-guide-2026-12-31.css",
  "./audio/vineyard_piano.m4a",
  "./audio/cellar_jazz.m4a",
  "./audio/vineyard_nature.m4a",
  "./audio/acoustic_guitar.m4a",
  "./audio/warm_cello.m4a",
  "./audio/fireplace_rain.m4a",
  "./audio/french_cafe.m4a",
  "./audio/harp_chimes.m4a",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.headers.has("range")) {
    event.respondWith(fetch(request));
    return;
  }

  if (request.mode === "navigate" && /\/go\.html$/.test(url.pathname)) {
    // Auto-detect redirect page: never store it as the cached app shell.
    event.respondWith(fetch(request).catch(() => caches.match(request)));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html")),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetched;
    }),
  );
});
