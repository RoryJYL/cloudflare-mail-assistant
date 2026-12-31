import { useTranslation } from "react-i18next";
import { Dialog } from "@/components/dialogs";
import type { InstallTarget } from "@/lib/pwa";
import { useBackDismiss } from "@/lib/url-state";

export function InstallGuide({
  target,
  open,
  onOpenChange,
}: {
  target: InstallTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  useBackDismiss(open, () => {
    onOpenChange(false);
    return true;
  });
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(`pwa.${target}.title`)}
      description={t(`pwa.${target}.intro`)}
    >
      <ol className="m-0 list-decimal space-y-3 ps-5 text-sm leading-relaxed text-glaze-label">
        <li>{t(`pwa.${target}.open`)}</li>
        <li>{t(`pwa.${target}.choose`)}</li>
        <li>{t(`pwa.${target}.confirm`)}</li>
      </ol>
    </Dialog>
  );
}
