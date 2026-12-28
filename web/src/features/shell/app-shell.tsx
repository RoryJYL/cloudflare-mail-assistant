import { type ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ComposeProvider } from "@/features/messages/compose-context";
import type { Page } from "@/lib/url-state";
import { Header } from "./header";
import { Sidebar } from "./sidebar";

// Mobile Safari and embedded browsers can pan the visual viewport while
// leaving fixed overlays sized to the layout viewport.
function useDialogViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const style = document.documentElement.style;
    function clear() {
      style.removeProperty("--dialog-height");
      style.removeProperty("--dialog-top");
    }
    const sync = () => {
      if (viewport.scale !== 1 || viewport.height >= window.innerHeight - 1) {
        clear();
        return;
      }
      style.setProperty("--dialog-top", `${viewport.offsetTop}px`);
      style.setProperty("--dialog-height", `${viewport.height}px`);
    };
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      clear();
    };
  }, []);
}

export function AppShell({ page, children }: { page: Page; children: ReactNode }) {
  const { t } = useTranslation();
  useDialogViewport();
  const previousPage = useRef(page);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (previousPage.current !== page && document.activeElement === document.body) {
      document.getElementById("main")?.focus({ preventScroll: true });
    }
    previousPage.current = page;
    scrollRef.current?.scrollTo({ top: 0 });
    scrollRef.current?.parentElement?.scrollTo({ top: 0 });
  }, [page]);

  return (
    <ComposeProvider>
      <SidebarProvider
        variant="floating"
        className="[--sidebar-width:248px] h-dvh min-h-0 overflow-hidden pb-0 sm:pb-0"
      >
        <a
          href="#main"
          className="fixed top-3 left-3 z-50 -translate-y-[150%] rounded-inner bg-glaze-popup p-3 text-glaze-ink shadow-md focus:translate-y-0"
        >
          {t("header.skip")}
        </a>
        <Sidebar page={page} />
        <SidebarInset className="dashboard-inset min-h-0 overflow-hidden">
          <div className="mx-auto w-full max-w-[1360px] shrink-0">
            <Header page={page} />
          </div>
          <div
            ref={scrollRef}
            data-app-scroll=""
            className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain"
          >
            <main
              tabIndex={-1}
              id="main"
              className="mx-auto flex w-full max-w-[1360px] min-w-0 flex-col gap-4 pb-8"
            >
              {children}
            </main>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </ComposeProvider>
  );
}
