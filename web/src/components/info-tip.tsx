import { Info } from "@phosphor-icons/react";
import type * as React from "react";
import { useTranslation } from "react-i18next";
import { Popover } from "@/components/ui/popover";

export function InfoTip({ label, children }: { label?: string; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Popover
      side="top"
      align="center"
      className="w-72 p-4 text-[13px] leading-5 text-glaze-label"
      trigger={
        <button
          type="button"
          aria-label={label ?? t("common.info")}
          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-glaze-subtle transition-colors outline-none hover:bg-glaze-pill hover:text-glaze-ink focus-visible:ring-2 focus-visible:ring-glaze-accent"
        >
          <Info size={14} weight="bold" aria-hidden="true" />
        </button>
      }
    >
      {children}
    </Popover>
  );
}
