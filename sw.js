const cacheName = "netscape-berin-offline-v1";
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add("./offline.html")));
});
self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", event => {
  if (event.request.mode === "navigate" && event.request.url.startsWith(self.registration.scope)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(new URL("./offline.html", self.registration.scope))));
  }
});
