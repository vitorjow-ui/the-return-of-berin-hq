const cacheName = "netscape-berin-offline-v2";
const offlinePage = new URL("./offline.html", self.registration.scope).href;
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add(offlinePage)));
});
self.addEventListener("activate", event => {
  event.waitUntil(Promise.all([caches.delete("netscape-berin-offline-v1"), self.clients.claim()]));
});
self.addEventListener("fetch", event => {
  if (event.request.mode === "navigate" && event.request.url.startsWith(self.registration.scope)) {
    event.respondWith(fetch(event.request).catch(async () => (await caches.open(cacheName)).match(offlinePage)));
  }
});
