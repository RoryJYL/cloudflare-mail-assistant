import { FunnelSimple, X } from "@phosphor-icons/react";
import {
  INBOUND_MAILBOX_VIEWS,
  type InboundMailboxView,
  KEY_INFO_FIELDS,
  type KeyInfoField,
  type MailboxCounts,
} from "@server/api/contract";
import { cn } from "cn";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox, Select, type SelectOption } from "@/components/controls";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { CountBadge } from "@/components/ui/count-badge";
import { CATEGORY_ORDER } from "@/lib/labels";
import { PRESS_CLASS } from "@/lib/motion";
import type { MailboxFilters, MailboxViewState } from "@/lib/url-state";
import type { useMailSearch } from "./use-mail-search";

const ALL_VALUE = "__all__";

export interface MessageFiltersProps {
  filters: MailboxFilters;
  search: ReturnType<typeof useMailSearch>;
  counts?: MailboxCounts | undefined;
  onChange: (patch: Partial<MailboxViewState>, opts?: { replace?: boolean }) => void;
}

function viewBadgeCount(view: InboundMailboxView, counts?: MailboxCounts): number {
  if (!counts) return 0;
  switch (view) {
    case "focus":
      return counts.focusUnread;
    case "inbox":
      return counts.inboxUnread;
    case "quarantine":
      return counts.quarantineUnread;
    case "snoozed":
      return counts.snoozedCount;
    default:
      return 0;
  }
}

export function MessageFilters({ filters, counts, onChange, search }: MessageFiltersProps) {
  const { t } = useTranslation();
  const filterId = useId();
  const toggleId = `${filterId}-toggle`;
  const viewCount = viewBadgeCount(filters.view, counts);
  const count = [
    filters.range,
    filters.outcome,
    filters.category,
    filters.hasKeyInfo,
    filters.hasAttachments,
    filters.unreadOnly,
  ].filter(Boolean).length;
  const [showFilters, setShowFilters] = useState(count > 0 && !filters.range);
  const scope = [
    filters.range && {
      field: "range",
      label: t("messages.recent", { range: t(`common.range${filters.range}`) }),
    },
    filters.outcome && { field: "outcome", label: t(`domain.actions.${filters.outcome}`) },
  ] as const;
  // Returning to the search field on touch devices would reopen the keyboard.
  function focusFilterControl() {
    const toggle = document.getElementById(toggleId);
    (toggle?.offsetWidth ? toggle : document.getElementById(`${filterId}-search`))?.focus({
      preventScroll: true,
    });
  }
  function clearFilters() {
    onChange({
      range: "",
      outcome: "",
      category: "",
      hasKeyInfo: "",
      hasAttachments: false,
      unreadOnly: false,
    });
    focusFilterControl();
  }

  const categoryOptions: SelectOption[] = [
    { value: ALL_VALUE, label: t("messages.allCategories") },
    ...[...CATEGORY_ORDER, "unclassified" as const].map((c) => ({
      value: c,
      label: t(`domain.categories.${c}`),
    })),
  ];

  const keyInfoOptions: SelectOption[] = [
    { value: ALL_VALUE, label: t("mailbox.allKeyInfo") },
    ...KEY_INFO_FIELDS.map((k: KeyInfoField) => ({
      value: k,
      label: t(`mailbox.keyInfoFilter.${k}`),
    })),
  ];

  return (
    <div className="@container/filters flex flex-col gap-2.5">
      <div className="flex items-center gap-2 @min-[780px]/filters:hidden">
        <Select
          aria-label={
            viewCount && filters.view !== "snoozed"
              ? `${t("mailbox.viewsAria")} · ${t("mailbox.unreadCount", { count: viewCount })}`
              : t("mailbox.viewsAria")
          }
          value={filters.view}
          options={INBOUND_MAILBOX_VIEWS.map((view) => {
            const count = viewBadgeCount(view, counts);
            const label = t(`mailbox.views.${view}`);
            return {
              value: view,
              label: count ? `${label} · ${count}` : label,
            };
          })}
          onValueChange={(view) => onChange({ view: view as InboundMailboxView })}
        />
        <Button
          type="button"
          variant={count ? "soft" : "secondary"}
          id={toggleId}
          aria-expanded={showFilters}
          aria-controls={filterId}
          onClick={() => setShowFilters((value) => !value)}
          className="shrink-0 px-3"
        >
          <FunnelSimple size={16} aria-hidden="true" />
          {t("messages.filters")}
          {count > 0 && <CountBadge hue="ink" count={count} />}
        </Button>
      </div>
      <nav
        aria-label={t("mailbox.viewsAria")}
        className="hidden flex-wrap items-center gap-1.5 pb-0.5 @min-[780px]/filters:flex"
      >
        {INBOUND_MAILBOX_VIEWS.map((v) => {
          const active = filters.view === v;
          const badge = viewBadgeCount(v, counts);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={active}
              aria-label={
                badge && v !== "snoozed"
                  ? `${t(`mailbox.views.${v}`)} · ${t("mailbox.unreadCount", { count: badge })}`
                  : undefined
              }
              onClick={() => !active && onChange({ view: v })}
              className={cn(
                "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-glaze-accent forced-colors:aria-[pressed=true]:outline-2",
                PRESS_CLASS,
                active
                  ? "bg-glaze-active-bg text-glaze-active-fg"
                  : "bg-glaze-pill text-glaze-label hover:bg-glaze-line/70 hover:text-glaze-ink",
              )}
            >
              <span>{t(`mailbox.views.${v}`)}</span>
              {badge > 0 && <CountBadge hue="ink" count={badge} />}
            </button>
          );
        })}
      </nav>

      {(filters.range || filters.outcome) && (
        <div className="flex flex-wrap items-center gap-2">
          {scope.map(
            (item) =>
              item && (
                <Button
                  key={item.field}
                  type="button"
                  size="sm"
                  variant="soft"
                  aria-label={t("messages.removeScope", { label: item.label })}
                  onClick={() => {
                    onChange({ [item.field]: "" });
                    focusFilterControl();
                  }}
                >
                  {item.label}
                  <X size={12} aria-hidden="true" />
                </Button>
              ),
          )}
        </div>
      )}
      <search>
        <form
          method="get"
          action="/dashboard/messages"
          className="flex flex-wrap items-center gap-2.5"
          onSubmit={search.submit}
        >
          <SearchInput
            aria-label={t("messages.searchAria")}
            id={`${filterId}-search`}
            name="q"
            type="search"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t("messages.searchPlaceholder")}
            {...search.input}
            wrapperClassName="min-w-[200px] flex-1 basis-[240px]"
          />

          <div
            id={filterId}
            className={cn(
              "w-full flex-wrap items-center gap-2.5 @min-[780px]/filters:contents",
              showFilters ? "flex" : "hidden",
            )}
          >
            <div className="w-[152px] @max-[780px]/filters:min-w-[130px] @max-[780px]/filters:flex-1">
              <Select
                aria-label={t("messages.filterCategoryAria")}
                value={filters.category || ALL_VALUE}
                options={categoryOptions}
                onValueChange={(v) =>
                  onChange({
                    category: (v === ALL_VALUE ? "" : v) as MailboxFilters["category"],
                  })
                }
              />
            </div>

            <div className="w-[158px] @max-[780px]/filters:min-w-[130px] @max-[780px]/filters:flex-1">
              <Select
                aria-label={t("mailbox.filterKeyInfoAria")}
                value={filters.hasKeyInfo || ALL_VALUE}
                options={keyInfoOptions}
                onValueChange={(v) =>
                  onChange({
                    hasKeyInfo: (v === ALL_VALUE ? "" : v) as MailboxFilters["hasKeyInfo"],
                  })
                }
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1">
              <Checkbox
                checked={filters.hasAttachments}
                onCheckedChange={(checked) => onChange({ hasAttachments: Boolean(checked) })}
                label={t("mailbox.hasAttachments")}
              />
              <Checkbox
                checked={filters.unreadOnly}
                onCheckedChange={(checked) => onChange({ unreadOnly: Boolean(checked) })}
                label={t("mailbox.unreadOnly")}
              />
            </div>
            {count > 0 && (
              <Button variant="ghost" size="sm" type="button" onClick={clearFilters}>
                {t("messages.clearFilters")}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="ms-auto @min-[780px]/filters:hidden"
              onClick={() => {
                setShowFilters(false);
                focusFilterControl();
              }}
            >
              {t("messages.collapseFilters")}
            </Button>
          </div>
          {!showFilters &&
            (filters.category ||
              filters.hasKeyInfo ||
              filters.hasAttachments ||
              filters.unreadOnly) && (
              <div className="flex w-full flex-wrap items-center gap-2 @min-[780px]/filters:hidden">
                <span className="flex-1 text-xs font-medium text-glaze-label">
                  {[
                    filters.category && t(`domain.categories.${filters.category}`),
                    filters.hasKeyInfo && t(`mailbox.keyInfoFilter.${filters.hasKeyInfo}`),
                    filters.hasAttachments && t("mailbox.hasAttachments"),
                    filters.unreadOnly && t("mailbox.unreadOnly"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                  {t("messages.clearFilters")}
                </Button>
              </div>
            )}
        </form>
      </search>
    </div>
  );
}
