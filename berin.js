"use strict";

const $ = (id) => document.getElementById(id);
const original = "https://vitorjow-ui.github.io/the-return-of-berin-hq/";
const mediaRoot = location.href.startsWith(original) ? "./" : original;
const catalog = JSON.parse($("catalog-data").textContent);
const movies = Object.fromEntries(catalog.videos.map(video => [video.id, video]));
const episodes = catalog.videos.filter(video => video.number).sort((a,b) => a.number-b.number);
for (const series of catalog.series) {
  const ordered = episodes.filter(video => video.series === series.id);
  for (const [index, video] of ordered.entries()) video.next = ordered[index + 1]?.id;
}
function readObject(key) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
  catch { return {}; }
}
function setLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
const preferencesKey = "netscape-player-v1";
const preferences = readObject(preferencesKey);
function filterEpisodes(series, filter) {
  let count = 0;
  document.querySelectorAll(".episode-group").forEach(group => {
    let visible = 0;
    group.querySelectorAll(".video-card").forEach(card => {
      card.hidden = Boolean((series && card.dataset.series !== series) || (filter !== "todos" && card.dataset.kind !== filter));
      if (!card.hidden) {
        visible++;
        const image = card.querySelector("img");
        if (!image.hasAttribute("src")) image.src = image.dataset.src;
      }
    });
    group.hidden = !visible;
    const extras = group.querySelector(".series-extras");
    if (extras) extras.hidden = !extras.querySelector(".video-card:not([hidden])");
    const regular = group.querySelector("[data-video-section]");
    regular.hidden = !regular.querySelector(".video-card:not([hidden])");
    count += visible;
  });
  $("episode-empty").hidden = count > 0;
  $("episode-results").textContent = count + (filter === "episodio" ? (count === 1 ? " episódio disponível" : " episódios disponíveis") : (count === 1 ? " vídeo disponível" : " vídeos disponíveis"));
}

const screenDialog = $("screen");
const player = $("player");
const upNext = $("up-next");
const nextVideo = $("next-video");
const nextNow = $("play-next-now");
const nextProgress = $("up-next-progress");
const cancelNext = $("cancel-next");
const nextDelay = Number(nextProgress.max) * 1000;
let playingKey,
  countdown,
  hls,
  mediaSession = 0,
  startupTimer,
  alternatePlayer = false,
  returnHash = "#serie-berin",
  opener;
function stopCountdown() {
  clearInterval(countdown);
  countdown = undefined;
  $("countdown").hidden = nextProgress.hidden = true;
  $("up-next-announcement").textContent = "";
  cancelNext.textContent = "Fechar";
}
function hideUpNext() {
  stopCountdown();
  upNext.hidden = true;
}
const isApplePhone = /iPhone|iPod/.test(navigator.userAgent);
const needsEpisode6Recovery = () => isApplePhone && playingKey === "video-episodio-6";
function clearStartupTimer() {
  clearTimeout(startupTimer);
  startupTimer = undefined;
}
function resetMedia() {
  clearStartupTimer();
  if (alternatePlayer) player.disableRemotePlayback = false;
  alternatePlayer = false;
  mediaSession += 1;
  player.pause();
  hls?.destroy();
  hls = undefined;
  player.removeAttribute("src");
  player.load();
  $("player-error").hidden = $("retry-video").hidden = $("back-series").hidden = $("next-loading").hidden = true;
}
function tryPlay() {
  player.play().catch(() => {});
}
async function loadStream(url, session, preferMse) {
  const playNative = () => {
    if (!player.canPlayType("application/vnd.apple.mpegurl")) return false;
    if (alternatePlayer) player.disableRemotePlayback = false;
    player.src = url;
    tryPlay();
    return true;
  };
  if (!preferMse && playNative()) return;
  const showError = () => { if (session === mediaSession) showMediaError(); };
  const fallbackToNative = () => {
    if (session === mediaSession && !playNative()) showError();
  };
  try {
    const { default: Hls } = await import("./assets/hls-1.6.15.min.js");
    if (session !== mediaSession) return;
    if (!Hls.isSupported()) return fallbackToNative();
    const instance = hls = new Hls();
    instance.on(Hls.Events.ERROR, (_, event) => {
      if (!event.fatal || session !== mediaSession || instance !== hls) return;
      if (alternatePlayer && player.readyState < 2) {
        hls = undefined;
        instance.destroy();
        fallbackToNative();
      } else showError();
    });
    hls.once(Hls.Events.MANIFEST_PARSED, tryPlay);
    hls.loadSource(url);
    hls.attachMedia(player);
  } catch {
    fallbackToNative();
  }
}
function showMediaError() {
  if (!playingKey || !screenDialog.open) return;
  $("retry-video").textContent = "Tentar novamente";
  $("player-error").textContent = navigator.onLine ? "Não foi possível carregar o vídeo. Sua posição foi guardada." : "Você está offline. Reconecte para continuar de onde parou.";
  $("next-loading").hidden = true;
  $("player-error").hidden = $("retry-video").hidden = false;
}
player.addEventListener("error", () => { if (player.error) { clearStartupTimer(); showMediaError(); } });
player.addEventListener("play", () => {
  if (!needsEpisode6Recovery() || startupTimer !== undefined || (player.currentTime > 0 && player.readyState >= 3)) return;
  const session = mediaSession;
  startupTimer = setTimeout(() => {
    clearStartupTimer();
    if (session !== mediaSession || player.paused || player.readyState >= 3) return;
    showMediaError();
    if (navigator.onLine) $("player-error").textContent =
      "O vídeo está demorando para começar. Você pode trocar o modo de reprodução abaixo.";
  }, 15000);
});
player.addEventListener("playing", () => {
  if (!needsEpisode6Recovery()) return;
  clearStartupTimer();
  $("player-error").hidden = $("retry-video").hidden = true;
});
player.addEventListener("pause", clearStartupTimer);
addEventListener("offline", showMediaError);
$("retry-video").onclick = () => showMovie(playingKey, true, false, alternatePlayer);
$("switch-ep6-source").onclick = () => {
  if (needsEpisode6Recovery()) showMovie(playingKey, true, false, !alternatePlayer);
};
$("auto-next").checked = preferences.autoNext !== false;
$("auto-next").onchange = event => {
  preferences.autoNext = event.target.checked;
  setLocal(preferencesKey, preferences);
  if (!preferences.autoNext) stopCountdown();
};
const chapterControl = $("chapter-select");
function updateChapter() {
  const chapters = movies[playingKey]?.chapters;
  if (!chapters?.length) return;
  chapterControl.disabled = player.readyState < 1;
  let active = 0;
  for (let i = 1; i < chapters.length && chapters[i].start <= player.currentTime + 0.02; i++) active = i;
  chapterControl.selectedIndex = active;
}
chapterControl.addEventListener("change", () => {
  if (player.readyState < 1) return;
  const chapter = movies[playingKey]?.chapters?.[chapterControl.selectedIndex];
  if (chapter) player.currentTime = chapter.start;
});
player.addEventListener("timeupdate", updateChapter);
player.addEventListener("loadedmetadata", updateChapter);
const speedControl = $("playback-speed");
const speeds = new Set(Array.from(speedControl.options, option => Number(option.value)));
speedControl.onchange = () => {
  const requested = Number(speedControl.value);
  if (!speeds.has(requested)) return;
  player.defaultPlaybackRate = player.playbackRate = requested;
};
player.addEventListener("loadedmetadata", () => {
  player.playbackRate = player.defaultPlaybackRate;
});
player.addEventListener("ratechange", () => {
  // Reflect changes made in the browser's own video controls.
  const actual = player.playbackRate;
  speedControl.querySelector("[data-native-speed]")?.remove();
  if (!speeds.has(actual)) {
    const option = new Option(actual.toLocaleString("pt-BR") + "×", actual);
    option.dataset.nativeSpeed = "";
    option.disabled = true;
    speedControl.append(option);
  }
  speedControl.value = actual;
});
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
function showMovie(key, retry = false, advancing = false, useAlternate = false) {
  if (!key || (!retry && screenDialog.open && playingKey === key)) return;
  const movie = movies[key];
  if (!screenDialog.open && !history.state?.player) returnHash = "#" + movie.series;
  const focusTitle = advancing && (upNext.contains(document.activeElement) || document.activeElement === nextNow);
  hideUpNext();
  window.netLibrary?.savePosition();
  resetMedia();
  if (!retry || playingKey !== key) {
    player.defaultPlaybackRate = player.playbackRate = 1;
    speedControl.value = "1";
  }
  playingKey = key;
  const chapters = movie.chapters || [];
  $("chapter-control").hidden = !chapters.length;
  chapterControl.replaceChildren(...chapters.map((chapter,index) => {
    const seconds = Math.floor(chapter.start);
    const clock = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2,"0");
    return new Option(clock + " · " + chapter.title,index);
  }));
  chapterControl.disabled = true;
  $("next-loading").hidden = !advancing;
  if (movie.reviews === false) episodeReviews.close();
  else episodeReviews.open(key);
  player.replaceChildren();
  player.poster = "assets/" + movie.poster + ".webp";
  $("caption-choice").closest("label").hidden = !movie.captions;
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
  const special = movie.kind === "especial";
  $("rewind-video").textContent = movie.kind === "filme" ? "Recomeçar filme" : special ? "Recomeçar especial" : movie.number ? "Recomeçar episódio" : "Recomeçar trailer";
  $("auto-next").closest("label").hidden = !movie.next;
  $("play-next-bar").hidden = !movie.next;
  if (movie.next) {
    nextNow.href = "#" + movie.next;
    nextNow.setAttribute("aria-label", "Próximo episódio: " + movies[movie.next].title);
  } else {
    nextNow.removeAttribute("href");
    nextNow.removeAttribute("aria-label");
  }
  $("screen-kind").textContent = movie.label;
  const seriesTitle = catalog.series.find(series => series.id === movie.series).title;
  $("screen-series").textContent = seriesTitle;
  $("screen-series").href = "#" + movie.series;
  $("embedded-captions").hidden = !movie.captionsEmbedded;
  $("screen-title").textContent = movie.title;
  document.title = movie.title + " · " + seriesTitle + " | NetScape";
  if (focusTitle) $("screen-title").focus({preventScroll:true});
  player.setAttribute("aria-label", seriesTitle + " · " + movie.label + " · " + movie.title);
  screenDialog.classList.toggle("access-locked", movie.locked === true);
  $("film-access-notice").hidden = movie.locked !== true;
  if (movie.locked === true) {
    $("direct").removeAttribute("href");
    $("direct").hidden = true;
    if (!screenDialog.open) screenDialog.showModal();
    $("screen-title").focus({preventScroll: true});
    return;
  }
  const release = movie.releaseAsset === true && /^https:\/\/github\.com\/vitorjow-ui\/the-return-of-berin-hq\/releases\/download\/[a-z0-9.-]+\/[a-z0-9.-]+\.mp4$/.test(movie.path);
  const url = release ? movie.path : mediaRoot + movie.path;
  const direct = $("direct");
  direct.hidden = Boolean(movie.stream && !movie.download);
  direct.href = movie.download || url;
  direct.textContent = movie.id === "trailer-the-last-thief" ? "Baixar 4K original" : movie.download ? "Baixar vídeo em MP4" : "Abrir vídeo direto";
  const trailerCredit = $("trailer-music-credit");
  if (trailerCredit) trailerCredit.hidden = movie.musicCredit !== "The Summoning";
  const compatibilityModeAvailable = needsEpisode6Recovery();
  alternatePlayer = compatibilityModeAvailable && useAlternate;
  const switchSource = $("switch-ep6-source");
  switchSource.hidden = !compatibilityModeAvailable;
  switchSource.textContent = alternatePlayer ? "Usar versão compatível para iPhone" : "Trocar para vídeo original (1080p)";
  if (!screenDialog.open) screenDialog.showModal();
  if (!navigator.onLine) { showMediaError(); return; }
  if (compatibilityModeAvailable && !alternatePlayer) {
    loadStream(mediaRoot + "video/episodio-6-iphone/index.m3u8", mediaSession, false);
  } else if (movie.stream) {
    if (alternatePlayer) player.disableRemotePlayback = true;
    loadStream(url, mediaSession, alternatePlayer || special || movie.preferMse);
  } else {
    player.src = url;
    tryPlay();
  }
}
function hideMovie() {
  window.netLibrary?.savePosition();
  hideUpNext();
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
  if (!screenDialog.open) return;
  const movie = movies[playingKey];
  const next = movie?.next;
  if (!next) {
    $("back-series").hidden = !(movie?.number || movie?.kind === "especial");
    return;
  }
  // A native full-screen video sits above all page overlays.
  if (document.fullscreenElement === player) document.exitFullscreen().catch(() => {});
  else if (player.webkitDisplayingFullscreen) {
    try { player.webkitExitFullscreen?.(); } catch {}
  }
  stopCountdown();
  nextVideo.href = "#" + next;
  $("up-next-title").textContent = movies[next].title;
  upNext.hidden = false;
  const autoplay = $("auto-next").checked && !document.hidden && !episodeReviews.isEditing();
  $("up-next-announcement").textContent = autoplay
    ? "Próximo episódio: " + movies[next].title + ". Começa em " + nextProgress.max + " segundos."
    : "Próximo episódio: " + movies[next].title + ".";
  if (!autoplay) return;
  $("countdown").hidden = nextProgress.hidden = false;
  cancelNext.textContent = "Cancelar";
  const end = performance.now() + nextDelay;
  const tick = () => {
    const remaining = Math.max(0, end - performance.now());
    if (remaining === 0) {
      history.replaceState(history.state, "", "#" + next);
      showMovie(next, false, true);
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    $("countdown").textContent = "Começa em " + seconds + " s";
    nextProgress.value = remaining / 1000;
  };
  tick();
  countdown = setInterval(tick, 100);
});
cancelNext.onclick = () => {
  if (countdown === undefined) {
    hideUpNext();
    $("screen-title").focus({preventScroll:true});
  } else {
    stopCountdown();
    $("up-next-announcement").textContent = "Reprodução automática cancelada.";
  }
};
$("review-form").addEventListener("focusin", stopCountdown);
player.addEventListener("play", hideUpNext);
player.addEventListener("seeking", () => { if (!player.ended) hideUpNext(); });
player.addEventListener("canplay", () => { $("next-loading").hidden = true; });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopCountdown();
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
  if (link === nextNow) screenDialog.scrollTop = 0;
  showMovie(key, false, link === nextVideo || link === nextNow);
});
function updateNav() {
  const hash = location.hash || "#minisserie";
  document.querySelectorAll(".site-nav a").forEach((link) => {
    if (link.hash === hash || (hash.startsWith("#serie-") && link.hash === "#minisserie") || (hash.startsWith("#episodios/") && link.hash === "#episodios") || (hash.startsWith("#hqs/") && link.hash === "#hqs")) link.setAttribute("aria-current", "location");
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
  if (match) {
    try { readerModule = await import("./reader.js?v=hq-catalogo-1"); }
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
  // Push links keep the wire ID accepted by previously installed versions of the app.
  if (["video-episodio-1000","video-episodio-20270101"].includes(route) && movies["trailer-the-last-thief"]) { showMovie("trailer-the-last-thief"); return; }
  if (["video-episodio-1002", "video-episodio-1101"].includes(route) && movies["video-episodio-1001"]?.kind === "filme") {
    showMovie("video-episodio-1001");
    return;
  }
  if (["video-episodio-1000", "video-episodio-1001", "video-episodio-1002", "video-episodio-1101", "trailer-the-last-thief"].includes(route) && !Object.hasOwn(movies, route)) {
    if (screenDialog.open) hideMovie();
    location.replace("#serie-last-scape");
    return;
  }
  if (Object.hasOwn(movies, route)) { showMovie(route); return; }
  if (screenDialog.open) hideMovie();
  window.netLibrary?.showSection();
  const savedPoint = returnPoints.get(location.hash);
  if (savedPoint && (movies[previous.slice(1)] || previous.startsWith("#serie-") || previous.startsWith("#episodio-") || previous.startsWith("#hqs/"))) {
    window.scrollTo(0,savedPoint.offset);
    const link = savedPoint.link;
    const target = link.isConnected ? link : Array.from(document.links).find(a => a.hash === link.hash && a.offsetWidth);
    target?.focus({preventScroll:true});
  } else window.scrollTo(0,0);
}
$("back-series").onclick = event => {
  event.preventDefault();
  const series = movies[playingKey]?.series || "serie-berin";
  hideMovie();
  location.replace("#" + series);
};
addEventListener("hashchange", render);
render();
