// A waiting release activates after the last tab using the old release closes.
const cacheName = "netscape-premium-1";
const base = self.registration.scope;
const absolute = path => new URL(path,base).href;
const shell = ["index.html","offline.html","app.webmanifest","assets/modern-normalize.css","berin.css","avaliacoes.css?v=cards-1","netscape.css?v=premium1","berin.js?v=premium1","avaliacoes.js?v=premium1","library.js?v=premium1","spotlight.js?v=premium1","install.js","assets/netscape-runa.svg","assets/icons.svg","assets/reino.webp","assets/cinzel700.woff","assets/dmsans400.woff","assets/dmsans700.woff",
  ...["berin","aninha","ranged"].map(name => "assets/serie-"+name+"-320.webp")];
self.addEventListener("install",event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell.map(path => new Request(absolute(path),{cache:path === "index.html" || path.endsWith(".css") || path.endsWith(".js") ? "no-cache" : "force-cache"})))));
});
self.addEventListener("activate",event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name !== cacheName && /^netscape-(premium-|berin-offline-)/.test(name));
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(base)) return;
  const url = new URL(request.url);
  const path = url.pathname.slice(new URL(base).pathname.length);
  if (request.mode === "navigate" && (!path || path === "index.html")) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(absolute("index.html"))).then(hit => hit || fetch(request)));
    return;
  }
  if (!shell.includes(path + url.search) && !/^assets\/(?:serie-|thumb-|hq-|berin-chave|runa-).*\.(webp|png)$/.test(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(request);
    if (saved) return saved;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request,response.clone());
      return response;
    } catch (error) {
      const poster = path.match(/^assets\/(serie-(?:aninha|ranged|berin))(?:-\d+)?\.webp$/);
      if (poster) return await cache.match(absolute("assets/"+poster[1]+"-320.webp")) || Response.error();
      if (/^assets\/(thumb-|hq-)/.test(path)) return await cache.match(absolute("assets/netscape-runa.svg")) || Response.error();
      return Response.error();
    }
  })());
});
