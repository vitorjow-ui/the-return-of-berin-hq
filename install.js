"use strict";

(() => {
  const install = document.getElementById("install");
  const guide = document.getElementById("install-guide");
  const standalone = matchMedia("(display-mode: standalone)");
  let promptEvent;
  const update = () => { install.hidden = standalone.matches || navigator.standalone === true; };
  update();
  standalone.addEventListener("change", update);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    install.hidden = true;
    if (guide.open) guide.close();
  });
  install.onclick = async () => {
    if (promptEvent) {
      const event = promptEvent;
      promptEvent = null;
      try {
        await event.prompt();
        await event.userChoice;
        return;
      } catch {}
    }
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    document.getElementById("install-help").textContent = ios
      ? "Abra este site no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início."
      : /Android/.test(navigator.userAgent)
        ? "No Chrome, abra o menu ⋮ e escolha Instalar aplicativo ou Adicionar à tela inicial, se disponível."
        : "No celular, abra este site no Chrome ou Safari e toque em Instalar app. No computador, procure a opção de instalação na barra de endereço do Chrome ou Edge.";
    guide.showModal();
  };
  document.getElementById("dismiss-guide").onclick = () => guide.close();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
