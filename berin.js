"use strict";

const $ = (id) => document.getElementById(id);
const original = "https://vitorjow-ui.github.io/the-return-of-berin-hq/";
const mediaRoot = location.href.startsWith(original) ? "./" : original;
const catalog = JSON.parse($("catalog-data").textContent);
const movies = Object.fromEntries(catalog.videos.map(video => [video.id, video]));
const episodes = catalog.videos.filter(video => video.number).sort((a,b) => a.number-b.number);
for (const [index, video] of episodes.entries()) video.next = episodes[index+1]?.id;
function readObject(key) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
  catch { return {}; }
}
function setLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
const preferencesKey = "netscape-player-v1";
const preferences = readObject(preferencesKey);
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
  returnHash = "#serie-berin",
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
  $("player-error").hidden = $("retry-video").hidden = $("back-series").hidden = true;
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
  const showError = () => { if (session === mediaSession) showMediaError(); };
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
function showMediaError() {
  if (!playingKey || !screenDialog.open) return;
  $("player-error").textContent = navigator.onLine ? "Não foi possível carregar o vídeo. Sua posição foi guardada." : "Você está offline. Reconecte para continuar de onde parou.";
  $("player-error").hidden = $("retry-video").hidden = false;
}
player.addEventListener("error", () => { if (player.error) showMediaError(); });
addEventListener("offline", showMediaError);
$("retry-video").onclick = () => showMovie(playingKey, true);
$("auto-next").checked = preferences.autoNext !== false;
$("auto-next").onchange = event => {
  preferences.autoNext = event.target.checked;
  setLocal(preferencesKey, preferences);
  if (!preferences.autoNext) clearCountdown();
};
$("caption-choice").checked = !!preferences.captions;
$("caption-choice").onchange = event => {
  preferences.captions = event.target.checked;
  setLocal(preferencesKey, preferences);
  if (player.textTracks[0]) player.textTracks[0].mode = preferences.captions ? "showing" : "disabled";
};
player.textTracks.addEventListener("change", () => {
  if (!player.textTracks.length || !playingKey || player.readyState < 1) return;
  preferences.captions = player.textTracks[0].mode === "showing";
  $("caption-choice").checked = preferences.captions;
  setLocal(preferencesKey, preferences);
});
function showMovie(key, retry = false) {
  if (!key || (!retry && screenDialog.open && playingKey === key)) return;
  const movie = movies[key];
  clearCountdown();
  window.netLibrary?.savePosition();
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
    track.default = !!preferences.captions;
    player.append(track);
    track.track.mode = preferences.captions ? "showing" : "disabled";
  }
  $("rewind-video").textContent = movie.number ? "Recomeçar episódio" : "Recomeçar trailer";
  $("screen-kind").textContent = movie.label;
  $("screen-title").textContent = movie.title;
  player.setAttribute("aria-label", movie.label + " · " + movie.title);
  const url = mediaRoot + movie.path;
  const direct = $("direct");
  direct.hidden = Boolean(movie.stream && !movie.download);
  direct.href = movie.download || url;
  direct.textContent = movie.download ? "Baixar vídeo em MP4" : "Abrir vídeo direto";
  if (!screenDialog.open) screenDialog.showModal();
  if (!navigator.onLine) { showMediaError(); return; }
  if (movie.stream) {
    loadStream(url, mediaSession);
  } else {
    player.src = url;
    tryPlay();
  }
}
function hideMovie() {
  window.netLibrary?.savePosition();
  clearCountdown();
  resetMedia();
  playingKey = undefined;
  episodeReviews.close();
  if (screenDialog.open) screenDialog.close();
}
function closeMovie() {
  hideMovie();
  if (history.state?.player) { history.back(); return; }
  history.replaceState(null, "", returnHash || "#serie-berin");
  window.netLibrary?.showSection();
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
  if (!next) { $("back-series").hidden = false; return; }
  if (!$("auto-next").checked || document.hidden || episodeReviews.isEditing()) return;
  const end = Date.now() + 8000;
  $("next-video").href = "#" + next;
  $("up-next").hidden = false;
  const tick = () => {
    const seconds = Math.ceil((end - Date.now()) / 1000);
    if (seconds <= 0) {
      clearCountdown();
      history.replaceState(history.state, "", "#" + next);
      showMovie(next);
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
  if (location.hash !== link.hash) {
    if (screenDialog.open) history.replaceState(history.state, "", link.hash);
    else history.pushState({player:true}, "", link.hash);
  }
  showMovie(key);
});
function updateNav() {
  const hash = location.hash || "#minisserie";
  document.querySelectorAll(".site-nav a").forEach((link) => {
    if (link.hash === hash || (hash.startsWith("#serie-") && link.hash === "#minisserie")) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
let readerModule;
let routeVersion = 0;
const returnPoints = new Map();
let previousRoute = location.hash;
document.addEventListener("click", event => {
  const link = event.target.closest("a[href^='#']");
  if (link && !screenDialog.open && link.closest("#library")) {
    returnPoints.set(location.hash, {offset:scrollY, link});
  }
}, true);
document.addEventListener("click", event => {
  const link = event.target.closest("a[href]");
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (link.classList.contains("catalog-back") && history.state?.seriesOrigin) {
    event.preventDefault(); history.back(); return;
  }
  if (!catalog.series.some(series => link.hash === "#" + series.id) || link.hash === location.hash || link.origin !== location.origin) return;
  if (screenDialog.open || !link.closest("#library")) return;
  event.preventDefault();
  history.pushState({seriesOrigin:location.hash || "#minisserie"}, "", link.hash);
  render();
});
async function render() {
  const version = ++routeVersion;
  const previous = previousRoute;
  previousRoute = location.hash;
  const match = location.hash.match(/^#episodio-([1-6])$/);
  const route = location.hash.slice(1);
  if (!match) readerModule?.leaveReader();
  $("library").hidden = !!match;
  $("reader").hidden = !match;
  if (match || route === "hqs") {
    try { readerModule = await import("./reader.js"); }
    catch {
      if (version !== routeVersion) return;
      $("reader").hidden = true; $("library").hidden = false;
      if (match) { location.replace("#hqs"); return; }
      window.netLibrary?.showSection();
      return;
    }
    if (version !== routeVersion) return;
    readerModule.updateResume();
  }
  if (match) {
    if (screenDialog.open) hideMovie();
    await readerModule.openChapter(match);
    return;
  }
  updateNav();
  if (Object.hasOwn(movies, route)) { showMovie(route); return; }
  if (screenDialog.open) hideMovie();
  window.netLibrary?.showSection();
  const savedPoint = returnPoints.get(location.hash);
  if (savedPoint && (movies[previous.slice(1)] || previous.startsWith("#serie-") || previous.startsWith("#episodio-"))) {
    window.scrollTo(0,savedPoint.offset);
    const link = savedPoint.link;
    const target = link.isConnected ? link : Array.from(document.links).find(a => a.hash === link.hash && a.offsetWidth);
    target?.focus({preventScroll:true});
  } else window.scrollTo(0,0);
}
$("back-series").onclick = event => { event.preventDefault(); hideMovie(); location.replace("#serie-berin"); };
addEventListener("hashchange", render);
render();
