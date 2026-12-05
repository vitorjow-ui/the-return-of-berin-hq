"use strict";

(() => {
  const button = document.getElementById("push-toggle");
  const message = document.getElementById("push-status");
  const dialog = document.getElementById("push-settings");
  const api = "https://berin-avaliacoes.vitor-jow.chatgpt.site/push/";
  const tokenKey = "netscape-push-device";
  const activeKey = "netscape-push-active";
  const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let config;
  let current;
  let enabled = false;

  function paint(text) {
    message.textContent = text;
    button.textContent = enabled ? "Desativar avisos" : "Ativar avisos";
    document.getElementById("open-push").setAttribute("aria-label", enabled ? "Avisos de estreia ativos" : "Avisos de estreia");
  }
  function guidance() {
    if (isAppleMobile && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches)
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
  async function refresh() {
    const note = guidance();
    if (note) { button.hidden = true; paint(note); return; }
    button.hidden = false;
    button.disabled = true;
    try {
      const worker = await registration();
      current = await worker.pushManager.getSubscription();
      enabled = current && localStorage.getItem(activeKey) === current.endpoint;
      paint(enabled ? "Os avisos estão ativos neste aparelho." : "Receba um aviso quando sair um episódio novo, mesmo com o NetScape fechado.");
      if (!enabled) await getConfig();
    } catch {
      paint("Os avisos estão indisponíveis agora. Tente novamente em instantes.");
    } finally { button.disabled = false; }
  }
  document.getElementById("open-push").onclick = () => { dialog.showModal(); refresh(); };
  document.getElementById("close-push").onclick = () => dialog.close();
  button.onclick = async () => {
    button.disabled = true;
    try {
      const token = deviceToken();
      if (enabled) {
        const endpoint = current.endpoint;
        await update("DELETE",{endpoint},token);
        localStorage.removeItem(activeKey);
        enabled = false;
        await current.unsubscribe();
        current = null;
        paint("Avisos desativados neste aparelho.");
        return;
      }
      // Request permission directly from this click, especially in Safari.
      if (await Notification.requestPermission() !== "granted") {
        paint(guidance() || "Você pode ativar os avisos quando quiser.");
        return;
      }
      const {publicKey} = await getConfig();
      const worker = await navigator.serviceWorker.ready;
      current = await worker.pushManager.getSubscription();
      if (!current) {
        const bytes = Uint8Array.from(atob(publicKey.replace(/-/g,"+").replace(/_/g,"/")+"="), c => c.charCodeAt(0));
        current = await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      }
      await update("POST",current,token);
      localStorage.setItem(activeKey,current.endpoint);
      enabled = true;
      paint("Tudo pronto. Você receberá um aviso quando sair um episódio novo.");
    } catch {
      paint("Não foi possível atualizar os avisos. Confira a conexão e tente de novo.");
    } finally { button.disabled = false; }
  };
})();
