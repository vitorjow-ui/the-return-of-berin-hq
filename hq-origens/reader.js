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
for (let n = 1; n <= total; n++) picker.add(new Option("Episódio " + two(n), String(n)));
let current = 1;
function render() {
  const match = location.hash.match(/^#ep-(\d{1,2})$/);
  if (match && +match[1] >= 1 && +match[1] <= total) current = +match[1];
  else if (location.hash === "#extras") return;
  else current = 1;
  const n = current;
  picker.value = String(n);
  title.textContent = "Episódio " + two(n) + " de " + total;
  panel.alt = "HQ Berin Origens, episódio " + two(n);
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
