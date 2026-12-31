import { useSyncExternalStore } from "react";
import { watchSession } from "./session";
import { hasUnsavedWork } from "./unsaved-work";
import { navigate } from "./url-state";

interface InstallRequest extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface LaunchQueue {
  setConsumer(consumer: (launch: { targetURL?: string }) => void): void;
}

const UPDATE_INTERVAL_MS = 60 * 60_000;
const COMPARE_TIMEOUT_MS = 3_000;
const DOCK_SAFARI_VERSION = 17;

const initial = {
  offline: false,
  standalone: false,
  installed: false,
  update: false,
  dismissed: false,
};
let state = initial;
const subscribers = new Set<() => void>();
let installRequest: InstallRequest | undefined;

function publish(patch: Partial<typeof state>) {
  state = { ...state, ...patch };
  for (const notify of subscribers) notify();
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}

export function useAppStatus() {
  return useSyncExternalStore(subscribe, () => state);
}

export type InstallTarget = "ios" | "mac" | "android" | "desktop";

function detectInstallTarget(): InstallTarget {
  const { userAgent, vendor, maxTouchPoints } = navigator;
  const mac = userAgent.includes("Macintosh");
  if (/iPhone|iPad|iPod/.test(userAgent) || (mac && maxTouchPoints > 1)) return "ios";
  if (userAgent.includes("Android")) return "android";
  const safari = vendor.startsWith("Apple") && /Version\/(\d+)/.exec(userAgent);
  return mac && safari && Number(safari[1]) >= DOCK_SAFARI_VERSION ? "mac" : "desktop";
}

export function useInstallTarget(): InstallTarget | undefined {
  const { installed, standalone } = useAppStatus();
  if (!import.meta.env.PROD || !window.isSecureContext || !("serviceWorker" in navigator)) return;
  return installed || standalone ? undefined : detectInstallTarget();
}

export async function promptInstall(): Promise<boolean> {
  const request = installRequest;
  if (!request) return false;
  installRequest = undefined;
  try {
    await request.prompt();
    const { outcome } = await request.userChoice;
    if (outcome === "accepted") publish({ installed: true });
    return true;
  } catch {
    return false;
  }
}

export function showUpdate() {
  publish({ dismissed: false });
}

export function hideUpdate() {
  publish({ dismissed: true });
}

export function applyUpdate() {
  if (!state.offline && !hasUnsavedWork()) window.location.reload();
}

export async function setUnreadBadge(count: number): Promise<void> {
  try {
    if (count > 0) {
      if (state.standalone) await navigator.setAppBadge?.(count);
    } else {
      await navigator.clearAppBadge?.();
    }
  } catch {}
}

function releaseFiles(): string[] {
  return Array.from(
    document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
      'script[type="module"][src], link[rel="stylesheet"][href]',
    ),
    (element) => new URL("src" in element ? element.src : element.href).pathname,
  ).filter((path) => path.startsWith("/dashboard/assets/"));
}

function matchesRelease(worker: ServiceWorker, files: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const settle = (matches: boolean) => {
      clearTimeout(timer);
      port1.close();
      resolve(matches);
    };
    const timer = setTimeout(settle, COMPARE_TIMEOUT_MS, true);
    port1.onmessage = ({ data }) => settle(data !== false);
    worker.postMessage({ type: "COMPARE_RELEASE", files }, [port2]);
  });
}

function watchUpdates(registration: ServiceWorkerRegistration) {
  let checkedAt = Date.now();
  const check = () => {
    if (document.hidden || state.offline || Date.now() - checkedAt < UPDATE_INTERVAL_MS) return;
    checkedAt = Date.now();
    void registration.update().catch(() => {});
  };
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  window.addEventListener("online", check);
}

function startServiceWorker() {
  const files = releaseFiles();
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const { controller } = navigator.serviceWorker;
    if (!controller) return;
    void matchesRelease(controller, files).then((current) => {
      if (controller !== navigator.serviceWorker.controller) return;
      publish({ update: !current, dismissed: false });
    });
  });
  const register = () => {
    void navigator.serviceWorker
      .register("/dashboard/sw.js", { scope: "/dashboard/", updateViaCache: "none" })
      .then(watchUpdates)
      .catch(() => {});
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

function watchLaunches() {
  const { launchQueue } = window as Window & { launchQueue?: LaunchQueue };
  if (!launchQueue) return;
  const opened = window.location.href;
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  let initialLaunch = true;
  launchQueue.setConsumer(({ targetURL }) => {
    const replayed = initialLaunch && (targetURL === opened || entry?.type !== "navigate");
    initialLaunch = false;
    if (!targetURL || replayed) return;
    const target = new URL(targetURL);
    if (target.origin !== window.location.origin || !target.pathname.startsWith("/dashboard/")) {
      return;
    }
    navigate(`${target.pathname}${target.search}`);
  });
}

function watchInstallation() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installRequest = event as InstallRequest;
  });
  window.addEventListener("appinstalled", () => {
    installRequest = undefined;
    publish({ installed: true });
  });
}

export function startAppLifecycle() {
  const display = window.matchMedia("(display-mode: standalone)");
  const sync = () =>
    publish({
      offline: !navigator.onLine,
      standalone:
        display.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    });
  sync();
  display.addEventListener("change", sync);
  window.addEventListener("offline", sync);
  window.addEventListener("online", sync);
  window.addEventListener("pageshow", sync);
  watchSession();
  watchLaunches();
  if (!import.meta.env.PROD || !window.isSecureContext || !("serviceWorker" in navigator)) return;
  watchInstallation();
  startServiceWorker();
}
