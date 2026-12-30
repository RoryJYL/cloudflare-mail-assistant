import { Copy, Paperclip } from "@phosphor-icons/react";
import type { V1MessageSummaryDto } from "@server/api/dto";
import type { Action } from "@server/domain/types";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { HueTag } from "@/components/ui/hue-tag";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MailHeading, MailMatch, MailRow } from "@/features/messages/mail-list-parts";
import type { MailTableSelection } from "@/features/messages/use-mail-selection";
import type { MailboxFilters } from "@/lib/url-state";
import { MailCategory, MailOutcome } from "./mail-classification";

export const senderOf = (m: { fromName: string | null; fromAddress: string }) =>
  m.fromName ? `${m.fromName} <${m.fromAddress}>` : m.fromAddress;

const VIEW_ACTION: Partial<Record<MailboxFilters["view"], Action>> = {
  focus: "forward",
  inbox: "inbox",
  quarantine: "quarantine",
};

export function MessageTable({
  items,
  filters,
  hasMore,
  onCategory,
  selectedId,
  selection,
  onToggleStar,
  onCopyValue,
  onOpen,
}: {
  filters: Pick<MailboxFilters, "q" | "category" | "view" | "outcome">;
  hasMore: boolean;
  onCategory: (value: MailboxFilters["category"]) => void;
  items: V1MessageSummaryDto[];
  selectedId?: string;
  selection: MailTableSelection;
  onToggleStar: (id: string, nextStarred: boolean) => void;
  onCopyValue: (label: string, value: string) => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { isMobile, selecting } = selection;
  const { q: keyword, category, view, outcome } = filters;
  // Only omit an outcome already stated by the view or filter. A mixed view can
  // still contain other outcomes on the next page, even if this page is uniform.
  const impliedAction = outcome || VIEW_ACTION[view];
  const showOutcome = !impliedAction || items.some((m) => m.action !== impliedAction);
  return (
    <Table
      density="comfortable"
      stickyHeader
      aria-label={t("messages.tableAria")}
      data-mailbox="inbox"
      className="min-w-[680px]"
    >
      <TableHeader>
        <TableRow>
          <MailHeading
            label={t("messages.colMail")}
            count={items.length}
            hasMore={hasMore}
            selection={selection}
          />
          {isMobile && <TableHead scope="col">{t("outbox.colSubject")}</TableHead>}
          {!isMobile && <TableHead scope="col">{t("messages.colCategory")}</TableHead>}
          {!isMobile && showOutcome && (
            <TableHead scope="col">{t("messages.colOutcome")}</TableHead>
          )}
          <TableHead scope="col" align="right">
            {t("messages.colTime")}
          </TableHead>
          <TableHead scope="col" align="right" hidden={isMobile && selecting} className="w-12 pl-0">
            {!selecting && (
              <span className="sr-only">
                {t(isMobile ? "messages.actions" : "messages.delete")}
              </span>
            )}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((m) => {
          const subject = m.subject.trim() || t("common.noSubject");
          const counterparty = senderOf(m);
          const dmarcFailed = m.dmarc === "fail" || m.dmarc === "softfail";
          const unread = !m.isRead;
          const preview =
            keyword && m.snippet?.toLowerCase().includes(keyword.toLowerCase())
              ? m.snippet
              : m.summary || m.snippet;
          const categoryValue = m.category ?? "unclassified";
          const categoryLabel = t(`domain.categories.${categoryValue}`);
          const categoryAction = t(
            category === categoryValue ? "messages.removeCategory" : "messages.filterByCategory",
            { category: categoryLabel },
          );

          const categoryButton = (
            <button
              type="button"
              className="inline-flex min-h-8 shrink-0 cursor-pointer items-center rounded-sm text-[12.5px] underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-glaze-accent aria-pressed:underline"
              disabled={selecting}
              title={categoryAction}
              aria-label={categoryAction}
              aria-pressed={category === categoryValue}
              onClick={(e) => {
                e.stopPropagation();
                onCategory(category === categoryValue ? "" : categoryValue);
              }}
            >
              <MailCategory category={m.category} />
            </button>
          );

          const chips: [string, string | undefined][] = [
            [t("messages.detail.otp"), m.keyInfo.verificationCode],
            [t("messages.detail.amount"), m.keyInfo.amount],
            [t("messages.detail.deadline"), m.keyInfo.deadline],
            [t("messages.detail.tracking"), m.keyInfo.trackingNumber],
          ];
          const showArchived = m.archivedAt && view !== "archived";
          const activeChips = chips.filter((c): c is [string, string] => Boolean(c[1]));

          return (
            <MailRow
              key={m.id}
              item={m}
              subject={subject}
              contact={counterparty}
              keyword={keyword}
              selection={selection}
              selectedId={selectedId}
              onToggleStar={onToggleStar}
              onOpen={onOpen}
            >
              <th
                scope="row"
                className="px-3.5 py-3 text-left font-normal [overflow-wrap:anywhere]"
              >
                <div className="flex items-center gap-1.5">
                  {unread && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-glaze-active-icon"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    data-mail-subject=""
                    title={subject}
                    aria-label={[
                      unread && t("mailbox.unread"),
                      subject,
                      m.hasAttachments && t("mailbox.hasAttachments"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    aria-pressed={selecting ? selection.checkedIds.has(m.id) : undefined}
                    disabled={selecting && selection.pending}
                    className={cn(
                      "min-h-7 min-w-0 flex-1 cursor-pointer truncate rounded-md text-left text-[14px] transition-colors outline-none hover:text-glaze-active-icon focus-visible:ring-2 focus-visible:ring-glaze-accent",
                      unread ? "font-bold text-glaze-ink" : "font-medium text-glaze-ink/90",
                    )}
                  >
                    <MailMatch text={subject} keyword={keyword} />
                  </button>
                  {m.hasAttachments && (
                    <Paperclip
                      size={13.5}
                      weight="bold"
                      className="shrink-0 text-glaze-subtle"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {!isMobile && (
                  <div
                    title={counterparty}
                    className="mt-0.5 truncate text-[12px] text-glaze-subtle"
                  >
                    <MailMatch text={counterparty} keyword={keyword} />
                  </div>
                )}

                {isMobile ? (
                  <div className="flex flex-wrap items-center gap-x-4 overflow-clip text-[12.5px] font-normal text-glaze-muted [overflow-clip-margin:4px]">
                    <span className="inline-flex items-center gap-1.5">
                      {categoryButton}
                      {showOutcome && (
                        <>
                          <span aria-hidden="true">·</span>
                          <MailOutcome action={m.action} />
                        </>
                      )}
                    </span>
                    {preview && (
                      <p className="relative m-0 min-w-0 flex-1 basis-32 before:absolute before:inset-y-1 before:-start-2 before:w-px before:bg-glaze-border">
                        <span className="block truncate">
                          <MailMatch text={preview} keyword={keyword} />
                        </span>
                      </p>
                    )}
                  </div>
                ) : (
                  preview && (
                    <p className="m-0 mt-1 line-clamp-1 text-[12.5px] text-glaze-muted">
                      <MailMatch text={preview} keyword={keyword} />
                    </p>
                  )
                )}

                {(showArchived || m.escalated || dmarcFailed || activeChips.length > 0) && (
                  <div className="flex flex-wrap items-center gap-2 font-normal lg:mt-1.5">
                    {showArchived && (
                      <span className="text-xs text-glaze-muted">
                        {t("mailbox.views.archived")}
                      </span>
                    )}
                    {m.escalated && (
                      <span className="text-xs text-glaze-muted">
                        {t("messages.reviewedBadge")}
                      </span>
                    )}
                    {dmarcFailed && (
                      <HueTag hue="coral" size="xs" className="shrink-0">
                        {t("messages.dmarcWarn")}
                      </HueTag>
                    )}
                    {activeChips.map(([label, value]) => (
                      <button
                        key={label}
                        type="button"
                        disabled={selecting}
                        aria-label={`${t("common.copy")} ${label} · ${value}`}
                        title={`${t("common.copy")} ${label}: ${value}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onCopyValue(label, value);
                        }}
                        className="inline-flex min-h-7 max-w-full cursor-pointer items-center gap-1 rounded-full bg-glaze-active-bg px-2.5 py-0.5 font-glaze-mono text-[11.5px] font-semibold text-glaze-active-fg transition-colors hover:brightness-95 focus-visible:ring-2 focus-visible:ring-glaze-accent"
                      >
                        <span className="shrink-0 font-sans text-[11px] font-medium text-glaze-active-fg">
                          {label}
                        </span>
                        <span className="truncate">{value}</span>
                        <Copy size={11} weight="bold" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </th>

              {!isMobile && (
                <TableCell data-mail-category="" className="whitespace-nowrap">
                  {categoryButton}
                </TableCell>
              )}
              {!isMobile && showOutcome && (
                <TableCell data-mail-outcome="" className="whitespace-nowrap text-[12.5px]">
                  <MailOutcome action={m.action} />
                </TableCell>
              )}
            </MailRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
