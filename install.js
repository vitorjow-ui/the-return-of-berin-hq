"use strict";

(() => {
  const welcome = document.getElementById("welcome");
  const guide = document.getElementById("install-guide");
  const installHelp = document.getElementById("install-help");
  const installButtons = document.querySelectorAll("[data-install]");
  const standalone = matchMedia("(display-mode: standalone)");
  const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const firstVisitKey = "netscape-tour-seen";
  let promptEvent;
  let prompting = false;
  let installed = false;

  const steps = [...welcome.querySelectorAll("[data-tour-step]")];
  const titles = ["Instale o NetScape", "Escolha o que assistir", "Deixe o NetScape do seu jeito"];
  const heading = document.getElementById("tour-heading");
  const progress = document.getElementById("tour-progress");
  const next = document.getElementById("tour-next");
  const back = document.getElementById("tour-back");
  let firstStep = 0;
  let currentStep = 0;
  const appIsOpen = () => installed || standalone.matches || navigator.standalone === true;

  function selectStep(index) {
    currentStep = index;
    heading.textContent = titles[index];
    steps.forEach((section, position) => { section.hidden = position !== index; });
    progress.max = steps.length - firstStep;
    progress.value = index - firstStep + 1;
    back.hidden = index === firstStep;
    next.textContent = ["Conhecer o app", "Próximo", "Abrir catálogo"][index];
    next.classList.toggle("primary", index > 0);
    next.classList.toggle("secondary", index === 0);
    document.getElementById("tour-skip").hidden = index === steps.length - 1;
    heading.focus({preventScroll:true});
    welcome.scrollTop = 0;
  }

  function openTour(start) {
    firstStep = start;
    welcome.showModal();
    selectStep(start);
  }

  function updateInstallButtons() {
    const active = appIsOpen();
    installButtons.forEach(button => { button.hidden = active; });
    if (!active || !welcome.open || firstStep !== 0) return;
    firstStep = 1;
    selectStep(Math.max(1, currentStep));
  }

  function showInstallGuide() {
    if (isAppleMobile) {
      installHelp.textContent = "Abra este link no Safari. Toque em Compartilhar, escolha Adicionar à Tela de Início e confirme em Adicionar.";
    } else if (/Android/.test(navigator.userAgent)) {
      installHelp.textContent = "Abra este link no Chrome. Toque no menu ⋮ e escolha Instalar aplicativo ou Adicionar à tela inicial. Depois, confirme.";
    } else {
      installHelp.textContent = "No Chrome ou Edge, use o ícone de instalação na barra de endereço ou procure Instalar NetScape no menu do navegador. No Safari do Mac, escolha Arquivo e depois Adicionar ao Dock.";
    }
    guide.showModal();
  }

  async function installApp() {
    if (appIsOpen() || prompting || guide.open) return;
    if (promptEvent) {
      const event = promptEvent;
      promptEvent = null;
      prompting = true;
      try {
        await event.prompt();
        await event.userChoice;
        return;
      } catch {
        if (appIsOpen()) return;
      } finally {
        prompting = false;
      }
    }
    showInstallGuide();
  }

  installButtons.forEach(button => { button.onclick = installApp; });
  standalone.addEventListener("change", updateInstallButtons);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    promptEvent = null;
    if (guide.open) guide.close();
    updateInstallButtons();
  });

  document.getElementById("dismiss-guide").onclick = () => guide.close();
  document.getElementById("tour-replay").onclick = () => openTour(1);
  document.getElementById("tour-skip").onclick = () => welcome.close();
  back.onclick = () => selectStep(currentStep - 1);
  next.onclick = () => {
    if (currentStep === steps.length - 1) welcome.close();
    else selectStep(currentStep + 1);
  };
  welcome.addEventListener("close", () => {
    try { localStorage.setItem(firstVisitKey, "1"); } catch {}
  });

  let seen = false;
  try { seen = Boolean(localStorage.getItem(firstVisitKey)); } catch {}
  if (!seen && (!location.hash || location.hash === "#minisserie")) openTour(appIsOpen() ? 1 : 0);
  updateInstallButtons();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
