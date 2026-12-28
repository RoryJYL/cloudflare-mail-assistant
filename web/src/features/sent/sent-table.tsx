import { Paperclip, Star, Trash } from "@phosphor-icons/react";
import type { V1MessageSummaryDto } from "@server/api/dto";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { HueTag } from "@/components/ui/hue-tag";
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

export function SentTable({
  items,
  keyword,
  hasMore,
  pending,
  selectedId,
  checkedIds,
  onToggleCheck,
  onToggleAll,
  onToggleStar,
  onDeleteOne,
  onOpen,
}: {
  keyword: string;
  hasMore: boolean;
  pending: boolean;
  items: V1MessageSummaryDto[];
  selectedId?: string;
  checkedIds: ReadonlySet<string>;
  onToggleCheck: (id: string, shift: boolean) => void;
  onToggleAll: () => void;
  onToggleStar: (id: string, nextStarred: boolean) => void;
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
      aria-label={t("outbox.sentTableAria")}
      data-mailbox="sent"
      className="min-w-[640px]"
    >
      <TableHeader>
        <TableRow>
          <SelectLoaded
            count={items.length}
            checked={checkedCount}
            pending={pending}
            onToggleAll={onToggleAll}
          />
          <TableHead scope="col" className="w-[220px]">
            <MailHeading label={t("outbox.colRecipient")} count={items.length} hasMore={hasMore} />
          </TableHead>
          <TableHead scope="col">{t("outbox.colSubject")}</TableHead>
          <TableHead scope="col" align="right" className="w-[148px]">
            {t("outbox.colSentAt")}
          </TableHead>
          <TableHead scope="col" align="right" className="w-11 pl-0">
            <span className="sr-only">{t("messages.delete")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((m) => {
          const subject = m.subject.trim() || t("common.noSubject");
          const checked = checkedIds.has(m.id);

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

              <TableCell className="max-w-[220px]">
                <div
                  title={m.toAddress}
                  className="truncate text-[13.5px] font-medium text-glaze-ink"
                >
                  <MailMatch text={m.toAddress} keyword={keyword} />
                </div>
              </TableCell>

              <th
                scope="row"
                className="px-3.5 py-3 text-left font-normal [overflow-wrap:anywhere]"
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-mail-subject=""
                    title={subject}
                    aria-label={[subject, m.hasAttachments && t("mailbox.hasAttachments")]
                      .filter(Boolean)
                      .join(" · ")}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(m.id);
                    }}
                    className="min-h-7 min-w-0 flex-1 cursor-pointer truncate rounded-md text-left text-[14px] font-semibold text-glaze-ink transition-colors outline-none hover:text-glaze-active-icon focus-visible:ring-2 focus-visible:ring-glaze-accent"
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
                  {m.archivedAt && (
                    <HueTag tone="neutral" size="xs" className="shrink-0">
                      {t("mailbox.views.archived")}
                    </HueTag>
                  )}
                </div>
                {m.snippet && (
                  <p className="m-0 mt-0.5 line-clamp-1 text-[12.5px] font-normal text-glaze-muted">
                    <MailMatch text={m.snippet} keyword={keyword} />
                  </p>
                )}
              </th>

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
