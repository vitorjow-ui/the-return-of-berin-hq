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
      const movie = movies[link.hash.slice(1)];
      const series = catalog.series.find(series => series.id === movie.series);
      byId("info-image").src = link.querySelector("img").dataset.src;
      byId("info-meta").textContent = series.title + " · " + movie.label + " · " + movie.duration;
      byId("info-title").textContent = title;
      byId("info-synopsis").textContent = link.querySelector(".description").textContent.trim();
      byId("info-play").href = link.hash;
      const comic = movie.hqUrl || (movie.hq ? "#" + movie.hq : null);
      byId("info-hq").hidden = !comic;
      if (comic) byId("info-hq").href = comic;
      else byId("info-hq").removeAttribute("href");
      dialog.showModal();
    };
    card.append(details);
  }
  byId("info-close").onclick = () => dialog.close();
  for (const id of ["info-hq","info-play"]) byId(id).addEventListener("click", () => dialog.close());
  window.addEventListener("hashchange", () => { if (dialog.open) dialog.close(); });
})();
