import { ArrowUpRight } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveLocale } from "@/i18n";
import { formatNumber, formatPercent } from "@/lib/format";
import { HUE_PALETTES, type Hue } from "@/lib/tokens";
import { navigate } from "@/lib/url-state";

export interface BreakdownItem {
  key: string;
  href?: string;
  label: string;
  count: number;
  hue?: Hue;
}

export function BreakdownList({ items, total }: { items: BreakdownItem[]; total: number }) {
  const { t, i18n } = useTranslation();
  const locale = resolveLocale(i18n.language);
  if (!items.length) {
    return <p className="m-0 py-4 text-[13.5px] text-glaze-subtle">{t("common.none")}</p>;
  }
  const share = (count: number) => (total > 0 ? count / total : 0);
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((i) => (
        <li key={i.key} className="relative flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            {i.href ? (
              <a
                href={i.href}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
                  e.preventDefault();
                  navigate(e.currentTarget.href);
                }}
                className="inline-flex items-center gap-1 text-[13.5px] font-medium text-glaze-ink hover:text-glaze-active-fg after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-glaze-accent"
              >
                {i.label}
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            ) : (
              <span className="truncate text-[13.5px] font-medium text-glaze-ink">{i.label}</span>
            )}
            <span className="font-glaze-mono text-[12px] font-semibold text-glaze-label tabular-nums">
              <span className="mr-2 font-normal text-glaze-subtle">
                {formatPercent(share(i.count), locale)}
              </span>{" "}
              {formatNumber(i.count, locale)}
            </span>
          </div>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-glaze-pill">
            <div
              className="h-full rounded-full"
              style={{
                width: `${share(i.count) * 100}%`,
                backgroundColor: HUE_PALETTES[i.hue ?? "periwinkle"][500],
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
