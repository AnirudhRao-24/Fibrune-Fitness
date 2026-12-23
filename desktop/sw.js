const version = "fibrune-BUILD_ID";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll([
          "/",
          "/icon-192.png",
          "/icon-512.png",
          "/app.webmanifest",
        ]),
      ),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data?.type === "FIBRUNE_APPLY_UPDATE" && event.source?.url?.startsWith(self.registration.scope))
    event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("fibrune-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    new URL(e.request.url).origin !== self.location.origin ||
    e.request.method !== "GET"
  )
    return;
  e.respondWith(
    caches
      .open(version)
      .then(
        async (cache) =>
          (await cache.match(e.request, { ignoreSearch: true })) ||
          fetch(e.request),
      ),
  );
});
