import { Trash } from "@phosphor-icons/react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Dialog } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useDateFormat } from "@/lib/format";
import type { useMailSelection } from "./use-mail-selection";

export function DeleteMessagesDialog({
  targets,
  batch,
  onClose,
  onRemove,
  onDeleted,
}: ReturnType<typeof useMailSelection>["deletion"] & { onDeleted?: (ids: string[]) => void }) {
  const { t } = useTranslation();
  const fmt = useDateFormat();
  const toast = useToast();
  const cancel = useRef<HTMLButtonElement>(null);
  async function confirmDelete() {
    if (!targets.length || batch.isPending) return;
    const ids = targets.map((m) => m.id);
    try {
      const res = await batch.mutateAsync({ ids, op: "delete" });
      onClose();
      onRemove(ids);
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
    <Dialog
      open={targets.length > 0}
      onOpenChange={(open) => {
        if (!open && !batch.isPending) onClose();
      }}
      scrollBody
      initialFocus={cancel}
      title={t("messages.deleteConfirmTitle", { count: targets.length })}
      description={t("messages.deleteConfirmDesc", { count: targets.length })}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            ref={cancel}
            type="button"
            variant="secondary"
            onClick={onClose}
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
            {batch.isPending ? t("messages.deleting") : t("messages.permanentDelete")}
          </Button>
        </div>
      }
    >
      <ul className="m-0 list-none divide-y divide-glaze-line rounded-inner bg-glaze-soft px-3 [overflow-wrap:anywhere]">
        {targets.map((m) => (
          <li key={m.id} className="py-2.5">
            <bdi className="block text-sm font-semibold text-glaze-ink">
              {m.subject.trim() || t("common.noSubject")}
            </bdi>
            <div className="mt-1 flex flex-wrap justify-between gap-x-2 text-xs text-glaze-label">
              <bdi>{m.direction === "outbound" ? m.toAddress : m.fromAddress}</bdi>
              <time dateTime={m.receivedAt}>{fmt.full(m.receivedAt)}</time>
            </div>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
