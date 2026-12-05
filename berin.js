"use strict";

const $ = (id) => document.getElementById(id);
const original = "https://vitorjow-ui.github.io/the-return-of-berin-hq/";
const mediaRoot = location.href.startsWith(original) ? "./" : original;
const movies = {
  "video-episodio-1": {
    title: "O Despertar",
    label: "Episódio 01",
    poster: "despertar",
    next: "video-episodio-2",
    path: "video/episodio-1/the-return-of-berin-episodio-01-com-trilha.mp4",
  },
  "video-episodio-2": {
    title: "A Dívida dos Deuses",
    label: "Episódio 02",
    poster: "zaros",
    next: "video-episodio-3",
    path: "video/episodio-2/the-return-of-berin-episodio-02-com-trilha.mp4",
  },
  "video-episodio-3": {
    title: "O Arqueiro e o Ladrão",
    label: "Episódio 03",
    poster: "arqueiro",
    next: "video-episodio-4",
    path: "video/episodio-3/index.m3u8",
    stream: true,
    captions: "video/episodio-3/pt-br.vtt",
  },
  "video-episodio-4": {
    title: "O Preço da Honra",
    label: "Episódio 04",
    poster: "preco-da-honra",
    next: "video-episodio-5",
    path: "video/episodio-4/the-return-of-berin-episodio-04.mp4?v=voz-berin",
    captions: "video/episodio-4/pt-br.vtt",
    reviews: false,
  },
  "video-episodio-5": {
    title: "O Preço de um Deus",
    label: "Episódio 05",
    poster: "preco-de-um-deus",
    path: "video/episodio-5/index.m3u8",
    stream: true,
    captions: "video/episodio-5/pt-br.vtt",
    download:
      "https://github.com/vitorjow-ui/the-return-of-berin-hq/releases/download/episodio-05/the-return-of-berin-episodio-05.mp4",
    reviews: false,
  },
  trailer: {
    title: "Trailer oficial",
    label: "The Return of Berin",
    poster: "ritual",
    captions: "video/trailer/trailer-cinema-pt-br.vtt",
    path: "video/trailer/the-return-of-berin-trailer-cinema.mp4",
  },
};
const scenes = [
  ["ritual", "O ritual"],
  ["zaros", "O deus do caos"],
  ["reino", "O reino"],
];
let scene = 0;
function changeScene(offset) {
  scene = (scene + offset + scenes.length) % scenes.length;
  $("scene").src = "assets/" + scenes[scene][0] + ".webp";
  $("scene-name").textContent = scenes[scene][1];
  $("scene-index").textContent = String(scene + 1).padStart(2, "0");
}
$("scene-prev").onclick = () => changeScene(-1);
$("scene-next").onclick = () => changeScene(1);
$("video-filter").onchange = (event) => {
  const filter = event.target.value;
  document.querySelectorAll(".video-card").forEach((card) => {
    card.hidden = filter !== "todos" && card.dataset.kind !== filter;
  });
};

const screenDialog = $("screen");
const player = $("player");
let playingKey,
  countdown,
  hls,
  mediaSession = 0,
  returnHash = "#episodios",
  opener;
function clearCountdown() {
  clearInterval(countdown);
  $("up-next").hidden = true;
}
function resetMedia() {
  mediaSession += 1;
  player.pause();
  hls?.destroy();
  hls = undefined;
  player.removeAttribute("src");
  player.load();
  $("player-error").hidden = true;
}
function tryPlay() {
  player.play().catch(() => {});
}
async function loadStream(url, session) {
  if (player.canPlayType("application/vnd.apple.mpegurl")) {
    player.src = url;
    tryPlay();
    return;
  }
  const showError = () => {
    if (session !== mediaSession) return;
    const error = $("player-error");
    error.textContent = "Não foi possível reproduzir o vídeo neste navegador.";
    error.hidden = false;
  };
  try {
    const { default: Hls } = await import("./assets/hls-1.6.15.min.js");
    if (session !== mediaSession) return;
    if (!Hls.isSupported()) return showError();
    hls = new Hls();
    hls.on(Hls.Events.ERROR, (_, event) => {
      if (event.fatal) showError();
    });
    hls.once(Hls.Events.MANIFEST_PARSED, tryPlay);
    hls.loadSource(url);
    hls.attachMedia(player);
  } catch {
    showError();
  }
}
function showMovie(key) {
  if (screenDialog.open && playingKey === key) return;
  const movie = movies[key];
  clearCountdown();
  resetMedia();
  playingKey = key;
  if (movie.reviews === false) episodeReviews.close();
  else episodeReviews.open(key);
  player.replaceChildren();
  player.poster = "assets/" + movie.poster + ".webp";
  if (movie.captions) {
    const track = document.createElement("track");
    Object.assign(track, {
      kind: "captions",
      label: "Português (Brasil)",
      srclang: "pt-BR",
      src: movie.captions,
    });
    player.append(track);
  }
  $("screen-kind").textContent = movie.label;
  $("screen-title").textContent = movie.title;
  player.setAttribute("aria-label", movie.label + " · " + movie.title);
  const url = mediaRoot + movie.path;
  const direct = $("direct");
  direct.hidden = Boolean(movie.stream && !movie.download);
  direct.href = movie.download || url;
  direct.textContent = movie.download ? "Baixar vídeo em MP4" : "Abrir vídeo direto";
  if (!screenDialog.open) screenDialog.showModal();
  if (movie.stream) {
    loadStream(url, mediaSession);
  } else {
    player.src = url;
    tryPlay();
  }
}
function hideMovie() {
  clearCountdown();
  resetMedia();
  playingKey = undefined;
  episodeReviews.close();
  if (screenDialog.open) screenDialog.close();
}
function closeMovie() {
  hideMovie();
  history.replaceState(null, "", returnHash || "#minisserie");
  updateNav();
  opener?.focus({ preventScroll: true });
}
$("close-screen").onclick = closeMovie;
screenDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeMovie();
});
screenDialog.addEventListener("click", (event) => {
  if (event.target !== screenDialog) return;
  const r = screenDialog.getBoundingClientRect();
  if (
    event.clientX < r.left ||
    event.clientX > r.right ||
    event.clientY < r.top ||
    event.clientY > r.bottom
  )
    closeMovie();
});
player.addEventListener("ended", () => {
  const next = movies[playingKey]?.next;
  if (!next || document.hidden || episodeReviews.isEditing()) return;
  const end = Date.now() + 8000;
  $("next-video").href = "#" + next;
  $("up-next").hidden = false;
  const tick = () => {
    const seconds = Math.ceil((end - Date.now()) / 1000);
    if (seconds <= 0) {
      clearCountdown();
      location.hash = next;
      return;
    }
    $("countdown").textContent =
      `A seguir: ${movies[next].title} em ${seconds} s`;
  };
  tick();
  countdown = setInterval(tick, 250);
});
$("cancel-next").onclick = clearCountdown;
$("review-form").addEventListener("focusin", clearCountdown);
player.addEventListener("play", clearCountdown);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearCountdown();
});
document.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (
    !link ||
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  const key = link.hash.slice(1);
  if (!Object.hasOwn(movies, key) || link.origin !== location.origin) return;
  event.preventDefault();
  if (!screenDialog.open) {
    returnHash = location.hash || "#minisserie";
    opener = link;
  }
  if (location.hash !== link.hash) history.pushState(null, "", link.hash);
  showMovie(key);
});
function updateNav() {
  const hash = location.hash || "#minisserie";
  document.querySelectorAll(".site-nav a").forEach((link) => {
    if (link.hash === hash) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
const sectionObserver = new IntersectionObserver(
  (entries) => {
    const visible = entries.find((entry) => entry.isIntersecting);
    if (!visible || screenDialog.open || $("library").hidden) return;
    document.querySelectorAll(".site-nav a").forEach((link) => {
      if (link.hash === "#" + visible.target.id)
        link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  },
  { rootMargin: "0px 0px -65% 0px", threshold: 0 },
);
["minisserie", "episodios", "hqs"].forEach((id) =>
  sectionObserver.observe($(id)),
);

const titles = [
  "O despertar",
  "A dívida dos deuses",
  "O arqueiro e o ladrão",
  "O preço da honra",
  "O preço de um deus",
  "O Retorno de Lana Thinker",
];
let current = 0,
  scale = 100;
let saved = 0;
try {
  saved = Number(localStorage.getItem("berin-episode")) || 0;
} catch {}
if (!Number.isInteger(saved) || saved < 0 || saved >= titles.length) saved = 0;
const progressKey = "berin-reading-v1";
let progress = {};
try {
  const value = JSON.parse(localStorage.getItem(progressKey) || "{}");
  if (value && typeof value === "object" && !Array.isArray(value))
    progress = value;
} catch {}
let active = false,
  restoring = false,
  generation = 0,
  saveTimer,
  lastBookmark = null,
  hasRead = false;
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
function bookmark() {
  const imgs = [...$("pages").querySelectorAll("img")];
  if (!imgs.length) return null;
  const line =
    document.querySelector(".toolbar").getBoundingClientRect().bottom + 8;
  let part = imgs.findIndex((img) => img.getBoundingClientRect().bottom > line);
  if (part < 0) part = imgs.length - 1;
  const rect = imgs[part].getBoundingClientRect();
  if (!rect.height) return null;
  return {
    part,
    y: Math.max(0, Math.min(1, (line - rect.top) / rect.height)),
    x: Math.max(0, Math.min(1, $("pages").scrollLeft / rect.width)),
    scale,
    atStart: scrollY < 2,
    updatedAt: Date.now(),
  };
}
function saveReading() {
  if (!active || restoring) return;
  const point = bookmark();
  if (!point) return;
  progress[current] = point;
  lastBookmark = point;
  hasRead = true;
  try {
    localStorage.setItem(progressKey, JSON.stringify(progress));
    localStorage.setItem("berin-episode", current);
  } catch {}
}
function scheduleSave() {
  if (!active || restoring) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveReading, 120);
}
function restoreReading(point) {
  if (!point) return;
  const imgs = $("pages").querySelectorAll("img");
  const img = imgs[Math.max(0, Math.min(imgs.length - 1, point.part || 0))];
  if (!img) return;
  const rect = img.getBoundingClientRect();
  $("pages").scrollLeft = (Number(point.x) || 0) * rect.width;
  if (point.atStart) {
    window.scrollTo(0, 0);
    return;
  }
  const line = document.querySelector(".toolbar").offsetHeight + 8;
  window.scrollTo(
    0,
    Math.max(
      0,
      scrollY +
        rect.top +
        Math.max(0, Math.min(1, Number(point.y) || 0)) * rect.height -
        line,
    ),
  );
}
addEventListener("scroll", scheduleSave, { passive: true });
$("pages").addEventListener("scroll", scheduleSave, { passive: true });
addEventListener("pagehide", saveReading);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveReading();
});
function navigate(hash) {
  saveReading();
  location.hash = hash;
}
function updateResume() {
  $("resume").querySelector("span").textContent =
    hasRead || Object.keys(progress).length || saved
      ? "Continuar lendo"
      : "Começar a ler";
  $("resume").hash = "episodio-" + (saved + 1);
}
async function render() {
  active = false;
  clearTimeout(saveTimer);
  const token = ++generation;
  const match = location.hash.match(/^#episodio-([1-6])$/);
  $("library").hidden = !!match;
  $("reader").hidden = !match;
  const route = location.hash.slice(1);
  if (!match) {
    updateResume();
    updateNav();
    document.title = "The Return of Berin | Minissérie animada";
    if (Object.hasOwn(movies, route)) {
      showMovie(route);
      return;
    }
    if (screenDialog.open) hideMovie();
    if (["minisserie", "episodios", "hqs", "creditos"].includes(route)) {
      if (route === "minisserie") window.scrollTo(0, 0);
      else $(route).scrollIntoView();
    } else window.scrollTo(0, 0);
    return;
  }
  hideMovie();
  current = Number(match[1]) - 1;
  saved = current;
  try {
    localStorage.setItem("berin-episode", current);
  } catch {}
  const point = progress[current];
  scale =
    point && Number.isFinite(point.scale)
      ? Math.max(100, Math.min(400, point.scale))
      : 100;
  restoring = true;
  lastBookmark = point || null;
  updateZoom();
  const title = `Capítulo ${String(current + 1).padStart(2, "0")} — ${titles[current]}`;
  $("title").textContent = title;
  document.title = title + " | The Return of Berin";
  $("pages").replaceChildren();
  const sources =
    current === 5
      ? ["episode6.png"]
      : current === 4
        ? ["episode5-part1.png", "episode5-part2.png"]
        : [`episode${current + 1}.jpg`];
  sources.forEach((src, part) => {
    const img = document.createElement("img");
    img.src = mediaRoot + src;
    const sizes = [
      [1024, 1536],
      [1024, 7680],
      [1024, 7175],
      [1199, 7008],
      [1024, 6144],
      [1024, 9216],
    ];
    img.width = sizes[current][0];
    img.height = sizes[current][1];
    img.alt = `HQ The Return of Berin, ${title}, imagem consolidada original`;
    img.onerror = () => {
      const p = document.createElement("p");
      p.className = "error";
      p.textContent =
        "Não foi possível carregar esta imagem. Tente novamente ou consulte o repositório.";
      $("pages").append(p);
    };
    $("pages").append(img);
  });
  $("prev").disabled = current === 0;
  $("next").disabled = current === titles.length - 1;
  $("position").textContent = `${current + 1} / ${titles.length} disponíveis`;
  window.scrollTo(0, 0);
  $("pages").scrollLeft = 0;
  await Promise.all(
    [...$("pages").querySelectorAll("img")].map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          }),
    ),
  );
  if (token !== generation) return;
  updateZoom();
  await new Promise(requestAnimationFrame);
  if (token !== generation) return;
  restoreReading(point);
  await new Promise(requestAnimationFrame);
  if (token !== generation) return;
  restoring = false;
  active = true;
  saveReading();
}
function updateZoom(preserve = false) {
  const pages = $("pages");
  const oldWidth =
    pages.querySelector("img")?.getBoundingClientRect().width || 0;
  const oldTop = pages.getBoundingClientRect().top + scrollY;
  const anchorY = innerHeight * 0.5;
  const relativeY = scrollY + anchorY - oldTop;
  const relativeX = pages.scrollLeft + pages.clientWidth / 2;
  const width = (Math.min(pages.clientWidth, 1000) * scale) / 100;
  $("zoom").textContent = scale + "%";
  pages.style.setProperty("--page-width", `${width}px`);
  $("minus").disabled = scale <= 100;
  $("plus").disabled = scale >= 400;
  if (preserve && oldWidth) {
    const ratio = width / oldWidth;
    requestAnimationFrame(() => {
      pages.scrollLeft = Math.max(0, relativeX * ratio - pages.clientWidth / 2);
      if (relativeY > 0)
        window.scrollTo(0, Math.max(0, oldTop + relativeY * ratio - anchorY));
      saveReading();
    });
  }
}
$("minus").onclick = () => {
  scale = Math.max(100, scale - 25);
  updateZoom(true);
};
$("plus").onclick = () => {
  scale = Math.min(400, scale + 25);
  updateZoom(true);
};
$("zoom").onclick = () => {
  scale = 100;
  updateZoom(true);
};
new ResizeObserver(() => {
  if (!$("reader").hidden) updateZoom();
}).observe($("pages"));
$("back").onclick = () => navigate("hqs");
$("prev").onclick = () => {
  if (current > 0) navigate(`episodio-${current}`);
};
$("next").onclick = () => {
  if (current < titles.length - 1) navigate(`episodio-${current + 2}`);
};
$("fullscreen").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $("reader").requestFullscreen();
  } catch {
    $("fullscreen").textContent = "Tela cheia indisponível";
  }
};
let resizeTimer;
addEventListener("resize", () => {
  if (!active || restoring) return;
  const point = lastBookmark || bookmark();
  restoring = true;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    updateZoom();
    restoreReading(point);
    requestAnimationFrame(() => {
      restoring = false;
      saveReading();
    });
  }, 180);
});
addEventListener("hashchange", render);
render();
