"use strict";

(() => {
  const button = document.getElementById("push-toggle");
  const message = document.getElementById("push-status");
  const dialog = document.getElementById("push-settings");
  const later = document.getElementById("push-later");
  const close = document.getElementById("close-push");
  const welcome = document.getElementById("welcome");
  const bell = document.getElementById("open-push");
  const standalone = matchMedia("(display-mode: standalone)");
  const isAndroid = /Android/i.test(navigator.userAgent);
  const api = "https://berin-avaliacoes.vitor-jow.chatgpt.site/push/";
  const tokenKey = "netscape-push-device";
  const activeKey = "netscape-push-active";
  const preferenceKey = "netscape-push-preference";
  const invitationText = "Receba um aviso quando sair um episódio novo, mesmo com o NetScape fechado.";
  const activeText = "Os avisos estão ativos neste aparelho.";
  const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let config;
  let current;
  let enabled = false;
  let inviting = false;
  let busy = false;

  function paint(text) {
    message.textContent = text;
    button.textContent = enabled ? "Desativar avisos" : "Ativar avisos";
    bell.setAttribute("aria-label", enabled ? "Avisos de estreia ativos" : "Avisos de estreia");
  }
  function guidance() {
    if (isAppleMobile && !navigator.standalone && !standalone.matches)
      return "Adicione o NetScape à Tela de Início pelo Safari. Depois, abra o app instalado e ative os avisos aqui.";
    if (!("PushManager" in window && "Notification" in window && "serviceWorker" in navigator))
      return "Este navegador não oferece avisos do NetScape. Tente usar o Chrome, Edge, Firefox ou o app instalado pelo Safari.";
    if (Notification.permission === "denied")
      return "As notificações estão bloqueadas. Libere a permissão nas configurações do navegador e volte aqui.";
    return "";
  }
  function getConfig() {
    if (!config) config = fetch(api+"config").then(response => {
      if (!response.ok) throw Error("config");
      return response.json();
    }).catch(error => { config = null; throw error; });
    return config;
  }
  function deviceToken() {
    let token = localStorage.getItem(tokenKey);
    if (!token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,"0")).join("");
      localStorage.setItem(tokenKey,token);
    }
    return token;
  }
  async function update(method, subscription, token) {
    const response = await fetch(api+"subscription",{
      method, headers:{"Content-Type":"application/json"}, body:JSON.stringify({subscription,token}),
    });
    if (!response.ok) throw Error("subscription");
  }
  async function registration() {
    return await navigator.serviceWorker.getRegistration() || await navigator.serviceWorker.register("./sw.js");
  }
  async function readSubscription() {
    const worker = await registration();
    current = await worker.pushManager.getSubscription();
    enabled = Boolean(current && localStorage.getItem(activeKey) === current.endpoint);
  }
  async function enable(token) {
    const {publicKey} = await getConfig();
    const worker = await navigator.serviceWorker.ready;
    current = await worker.pushManager.getSubscription();
    if (!current) {
      const bytes = Uint8Array.from(atob(publicKey.replace(/-/g,"+").replace(/_/g,"/")+"="), c => c.charCodeAt(0));
      current = await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
    }
    await update("POST",current,token);
    localStorage.setItem(activeKey,current.endpoint);
    localStorage.setItem(preferenceKey,"on");
    enabled = true;
  }
  async function refresh() {
    const note = guidance();
    if (note) { button.hidden = true; paint(note); return; }
    button.hidden = false;
    button.disabled = true;
    try {
      await readSubscription();
      paint(enabled ? activeText : invitationText);
      if (!enabled) await getConfig();
    } catch {
      paint("Os avisos estão indisponíveis agora. Tente novamente em instantes.");
    } finally { button.disabled = false; }
  }
  bell.onclick = () => {
    inviting = false;
    later.hidden = true;
    dialog.showModal();
    refresh();
  };
  later.onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    if (inviting && !enabled && !busy) localStorage.setItem(preferenceKey,"later");
    inviting = false;
    later.hidden = true;
    later.disabled = false;
  });

  async function offerAfterInstall() {
    if (!isAndroid || busy || guidance() || !navigator.onLine || (location.hash && location.hash !== "#minisserie")) return;
    if (welcome.open) {
      welcome.addEventListener("close",offerAfterInstall,{once:true});
      return;
    }
    if (document.querySelector("dialog[open]")) return;
    const choice = localStorage.getItem(preferenceKey);
    const optedOutBeforeUpdate = !choice && localStorage.getItem(tokenKey) && !localStorage.getItem(activeKey);
    if (choice === "later" || choice === "off" || optedOutBeforeUpdate) return;
    busy = true;
    try {
      await readSubscription();
      if (enabled) { paint(activeText); return; }
      if (Notification.permission === "granted") {
        await enable(deviceToken());
        paint(activeText);
        return;
      }
    } catch {
      // If the browser needs a user gesture to subscribe, offer the manual action.
    } finally { busy = false; }
    if (document.querySelector("dialog[open]") || (location.hash && location.hash !== "#minisserie")) return;
    inviting = true;
    later.hidden = false;
    button.disabled = false;
    paint(invitationText);
    dialog.showModal();
  }
  if (isAndroid) {
    addEventListener("appinstalled",offerAfterInstall);
    if (standalone.matches) offerAfterInstall();
  }
  close.onclick = () => dialog.close();
  button.onclick = async () => {
    if (busy) return;
    const fromInstall = inviting && !enabled;
    busy = true;
    button.disabled = later.disabled = true;
    if (fromInstall) {
      // Close our invitation, but keep the browser prompt inside this click.
      inviting = false;
      dialog.close();
    }
    try {
      const token = deviceToken();
      if (enabled) {
        const endpoint = current.endpoint;
        await update("DELETE",{endpoint},token);
        localStorage.removeItem(activeKey);
        localStorage.setItem(preferenceKey,"off");
        enabled = false;
        await current.unsubscribe();
        current = null;
        paint("Avisos desativados neste aparelho.");
        return;
      }
      // Ask from this click when the browser has not granted permission yet.
      if (Notification.permission !== "granted" && await Notification.requestPermission() !== "granted") {
        if (fromInstall) localStorage.setItem(preferenceKey,"later");
        paint(guidance() || "Você pode ativar os avisos quando quiser.");
        return;
      }
      await enable(token);
      later.hidden = true;
      paint("Tudo pronto. Você receberá um aviso quando sair um episódio novo.");
    } catch {
      paint("Não foi possível atualizar os avisos. Confira a conexão e tente de novo.");
    } finally {
      busy = false;
      button.disabled = later.disabled = false;
    }
  };
})();
