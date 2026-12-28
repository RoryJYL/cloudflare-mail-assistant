import { ArrowsClockwise, PencilSimpleLine } from "@phosphor-icons/react";
import type { RangeKey } from "@server/dashboard/contract";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { usePageRefresh } from "@/api";
import { Tooltip } from "@/components/hint";
import { Button } from "@/components/ui/button";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { useCompose } from "@/features/messages/compose-context";
import { type Page, useViewState } from "@/lib/url-state";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export function Header({ page }: { page: Page }) {
  const { t } = useTranslation();
  const { isMobile, open, openMobile } = useSidebar();
  const [view, setView] = useViewState();
  const { openCompose } = useCompose();
  // The messages/sent pages use mailbox URL state (view/filters), not the overview range:
  // showing the range there would do nothing and rewrite the URL, dropping its filters.
  const showRangeControl = page === "overview";
  const showRefresh =
    page === "overview" || page === "glance" || page === "messages" || page === "sent";
  const { isRefreshing: fetching, refresh } = usePageRefresh(page);

  const refreshLabel = fetching
    ? t("common.refreshing")
    : page === "glance"
      ? t("glance.reload")
      : t("common.refresh");
  const rangeOptions: SegmentedOption<RangeKey>[] = [
    { value: "1d", label: t("common.range1d") },
    { value: "7d", label: t("common.range7d") },
    { value: "30d", label: t("common.range30d") },
  ];

  return (
    <header
      data-dashboard-header=""
      className={cn(
        "grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-tile bg-glaze-card px-3 py-2 sm:flex sm:flex-wrap sm:justify-between sm:px-5 sm:py-3",
        !showRangeControl && "flex justify-between",
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <SidebarTrigger
          aria-expanded={isMobile ? openMobile : open}
          aria-label={
            isMobile ? t("header.openNav") : open ? t("header.collapse") : t("header.expand")
          }
        />
        <h1 className="m-0 truncate font-glaze-display text-[19px] leading-tight font-extrabold tracking-[-0.02em] text-glaze-ink sm:text-[21px]">
          {t(`nav.${page}`)}
        </h1>
      </div>

      <div
        className={cn(
          "flex items-center justify-end gap-1.5 sm:order-last sm:gap-2",
          !showRangeControl && "order-last",
        )}
      >
        <div className="hidden sm:contents">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <UserMenu />
      </div>
      <div
        className={cn(
          "col-span-2 flex items-center justify-between gap-1 sm:ml-auto sm:justify-end sm:gap-2",
          !showRangeControl && "ml-auto justify-end",
          !showRefresh && "lg:hidden",
        )}
      >
        <Button
          type="button"
          variant="primary"
          size="icon"
          aria-label={t("mailbox.composeBtn")}
          onClick={() => openCompose({})}
          className={cn(
            "h-9 w-9 lg:hidden",
            !showRangeControl && showRefresh && "min-[375px]:max-sm:w-auto min-[375px]:max-sm:px-3",
          )}
        >
          <PencilSimpleLine size={16} weight="bold" aria-hidden="true" />
          {!showRangeControl && showRefresh && (
            <span className="text-xs max-[375px]:hidden sm:hidden">{t("mailbox.composeBtn")}</span>
          )}
        </Button>
        {showRefresh && (
          <>
            {showRangeControl && (
              <SegmentedControl
                className="max-sm:grid max-sm:min-w-0 max-sm:flex-1 max-sm:grid-cols-3 max-sm:[&_button]:min-h-9 max-sm:[&_button]:px-1"
                aria-label={t("common.rangeAria")}
                size="sm"
                value={view.range}
                options={rangeOptions}
                onValueChange={(range) => setView({ range })}
              />
            )}
            <Tooltip content={refreshLabel} side="bottom">
              <Button
                variant="ghost"
                size="icon"
                aria-label={refreshLabel}
                onClick={refresh}
                disabled={fetching}
                className="h-9 w-9"
              >
                <ArrowsClockwise
                  size={16}
                  weight="bold"
                  aria-hidden="true"
                  className={cn(fetching && "animate-spin")}
                />
              </Button>
            </Tooltip>
            <span className="mx-0.5 hidden h-4 w-px bg-glaze-divider sm:inline-block" />
          </>
        )}
      </div>
    </header>
  );
}
