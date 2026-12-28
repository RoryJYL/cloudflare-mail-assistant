import { Trash } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBatchMessages, useMailboxCounts, useMailboxMessages } from "@/api";
import { AlertBannerCard } from "@/components/cards/alert-banner-card";
import { Dialog } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { Tile } from "@/components/ui/tile";
import { useToast } from "@/components/ui/toast";
import { GlanceMiniBar } from "@/features/glance/glance-mini-bar";
import { SelectionBar } from "@/features/messages/selection-bar";
import { useMailAction } from "@/features/messages/use-mail-action";
import { useMailSearch } from "@/features/messages/use-mail-search";
import { useMailSelection } from "@/features/messages/use-mail-selection";
import {
  hasActiveMailboxFilters,
  type MailboxFilters,
  type MailboxViewState,
} from "@/lib/url-state";
import { useCopy } from "@/lib/use-copy";
import { MessageFilters } from "./message-filters";
import { MessageTable } from "./message-table";

export interface MessagesSectionProps {
  filters: MailboxFilters;
  selectedId?: string;
  onChange: (patch: Partial<MailboxViewState>, opts?: { replace?: boolean }) => void;
  onOpen: (id: string) => void;
  onDeleted?: (ids: string[]) => void;
}

export function MessagesSection({
  filters,
  selectedId,
  onChange,
  onOpen,
  onDeleted,
}: MessagesSectionProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const search = useMailSearch(filters.q, onChange);
  const query = useMailboxMessages({ ...filters, direction: "inbound" }, !search.invalid);
  const countsQuery = useMailboxCounts();
  const batch = useBatchMessages();
  const patch = useMailAction();

  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const filtered = hasActiveMailboxFilters(filters);
  const onlySearch =
    Boolean(filters.q) && !filters.category && !filters.hasKeyInfo && !filters.unreadOnly;

  const { checkedIds, setCheckedIds, selected, toggleCheck, toggleAll } = useMailSelection(
    items,
    JSON.stringify([search.pending, filters]),
  );
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);

  const handleToggleStar = useCallback(
    (id: string, nextStarred: boolean) => {
      patch.mutate({ id, patch: { isStarred: nextStarred } });
    },
    [patch],
  );

  const copy = useCopy();
  const handleCopyValue = (label: string, value: string) =>
    void copy(value, t("mailbox.copiedValue", { label }));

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
    <Tile size="f" tone="white" className="flex flex-col gap-4">
      <GlanceMiniBar />
      <MessageFilters
        search={search}
        filters={filters}
        counts={countsQuery.data}
        onChange={onChange}
      />

      {search.invalid ? (
        <p
          id={search.errorId}
          role="alert"
          className="m-0 py-6 text-center text-sm font-medium text-glaze-danger-fg"
        >
          {search.error}
        </p>
      ) : search.pending || query.isPending ? (
        <p role="status" className="m-0 py-10 text-center text-[13.5px] text-glaze-subtle">
          {t("messages.loadingList")}
        </p>
      ) : (
        <>
          <SelectionBar
            selected={selected}
            inbound={true}
            batch={batch}
            onClear={() => setCheckedIds(new Set())}
            onDelete={() => setConfirmIds(selected.map((m) => m.id))}
          />

          {query.isError && !query.isFetchNextPageError && (
            <AlertBannerCard
              tone="coral"
              title={t("messages.loadFailed")}
              description={query.error.message}
              actionLabel={t("common.retry")}
              onAction={() => query.refetch()}
            />
          )}

          {!items.length && query.isError ? null : items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-inner bg-glaze-soft py-10 text-center text-glaze-muted">
              <p role="status" className="m-0 text-[14px] font-medium">
                {onlySearch
                  ? t("messages.emptySearch")
                  : filtered
                    ? t("messages.emptyFiltered")
                    : t(`mailbox.empty.${filters.view}`)}
              </p>
              {filters.view !== "all" && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className={filtered ? "" : "md:hidden"}
                  onClick={() => onChange({ view: "all" })}
                >
                  {filtered ? t("messages.expandSearch") : t("mailbox.views.all")}
                </Button>
              )}
            </div>
          ) : (
            <MessageTable
              items={items}
              selectedId={selectedId}
              checkedIds={checkedIds}
              onToggleCheck={toggleCheck}
              onToggleAll={toggleAll}
              onToggleStar={handleToggleStar}
              onCopyValue={handleCopyValue}
              onDeleteOne={(id) => setConfirmIds([id])}
              onOpen={onOpen}
            />
          )}

          {query.isFetchNextPageError && (
            <p
              role="alert"
              className="m-0 text-center text-[13px] font-medium text-glaze-danger-fg"
            >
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
        </>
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
    </Tile>
  );
}
