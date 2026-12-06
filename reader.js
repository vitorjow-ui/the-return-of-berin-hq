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
export function updateResume() {
  $("resume").querySelector("span").textContent =
    hasRead || Object.keys(progress).length || saved
      ? "Continuar lendo"
      : "Começar a ler";
  $("resume").hash = "episodio-" + (saved + 1);
}
export async function openChapter(match) {
  active = false;
  clearTimeout(saveTimer);
  const token = ++generation;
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
$("back").onclick = () => navigate("hqs/serie-berin");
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

export function leaveReader() { saveReading(); ++generation; active = false; clearTimeout(saveTimer); }
