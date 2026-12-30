import { IconContext } from "@phosphor-icons/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { mailboxListOptions, queryClient } from "@/api";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { startAppLifecycle } from "@/lib/pwa";
import { PAGE_PATH, parseMailboxState, usePage } from "@/lib/url-state";
import { App } from "./app";
import "./i18n";
import "./styles/index.css";

function Dashboard() {
  const page = usePage();
  // Leave the sticky batch actions reachable while the previous toast is visible.
  return (
    <ToastProvider
      position={page === "messages" || page === "sent" ? "top-center" : "bottom-right"}
    >
      <App />
    </ToastProvider>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("缺少 #root 挂载点");

startAppLifecycle();

if (window.location.pathname === PAGE_PATH.messages && !window.location.search) {
  const { id: _id, ...filters } = parseMailboxState("");
  void queryClient.prefetchInfiniteQuery(mailboxListOptions({ ...filters, direction: "inbound" }));
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <IconContext.Provider value={{ weight: "regular" }}>
        <TooltipProvider delay={160}>
          <Dashboard />
        </TooltipProvider>
      </IconContext.Provider>
    </QueryClientProvider>
  </StrictMode>,
);
