import {
  createContext,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { ComposeLoadFailure } from "@/components/load-failure";
import { PAGE_PATH, replaceSearch, useSearch } from "@/lib/url-state";
import type { ComposeSeed } from "./compose-dialog";

const ComposeDialog = lazy(() =>
  import("./compose-dialog")
    .then((m) => ({ default: m.ComposeDialog }))
    .catch(() => ({ default: ComposeLoadFailure })),
);

interface ComposeContextValue {
  openCompose: (seed?: ComposeSeed) => void;
}

const ComposeContext = createContext<ComposeContextValue | null>(null);

export function ComposeProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [seed, setSeed] = useState<ComposeSeed | null>(null);

  const openCompose = useCallback((nextSeed: ComposeSeed = {}) => {
    // A late AI draft must never replace a message already being edited.
    setSeed((current) => current ?? nextSeed);
  }, []);

  const search = useSearch();
  useEffect(() => {
    if (window.location.pathname !== PAGE_PATH.messages) return;
    if (new URLSearchParams(search).get("compose") !== "1") return;
    replaceSearch((params) => params.delete("compose"));
    openCompose();
  }, [search, openCompose]);

  const value = useMemo(() => ({ openCompose }), [openCompose]);

  return (
    <ComposeContext.Provider value={value}>
      {children}
      {seed && (
        <Suspense
          fallback={
            <div
              role="status"
              className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-glaze-popup px-4 py-2 text-glaze-ink shadow-md"
            >
              {t("common.loading")}
            </div>
          }
        >
          <ComposeDialog
            open
            seed={seed}
            onOpenChange={(next) => {
              if (!next) setSeed(null);
            }}
          />
        </Suspense>
      )}
    </ComposeContext.Provider>
  );
}

export function useCompose(): ComposeContextValue {
  const ctx = useContext(ComposeContext);
  if (!ctx) {
    throw new Error("useCompose must be used within ComposeProvider");
  }
  return ctx;
}
