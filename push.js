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
  const renewalText = "A inscrição deste aparelho expirou. Reative os avisos para receber as próximas estreias.";
  const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let config;
  let current;
  let enabled = false;
  let needsRenewal = false;
  let subscriptionCheck;
  let waitingForDialog = false;
  let inviting = false;
  let busy = false;

  function paint(text) {
    message.textContent = text;
    button.textContent = enabled ? "Desativar avisos" : needsRenewal ? "Reativar avisos" : "Ativar avisos";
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
  async function requestSubscription(method, subscription, token, path = "subscription") {
    const response = await fetch(api+path,{
      method, headers:{"Content-Type":"application/json"}, body:JSON.stringify({subscription,token}),
    });
    if (!response.ok) throw Error("subscription");
    return response.json();
  }
  async function registration() {
    return await navigator.serviceWorker.getRegistration() || await navigator.serviceWorker.register("./sw.js");
  }
  function wantsAlerts() {
    const choice = localStorage.getItem(preferenceKey);
    return choice !== "off" && choice !== "later" && (choice === "on" || Boolean(localStorage.getItem(activeKey)));
  }
  async function checkSubscription() {
    const worker = await registration();
    current = await worker.pushManager.getSubscription();
    const optedIn = wantsAlerts();
    enabled = Boolean(optedIn && current && localStorage.getItem(activeKey) === current.endpoint);
    needsRenewal = false;
    if (!optedIn) return;
    const token = localStorage.getItem(tokenKey);
    if (!current || !token) {
      enabled = false;
      needsRenewal = true;
      return;
    }
    const status = await requestSubscription("POST",{endpoint:current.endpoint},token,"subscription/status");
    enabled = status.active === true;
    needsRenewal = !enabled;
  }
  function readSubscription() {
    if (!subscriptionCheck) subscriptionCheck = checkSubscription().finally(() => { subscriptionCheck = null; });
    return subscriptionCheck;
  }
  async function enable(token) {
    const {publicKey} = await getConfig();
    const worker = await navigator.serviceWorker.ready;
    current = await worker.pushManager.getSubscription();
    if (needsRenewal && current) {
      await current.unsubscribe();
      current = await worker.pushManager.getSubscription();
      if (current) throw Error("renewal");
    }
    if (!current) {
      const bytes = Uint8Array.from(atob(publicKey.replace(/-/g,"+").replace(/_/g,"/")+"="), c => c.charCodeAt(0));
      current = await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
    }
    await requestSubscription("POST",current,token);
    localStorage.setItem(activeKey,current.endpoint);
    localStorage.setItem(preferenceKey,"on");
    enabled = true;
    needsRenewal = false;
  }
  async function refresh() {
    const note = guidance();
    if (note) { button.hidden = true; paint(note); return; }
    button.hidden = false;
    button.disabled = true;
    try {
      await readSubscription();
      paint(enabled ? activeText : needsRenewal ? renewalText : invitationText);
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

  function waitForOpenDialog() {
    const open = document.querySelector("dialog[open]");
    if (!open) return false;
    if (open !== dialog && !waitingForDialog) {
      waitingForDialog = true;
      open.addEventListener("close",() => {
        waitingForDialog = false;
        offerRenewal();
      },{once:true});
    }
    return true;
  }
  async function offerRenewal() {
    if (document.hidden || busy || !navigator.onLine || !wantsAlerts() || waitForOpenDialog()) return;
    const note = guidance();
    if (note && window.Notification?.permission !== "denied") return;
    try {
      if (!note) await readSubscription();
    } catch { return; }
    if ((!note && !needsRenewal) || document.hidden || busy || !wantsAlerts() || waitForOpenDialog()) return;
    inviting = false;
    later.hidden = false;
    button.hidden = Boolean(note);
    button.disabled = false;
    paint(note || renewalText);
    dialog.showModal();
    if (!note) getConfig().catch(() => {});
  }
  addEventListener("pageshow",offerRenewal);
  addEventListener("online",offerRenewal);
  document.addEventListener("visibilitychange",offerRenewal);

  async function offerAfterInstall() {
    if (!isAndroid || busy || guidance() || !navigator.onLine || (location.hash && location.hash !== "#minisserie")) return;
    if (wantsAlerts()) return offerRenewal();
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
        await requestSubscription("DELETE",{endpoint},token);
        localStorage.removeItem(activeKey);
        localStorage.setItem(preferenceKey,"off");
        enabled = false;
        needsRenewal = false;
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
