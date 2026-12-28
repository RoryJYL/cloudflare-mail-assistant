import { ArrowUpRight } from "@phosphor-icons/react";
import { StatusPill } from "@/components/ui/status-pill";
import { Tile } from "@/components/ui/tile";
import type { Status, TileTone } from "@/lib/tokens";

export interface KpiStripMetric {
  label: string;
  value: string;
  delta: string;
  status: Status;
  sub?: string;
  onClick?: () => void;
}

export function KpiStripCard({
  metrics,
  tone = "white",
  hint,
}: {
  metrics: KpiStripMetric[];
  tone?: TileTone;
  hint?: string;
}) {
  return (
    <Tile size="f" tone={tone}>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {metrics.slice(0, 4).map((m, i) => {
          const content = (
            <>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-[13px] font-semibold text-glaze-muted">{m.label}</span>
                {m.delta && (
                  <StatusPill status={m.status} showDot={false} size="sm">
                    {m.delta}
                  </StatusPill>
                )}
              </div>
              <div className="mt-2 font-glaze-display text-[34px] leading-none font-extrabold tracking-[-0.03em] text-glaze-ink tabular-nums">
                {m.value}
              </div>
              {m.sub && <div className="mt-1.5 text-[12px] text-glaze-subtle">{m.sub}</div>}
            </>
          );

          return (
            <div
              key={m.label}
              className={i > 0 ? "lg:border-l lg:border-glaze-divider lg:pl-6" : ""}
            >
              {m.onClick ? (
                <button
                  type="button"
                  onClick={m.onClick}
                  className="flex w-full cursor-pointer flex-col rounded-inner text-left transition-colors outline-none hover:bg-glaze-soft focus-visible:ring-2 focus-visible:ring-glaze-accent"
                >
                  {content}
                </button>
              ) : (
                content
              )}
            </div>
          );
        })}
      </div>
      {hint && (
        <p className="m-0 mt-3 flex items-start gap-1 text-xs text-glaze-muted">
          <ArrowUpRight className="mt-0.5 shrink-0" aria-hidden="true" size={13} />
          {hint}
        </p>
      )}
    </Tile>
  );
}
