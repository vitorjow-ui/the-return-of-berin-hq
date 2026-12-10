"use strict";

(() => {
  const watchKey = "netscape-watch-v1";
  const listKey = "netscape-list-v1";
  const completedKey = "netscape-finished-v1";
  let watched = readWatchHistory();
  let completed = readObject(completedKey);
  let saved = readObject(listKey);
  const dismissedKey = "netscape-hidden-next-v1";
  let dismissed = readObject(dismissedKey);
  const lastCompletion = seriesId => Math.max(0, ...episodes.filter(v => v.series === seriesId).map(v => completed[v.id]).filter(Number.isFinite));
  const series = new Map(catalog.series.map(item => [item.id, {
    ...item, image:item.cover + "-320.webp", label:item.available ? "Série disponível" : "Série · Em breve",
  }]));
  const entries = new Map(series);

  function readWatchHistory() {
    const history = readObject(watchKey);
    for (const [id, position] of Object.entries(history)) {
      const revision = movies[id]?.prependedIntro;
      if (!revision || !Number.isFinite(position?.time) || !Number.isFinite(position.duration)) continue;
      if (Math.abs(position.duration - revision.previousDuration) > 0.35 || position.time < 2 || position.time >= position.duration) continue;
      // A position saved against the earlier cut still points to the same scene.
      history[id] = {...position, time:position.time + revision.seconds, duration:position.duration + revision.seconds};
    }
    return history;
  }
  for (const video of catalog.videos) entries.set(video.id, {...video, image:"assets/" + (video.poster.startsWith("thumb-") ? "" : "thumb-") + video.poster + ".webp"});
  for (const show of catalog.series.filter(s => s.comic)) {
    entries.set("hq-" + show.id, {title:show.title, series:show.id, isComic:true, href:show.comic.path, label:"HQ · " + show.comic.episodes + " capítulos", image:show.cover + "-320.webp"});
    for (const chapter of show.comic.chapters) entries.set(chapter.id, {
      title:chapter.title || "Capítulo " + String(chapter.number).padStart(2,"0"),
      label:"HQ · Capítulo " + String(chapter.number).padStart(2,"0"), series:show.id,
      isComic:true, href:chapter.href, image:chapter.image || show.cover + "-320.webp"
    });
  }
  document.querySelectorAll(".comic-card[data-comic-key]").forEach(card => card.append(saveButton(card.dataset.comicKey)));
  document.querySelectorAll(".video-card").forEach(card => card.append(saveButton(card.querySelector("a").hash.slice(1))));

  function saveButton(key) {
    const button = document.createElement("button");
    button.className = "save-item";
    button.dataset.save = key;
    return button;
  }
  function updateButtons() {
    for (const button of document.querySelectorAll("[data-save]")) {
      const key = button.dataset.save;
      const selected = !!saved[key];
      button.setAttribute("aria-pressed", String(selected));
      const command = selected ? "Remover da minha lista" : "Salvar na minha lista";
      button.setAttribute("aria-label",command + " · " + entries.get(key).title);
      button.title = command;
      button.textContent = button.classList.contains("save-item") ? (selected ? "✓" : "+") : (selected ? "✓ Na minha lista" : "+ Salvar na minha lista");
    }
  }
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-save]");
    if (!button) return;
    const key = button.dataset.save;
    if (saved[key]) delete saved[key]; else saved[key] = Date.now();
    setLocal(listKey, saved);
    if (location.hash === "#lista") {
      showSection();
      ($("lista").querySelector("a") || $("lista").querySelector("h2")).focus();
    } else updateButtons();
  });
  const valid = key => Number.isFinite(watched[key]?.time) && watched[key].time >= 2 && watched[key].duration > watched[key].time;
  function remaining(key) { return Math.max(1, Math.ceil((watched[key].duration - watched[key].time) / 60)) + " min restantes"; }
  function currentEpisode(seriesId) {
    const seriesEpisodes = episodes.filter(video => video.series === seriesId);
    if (!seriesEpisodes.length) return null;
    if (seriesEpisodes[0].kind === "filme") {
      const video = seriesEpisodes[0];
      return valid(video.id) ? {video, action:"Continuar filme", remaining:remaining(video.id)} : {video, action:completed[video.id] ? "Rever filme" : "Assistir ao filme"};
    }
    const paused = seriesEpisodes.filter(v => valid(v.id)).sort((a,b) => watched[b.id].updated - watched[a.id].updated)[0];
    if (paused) return {video:paused, action:"Continuar episódio " + paused.number, remaining:remaining(paused.id)};
    const latest = seriesEpisodes.filter(video => completed[video.id]).sort((a,b) => completed[b.id]-completed[a.id])[0];
    const next = seriesEpisodes.find(video => latest && video.number > latest.number && !completed[video.id]) || seriesEpisodes.find(video => !completed[video.id]);
    if (!next) return {video:seriesEpisodes[0], action:seriesEpisodes.length === 1 ? "Rever episódio 1" : "Rever desde o início"};
    return {video:next, action:next.number === 1 ? "Começar pelo episódio 1" : "Assistir ao episódio " + next.number};
  }
  function personalGrid(grid, keys, resume = false) {
    grid.replaceChildren();
    for (const key of keys) {
      const item = entries.get(key);
      const card = document.createElement("article");
      card.className = "personal-card";
      const link = document.createElement("a");
      link.href = item.href || "#" + key;
      const image = new Image();
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.src = item.image;
      const title = document.createElement("h3");
      title.textContent = item.title;
      const label = document.createElement("small");
      label.textContent = [item.series && series.get(item.series)?.title, item.label, valid(key) ? remaining(key) : (completed[key] ? "Concluído" : "")].filter(Boolean).join(" · ");
      link.append(image,label,title);
      if (valid(key)) {
        const bar = document.createElement("progress");
        bar.max = watched[key].duration;
        bar.value = watched[key].time;
        bar.setAttribute("aria-label","Progresso de " + item.title);
        link.append(bar);
      }
      card.append(link);
      if (resume) {
        const remove = document.createElement("button");
        remove.className = "remove-resume";
        remove.textContent = "×";
        remove.setAttribute("aria-label", "Remover de continuar assistindo: " + item.title);
        remove.title = "Remover de continuar assistindo";
        remove.onclick = () => {
          delete watched[key];
          dismissed[key] = lastCompletion(item.series);
          setLocal(watchKey,watched); setLocal(dismissedKey,dismissed);
          showSection(); $("series-title").focus();
        };
        card.append(remove);
      } else card.append(saveButton(key));
      grid.append(card);
    }
  }
  const normalize = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\b0+(\d+)/g,"$1");
  function updateSearch() {
    const query = normalize($("query").value.trim());
    const literal = query.replace(/[.*+?^\${}()|[\]\\]/g,"\\$&");
    const start = /^\d/.test(query) ? "(?:^|[^0-9])" : "";
    const end = /\d$/.test(query) ? "(?![0-9])" : "";
    const pattern = new RegExp(start + literal + end);
    const groups = {shows:[], videos:[], comics:[]};
    for (const [key,item] of entries) {
      const comic = item.isComic === true;
      if (comic && !$("include-hqs").checked) continue;
      const text = [item.label, item.title, item.series && series.get(item.series)?.title, item.synopsis].filter(Boolean).join(" ");
      if (!pattern.test(normalize(text))) continue;
      groups[series.has(key) ? "shows" : comic ? "comics" : "videos"].push(key);
    }
    const cards = groups.shows.map(key => $("series-grid").querySelector('a[href="#'+key+'"]').cloneNode(true));
    $("found-series").replaceChildren(...cards);
    personalGrid($("busca").querySelector(".personal-grid"),groups.videos);
    personalGrid($("found-comics"),groups.comics);
    $("series-results").hidden = !cards.length;
    $("video-results").hidden = !groups.videos.length;
    $("comic-results").hidden = !groups.comics.length;
    const total = cards.length + groups.videos.length + groups.comics.length;
    $("matches").textContent = total ? total + (total === 1 ? " título" : " títulos") : "Nenhum título encontrado.";
    $("clear-search").hidden = !!total;
    updateButtons();
  }
  const views = ["minisserie","episodios","hqs","lista","busca",...series.keys()];
  function lastChapter(show) {
    try {
      const value = localStorage.getItem(show.comic.progressKey);
      const number = Number(value) + show.comic.progressOffset;
      return value !== null && Number.isInteger(number) && number >= 1 && number <= show.comic.chapters.length ? number : null;
    } catch { return null; }
  }
  function showComics(route) {
    const [,seriesId,requestedPage] = route.split("/");
    const selected = series.get(seriesId)?.comic ? seriesId : null;
    $("comic-catalog").hidden = !!selected;
    document.querySelectorAll(".comic-collection").forEach(collection => {
      const show = series.get(collection.dataset.comicSeries);
      const last = lastChapter(show);
      const chapter = show.comic.chapters.find(c => c.number === last) || show.comic.chapters[0];
      const primary = collection.querySelector(".comic-resume");
      primary.href = chapter.href;
      primary.querySelector("span").textContent = last ? "Continuar capítulo " + last : "Começar pelo capítulo 1";
      const progress = document.querySelector(`[data-comic-progress="${show.id}"]`);
      progress.hidden = !last;
      progress.textContent = last ? "Último aberto · Capítulo " + last : "";
      collection.hidden = show.id !== selected;
      if (collection.hidden) return;
      document.title = show.title + " · Quadrinhos | NetScape";
      const total = show.comic.chapters.length;
      const pages = Math.ceil(total / 10);
      const requested = requestedPage === undefined ? Math.ceil((last || 1)/10) : Number(requestedPage);
      const page = Number.isInteger(requested) && requested >= 1 && requested <= pages ? requested : 1;
      collection.querySelectorAll("[data-comic-page]").forEach(link => {
        if (Number(link.dataset.comicPage) === page) link.setAttribute("aria-current","page");
        else link.removeAttribute("aria-current");
      });
      collection.querySelector(".chapter-range-status").textContent = `Capítulos ${(page-1)*10+1}–${Math.min(page*10,total)} de ${total}`;
      collection.querySelectorAll(".comic-card").forEach(card => {
        card.hidden = Number(card.dataset.page) !== page;
        const current = Number(card.dataset.chapter) === last;
        card.classList.toggle("last-read", current);
        card.querySelector(".chapter-status").textContent = current ? "Último capítulo aberto" : "";
      });
    });
  }
  function showSection() {
    const route = location.hash.slice(1);
    if (movies[route]) return;
    const active = route.startsWith("episodios/") ? "episodios" : route.startsWith("hqs/") ? "hqs" : views.includes(route) ? route : "minisserie";
    const show = series.get(active);
    const availableSeries = show?.available;
    const back = $(active).querySelector(".catalog-back");
    if (back) {
      const origin = history.state?.seriesOrigin || "#minisserie";
      back.href = origin;
      back.textContent = origin.startsWith("#episodios") ? "← Voltar aos episódios" : ({"#busca":"← Voltar à busca","#lista":"← Voltar à minha lista"})[origin] || "← Catálogo de séries";
    }
    document.title = (show?.title || ({episodios:"Episódios",hqs:"Quadrinhos",lista:"Minha lista",busca:"Busca"})[active] || "Séries de Guilenor") + " | NetScape";
    document.body.classList.toggle("home-view", !!availableSeries);
    for (const id of views) $(id).hidden = id !== active && !(id === "episodios" && availableSeries);
    if (availableSeries) {
      for (const art of $(active).querySelectorAll("[data-art]")) {
        if (art.tagName === "SOURCE") art.srcset = art.dataset.art;
        else if (!art.hasAttribute("src")) art.src = art.dataset.art;
      }
      const {video,action,remaining} = currentEpisode(active);
      const primary = $(active).querySelector(".feature-play");
      primary.href = "#" + video.id;
      primary.textContent = action + (remaining ? " · " + remaining : "");
      $("all-series-episodes").href = "#episodios/" + active;
      $("all-series-episodes").textContent = "Ver episódios";
      for (const id of ["rail-prev","rail-next"]) $(id).hidden = episodes.filter(v => v.series === active).length < 2;
    }
    if (availableSeries || active === "episodios") {
      const selected = route.split("/")[1];
      $("series-filter").value = availableSeries ? active : series.get(selected)?.available ? selected : "todos";
      $("episode-title").textContent = availableSeries ? "Episódios" : "Episódios por série";
      filterEpisodes($("series-filter").value === "todos" ? null : $("series-filter").value, availableSeries ? "todos" : $("video-filter").value);
      for (const link of document.querySelectorAll(".video-card .card-link")) {
        const key = link.hash.slice(1);
        link.querySelector(".watch-state").textContent = valid(key) ? remaining(key) : completed[key] ? "✓ Concluído" : "";
      }
    }
    const poster = $(active).querySelector("img[data-poster]");
    if (poster && !poster.hasAttribute("src")) poster.src = poster.dataset.poster + "-520.webp";
    if (active === "hqs") showComics(route);
    const recent = episodes.filter(v => valid(v.id)).map(v => v.id).sort((a,b) => watched[b].updated - watched[a].updated);
    const onward = catalog.series.flatMap(show => {
      if (recent.some(key => movies[key].series === show.id)) return [];
      const next = currentEpisode(show.id);
      return next && next.video.number > 1 && !completed[next.video.id] && dismissed[next.video.id] !== lastCompletion(show.id) ? [next.video.id] : [];
    });
    const resume = [...recent,...onward];
    $("retomar").hidden = active !== "minisserie" || !resume.length;
    if (!$("retomar").hidden) personalGrid($("retomar").querySelector(".personal-grid"), resume, true);
    if (active === "lista") personalGrid($("lista").querySelector(".personal-grid"),Object.keys(saved).filter(key => entries.has(key)).sort((a,b) => saved[b]-saved[a]));
    $("lista").querySelector(".empty").hidden = !!$("lista").querySelector("article");
    if (active === "busca") updateSearch();
    updateButtons();
  }
  let lastSave = 0;
  let restored = false;
  function savePosition() {
    if (!restored || !movies[playingKey]?.number || !Number.isFinite(player.duration) || player.currentTime < 2) return;
    if (player.ended) {
      completed[playingKey] = Date.now();
      setLocal(completedKey,completed);
      delete watched[playingKey];
    } else watched[playingKey] = {time:player.currentTime,duration:player.duration,updated:Date.now()};
    setLocal(watchKey,watched);
  }
  player.addEventListener("emptied", () => { restored = false; });
  player.addEventListener("loadedmetadata", () => {
    if (valid(playingKey) && watched[playingKey].time < player.duration) player.currentTime = watched[playingKey].time;
    restored = true;
  });
  player.addEventListener("timeupdate", () => { if (Date.now()-lastSave > 4000) { savePosition(); lastSave = Date.now(); } });
  for (const event of ["pause","ended"]) player.addEventListener(event,savePosition);
  addEventListener("pagehide",savePosition);
  document.addEventListener("visibilitychange", () => { if (document.hidden) savePosition(); });
  $("rewind-video").onclick = () => {
    if (!playingKey) return;
    delete watched[playingKey]; delete completed[playingKey];
    setLocal(watchKey,watched); setLocal(completedKey,completed);
    player.currentTime = 0;
    tryPlay();
  };
  addEventListener("storage", e => {
    if ([watchKey,listKey,completedKey,dismissedKey,null,...catalog.series.filter(s => s.comic).map(s => s.comic.progressKey)].includes(e.key)) {
      watched = readWatchHistory(); saved = readObject(listKey); completed = readObject(completedKey); dismissed = readObject(dismissedKey); showSection();
    }
  });
  $("query").oninput = $("include-hqs").onchange = updateSearch;
  $("clear-search").onclick = () => { $("query").value = ""; $("include-hqs").checked = false; updateSearch(); $("query").focus(); };
  $("video-filter").onchange = showSection;
  $("series-filter").onchange = () => { location.hash = "#episodios" + ($("series-filter").value === "todos" ? "" : "/" + $("series-filter").value); };
  for (const [id,direction] of [["rail-prev",-1],["rail-next",1]]) $(id).onclick = () => {
    const grid = $("episodios").querySelector(".episode-group:not([hidden]) [data-video-section]");
    const card = grid?.querySelector(".video-card:not([hidden])");
    if (card) grid.scrollBy({left:direction * (card.offsetWidth+18),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  };
  const connection = () => { $("offline-note").hidden = navigator.onLine; };
  addEventListener("online",connection); addEventListener("offline",connection); connection();
  document.querySelector(".skip").onclick = event => { event.preventDefault(); $("main-content").focus(); };
  window.netLibrary = {savePosition,showSection};
  showSection();
})();
