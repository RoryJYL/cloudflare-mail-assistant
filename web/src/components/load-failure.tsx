import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

// An open tab can reference an old chunk after deployment. Keep navigation
// and unrelated unsaved forms mounted, and let the user decide when to reload.
export function LoadFailure() {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-inner bg-glaze-card p-4 text-sm text-glaze-ink"
    >
      <span className="min-w-0 flex-1 basis-44">{t("common.loadFailure")}</span>
      <Button type="button" onClick={() => window.location.reload()}>
        {t("common.reload")}
      </Button>
    </div>
  );
}

export function ComposeLoadFailure({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open title={t("mailbox.composeBtn")} onOpenChange={onOpenChange}>
      <LoadFailure />
    </Dialog>
  );
}
