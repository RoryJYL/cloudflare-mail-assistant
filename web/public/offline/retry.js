let locale;
try {
  locale = localStorage.getItem("mail-assistant:locale");
} catch {}
const copy = {
  en: {
    title: "Can’t connect to your mailbox",
    detail: "Check your connection. This page reconnects on its own. Mail is not stored offline.",
    action: "Reconnect",
  },
  "zh-TW": {
    title: "暫時無法連線至信箱",
    detail: "請檢查網路連線。恢復後會自動重新連線，郵件不會離線儲存。",
    action: "重新連線",
  },
};
const tag = locale || navigator.languages.find((item) => /^(zh|en)/i.test(item)) || "zh-CN";
const language = /^en/i.test(tag) ? "en" : /^zh-(tw|hk|mo|hant)/i.test(tag) ? "zh-TW" : "zh-CN";
const button = document.querySelector("button");
if (copy[language]) {
  document.documentElement.lang = language;
  document.querySelector("h1").textContent = copy[language].title;
  document.querySelector("p").textContent = copy[language].detail;
  button.textContent = copy[language].action;
}

const delays = [1, 2, 4, 8, 15, 30, 60, 60, 60, 60];
let timer;
let attempt = 0;
let checking = false;

function reopen() {
  clearTimeout(timer);
  if (location.pathname === "/dashboard/offline/") location.replace("/dashboard/messages");
  else location.reload();
}

function isGatewayFailure(status) {
  return status === 502 || status === 504 || (status >= 520 && status <= 530);
}

async function isReachable() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const { status } = await fetch("/dashboard/", {
      method: "HEAD",
      cache: "no-store",
      credentials: "same-origin",
      redirect: "manual",
      signal: controller.signal,
    });
    return !isGatewayFailure(status);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function schedule() {
  clearTimeout(timer);
  if (document.hidden || attempt >= delays.length) return;
  timer = setTimeout(probe, delays[attempt] * 1000);
  attempt += 1;
}

async function probe() {
  if (checking) return;
  checking = true;
  const reachable = await isReachable();
  checking = false;
  if (reachable) reopen();
  else schedule();
}

function restart() {
  if (document.hidden) return;
  attempt = 0;
  schedule();
}

button.addEventListener("click", reopen);
window.addEventListener("online", restart);
document.addEventListener("visibilitychange", restart);
const [entry] = performance.getEntriesByType("navigation");
attempt = entry?.type === "reload" ? 3 : 0;
schedule();
