"use strict";

(() => {
  const byId = id => document.getElementById(id);
  const dialog = byId("episode-info");
  for (const card of document.querySelectorAll(".video-card[data-kind='episodio']")) {
    const link = card.querySelector(".card-link");
    const title = link.querySelector("h3").textContent;
    const details = document.createElement("button");
    details.className = "episode-details";
    details.textContent = "Detalhes";
    details.setAttribute("aria-label", "Detalhes de " + title);
    details.onclick = () => {
      byId("info-image").src = link.querySelector("img").dataset.src;
      byId("info-meta").textContent = link.querySelector(".overline").textContent + " · " + link.querySelector(".duration").textContent.trim();
      byId("info-title").textContent = title;
      byId("info-synopsis").textContent = link.querySelector(".description").textContent.trim();
      byId("info-play").href = link.hash;
      byId("info-hq").href = "#" + movies[link.hash.slice(1)].hq;
      dialog.showModal();
    };
    card.append(details);
  }
  byId("info-close").onclick = () => dialog.close();
  for (const id of ["info-hq","info-play"]) byId(id).addEventListener("click", () => dialog.close());
  window.addEventListener("hashchange", () => { if (dialog.open) dialog.close(); });
})();
