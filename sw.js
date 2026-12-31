const cacheName = "netscape-premium-60-last-thief-trailer-jan2027";
const base = self.registration.scope;
const absolute = path => new URL(path,base).href;
const episodeId = /^video-(?:episodio-[1-9][0-9]*|berin-origens-episodio-(?:0[1-9]|[1-9][0-9]{1,2}))$/;
const shell = ["index.html","offline.html","app.webmanifest","assets/modern-normalize.css","berin.css","avaliacoes.css?v=cards-1","netscape.css?v=player-proximo-1","main-slider.js?v=2","push.js?v=renovar-avisos","berin.js?v=last-thief-trailer-jan2027-60","avaliacoes.js?v=series-2","library.js?v=last-thief-parte-1","spotlight.js?v=series-2","install.js?v=home-mobile-2","assets/netscape-runa.svg","assets/icons.svg","assets/berin-chave.webp","assets/berin-chave-mobile.webp","assets/serie-berin-origens-640.webp","assets/cinzel700.woff","assets/dmsans400.woff","assets/dmsans700.woff",
  "assets/serie-last-scape-jan2027-oficial-320.webp","assets/last-scape-chave-jan2027-oficial.webp","assets/thumb-last-thief-trailer-jan2027-oficial.webp",...["berin","berin-origens","last-scape","aninha","ranged"].map(name => "assets/serie-"+name+"-320.webp")];
self.addEventListener("install",event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(shell.map(path => new Request(absolute(path),{cache:/\.(html|css|js)(\?|$)/.test(path) ? "no-cache" : "force-cache"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name !== cacheName && /^netscape-(premium-|berin-offline-)/.test(name));
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
    if (cacheName === "netscape-premium-60-last-thief-trailer-jan2027" && old.length) {
      // Refresh the catalog after an app update without interrupting a player or reader.
      const home = new URL(base);
      for (const client of await self.clients.matchAll({type:"window"})) {
        const url = new URL(client.url);
        if (url.origin === home.origin && [home.pathname,home.pathname+"index.html"].includes(url.pathname) &&
          (!url.hash || ["#minisserie","#serie-last-scape","#trailer-the-last-thief","#video-episodio-1000","#video-episodio-20270101","#video-episodio-1001","#video-episodio-1002","#video-episodio-1101"].includes(url.hash))) client.navigate(client.url).catch(() => {});
      }
    }
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(base)) return;
  const url = new URL(request.url);
  const path = url.pathname.slice(new URL(base).pathname.length);
  if (request.mode === "navigate" && (!path || path === "index.html") && url.searchParams.has("estreia")) {
    event.respondWith(fetch(request,{cache:"reload"}).catch(() => caches.match(absolute("index.html"),{cacheName})));
    return;
  }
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
      const poster = path.match(/^assets\/(serie-(?:aninha|ranged|berin|berin-origens|last-scape))(?:-\d+)?\.webp$/);
      if (poster) return await cache.match(absolute("assets/"+poster[1]+"-320.webp")) || Response.error();
      if (/^assets\/(thumb-|hq-)/.test(path)) return await cache.match(absolute("assets/netscape-runa.svg")) || Response.error();
      return Response.error();
    }
  })());
});


self.addEventListener("push", event => {
  if (!event.data) return;
  let episode;
  try { episode = event.data.json(); } catch { return; }
  if (!episodeId.test(episode?.id) || typeof episode.title !== "string") return;
  const trailer = ["video-episodio-1000","video-episodio-20270101"].includes(episode.id);
  event.waitUntil(self.registration.showNotification(trailer ? "Trailer novo no NetScape" : "Novo episódio no NetScape", {
    body: episode.title + " já está disponível. Toque para assistir.",
    icon: absolute("assets/runa-192.png"),
    tag: episode.id,
    data: episode.id,
    actions: [{ action:"watch", title:trailer ? "Ver trailer" : "Assistir agora" }],
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const id = event.notification.data;
  if (!episodeId.test(id)) return;
  const url = absolute("?estreia="+id+"#"+id);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const existing = windows.find(client => client.url === url);
    if (existing) await existing.focus();
    else await self.clients.openWindow(url);
  })());
});
