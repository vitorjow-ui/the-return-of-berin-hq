"use strict";

(() => {
  const byId = id => document.getElementById(id);
  const features = [
    {
      lines: ["O Preço de", "um Deus"], meta: "Episódio 05 · 21min42s · Fantasia sombria",
      synopsis: byId("feature-synopsis").textContent,
      image: "berin-chave", mobile: "berin-chave-mobile",
      play: ["video-episodio-5", "Assistir ao episódio"], extra: ["episodio-5", "Ler a HQ"],
    },
    {
      lines: ["The Return", "of Berin"], meta: "Minissérie animada · 5 episódios · Full HD",
      synopsis: "Um mago e um deus do caos despertam o único ladrão capaz de desafiar os dois.",
      image: "ritual", play: ["video-episodio-1", "Começar a série"], extra: ["episodios", "Ver episódios"],
    },
    {
      lines: ["Trailer", "oficial"], meta: "The Return of Berin · 1 min · Full HD",
      synopsis: "Do despertar de Berin às sete fechaduras de Varrock, em um minuto de aventura.",
      image: "preco-de-um-deus", play: ["trailer", "Ver trailer"], extra: ["video-episodio-1", "Ver episódio 1"],
    },
  ];
  const controls = [...document.querySelectorAll("[data-feature]")];
  for (const control of controls) {
    control.onclick = () => {
      const feature = features[Number(control.dataset.feature)];
      controls.forEach(button => button.setAttribute("aria-pressed", String(button === control)));
      byId("feature-mobile").srcset = "assets/" + (feature.mobile || feature.image) + ".webp";
      byId("feature-art").src = "assets/" + feature.image + ".webp";
      const title = byId("hero-title");
      title.firstElementChild.textContent = feature.lines[0];
      title.lastElementChild.textContent = feature.lines[1];
      byId("feature-meta").textContent = feature.meta;
      byId("feature-synopsis").textContent = feature.synopsis;
      byId("feature-play").href = "#" + feature.play[0];
      byId("feature-play").querySelector("span").textContent = feature.play[1];
      byId("feature-extra").href = "#" + feature.extra[0];
      byId("feature-extra").textContent = feature.extra[1];
    };
  }

  const dialog = byId("episode-info");
  for (const card of document.querySelectorAll(".video-card[data-kind='episodio']")) {
    const link = card.querySelector(".card-link");
    const title = link.querySelector("h3").textContent;
    const details = document.createElement("button");
    details.className = "episode-details";
    details.textContent = "Detalhes";
    details.setAttribute("aria-label", "Detalhes de " + title);
    details.onclick = () => {
      byId("info-image").src = link.querySelector("img").src;
      byId("info-meta").textContent = link.querySelector(".overline").textContent + " · " + link.querySelector(".duration").textContent.trim();
      byId("info-title").textContent = title;
      byId("info-synopsis").textContent = link.querySelector(".description").textContent.trim();
      byId("info-play").href = link.hash;
      byId("info-hq").href = link.hash.replace("#video-", "#");
      dialog.showModal();
    };
    card.append(details);
  }
  byId("info-close").onclick = () => dialog.close();
  for (const id of ["info-hq","info-play"]) byId(id).addEventListener("click", () => dialog.close());
  window.addEventListener("hashchange", () => { if (dialog.open) dialog.close(); });
})();
