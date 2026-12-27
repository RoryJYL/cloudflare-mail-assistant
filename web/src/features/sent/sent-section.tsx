import { Trash } from "@phosphor-icons/react";
import { OUTBOUND_MAILBOX_VIEWS, type OutboundMailboxView } from "@server/api/contract";
import { cn } from "cn";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBatchMessages, useMailboxMessages } from "@/api";
import { AlertBannerCard } from "@/components/cards/alert-banner-card";
import { Select } from "@/components/controls";
import { Dialog } from "@/components/dialogs";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { SelectionBar } from "@/features/messages/selection-bar";
import { useMailAction } from "@/features/messages/use-mail-action";
import { useMailSelection } from "@/features/messages/use-mail-selection";
import { PRESS_CLASS } from "@/lib/motion";
import { hasActiveOutboxFilters, type OutboxFilters, type OutboxViewState } from "@/lib/url-state";
import { SentTable } from "./sent-table";

export function SentSection({
  filters,
  selectedId,
  active,
  onChange,
  onOpen,
  onDeleted,
}: {
  filters: OutboxFilters;
  selectedId: string;
  active: boolean;
  onChange: (patch: Partial<OutboxViewState>, opts?: { replace?: boolean }) => void;
  onOpen: (id: string) => void;
  onDeleted?: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const query = useMailboxMessages(
    {
      view: filters.view,
      direction: "outbound",
      q: filters.q,
    },
    active,
  );
  const batch = useBatchMessages();
  const patch = useMailAction();

  const [composing, setComposing] = useState(false);
  const [q, setQ] = useState(filters.q);
  useEffect(() => setQ(filters.q), [filters.q]);
  useEffect(() => {
    if (composing) return;
    const next = q.trim();
    if (next === filters.q) return;
    const tId = setTimeout(() => onChange({ q: next }, { replace: true }), 300);
    return () => clearTimeout(tId);
  }, [q, filters.q, onChange, composing]);

  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const filtered = hasActiveOutboxFilters(filters);

  const { checkedIds, setCheckedIds, selected, toggleCheck, toggleAll } = useMailSelection(
    items,
    JSON.stringify([active, filters]),
  );
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);

  const handleToggleStar = useCallback(
    (id: string, nextStarred: boolean) => {
      patch.mutate({ id, patch: { isStarred: nextStarred } });
    },
    [patch],
  );

  async function confirmDelete() {
    if (!confirmIds?.length) return;
    const ids = confirmIds;
    try {
      const res = await batch.mutateAsync({ ids, op: "delete" });
      setConfirmIds(null);
      setCheckedIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
      onDeleted?.(ids);
      toast({ title: t("messages.deleteSuccess", { count: res.affected }), status: "normal" });
    } catch (err) {
      toast({
        title: t("messages.deleteFailed", {
          message: err instanceof Error ? err.message : String(err),
        }),
        status: "error",
      });
    }
  }

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="w-full sm:hidden">
          <Select
            aria-label={t("outbox.viewsAria")}
            value={filters.view}
            options={OUTBOUND_MAILBOX_VIEWS.map((value) => ({
              value,
              label: t(`outbox.views.${value}`),
            }))}
            onValueChange={(view) => onChange({ view: view as OutboundMailboxView })}
          />
        </div>
        <nav
          aria-label={t("outbox.viewsAria")}
          className="hidden flex-wrap items-center gap-1.5 pb-0.5 sm:flex"
        >
          {OUTBOUND_MAILBOX_VIEWS.map((v) => {
            const isCurrent = filters.view === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={isCurrent}
                onClick={() => !isCurrent && onChange({ view: v })}
                className={cn(
                  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[13px] sm:px-3.5 font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-glaze-accent forced-colors:aria-[pressed=true]:outline-2",
                  PRESS_CLASS,
                  isCurrent
                    ? "bg-glaze-active-bg text-glaze-active-fg"
                    : "bg-glaze-pill text-glaze-label hover:bg-glaze-line/70 hover:text-glaze-ink",
                )}
              >
                <span>{t(`outbox.views.${v}`)}</span>
              </button>
            );
          })}
        </nav>

        <search className="min-w-0 flex-1 basis-[260px] sm:max-w-[360px]">
          <form
            method="get"
            action="/dashboard/sent"
            onSubmit={(e) => {
              e.preventDefault();
              if (!composing && q.trim() !== filters.q)
                onChange({ q: q.trim() }, { replace: true });
            }}
          >
            <SearchInput
              aria-label={t("outbox.searchAria")}
              name="q"
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t("outbox.searchPlaceholder")}
              value={q}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => setComposing(false)}
              onChange={(e) => setQ(e.target.value)}
              onClear={() => {
                setQ("");
                onChange({ q: "" }, { replace: true });
              }}
            />
          </form>
        </search>
      </div>

      <SelectionBar
        selected={selected}
        inbound={false}
        batch={batch}
        onClear={() => setCheckedIds(new Set())}
        onDelete={() => setConfirmIds(selected.map((m) => m.id))}
      />

      {query.isError && !query.isFetchNextPageError && (
        <AlertBannerCard
          tone="coral"
          title={t("outbox.loadFailed")}
          description={query.error.message}
          actionLabel={t("common.retry")}
          onAction={() => query.refetch()}
        />
      )}

      {query.isPending ? (
        <p className="m-0 py-10 text-center text-[13.5px] text-glaze-subtle" aria-live="polite">
          {t("messages.loadingList")}
        </p>
      ) : !items.length && query.isError ? null : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-inner bg-glaze-soft py-12 text-center text-glaze-muted">
          <p role="status" className="m-0 text-[14px] font-medium">
            {filtered ? t("messages.emptySearch") : t(`outbox.empty.${filters.view}`)}
          </p>
          {filters.view !== "all" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className={filtered ? "" : "sm:hidden"}
              onClick={() => onChange({ view: "all" })}
            >
              {filtered ? t("outbox.expandSearch") : t("outbox.views.all")}
            </Button>
          )}
        </div>
      ) : (
        <SentTable
          items={items}
          selectedId={selectedId}
          checkedIds={checkedIds}
          onToggleCheck={toggleCheck}
          onToggleAll={toggleAll}
          onToggleStar={handleToggleStar}
          onDeleteOne={(id) => setConfirmIds([id])}
          onOpen={onOpen}
        />
      )}

      {query.isFetchNextPageError && (
        <p role="alert" className="m-0 text-center text-[13px] font-medium text-glaze-danger-fg">
          {t("messages.loadMoreFailed", { message: query.error?.message ?? "" })}
        </p>
      )}

      {query.hasNextPage && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="secondary"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? t("common.loading") : t("messages.loadMore")}
          </Button>
        </div>
      )}

      <Dialog
        open={confirmIds !== null}
        onOpenChange={(open) => {
          if (!open && !batch.isPending) setConfirmIds(null);
        }}
        title={t("messages.deleteConfirmTitle", { count: confirmIds?.length ?? 0 })}
        description={t("messages.deleteConfirmDesc", { count: confirmIds?.length ?? 0 })}
        footer={
          <div className="flex justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmIds(null)}
              disabled={batch.isPending}
            >
              {t("messages.cancel")}
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => void confirmDelete()}
              disabled={batch.isPending}
            >
              <Trash size={15} weight="bold" aria-hidden="true" />
              {batch.isPending ? t("messages.deleting") : t("messages.delete")}
            </Button>
          </div>
        }
      />
    </div>
  );
}
