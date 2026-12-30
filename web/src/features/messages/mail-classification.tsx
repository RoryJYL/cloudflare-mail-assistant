import { ShieldWarning } from "@phosphor-icons/react";
import type { Category, StoredAction } from "@server/domain/types";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

export function MailCategory({ category }: { category: Category | null }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "font-medium text-glaze-label",
        category === "action_required" && "text-glaze-warn-fg",
        (category === "spam" || category === "phishing") && "text-glaze-danger-fg",
      )}
    >
      {t(`domain.categories.${category ?? "unclassified"}`)}
    </span>
  );
}

export function MailOutcome({ action }: { action: StoredAction }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-glaze-muted",
        action === "quarantine" && "font-medium text-glaze-danger-fg",
      )}
    >
      {action === "quarantine" && <ShieldWarning size={15} weight="bold" aria-hidden="true" />}
      {t(`domain.actions.${action}`)}
    </span>
  );
}
