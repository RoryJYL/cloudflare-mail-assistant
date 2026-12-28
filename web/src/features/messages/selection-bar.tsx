import { Archive, EnvelopeSimple, EnvelopeSimpleOpen, Trash } from "@phosphor-icons/react";
import { MAIL_BATCH_LIMIT } from "@server/api/contract";
import type { V1MessageSummaryDto } from "@server/api/dto";
import { useTranslation } from "react-i18next";
import type { useBatchMessages } from "@/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { selectionActions } from "./selection-actions";

export function SelectionBar({
  selected,
  inbound,
  batch,
  onClear,
  onLimit,
  onDelete,
}: {
  selected: readonly V1MessageSummaryDto[];
  inbound: boolean;
  batch: ReturnType<typeof useBatchMessages>;
  onLimit: () => void;
  onClear: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const pending = batch.isPending;
  if (!selected.length) return null;
  const overLimit = selected.length > MAIL_BATCH_LIMIT;
  const { read, archive } = selectionActions(selected);
  async function run({ op, ids }: typeof read | typeof archive) {
    if (!ids.length || pending || overLimit) return;
    try {
      const res = await batch.mutateAsync({ ids, op });
      onClear();
      toast({ title: t(`messages.batchResult.${op}`, { count: res.affected }), status: "normal" });
    } catch (error) {
      toast({
        title: t("common.actionFailed", {
          message: error instanceof Error ? error.message : String(error),
        }),
        status: "error",
      });
    }
  }
  const ReadIcon = read.op === "mark_read" ? EnvelopeSimpleOpen : EnvelopeSimple;
  return (
    <div
      data-mail-selection=""
      data-over-limit={overLimit || undefined}
      className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-inner border border-glaze-line bg-glaze-popup px-3 py-2 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 max-sm:w-full">
        <span role="status" className="text-[13px] font-semibold text-glaze-ink">
          {t("messages.selectedCount", { count: selected.length })}
        </span>
        <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={onClear}>
          {t("messages.clearSelection")}
        </Button>
      </div>
      {overLimit ? (
        <div className="flex flex-wrap items-center gap-2">
          <span role="alert" className="text-xs font-medium text-glaze-danger-fg">
            {t("messages.batchLimit", { limit: MAIL_BATCH_LIMIT })}
          </span>
          <Button type="button" size="sm" variant="secondary" onClick={onLimit}>
            {t("messages.keepFirst", { limit: MAIL_BATCH_LIMIT })}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full max-sm:[&_button]:flex-auto max-sm:[&_button]:px-2 max-[430px]:[&_svg]:hidden">
          {inbound && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() => void run(read)}
            >
              <ReadIcon size={14} weight="bold" aria-hidden="true" />
              {read.op === "mark_read" ? t("mailbox.markRead") : t("mailbox.markUnread")}
              {read.ids.length < selected.length && <span>({read.ids.length})</span>}
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => void run(archive)}
          >
            <Archive size={14} weight="bold" aria-hidden="true" />
            {archive.op === "archive" ? t("mailbox.archive") : t("mailbox.unarchive")}
            {archive.ids.length < selected.length && <span>({archive.ids.length})</span>}
          </Button>
          <Button type="button" variant="danger" size="sm" disabled={pending} onClick={onDelete}>
            <Trash size={14} weight="bold" aria-hidden="true" />
            {t("messages.deleteSelected")}
          </Button>
        </div>
      )}
    </div>
  );
}
