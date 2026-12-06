const total = 40;
const two = n => String(n).padStart(2, "0");
const hash = n => "#ep-" + two(n);
const file = n => two(n) + ".webp";
const byId = id => document.getElementById(id);
const picker = byId("episodio");
const panel = byId("painel");
const title = byId("titulo-episodio");
const prev = byId("anterior");
const next = byId("proximo");
for (let n = 1; n <= total; n++) picker.add(new Option("Capítulo " + two(n), String(n)));
let current = 1;
try {
  const saved = Number(localStorage.getItem("berin-origens-chapter"));
  if (Number.isInteger(saved) && saved >= 1 && saved <= total) current = saved;
} catch {}
function render() {
  const extras = location.hash === "#extras";
  byId("chapter-view").hidden = extras;
  byId("extras").hidden = !extras;
  if (extras) {
    byId("retomar-hq").href = hash(current);
    document.title = "Guia de personagens · Berin Origens | NetScape";
    return;
  }
  const match = location.hash.match(/^#ep-(\d{1,2})$/);
  if (match && +match[1] >= 1 && +match[1] <= total) current = +match[1];
  const n = current;
  try { localStorage.setItem("berin-origens-chapter", String(n)); } catch {}
  byId("catalog-chapters").href = "../?estreia=hq-catalogo#hqs/serie-berin-origens/" + Math.ceil(n/10);
  picker.value = String(n);
  title.textContent = "Capítulo " + two(n) + " de " + total;
  document.title = "Capítulo " + two(n) + " · Berin Origens | NetScape";
  panel.alt = "HQ Berin Origens, capítulo " + two(n);
  panel.setAttribute("src", file(n));
  byId("painel-link").href = file(n);
  byId("ampliar").href = file(n);
  prev.hidden = n === 1;
  if (n > 1) prev.href = hash(n - 1);
  next.href = n === total ? "#extras" : hash(n + 1);
  next.textContent = n === total ? "Guia de personagens ↓" : "Próximo →";
}
function goto(n) {
  location.hash = hash(n);
  render();
  picker.scrollIntoView({block:"start"});
}
picker.addEventListener("change", () => goto(Number(picker.value)));
for (const [a, dir] of [[prev,-1],[next,1]]) a.addEventListener("click", e => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.hash === "#extras") return;
  e.preventDefault();
  goto(current + dir);
});
addEventListener("hashchange", render);
render();
