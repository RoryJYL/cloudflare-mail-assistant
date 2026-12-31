import * as React from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

// Keep in sync with public/theme-init.js, which runs before first paint.
const THEME_STORAGE_KEY = "color-scheme";

const THEME_EVENT = "glaze-theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function isPreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

let temporaryPreference: ThemePreference | undefined;

export function getStoredTheme(): ThemePreference {
  if (typeof window === "undefined") return "system";
  if (temporaryPreference) return temporaryPreference;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference !== "system") return preference;
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

/**
 * Toggle `.dark` on <html>. Transitions are suspended for one frame so hundreds of
 * `transition-colors` controls flip together instead of cross-fading out of sync.
 */
export function applyTheme(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference);
  if (typeof document === "undefined") return resolved;

  const root = document.documentElement;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "dark" ? "#0d0f13" : "#f7f8fb");
  if (root.classList.contains("dark") === (resolved === "dark")) {
    root.style.colorScheme = resolved;
    return resolved;
  }

  const freeze = document.createElement("style");
  freeze.appendChild(document.createTextNode("*,*::before,*::after{transition:none!important}"));
  document.head.appendChild(freeze);

  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;

  // Force a style flush, then release transitions on the next frame.
  void window.getComputedStyle(root).opacity;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => freeze.remove());
  });

  return resolved;
}

/** Persist the preference, apply it, and notify every `useTheme()` subscriber. */
export function setTheme(preference: ThemePreference): void {
  if (typeof window === "undefined") return;
  temporaryPreference = undefined;
  try {
    if (preference === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    temporaryPreference = preference;
  }
  applyTheme(preference);
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const sync = () => {
    applyTheme(getStoredTheme());
    onChange();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) sync();
  };
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  media.addEventListener("change", sync);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    media.removeEventListener("change", sync);
  };
}

function getSnapshot(): string {
  const preference = getStoredTheme();
  return `${preference}:${resolveTheme(preference)}`;
}

function getServerSnapshot(): string {
  return "system:light";
}

export interface UseThemeResult {
  /** Stored preference: `light`, `dark`, or `system` (follow the OS). */
  theme: ThemePreference;
  /** What is actually on screen right now. */
  resolvedTheme: ResolvedTheme;
  setTheme: (preference: ThemePreference) => void;
  /** Flip between light and dark (leaves `system` behind). */
  toggleTheme: () => void;
}

export function useTheme(): UseThemeResult {
  const snapshot = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [theme, resolvedTheme] = snapshot.split(":") as [ThemePreference, ResolvedTheme];

  const toggleTheme = React.useCallback(() => {
    setTheme(resolveTheme(getStoredTheme()) === "dark" ? "light" : "dark");
  }, []);

  return { theme, resolvedTheme, setTheme, toggleTheme };
}
