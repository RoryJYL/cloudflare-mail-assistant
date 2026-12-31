import { useEffect, useSyncExternalStore } from "react";

const holders = new Set<object>();
const listeners = new Set<() => void>();
const editors = new Set<object>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function warn(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}

export function holdUnsavedWork(): () => void {
  const holder = {};
  holders.add(holder);
  if (holders.size === 1) window.addEventListener("beforeunload", warn);
  notify();
  return () => {
    if (!holders.delete(holder)) return;
    if (!holders.size) window.removeEventListener("beforeunload", warn);
    notify();
  };
}

export function discardUnsavedWork(): void {
  holders.clear();
  window.removeEventListener("beforeunload", warn);
  notify();
}

export function hasUnsavedWork(): boolean {
  return holders.size > 0;
}

export function useUnsavedWork(active: boolean): void {
  useEffect(() => (active ? holdUnsavedWork() : undefined), [active]);
}

export function hasOpenEditor(): boolean {
  return editors.size > 0;
}

export function useOpenEditor(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const editor = {};
    editors.add(editor);
    return () => {
      editors.delete(editor);
    };
  }, [active]);
}

export function useHasUnsavedWork(): boolean {
  return useSyncExternalStore(subscribe, hasUnsavedWork);
}
