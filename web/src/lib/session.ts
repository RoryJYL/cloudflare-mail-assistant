import { useSyncExternalStore } from "react";
import { hasOpenEditor, hasUnsavedWork } from "./unsaved-work";

export type UnauthorizedOutcome = "redirecting" | "held" | "denied";

export const LOGOUT_PATH = "/cdn-cgi/access/logout";
const CHANNEL = "mail-assistant:session";
const RELOAD_KEY = "mail-assistant:access-reload";
const RELOAD_COOLDOWN_MS = 60_000;

let expired = false;
let signedOut = false;
let redirecting = false;
let channel: BroadcastChannel | undefined;
const listeners = new Set<() => void>();

function setExpired(next: boolean) {
  if (expired === next) return;
  expired = next;
  for (const listener of listeners) listener();
}

export function isSessionExpired(): boolean {
  return expired;
}

export function useSessionExpired(): boolean {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, isSessionExpired);
}

export function confirmSession(): void {
  setExpired(false);
}

export function handleUnauthorized(): UnauthorizedOutcome {
  if (typeof window === "undefined") return "denied";
  if (hasUnsavedWork() || hasOpenEditor()) {
    setExpired(true);
    return "held";
  }
  if (redirecting) return "redirecting";
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < RELOAD_COOLDOWN_MS) {
      setExpired(true);
      return "denied";
    }
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    setExpired(true);
    return "denied";
  }
  redirecting = true;
  window.location.reload();
  return "redirecting";
}

function leave() {
  signedOut = true;
  window.location.assign(LOGOUT_PATH);
}

export function signOut(): void {
  channel?.postMessage("signed-out");
  leave();
}

export function watchSession(): void {
  if ("BroadcastChannel" in window) {
    channel = new BroadcastChannel(CHANNEL);
    channel.addEventListener("message", ({ data }) => {
      if (data !== "signed-out") return;
      if (hasUnsavedWork()) setExpired(true);
      else leave();
    });
  }
  window.addEventListener("pagehide", () => {
    if (signedOut) document.getElementById("root")?.setAttribute("hidden", "");
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && (signedOut || !hasUnsavedWork())) window.location.reload();
  });
}
