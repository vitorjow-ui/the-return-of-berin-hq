"use strict";

const episodeReviews = (() => {
  const root = document.getElementById("reviews");
  const field = id => document.getElementById("review-" + id);
  const form = field("form");
  const radios = [...form.elements.stars];
  const drafts = new Map();
  const number = new Intl.NumberFormat("pt-BR", {maximumFractionDigits:1});
  const date = new Intl.DateTimeFormat("pt-BR", {dateStyle:"short"});
  const storageKey = "berin-review-key-v1";
  const cardRequests = new Map();
  let active, key;

  function ratingSummary({total, average}) {
    return total === 0 ? "Sem avaliações" :
      "★ " + number.format(average) + "/5 · " + total.toLocaleString("pt-BR") +
      (total === 1 ? " avaliação" : " avaliações");
  }

  async function loadCard(card) {
    const episode = card.dataset.ratingEpisode;
    cardRequests.get(episode)?.abort();
    const controller = new AbortController();
    cardRequests.set(episode, controller);
    try {
      const data = await api({episode, controller}, {publicRead:true});
      if (controller.signal.aborted) return;
      card.textContent = ratingSummary(data);
      card.toggleAttribute("data-rated", data.total > 0);
    } catch {
      if (!controller.signal.aborted) {
        card.textContent = "Avaliações indisponíveis";
        card.removeAttribute("data-rated");
      }
    } finally {
      if (cardRequests.get(episode) === controller) cardRequests.delete(episode);
    }
  }

  const visible = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      visible.unobserve(entry.target);
      loadCard(entry.target);
    }
  });
  document.querySelectorAll("[data-rating-episode]").forEach(card => visible.observe(card));
  function voterKey() {
    if (key) return key;
    try { key = localStorage.getItem(storageKey); } catch {}
    if (!/^[a-f0-9]{64}$/.test(key || "")) {
      key = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2,"0")).join("");
      try { localStorage.setItem(storageKey,key); } catch {}
    }
    return key;
  }
  function draft() {
    const stars = form.elements.stars.value;
    return {stars:stars === "" ? null : Number(stars), comment:field("comment").value};
  }
  function paint() {
    const selected = draft().stars;
    radios.forEach((radio,index) => radio.parentElement.classList.toggle("filled",
      selected !== null && (index === 0 ? selected === 0 : index <= selected)));
    field("choice").textContent = selected === null ? "" : selected + " de 5";
  }
  function fill(value) {
    radios.forEach(radio => { radio.checked = value?.stars === Number(radio.value); });
    field("comment").value = value?.comment ?? "";
    paint();
  }
  form.addEventListener("input", () => {
    if (active) drafts.set(active.episode,draft());
    paint();
  });
  async function api(view,{before,body,publicRead = false} = {}) {
    const url = new URL("https://berin-avaliacoes.vitor-jow.chatgpt.site/episodios/" + view.episode + "/avaliacoes");
    if (before) url.searchParams.set("antes",before);
    const headers = publicRead ? {} : {"X-Review-Key":voterKey()};
    if (body) headers["Content-Type"] = "application/json";
    const response = await fetch(url, {
      method:body ? "POST" : "GET", headers, body:body ? JSON.stringify(body) : undefined,
      credentials:"omit", signal:body ? undefined : view.controller.signal
    });
    if (!response.ok) throw Error("Falha ao acessar as avaliações.");
    return response.json();
  }
  function addComments(comments) {
    for (const item of comments) {
      const li = document.createElement("li");
      const score = document.createElement("strong");
      score.className = "review-entry-score";
      score.textContent = "★ " + item.stars + "/5";
      const time = document.createElement("time");
      time.dateTime = new Date(item.created).toISOString();
      time.textContent = date.format(item.created);
      const comment = document.createElement("p");
      comment.textContent = item.comment;
      li.append(score,time,comment);
      field("list").append(li);
    }
  }
  async function refresh(view, {more = false, message = ""} = {}) {
    field("retry").hidden = true;
    field("more").disabled = true;
    if (!more) field("fields").disabled = true;
    try {
      const data = await api(view,{before:more ? view.next : null});
      if (view !== active) return;
      field("score").textContent = ratingSummary(data);
      if (!more) {
        field("list").replaceChildren();
        fill(drafts.get(view.episode) ?? data.own);
        field("submit").textContent = data.own ? "Atualizar avaliação" : "Publicar avaliação";
      }
      addComments(data.comments);
      view.next = data.next;
      field("empty").hidden = field("list").childElementCount > 0;
      field("more").hidden = !view.next;
      field("status").textContent = message;
      field("fields").disabled = false;
    } catch {
      if (view !== active) return;
      field("status").textContent = [message, "Não foi possível carregar as avaliações."].filter(Boolean).join(" ");
      field("retry").hidden = more;
    } finally {
      if (active === view) field("more").disabled = false;
    }
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const view = active;
    if (!view || view.saving || !form.reportValidity()) return;
    const body = draft();
    drafts.set(view.episode,body);
    view.saving = true;
    field("fields").disabled = true;
    field("status").textContent = "Enviando…";
    try {
      const result = await api(view,{body});
      if (!result.saved) throw Error("Publicação pendente.");
      const card = document.querySelector(`[data-rating-episode="${view.episode}"]`);
      if (card) loadCard(card);
      if (drafts.get(view.episode) === body) drafts.delete(view.episode);
      if (active === view) await refresh(view,{message:"Sua avaliação foi publicada."});
      else if (active?.episode === view.episode) await refresh(active);
    } catch {
      if (active === view) {
        field("status").textContent = "Não foi possível publicar. Sua avaliação está aqui para você tentar de novo.";
        field("fields").disabled = false;
      }
    } finally { view.saving = false; }
  });
  field("more").onclick = () => { if (active?.next) refresh(active,{more:true}); };
  field("retry").onclick = () => { if (active) refresh(active); };
  function close() {
    active?.controller.abort();
    active = null;
    root.hidden = true;
  }
  function open(movie) {
    close();
    const episode = movie === "trailer" ? movie : /^video-episodio-(\d+)$/.exec(movie)?.[1];
    if (!episode) return;
    document.getElementById("reviews-title").textContent = episode === "trailer" ? "Avaliações do trailer" : "Avaliações do episódio";
    active = {episode,controller:new AbortController(),next:null,saving:false};
    fill(drafts.get(active.episode));
    field("score").textContent = "";
    field("list").replaceChildren();
    field("more").hidden = field("empty").hidden = true;
    field("status").textContent = "Carregando avaliações…";
    root.hidden = false;
    refresh(active);
  }
  return {open,close,isEditing:() => Boolean(active && (active.saving || drafts.has(active.episode) || form.contains(document.activeElement)))};
})();
