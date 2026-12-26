// Keeps the app itself available offline. Market data is never cached here, so prices are never silently stale.
const FILES = self.__FILES__ || [];
const CACHE = "metatrack-" + (self.__VERSION__ || "dev");

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("metatrack-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    e.respondWith(fetch(request).catch(() => caches.match("/index.html", { ignoreVary: true })));
    return;
  }
  e.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request)));
});
