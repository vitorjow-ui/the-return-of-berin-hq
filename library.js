"use strict";

(() => {
  const watchKey = "netscape-watch-v1";
  const listKey = "netscape-list-v1";
  const completedKey = "netscape-finished-v1";
  let watched = readObject(watchKey);
  let completed = readObject(completedKey);
  let saved = readObject(listKey);
  const dismissedKey = "netscape-hidden-next-v1";
  let dismissed = readObject(dismissedKey);
  const lastCompletion = () => Math.max(0, ...Object.values(completed).filter(Number.isFinite));
  const series = new Map(catalog.series.map(item => [item.id, {
    ...item, image:item.cover + "-320.webp", label:item.available ? "Série disponível" : "Série · Em breve",
  }]));
  const entries = new Map(series);
  for (const video of catalog.videos) entries.set(video.id, {...video, image:"assets/thumb-" + video.poster + ".webp"});
  document.querySelectorAll("a.comic").forEach(link => {
    const key = link.hash.slice(1);
    entries.set(key, {title:link.querySelector("h3").textContent, label:link.querySelector(".overline").textContent, image:link.querySelector("img").getAttribute("src")});
    const wrapper = document.createElement("article");
    wrapper.className = "comic-card";
    link.replaceWith(wrapper);
    wrapper.append(link, saveButton(key));
  });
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
  function currentEpisode() {
    const paused = episodes.filter(v => valid(v.id)).sort((a,b) => watched[b.id].updated - watched[a.id].updated)[0];
    if (paused) return {video:paused, action:"Continuar episódio " + paused.number, remaining:remaining(paused.id)};
    const latest = episodes.filter(video => completed[video.id]).sort((a,b) => completed[b.id]-completed[a.id])[0];
    const next = episodes.find(video => latest && video.number > latest.number && !completed[video.id]) || episodes.find(video => !completed[video.id]);
    if (!next) return {video:episodes[0], action:"Rever desde o início"};
    return {video:next, action:next.number === 1 ? "Começar pelo episódio 1" : "Assistir ao episódio " + next.number};
  }
  function personalGrid(grid, keys, resume = false) {
    grid.replaceChildren();
    for (const key of keys) {
      const item = entries.get(key);
      const card = document.createElement("article");
      card.className = "personal-card";
      const link = document.createElement("a");
      link.href = "#" + key;
      const image = new Image();
      image.alt = "";
      image.src = item.image;
      const title = document.createElement("h3");
      title.textContent = item.title;
      const label = document.createElement("small");
      label.textContent = [item.label, valid(key) ? remaining(key) : (completed[key] ? "Concluído" : "")].filter(Boolean).join(" · ");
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
        remove.textContent = "Remover de continuar assistindo";
        remove.onclick = () => {
          delete watched[key];
          dismissed[key] = lastCompletion();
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
    const groups = {shows:[], videos:[], comics:[]};
    for (const [key,item] of entries) {
      const comic = key.startsWith("episodio-");
      if (comic && !$("include-hqs").checked) continue;
      const text = [item.label, item.title, item.series && series.get(item.series)?.title, item.synopsis].filter(Boolean).join(" ");
      if (!normalize(text).includes(query)) continue;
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
  function showSection() {
    const route = location.hash.slice(1);
    if (movies[route]) return;
    const active = views.includes(route) ? route : "minisserie";
    const back = $(active).querySelector(".catalog-back");
    if (back) {
      const origin = history.state?.seriesOrigin || "#minisserie";
      back.href = origin;
      back.textContent = ({"#busca":"← Voltar à busca","#lista":"← Voltar à minha lista"})[origin] || "← Catálogo de séries";
    }
    document.title = (series.get(active)?.title || "Séries de Guilenor") + " | NetScape";
    document.body.classList.toggle("home-view", active === "serie-berin");
    for (const id of views) $(id).hidden = id !== active && !(id === "episodios" && active === "serie-berin");
    if (active === "serie-berin") {
      if (!$("feature-art").hasAttribute("src")) {
        $("feature-mobile").srcset = series.get(active).art.mobile;
        $("feature-art").src = series.get(active).art.wide;
      }
      const {video,action,remaining} = currentEpisode();
      $("feature-play").href = "#" + video.id;
      $("feature-play").textContent = action + (remaining ? " · " + remaining : "");
      $("video-filter").value = "todos";
      $("video-filter").dispatchEvent(new Event("change"));
    }
    if (active === "serie-berin" || active === "episodios") {
      for (const link of document.querySelectorAll(".video-card .card-link")) {
        const key = link.hash.slice(1);
        const image = link.querySelector("img");
        if (!image.hasAttribute("src")) image.src = image.dataset.src;
        link.querySelector(".watch-state").textContent = valid(key) ? remaining(key) : completed[key] ? "✓ Concluído" : "";
      }
    }
    const poster = $(active).querySelector("img[data-poster]");
    if (poster && !poster.hasAttribute("src")) poster.src = poster.dataset.poster + "-520.webp";
    const recent = episodes.filter(v => valid(v.id)).map(v => v.id).sort((a,b) => watched[b].updated - watched[a].updated);
    const next = currentEpisode();
    const onward = !recent.length && next.video.number > 1 && dismissed[next.video.id] !== lastCompletion();
    $("retomar").hidden = active !== "minisserie" || (!recent.length && !onward);
    if (!$("retomar").hidden) personalGrid($("retomar").querySelector(".personal-grid"), onward ? [next.video.id] : recent, true);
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
    if ([watchKey,listKey,completedKey,dismissedKey,null].includes(e.key)) {
      watched = readObject(watchKey); saved = readObject(listKey); completed = readObject(completedKey); dismissed = readObject(dismissedKey); showSection();
    }
  });
  $("query").oninput = $("include-hqs").onchange = updateSearch;
  $("clear-search").onclick = () => { $("query").value = ""; $("include-hqs").checked = false; updateSearch(); $("query").focus(); };
  for (const [id,direction] of [["rail-prev",-1],["rail-next",1]]) $(id).onclick = () => $("episodios").querySelector(".video-grid").scrollBy({left:direction * ($("episodios").querySelector(".video-card").offsetWidth+18),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  const connection = () => { $("offline-note").hidden = navigator.onLine; };
  addEventListener("online",connection); addEventListener("offline",connection); connection();
  document.querySelector(".skip").onclick = event => { event.preventDefault(); $("main-content").focus(); };
  window.netLibrary = {savePosition,showSection};
  showSection();
  let welcomed = false;
  try { welcomed = !!sessionStorage.getItem("netscape-welcomed"); } catch {}
  if ((!location.hash || location.hash === "#minisserie") && !welcomed) {
    try { sessionStorage.setItem("netscape-welcomed","1"); } catch {}
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const welcome = $("welcome");
      welcome.showModal();
      const close = () => { if (welcome.open) welcome.close(); };
      $("enter-catalog").onclick = close;
      const timer = setTimeout(close,850);
      welcome.addEventListener("close", () => clearTimeout(timer),{once:true});
      addEventListener("hashchange",close,{once:true});
    }
  }
})();
