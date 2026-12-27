import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { cn } from "cn";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertDialog } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import type { SaveFeedback } from "./use-policy-draft";

export interface SaveBarProps {
  dirty: boolean;
  sections: string[];
  saving: boolean;
  feedback: SaveFeedback | null;
  onSave: () => Promise<boolean>;
  onDiscard: () => void;
  onReloadLatest: () => void;
}

export function SaveBar({
  dirty,
  sections,
  saving,
  feedback,
  onSave,
  onDiscard,
  onReloadLatest,
}: SaveBarProps) {
  const { t, i18n } = useTranslation();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  if (!dirty && !feedback) return null;

  const sectionList = sections.join(i18n.language.startsWith("zh") ? "、" : ", ");
  const summary = sections.length
    ? t("policy.changedSections", { sections: sectionList })
    : t("policy.unsavedChanges");
  const visibleFeedback = dirty && feedback?.kind === "saved" ? null : feedback;
  const bad = visibleFeedback && visibleFeedback.kind !== "saved";
  return (
    <div className="sticky [@media(max-height:460px)]:static bottom-[max(16px,env(safe-area-inset-bottom))] z-30 rounded-overlay border border-glaze-line bg-glaze-popup/95 px-3 py-2.5 sm:px-5 sm:py-3.5 shadow-(--glaze-shadow-overlay) backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <p
          aria-live="polite"
          className={cn(
            "m-0 inline-flex min-w-0 flex-1 basis-[220px] items-center gap-2 text-[13px] sm:text-[14px] font-semibold",
            bad
              ? "text-glaze-danger-fg"
              : visibleFeedback?.kind === "saved"
                ? "text-glaze-ok-fg"
                : "text-glaze-ink",
          )}
        >
          {bad ? (
            <WarningCircle aria-hidden="true" size={18} weight="fill" className="shrink-0" />
          ) : visibleFeedback?.kind === "saved" ? (
            <CheckCircle aria-hidden="true" size={18} weight="fill" className="shrink-0" />
          ) : (
            <span className="h-2 w-2 shrink-0 rounded-full bg-glaze-accent" aria-hidden="true" />
          )}
          <span className="min-w-0">{visibleFeedback?.message ?? summary}</span>
        </p>

        <div className="ms-auto flex flex-wrap justify-end gap-2">
          {visibleFeedback?.kind === "conflict" && (
            <Button variant="secondary" size="sm" onClick={onReloadLatest} disabled={saving}>
              {t("policy.reloadLatest")}
            </Button>
          )}

          {dirty && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => (sections.length > 1 ? setConfirmDiscard(true) : onDiscard())}
                disabled={saving}
              >
                {sections.length > 1 ? t("policy.discardAll") : t("policy.discard")}
              </Button>
              <Button variant="primary" size="sm" onClick={() => void onSave()} disabled={saving}>
                {saving
                  ? t("policy.saving")
                  : sections.length > 1
                    ? t("policy.saveAll")
                    : t("policy.save")}
              </Button>
            </>
          )}
        </div>
      </div>
      <AlertDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={t("policy.leaveTitle")}
        description={t("policy.discardSections", { sections: sectionList })}
        cancelLabel={t("policy.stayBtn")}
        confirmLabel={t("policy.discardAll")}
        onConfirm={() => {
          setConfirmDiscard(false);
          onDiscard();
        }}
      />
    </div>
  );
}
