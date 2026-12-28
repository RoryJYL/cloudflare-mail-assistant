import { Copy, Paperclip, Star, Trash } from "@phosphor-icons/react";
import type { V1MessageSummaryDto } from "@server/api/dto";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { HueTag } from "@/components/ui/hue-tag";
import { StatusPill } from "@/components/ui/status-pill";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MailHeading, MailMatch, SelectLoaded } from "@/features/messages/mail-list-parts";
import { useDateFormat } from "@/lib/format";
import { categoryHue, STORED_ACTION_STATUS, storedActionLabel } from "@/lib/labels";
import type { MailboxFilters } from "@/lib/url-state";

export const senderOf = (m: { fromName: string | null; fromAddress: string }) =>
  m.fromName ? `${m.fromName} <${m.fromAddress}>` : m.fromAddress;

export function MessageTable({
  items,
  keyword,
  hasMore,
  pending,
  category,
  onCategory,
  selectedId,
  checkedIds,
  onToggleCheck,
  onToggleAll,
  onToggleStar,
  onCopyValue,
  onDeleteOne,
  onOpen,
}: {
  keyword: string;
  hasMore: boolean;
  pending: boolean;
  category: MailboxFilters["category"];
  onCategory: (value: MailboxFilters["category"]) => void;
  items: V1MessageSummaryDto[];
  selectedId?: string;
  checkedIds: ReadonlySet<string>;
  onToggleCheck: (id: string, shift: boolean) => void;
  onToggleAll: () => void;
  onToggleStar: (id: string, nextStarred: boolean) => void;
  onCopyValue: (label: string, value: string) => void;
  onDeleteOne: (item: V1MessageSummaryDto) => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const fmt = useDateFormat();
  const checkedCount = items.reduce((n, m) => n + (checkedIds.has(m.id) ? 1 : 0), 0);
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
          <SelectLoaded
            count={items.length}
            checked={checkedCount}
            pending={pending}
            onToggleAll={onToggleAll}
          />
          <TableHead scope="col">
            <MailHeading label={t("messages.colMail")} count={items.length} hasMore={hasMore} />
          </TableHead>
          <TableHead scope="col">{t("messages.colCategory")}</TableHead>
          <TableHead scope="col">{t("messages.colOutcome")}</TableHead>
          <TableHead scope="col" align="right">
            {t("messages.colTime")}
          </TableHead>
          <TableHead scope="col" align="right" className="w-11 pl-0">
            <span className="sr-only">{t("messages.delete")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((m) => {
          const subject = m.subject.trim() || t("common.noSubject");
          const counterparty = senderOf(m);
          const dmarcFailed = m.dmarc === "fail" || m.dmarc === "softfail";
          const checked = checkedIds.has(m.id);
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

          const chips: [string, string | undefined][] = [
            [t("messages.detail.otp"), m.keyInfo.verificationCode],
            [t("messages.detail.amount"), m.keyInfo.amount],
            [t("messages.detail.deadline"), m.keyInfo.deadline],
            [t("messages.detail.tracking"), m.keyInfo.trackingNumber],
          ];
          const activeChips = chips.filter((c): c is [string, string] => Boolean(c[1]));

          return (
            <TableRow
              key={m.id}
              data-state={m.id === selectedId || checked ? "selected" : undefined}
              onClick={() => onOpen(m.id)}
              className="group cursor-pointer"
            >
              <TableCell
                className="w-20 pr-0"
                onClick={(e) => {
                  e.stopPropagation();
                }}
              >
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={checked}
                    disabled={pending}
                    title={t("messages.rangeHint")}
                    onMouseDown={(event) => {
                      if (event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.focus({ preventScroll: true });
                      }
                    }}
                    onCheckedChange={(_, details) =>
                      onToggleCheck(
                        m.id,
                        "shiftKey" in details.event && Boolean(details.event.shiftKey),
                      )
                    }
                    aria-label={t("messages.selectRowAria", { subject })}
                    className="size-6 align-middle"
                  />
                  <button
                    type="button"
                    aria-label={`${m.isStarred ? t("mailbox.unstar") : t("mailbox.star")} · ${subject}`}
                    aria-pressed={m.isStarred}
                    title={m.isStarred ? t("mailbox.unstar") : t("mailbox.star")}
                    disabled={pending}
                    onClick={() => onToggleStar(m.id, !m.isStarred)}
                    className={cn(
                      "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-glaze-accent",
                      m.isStarred
                        ? "text-amber-500 hover:text-amber-600"
                        : "text-glaze-subtle hover:text-glaze-ink",
                    )}
                  >
                    <Star size={15} weight={m.isStarred ? "fill" : "bold"} aria-hidden="true" />
                  </button>
                </div>
              </TableCell>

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
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(m.id);
                    }}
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

                <div title={counterparty} className="mt-0.5 truncate text-[12px] text-glaze-subtle">
                  <MailMatch text={counterparty} keyword={keyword} />
                </div>

                {preview && (
                  <p className="m-0 mt-1 line-clamp-1 text-[12.5px] text-glaze-muted">
                    <MailMatch text={preview} keyword={keyword} />
                  </p>
                )}

                {(m.archivedAt || m.escalated || dmarcFailed || activeChips.length > 0) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {m.archivedAt && (
                      <HueTag tone="neutral" size="xs">
                        {t("mailbox.views.archived")}
                      </HueTag>
                    )}
                    {m.escalated && (
                      <HueTag hue="periwinkle" tone="neutral" size="xs" className="shrink-0">
                        {t("messages.reviewedBadge")}
                      </HueTag>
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

              <TableCell className="whitespace-nowrap">
                <button
                  type="button"
                  className="inline-flex min-h-8 cursor-pointer items-center rounded-full outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-glaze-accent"
                  title={categoryAction}
                  aria-label={categoryAction}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCategory(category === categoryValue ? "" : categoryValue);
                  }}
                >
                  <HueTag
                    tone={m.category ? "soft" : "neutral"}
                    hue={m.category ? categoryHue(m.category) : "accent"}
                    size="sm"
                  >
                    {categoryLabel}
                  </HueTag>
                </button>
              </TableCell>

              <TableCell className="whitespace-nowrap">
                <StatusPill status={STORED_ACTION_STATUS[m.action]} size="sm">
                  {storedActionLabel(m.action)}
                </StatusPill>
              </TableCell>

              <TableCell
                align="right"
                className="whitespace-nowrap font-glaze-mono text-[12.5px] text-glaze-muted"
              >
                <time title={fmt.full(m.receivedAt)} dateTime={m.receivedAt}>
                  {fmt.short(m.receivedAt)}
                </time>
              </TableCell>

              <TableCell
                align="right"
                className="w-11 pl-0"
                onClick={(e) => {
                  e.stopPropagation();
                }}
              >
                <button
                  type="button"
                  aria-label={`${t("messages.delete")}: ${subject}`}
                  title={t("messages.delete")}
                  disabled={pending}
                  onClick={() => onDeleteOne(m)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-glaze-subtle opacity-70 transition-colors outline-none hover:bg-glaze-danger-bg hover:text-glaze-danger-fg hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-glaze-accent group-hover:opacity-100"
                >
                  <Trash size={15} weight="bold" aria-hidden="true" />
                </button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
