import { PencilSimpleLine, ShieldCheck, X } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { Tooltip } from "@/components/hint";
import { Button } from "@/components/ui/button";
import {
  Sidebar as GlazeSidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";
import { StatusDot } from "@/components/ui/status-dot";
import { useCompose } from "@/features/messages/compose-context";
import type { Page } from "@/lib/url-state";
import { Brand } from "./brand";
import { NavList } from "./nav";

export function Sidebar({ page }: { page: Page }) {
  const { t } = useTranslation();
  const { state, isMobile, setOpenMobile } = useSidebar();
  const { openCompose } = useCompose();
  const collapsed = !isMobile && state === "collapsed";

  function handleCompose() {
    setOpenMobile(false);
    openCompose({});
  }

  return (
    <GlazeSidebar
      variant="floating"
      collapsible="icon"
      aria-label={t("header.mainNav")}
      className="lg:top-0 lg:h-[calc(100%-16px)]"
    >
      <SidebarHeader
        className={
          collapsed ? "flex flex-col items-center gap-3 pt-4" : "flex flex-col gap-3.5 px-4 pt-4"
        }
      >
        <div className="flex items-center justify-between gap-2">
          <Brand collapsed={collapsed} />
          {isMobile && (
            <Button
              size="icon"
              variant="secondary"
              aria-label={t("header.closeNav")}
              onClick={() => setOpenMobile(false)}
            >
              <X size={16} />
            </Button>
          )}
        </div>
        {collapsed ? (
          <Tooltip content={t("mailbox.composeBtn")} side="right">
            <Button
              type="button"
              variant="primary"
              size="icon"
              aria-label={t("mailbox.composeBtn")}
              onClick={handleCompose}
              className="h-9 w-9"
            >
              <PencilSimpleLine size={16} weight="bold" aria-hidden="true" />
            </Button>
          </Tooltip>
        ) : (
          <Button type="button" variant="primary" onClick={handleCompose} className="w-full">
            <PencilSimpleLine size={16} weight="bold" aria-hidden="true" />
            {t("mailbox.composeBtn")}
          </Button>
        )}
      </SidebarHeader>

      <SidebarContent aria-label={t("header.mainNav")}>
        <NavList current={page} />
      </SidebarContent>

      <SidebarFooter>
        {collapsed ? (
          <div className="flex justify-center py-1" title={t("brand.accessTooltip")}>
            <StatusDot status="normal" mode="ripple" size="sm" />
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-inner bg-glaze-soft px-3 py-2.5 text-[12px] text-glaze-label">
            <ShieldCheck size={16} weight="duotone" className="shrink-0 text-(--glaze-mint-500)" />
            <span className="truncate font-medium">{t("brand.accessProtected")}</span>
          </div>
        )}
      </SidebarFooter>
    </GlazeSidebar>
  );
}
