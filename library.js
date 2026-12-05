"use strict";

(() => {
  const get = id => document.getElementById(id);
  const progressKey = "netscape-watch-v1";
  const listKey = "netscape-list-v1";
  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; }
    catch { return {}; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
  const saved = load(listKey);
  const watched = load(progressKey);
  const entries = new Map();
  document.querySelectorAll(".card-link, a.comic").forEach(link => {
    const card = link.closest("article") || link;
    entries.set(link.hash.slice(1), {
      title: link.querySelector("h3").textContent,
      label: link.querySelector(".overline").textContent,
      image: link.querySelector("img").getAttribute("src"),
    });
    if (card.tagName === "ARTICLE") {
      card.append(saveButton(link.hash.slice(1)));
    } else {
      const wrapper = document.createElement("article");
      wrapper.className = "comic-card";
      link.replaceWith(wrapper);
      wrapper.append(link, saveButton(link.hash.slice(1)));
    }
  });

  function saveButton(key) {
    const button = document.createElement("button");
    button.className = "save-item";
    function update() {
      button.textContent = saved[key] ? "✓" : "+";
      button.setAttribute("aria-pressed", String(Boolean(saved[key])));
      button.setAttribute("aria-label", (saved[key] ? "Remover da minha lista: " : "Salvar na minha lista: ") + entries.get(key).title);
      button.title = button.getAttribute("aria-label");
    }
    button.onclick = () => {
      if (saved[key]) delete saved[key]; else saved[key] = Date.now();
      store(listKey, saved);
      document.querySelectorAll('.save-item').forEach(item => item.dispatchEvent(new Event('refresh')));
      showSection();
    };
    button.addEventListener("refresh", update);
    update();
    return button;
  }
  function display(section, keys) {
    const grid = section.querySelector(".personal-grid");
    grid.replaceChildren();
    for (const key of keys) {
      const item = entries.get(key);
      const card = document.createElement("article");
      card.className = "personal-card";
      const link = document.createElement("a");
      link.href = "#" + key;
      const img = new Image();
      img.src = item.image;
      img.alt = "";
      const label = document.createElement("small");
      label.textContent = item.label;
      const title = document.createElement("h3");
      title.textContent = item.title;
      link.append(img, label, title);
      const checkpoint = watched[key];
      if (checkpoint) {
        const bar = document.createElement("progress");
        bar.max = checkpoint.duration;
        bar.value = checkpoint.time;
        bar.setAttribute("aria-label", "Progresso de " + item.title);
        link.append(bar);
      }
      card.append(link, saveButton(key));
      grid.append(card);
    }
  }
  function validKeys(record, date) {
    return Object.keys(record).filter(key => entries.has(key)).sort((a,b) => date(record[b])-date(record[a]));
  }
  function updateSearch() {
    const normalize = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const query = normalize(get("query").value.trim());
    const keys = [...entries].filter(([key,item]) =>
      (!key.startsWith("episodio-") || get("include-hqs").checked) &&
      normalize(item.label+" "+item.title).includes(query)
    ).map(([key]) => key);
    const series = [...get("series-grid").children].filter(card =>
      normalize(card.querySelector("h3").textContent).includes(query)
    );
    get("found-series").replaceChildren(...series.map(card => card.cloneNode(true)));
    display(get("busca"), keys);
    const count = keys.length + series.length;
    get("matches").textContent = count ? count+" títulos" : "Nenhum título encontrado.";
  }
  function showSection() {
    const route = location.hash.slice(1);
    if (Object.hasOwn(movies,route)) return;
    const views = ["minisserie","serie-berin","episodios","hqs","lista","busca"];
    const active = views.includes(route) ? route : "minisserie";
    document.body.classList.toggle("home-view", active === "serie-berin");
    for (const id of views) {
      get(id).hidden = id !== active && !(id === "episodios" && active === "serie-berin");
    }
    if (active === "serie-berin" && get("video-filter").value !== "todos") {
      get("video-filter").value = "todos";
      get("video-filter").dispatchEvent(new Event("change"));
    }
    const recent = validKeys(watched,item => item.updated);
    get("retomar").hidden = !["minisserie","serie-berin"].includes(active) || !recent.length;
    if (!get("retomar").hidden) display(get("retomar"),recent);
    if (route === "lista") {
      const keys = validKeys(saved,date => date);
      get("lista").querySelector(".empty").hidden = keys.length > 0;
      display(get("lista"),keys);
    }
    if (route === "busca") updateSearch();
  }
  let lastSave = 0;
  function savePosition() {
    if (!playingKey?.startsWith("video-episodio-") || !Number.isFinite(player.duration) || player.currentTime < 2) return;
    if (player.ended || player.duration-player.currentTime < 4) delete watched[playingKey];
    else watched[playingKey] = {time:player.currentTime, duration:player.duration, updated:Date.now()};
    store(progressKey,watched);
  }
  player.addEventListener("loadedmetadata", () => {
    const time = watched[playingKey]?.time;
    if (time > 2 && time < player.duration-4) player.currentTime = time;
  });
  player.addEventListener("timeupdate", () => {
    if (Date.now()-lastSave > 4000) { savePosition(); lastSave=Date.now(); }
  });
  player.addEventListener("ended",savePosition);
  window.addEventListener("pagehide",savePosition);
  get("include-hqs").addEventListener("change", updateSearch);
  get("query").addEventListener("input", updateSearch);
  get("rail-next").onclick = () => get("episodios").querySelector(".video-grid").scrollBy({left:get("episodios").querySelector(".video-card").offsetWidth+18,behavior:"smooth"});
  get("rail-prev").onclick = () => get("episodios").querySelector(".video-grid").scrollBy({left:-(get("episodios").querySelector(".video-card").offsetWidth+18),behavior:"smooth"});
  window.netLibrary = {savePosition,showSection};
  showSection();
  const welcome = get("welcome");
  if (!location.hash || location.hash === "#minisserie") {
    welcome.showModal();
    const close = () => { if (welcome.open) welcome.close(); };
    get("enter-catalog").onclick = close;
    const timer = setTimeout(close, matchMedia("(prefers-reduced-motion: reduce)").matches ? 900 : 1800);
    welcome.addEventListener("close", () => clearTimeout(timer), {once:true});
    window.addEventListener("hashchange", close, {once:true});
  }
})();
