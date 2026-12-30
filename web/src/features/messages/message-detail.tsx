import {
  Archive,
  ArrowBendUpLeft,
  Check,
  Clock,
  Copy,
  DownloadSimple,
  EnvelopeSimple,
  EnvelopeSimpleOpen,
  Image,
  Paperclip,
  Sparkle,
  Star,
  Trash,
} from "@phosphor-icons/react";
import type { V1MessageDetailDto } from "@server/api/dto";
import type { Action } from "@server/domain/types";
import { cn } from "cn";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type AiTone,
  mailboxApi,
  type RemoteImagesMode,
  useAiDraft,
  useBatchMessages,
  useMailboxMessage,
  useMessageBody,
  useMessageFeedback,
  useThread,
} from "@/api";
import { Menu, type MenuItemConfig } from "@/components/action-menu";
import { Dialog, Drawer } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { HueTag } from "@/components/ui/hue-tag";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useSidebar } from "@/components/ui/sidebar";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { useMailAction } from "@/features/messages/use-mail-action";
import { resolveLocale } from "@/i18n";
import { formatPercent, useDateFormat } from "@/lib/format";
import { authLabel, categoryHue, pathLabel } from "@/lib/labels";
import { PRESS_CLASS } from "@/lib/motion";
import { safeSetMailHtml } from "@/lib/safe-html";
import { useCopy } from "@/lib/use-copy";
import type { ComposeSeed } from "./compose-dialog";
import { MailActions } from "./mail-actions";
import { MailCategory, MailOutcome } from "./mail-classification";
import { attachmentSize, replySubject } from "./mail-content";
import { senderOf } from "./message-table";
import { snoozeOptions } from "./snooze";

export function MessageDetail({
  id,
  onClose,
  onSelectMessage,
  onOpenCompose,
}: {
  id: string;
  onClose: () => void;
  onSelectMessage: (id: string) => void;
  onOpenCompose: (seed: ComposeSeed) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const query = useMailboxMessage(id);
  const patch = useMailAction();
  const batch = useBatchMessages();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const msgId = query.data?.id;
  const msgDir = query.data?.direction;
  const msgRead = query.data?.isRead;
  const mutatePatch = patch.mutate;

  // Auto-mark unread inbound email as read once per opening. Tracking the id keeps a
  // later manual "mark unread" from being immediately reverted by this effect.
  const autoMarkedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (id !== autoMarkedIdRef.current) autoMarkedIdRef.current = null;
  }, [id]);
  useEffect(() => {
    if (!msgId || msgId !== id || autoMarkedIdRef.current === msgId) return;
    autoMarkedIdRef.current = msgId;
    if (msgDir === "inbound" && msgRead === false) {
      mutatePatch({ id: msgId, patch: { isRead: true } });
    }
  }, [id, msgId, msgDir, msgRead, mutatePatch]);

  const title = query.data
    ? query.data.subject || t("common.noSubject")
    : query.isError
      ? t("messages.detail.loadFailed")
      : t("common.loading");

  async function confirmDelete() {
    if (!query.data) return;
    try {
      const res = await batch.mutateAsync({ ids: [query.data.id], op: "delete" });
      setConfirmOpen(false);
      onClose();
      toast({ title: t("messages.deleteSuccess", { count: res.affected }), status: "normal" });
    } catch (err) {
      toast({
        title: t("messages.deleteFailed", {
          message: err instanceof Error ? err.message : String(err),
        }),
        status: "error",
      });
    }
  }

  function openManualReply(m: V1MessageDetailDto) {
    const subject = replySubject(m.subject);
    const excerpt = m.snippet || undefined;
    if (m.direction === "outbound") {
      // Following up on mail we sent: address the original recipients, not ourselves
      onOpenCompose({
        replyToMessageId: m.id,
        threadId: m.threadId,
        ...(excerpt ? { excerpt } : {}),
        to: m.toAddress
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean)
          .map((address) => ({ address })),
        ...(m.cc.length ? { cc: m.cc } : {}),
        subject,
      });
      return;
    }
    const replyAddr = m.replyTo || m.fromAddress;
    onOpenCompose({
      replyToMessageId: m.id,
      threadId: m.threadId,
      ...(excerpt ? { excerpt } : {}),
      ...(replyAddr !== m.fromAddress ? { originalSender: m.fromAddress } : {}),
      to: [
        {
          address: replyAddr,
          ...(m.fromName && replyAddr === m.fromAddress ? { name: m.fromName } : {}),
        },
      ],
      subject,
    });
  }

  return (
    <>
      <Drawer
        bodyKey={id}
        open={id !== ""}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmOpen(false);
            onClose();
          }
        }}
        title={title}
        description={
          query.data
            ? query.data.direction === "outbound"
              ? t("mailbox.toPrefix", { to: query.data.toAddress })
              : senderOf(query.data)
            : undefined
        }
        footer={
          query.data ? (
            <div className="flex w-full flex-wrap items-center justify-end gap-2">
              {query.data.hasRaw && (
                <a
                  href={mailboxApi.rawUrl(query.data.id)}
                  aria-label={t("messages.detail.downloadRaw")}
                  title={t("messages.detail.downloadRaw")}
                  download={`${query.data.id}.eml`}
                  className={`inline-flex me-auto min-h-9 items-center justify-center gap-2 rounded-full bg-glaze-pill px-3 text-center text-[13.5px] font-semibold text-glaze-ink no-underline hover:bg-glaze-line/70 ${PRESS_CLASS}`}
                >
                  <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                  <span className="max-[480px]:hidden">{t("messages.detail.downloadRaw")}</span>
                </a>
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => openManualReply(query.data)}
              >
                <ArrowBendUpLeft size={15} weight="bold" aria-hidden="true" />
                {query.data.direction === "outbound"
                  ? t("outbox.followUpBtn")
                  : t("mailbox.compose.replyTitle")}
              </Button>
            </div>
          ) : undefined
        }
      >
        {query.data ? (
          <div className="flex flex-col gap-4">
            <DetailActionToolbar
              m={query.data}
              deleting={batch.isPending}
              onDelete={() => setConfirmOpen(true)}
            />
            <DetailBody
              key={query.data.id}
              m={query.data}
              onSelectThreadMessage={onSelectMessage}
              onOpenCompose={onOpenCompose}
            />
          </div>
        ) : query.isError ? (
          <ReadError message={query.error.message} retry={() => void query.refetch()} />
        ) : (
          <p className="m-0 text-[14px] text-glaze-subtle" aria-live="polite">
            {t("messages.detail.loading")}
          </p>
        )}
      </Drawer>

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !batch.isPending) setConfirmOpen(false);
        }}
        title={t("messages.deleteConfirmTitle", { count: 1 })}
        description={
          <>
            <strong className="mb-2 line-clamp-3 [overflow-wrap:anywhere]">{title}</strong>
            {t("messages.deleteConfirmDesc", { count: 1 })}
          </>
        }
        footer={
          <div className="flex justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmOpen(false)}
              disabled={batch.isPending}
            >
              {t("messages.cancel")}
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => void confirmDelete()}
              disabled={batch.isPending}
            >
              <Trash size={15} weight="bold" aria-hidden="true" />
              {batch.isPending ? t("messages.deleting") : t("messages.delete")}
            </Button>
          </div>
        }
      />
    </>
  );
}

function DetailActionToolbar({
  m,
  deleting,
  onDelete,
}: {
  m: V1MessageDetailDto;
  deleting: boolean;
  onDelete: () => void;
}) {
  const { isMobile } = useSidebar();
  const { t } = useTranslation();
  const toast = useToast();
  const patch = useMailAction();

  const [clock, setClock] = useState(() => new Date());
  function snooze(until: string | null) {
    patch.mutate(
      { id: m.id, patch: { snoozedUntil: until } },
      {
        onSuccess: () =>
          toast({
            title: t(until ? "mailbox.snooze.saved" : "mailbox.snooze.cleared"),
            status: "normal",
          }),
      },
    );
  }
  const snoozeItems: MenuItemConfig[] = snoozeOptions(clock).map(({ preset, until }) => ({
    id: preset,
    label: t(`mailbox.snooze.${preset}`),
    onSelect: () => snooze(until),
  }));
  if (m.snoozedUntil)
    snoozeItems.push({
      id: "clear",
      label: t("mailbox.snooze.clear"),
      separatorBefore: true,
      onSelect: () => snooze(null),
    });
  const actions: MenuItemConfig[] = [
    {
      id: "star",
      label: t(m.isStarred ? "mailbox.unstar" : "mailbox.star"),
      icon: (
        <Star
          size={15}
          weight={m.isStarred ? "fill" : "bold"}
          className={m.isStarred ? "text-amber-500" : undefined}
          aria-hidden="true"
        />
      ),
      onSelect: () => patch.mutate({ id: m.id, patch: { isStarred: !m.isStarred } }),
    },
  ];
  if (m.direction === "inbound") {
    const ReadIcon = m.isRead ? EnvelopeSimple : EnvelopeSimpleOpen;
    actions.push({
      id: "read",
      label: t(m.isRead ? "mailbox.markUnread" : "mailbox.markRead"),
      icon: <ReadIcon size={15} weight="bold" aria-hidden="true" />,
      onSelect: () => patch.mutate({ id: m.id, patch: { isRead: !m.isRead } }),
    });
  }
  actions.push({
    id: "archive",
    label: t(m.archivedAt ? "mailbox.unarchive" : "mailbox.archive"),
    icon: <Archive size={15} weight="bold" aria-hidden="true" />,
    onSelect: () => patch.mutate({ id: m.id, patch: { archived: !m.archivedAt } }),
  });

  const deleteIcon = <Trash size={15} weight="bold" aria-hidden="true" />;
  if (isMobile) {
    if (m.direction === "inbound") {
      for (const [index, option] of snoozeItems.entries()) {
        actions.push({
          ...option,
          icon: <Clock size={15} weight="bold" aria-hidden="true" />,
          label:
            option.id === "clear" ? option.label : `${t("mailbox.snooze.label")} · ${option.label}`,
          separatorBefore: index === 0,
        });
      }
    }
    actions.push({
      id: "delete",
      label: t("messages.delete"),
      icon: deleteIcon,
      onSelect: onDelete,
      separatorBefore: true,
      danger: true,
    });
    return (
      <div className="flex items-center gap-2">
        <DetailMetadata m={m} />
        <MailActions
          subject={m.subject.trim() || t("common.noSubject")}
          items={actions}
          pending={patch.isPending || deleting}
          onOpen={() => setClock(new Date())}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((action) => (
          <Button
            key={action.id}
            type="button"
            variant="secondary"
            size="sm"
            disabled={patch.isPending}
            onClick={action.onSelect}
          >
            {action.icon}
            {action.label}
          </Button>
        ))}
        {m.direction === "inbound" && (
          <Menu
            items={snoozeItems}
            onOpen={() => setClock(new Date())}
            trigger={
              <Button type="button" variant="secondary" size="sm" disabled={patch.isPending}>
                <Clock size={14} weight="bold" aria-hidden="true" />
                {t("mailbox.snooze.label")}
              </Button>
            }
          />
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDelete}
          disabled={deleting}
          className="ms-auto shrink-0 text-glaze-danger-fg hover:bg-glaze-coral-100 hover:text-glaze-coral-700"
        >
          {deleteIcon}
          {t("messages.delete")}
        </Button>
      </div>
      <DetailMetadata m={m} />
    </div>
  );
}

function Section({
  title,
  trailing,
  children,
}: {
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-[12px] font-bold tracking-wide text-glaze-subtle uppercase">
          {title}
        </h3>
        {trailing}
      </div>
      {children}
    </section>
  );
}

function DetailMetadata({ m }: { m: V1MessageDetailDto }) {
  const { t } = useTranslation();
  const fmt = useDateFormat();

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-glaze-muted">
      {m.isStarred && (
        <Star
          size={15}
          weight="fill"
          className="shrink-0 text-amber-500 lg:hidden"
          aria-label={t("mailbox.views.starred")}
        />
      )}
      {m.category && (
        <>
          <MailCategory category={m.category} />
          <span aria-hidden="true">·</span>
        </>
      )}
      <MailOutcome action={m.action} />
      {m.importance === "high" && (
        <span className="font-medium text-glaze-warn-fg">
          {t("messages.detail.highImportance")}
        </span>
      )}
      <time
        dateTime={m.receivedAt}
        className="ms-auto text-xs text-glaze-muted tabular-nums"
        title={fmt.full(m.receivedAt)}
      >
        {fmt.short(m.receivedAt)}
      </time>
      {m.snoozedUntil && (
        <span className="inline-flex items-center gap-1 text-xs text-glaze-active-icon">
          <Clock size={14} aria-hidden="true" />
          {t("mailbox.snooze.untilBadge", { time: fmt.short(m.snoozedUntil) })}
        </span>
      )}
    </div>
  );
}

function DetailBody({
  m,
  onSelectThreadMessage,
  onOpenCompose,
}: {
  m: V1MessageDetailDto;
  onSelectThreadMessage: (id: string) => void;
  onOpenCompose: (seed: ComposeSeed) => void;
}) {
  const { t } = useTranslation();
  const facts: [string, string | null | undefined][] = [
    [t("messages.detail.otp"), m.keyInfo.verificationCode],
    [t("messages.detail.amount"), m.keyInfo.amount],
    [t("messages.detail.deadline"), m.keyInfo.deadline],
    [t("messages.detail.tracking"), m.keyInfo.trackingNumber],
  ];
  const shown = facts.filter((f): f is [string, string] => Boolean(f[1]));
  const showAiInsights = m.direction === "inbound" || Boolean(m.summary) || shown.length > 0;

  const copy = useCopy();
  function copyFact(label: string, value: string) {
    void copy(value, t("mailbox.copiedValue", { label }));
  }

  return (
    <>
      {/* Sanitized Mail Body & Attachments */}
      <MailBodySection
        key={m.id}
        messageId={m.id}
        hasRaw={m.hasRaw}
        fallbackText={m.snippet ?? m.summary}
      />

      {/* AI Smart Reply */}
      {m.direction === "inbound" && <AiReplyCard m={m} onOpenCompose={onOpenCompose} />}

      {/* Conversation Thread */}
      <ThreadSection
        threadId={m.threadId}
        currentId={m.id}
        onSelectMessage={onSelectThreadMessage}
      />

      {/* Secondary Details (Default Collapsed) */}
      <div className="flex flex-col gap-2.5">
        {showAiInsights && <AiInsightsCard m={m} shown={shown} onCopyFact={copyFact} />}
        <MetadataCard m={m} />
      </div>
    </>
  );
}

function CollapsibleCard({
  title,
  icon,
  preview,
  children,
}: {
  title: string;
  icon?: ReactNode;
  preview?: ReactNode;
  children: ReactNode;
}) {
  return (
    <details className="glaze-disclosure rounded-inner border border-glaze-line/60 bg-glaze-soft">
      <summary className="rounded-inner px-4 py-3 text-[13px] outline-none transition-colors hover:bg-glaze-soft-hover/70 focus-visible:ring-2 focus-visible:ring-glaze-accent focus-visible:ring-inset">
        {icon}
        <span className="font-semibold text-glaze-ink">{title}</span>
        {preview && (
          <span className="ml-auto truncate text-[12px] text-glaze-muted">{preview}</span>
        )}
      </summary>
      <div className="@container/card border-t border-glaze-divider/80 px-4 py-3.5">{children}</div>
    </details>
  );
}

function AiInsightsCard({
  m,
  shown,
  onCopyFact,
}: {
  m: V1MessageDetailDto;
  shown: [string, string][];
  onCopyFact: (label: string, value: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = resolveLocale(i18n.language);
  const steps = m.trace?.steps ?? [];

  const preview =
    m.direction === "inbound"
      ? `${t(`messages.detail.handledShort.${m.action}`)} · ${m.decisionReason}`
      : m.summary
        ? t("messages.detail.aiSummary")
        : undefined;

  return (
    <CollapsibleCard
      title={t("messages.detail.aiCardTitle")}
      icon={
        <Sparkle
          size={14}
          weight="fill"
          className="shrink-0 text-glaze-active-icon"
          aria-hidden="true"
        />
      }
      preview={preview}
    >
      <div className="divide-y divide-glaze-divider/70">
        {m.summary && (
          <div className="py-3 first:pt-0 last:pb-0">
            <div className="mb-1.5 text-[11.5px] font-semibold text-glaze-subtle">
              {t("messages.detail.aiSummary")}
            </div>
            <p className="m-0 text-[13.5px] leading-6 text-glaze-ink">{m.summary}</p>
          </div>
        )}

        {shown.length > 0 && (
          <div className="py-3 first:pt-0 last:pb-0">
            <div className="mb-2 text-[11.5px] font-semibold text-glaze-subtle">
              {t("messages.detail.keyInfo")}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {shown.map(([label, value]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onCopyFact(label, value)}
                  className="group flex cursor-pointer flex-col items-start rounded-inner bg-glaze-active-bg px-3.5 py-2.5 text-left transition-colors outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-glaze-accent"
                >
                  <span className="flex w-full items-center justify-between text-[11px] font-semibold text-glaze-active-icon">
                    <span>{label}</span>
                    <Copy
                      size={12}
                      weight="bold"
                      className="opacity-60 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="mt-0.5 font-glaze-mono text-[14px] font-bold text-glaze-active-fg tabular-nums [overflow-wrap:anywhere]">
                    {value}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {m.direction === "inbound" && (
          <div className="py-3 first:pt-0 last:pb-0">
            <div className="mb-1 text-[11.5px] font-semibold text-glaze-subtle">
              {t("messages.detail.handling")}
            </div>
            <p className="m-0 text-[13px] font-medium text-glaze-ink">
              {t(`messages.detail.handled.${m.action}`)}
            </p>
            {m.decisionReason && (
              <p className="m-0 mt-0.5 text-[13px] text-glaze-label">
                {t("messages.detail.reasonLine", { reason: m.decisionReason })}
              </p>
            )}
            {m.trace?.escalation && (
              <p className="m-0 mt-0.5 text-[13px] text-glaze-label">
                {t("messages.detail.escalationReason", { reason: m.trace.escalation })}
              </p>
            )}
            {steps.length > 0 && (
              <details className="group/trace mt-2">
                <summary className="w-fit cursor-pointer rounded-sm text-[12.5px] text-glaze-muted outline-none hover:text-glaze-ink focus-visible:ring-2 focus-visible:ring-glaze-accent">
                  {t("messages.detail.traceToggle", { count: steps.length })}
                </summary>
                <ol className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0 text-[13px]">
                  {steps.map((st, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: step order is fixed
                    <li key={i} className="flex flex-wrap items-center gap-2">
                      <span className="font-glaze-mono text-[12px] text-glaze-subtle">
                        {i + 1}.
                      </span>
                      <span className="font-medium text-glaze-ink">{pathLabel(st.classifier)}</span>
                      {st.ok ? (
                        <>
                          {st.category && (
                            <HueTag hue={categoryHue(st.category)} size="sm">
                              {t(`domain.categories.${st.category}`)}
                            </HueTag>
                          )}
                          {st.confidence != null && (
                            <span className="font-glaze-mono text-[12px] text-glaze-muted">
                              {t("messages.detail.confidence", {
                                value: formatPercent(st.confidence, locale),
                              })}
                            </span>
                          )}
                        </>
                      ) : (
                        <StatusPill status="error" size="sm">
                          {t("messages.detail.stepFailed", {
                            error: st.error || t("common.unknownError"),
                          })}
                        </StatusPill>
                      )}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        )}

        {m.direction === "inbound" && (
          <div className="py-3 first:pt-0 last:pb-0">
            <div className="mb-2 text-[11.5px] font-semibold text-glaze-subtle">
              {t("mailbox.feedback.sectionTitle")}
            </div>
            <FeedbackPanel m={m} />
          </div>
        )}
      </div>
    </CollapsibleCard>
  );
}

function MetadataCard({ m }: { m: V1MessageDetailDto }) {
  const { t } = useTranslation();
  const fmt = useDateFormat();

  return (
    <CollapsibleCard
      title={t("messages.detail.metadata")}
      preview={<span className="font-glaze-mono">{fmt.short(m.receivedAt)}</span>}
    >
      <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-[13px] [overflow-wrap:anywhere] @min-[400px]/card:grid-cols-[auto_minmax(0,1fr)] @min-[400px]/card:gap-y-2 @max-[400px]/card:[&_dt:not(:first-child)]:mt-2">
        <dt className="font-medium text-glaze-muted">{t("messages.detail.from")}</dt>
        <dd className="m-0 text-glaze-ink [overflow-wrap:anywhere]">{senderOf(m)}</dd>
        <dt className="font-medium text-glaze-muted">{t("messages.detail.to")}</dt>
        <dd className="m-0 text-glaze-ink [overflow-wrap:anywhere]">{m.toAddress}</dd>
        {m.replyTo && m.replyTo !== m.fromAddress && (
          <>
            <dt className="font-medium text-glaze-muted">{t("mailbox.body.replyTo")}</dt>
            <dd className="m-0 text-glaze-ink [overflow-wrap:anywhere]">{m.replyTo}</dd>
          </>
        )}
        {m.cc.length > 0 && (
          <>
            <dt className="font-medium text-glaze-muted">{t("mailbox.compose.ccLabel")}</dt>
            <dd className="m-0 text-glaze-ink [overflow-wrap:anywhere]">
              {m.cc.map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join(", ")}
            </dd>
          </>
        )}
        {m.direction === "outbound" && m.bcc.length > 0 && (
          <>
            <dt className="font-medium text-glaze-muted">{t("mailbox.compose.bccLabel")}</dt>
            <dd className="m-0 text-glaze-ink [overflow-wrap:anywhere]">
              {m.bcc.map((a) => a.address).join(", ")}
            </dd>
          </>
        )}
        <dt className="font-medium text-glaze-muted">
          {m.direction === "outbound" ? t("outbox.sentAtLabel") : t("messages.detail.receivedAt")}
        </dt>
        <dd className="m-0 font-glaze-mono text-glaze-ink">{fmt.full(m.receivedAt)}</dd>
        {m.direction === "inbound" && (
          <>
            <dt className="font-medium text-glaze-muted">{t("messages.detail.authResult")}</dt>
            <dd className="m-0 text-glaze-ink">
              {(["spf", "dkim", "dmarc"] as const)
                .map((k) => `${k.toUpperCase()} ${authLabel(m.auth[k])}`)
                .join(" · ")}
            </dd>
          </>
        )}
      </dl>
    </CollapsibleCard>
  );
}

function AiReplyCard({
  m,
  onOpenCompose,
}: {
  m: V1MessageDetailDto;
  onOpenCompose: (seed: ComposeSeed) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const inputId = useId();
  const aiDraft = useAiDraft();
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [instruction, setInstruction] = useState("");
  const [tone, setTone] = useState<AiTone>("professional");

  async function generate(customPrompt?: string) {
    const instr = (customPrompt ?? instruction).trim();
    if (!instr || aiDraft.isPending) return;
    try {
      const res = await aiDraft.mutateAsync({
        messageId: m.id,
        instruction: instr,
        tone,
        saveAsDraft: true,
      });
      toast({ title: t("mailbox.aiReply.generatedToast"), status: "normal" });
      if (!active.current) return;
      if (!customPrompt) setInstruction("");
      if (res.draft) {
        onOpenCompose({ draft: res.draft });
      } else {
        onOpenCompose({
          replyToMessageId: m.id,
          threadId: m.threadId,
          to: [{ address: m.replyTo || m.fromAddress }],
          subject: res.generated.subject,
          textBody: res.generated.textBody,
        });
      }
    } catch (err) {
      toast({
        title: t("mailbox.aiReply.failedToast", {
          message: err instanceof Error ? err.message : String(err),
        }),
        status: "error",
      });
    }
  }

  const tones: AiTone[] = ["professional", "concise", "friendly"];

  return (
    <div className="flex flex-col gap-3 rounded-inner border border-glaze-line/70 bg-glaze-soft p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px] font-bold tracking-wide text-glaze-subtle uppercase">
          <Sparkle size={14} weight="fill" className="text-glaze-active-icon" aria-hidden="true" />
          <span>{t("mailbox.aiReply.sectionTitle")}</span>
        </div>

        <div className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-inner bg-glaze-pill p-0.5">
          {tones.map((tn) => (
            <button
              key={tn}
              type="button"
              disabled={aiDraft.isPending}
              aria-pressed={tone === tn}
              onClick={() => setTone(tn)}
              className={cn(
                "min-h-7 cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors",
                tone === tn
                  ? "bg-glaze-popup text-glaze-ink shadow-xs"
                  : "text-glaze-subtle hover:text-glaze-ink",
              )}
            >
              {t(`mailbox.aiReply.tones.${tn}`)}
            </button>
          ))}
        </div>
      </div>

      <p className="m-0 text-xs text-glaze-muted">{t("mailbox.aiReply.draftHint")}</p>
      <form
        className="flex flex-col items-stretch gap-2 min-[480px]:flex-row min-[480px]:items-center"
        onSubmit={(e) => {
          e.preventDefault();
          void generate();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          {t("mailbox.aiReply.sectionTitle")}
        </label>
        <Input
          id={inputId}
          name="instruction"
          disabled={aiDraft.isPending}
          maxLength={1000}
          surface="white"
          value={instruction}
          placeholder={t("mailbox.aiReply.placeholder")}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.nativeEvent.isComposing) {
              e.preventDefault();
            }
          }}
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="shrink-0"
          disabled={aiDraft.isPending || !instruction.trim()}
        >
          <Sparkle size={14} weight="fill" aria-hidden="true" />
          {aiDraft.isPending
            ? t("mailbox.aiReply.generatingBtn")
            : t("mailbox.aiReply.generateBtn")}
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            [t("mailbox.aiReply.quickAck"), "礼貌确认已收到邮件，告知会尽快处理"],
            [t("mailbox.aiReply.quickAccept"), "同意对方的提议与安排，并礼貌确认"],
            [t("mailbox.aiReply.quickDecline"), "礼貌且得体地婉拒，感谢对方来信"],
          ] as const
        ).map(([label, prompt]) => (
          <button
            key={label}
            type="button"
            disabled={aiDraft.isPending}
            onClick={() => void generate(prompt)}
            className="cursor-pointer rounded-full border border-glaze-line/70 bg-glaze-popup/80 px-2.5 py-1 text-[11.5px] font-medium text-glaze-label transition-colors hover:border-glaze-accent/40 hover:bg-glaze-active-bg hover:text-glaze-active-fg disabled:opacity-50"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ReadError({ message, retry }: { message: string; retry: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-inner bg-glaze-danger-bg p-3 text-sm text-glaze-danger-fg [overflow-wrap:anywhere]"
    >
      <span>{message}</span>
      <Button variant="secondary" size="sm" onClick={retry}>
        {t("common.retry")}
      </Button>
    </div>
  );
}

function MailBodySection({
  messageId,
  hasRaw,
  fallbackText,
}: {
  messageId: string;
  hasRaw: boolean;
  fallbackText: string | null;
}) {
  const { t } = useTranslation();
  const [remoteImages, setRemoteImages] = useState<RemoteImagesMode>("auto");
  const [mode, setMode] = useState<"html" | "text">("html");
  const htmlContainerRef = useRef<HTMLDivElement>(null);

  const query = useMessageBody(messageId, remoteImages, hasRaw);
  const data = query.data;
  const hasHtml = Boolean(data?.html);
  const canSwitch = hasHtml && Boolean(data?.text.trim());
  const decisionSource = data?.remoteImagesDecision?.source;
  const blockedLabel =
    decisionSource === "ai"
      ? t("mailbox.body.remoteBlockedByAi")
      : decisionSource === "rule"
        ? t("mailbox.body.remoteBlockedByRule")
        : decisionSource === "manual"
          ? t("mailbox.body.remoteBlockedByManual")
          : t("mailbox.body.remoteBlocked");

  useEffect(() => {
    if (mode === "html" && data?.html && htmlContainerRef.current) {
      safeSetMailHtml(
        htmlContainerRef.current,
        data.html,
        data.remoteImagesShown && remoteImages !== "block",
      );
    }
  }, [mode, data?.html, data?.remoteImagesShown, remoteImages]);

  return (
    <Section
      title={!hasRaw && fallbackText ? t("mailbox.body.preview") : t("mailbox.body.sectionTitle")}
      trailing={
        canSwitch ? (
          <SegmentedControl
            size="sm"
            aria-label={t("mailbox.body.sectionTitle")}
            value={mode}
            options={[
              { value: "html", label: t("mailbox.body.tabHtml") },
              { value: "text", label: t("mailbox.body.tabText") },
            ]}
            onValueChange={setMode}
          />
        ) : undefined
      }
    >
      {!hasRaw ? (
        <div className="rounded-inner bg-glaze-soft p-4 text-[13.5px] leading-6 whitespace-pre-wrap text-glaze-ink [overflow-wrap:anywhere]">
          {fallbackText && <p className="m-0 mb-2">{fallbackText}</p>}
          <span className="text-xs text-glaze-muted">{t("messages.detail.noRaw")}</span>
        </div>
      ) : query.isPending ? (
        <p
          role="status"
          className="m-0 rounded-inner bg-glaze-soft p-4 text-[13px] text-glaze-subtle"
        >
          {t("mailbox.body.loading")}
        </p>
      ) : query.isError ? (
        <ReadError message={query.error.message} retry={() => void query.refetch()} />
      ) : (
        <div className="flex flex-col gap-2.5">
          {data && data.attachments.length > 0 && (
            <details
              className="glaze-disclosure rounded-inner bg-glaze-soft"
              open={data.attachments.length <= 2}
            >
              <summary className="px-3 py-2 text-xs font-semibold text-glaze-label">
                <Paperclip size={14} aria-hidden="true" />
                {t("mailbox.body.attachmentsTitle", { count: data.attachments.length })}
                <span className="ms-auto font-normal tabular-nums">
                  {attachmentSize(data.attachments.reduce((size, file) => size + file.size, 0))}
                </span>
              </summary>
              <div className="flex flex-col gap-1 px-2 pb-2">
                {data.attachments.map((att) => (
                  <a
                    key={att.id}
                    href={mailboxApi.attachmentUrl(messageId, att.id)}
                    download={att.filename}
                    title={att.filename}
                    aria-label={t("mailbox.body.downloadFile", {
                      name: att.filename,
                      size: attachmentSize(att.size),
                    })}
                    className="flex min-h-10 items-center gap-2 rounded-item bg-glaze-popup px-3 py-2 text-[13px] font-medium text-glaze-ink no-underline hover:bg-glaze-active-bg focus-visible:ring-2 focus-visible:ring-glaze-accent"
                  >
                    <bdi className="min-w-0 flex-1 [overflow-wrap:anywhere]">{att.filename}</bdi>
                    {data.attachments.length > 1 && (
                      <span className="shrink-0 text-xs text-glaze-muted">
                        {attachmentSize(att.size)}
                      </span>
                    )}
                    <DownloadSimple
                      size={16}
                      weight="bold"
                      className="shrink-0 text-glaze-active-icon"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>
            </details>
          )}
          {mode === "html" &&
            hasHtml &&
            data?.hasRemoteImages &&
            (!data.remoteImagesShown ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-inner bg-glaze-active-bg px-3.5 py-2 text-[12px] text-glaze-active-fg">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Image size={14} weight="bold" aria-hidden="true" />
                  <span>
                    {blockedLabel}
                    <span className="block">{t("mailbox.body.remoteHint")}</span>
                  </span>
                </span>
                <button
                  type="button"
                  disabled={query.isFetching}
                  onClick={() => setRemoteImages("show")}
                  className="min-h-8 cursor-pointer rounded-full bg-glaze-popup px-2.5 py-0.5 text-[11.5px] font-bold text-glaze-active-fg shadow-xs hover:brightness-95 disabled:cursor-wait disabled:opacity-60"
                >
                  {t("mailbox.body.showRemote")}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-inner bg-glaze-soft px-3.5 py-1.5 text-[12px] text-glaze-muted">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Sparkle
                    size={13}
                    weight="fill"
                    className="text-glaze-active-icon"
                    aria-hidden="true"
                  />
                  {decisionSource === "ai"
                    ? t("mailbox.body.remoteShownByAi")
                    : t("mailbox.body.remoteShown")}
                </span>
                <button
                  type="button"
                  disabled={query.isFetching}
                  onClick={() => setRemoteImages("block")}
                  className="min-h-8 cursor-pointer rounded-full bg-glaze-popup px-2.5 py-0.5 text-[11.5px] font-semibold text-glaze-label shadow-xs hover:text-glaze-ink disabled:cursor-wait disabled:opacity-60"
                >
                  {t("mailbox.body.hideRemote")}
                </button>
              </div>
            ))}

          {mode === "html" && hasHtml ? (
            <div
              ref={htmlContainerRef}
              className="mail-html min-w-0 overflow-x-auto rounded-inner border border-glaze-line/60 bg-glaze-popup p-4 text-[15px] leading-7 text-glaze-ink [&_a]:text-glaze-active-icon [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-glaze-line [&_blockquote]:pl-3 [&_img]:max-w-full [overflow-wrap:anywhere] [&_pre]:overflow-x-auto"
            />
          ) : (
            <pre
              dir="auto"
              className="m-0 min-w-0 rounded-inner bg-glaze-soft p-4 font-sans text-[15px] leading-7 whitespace-pre-wrap text-glaze-ink [overflow-wrap:anywhere]"
            >
              {data?.text || fallbackText || t("mailbox.body.empty")}
            </pre>
          )}
        </div>
      )}
    </Section>
  );
}

function ThreadSection({
  threadId,
  currentId,
  onSelectMessage,
}: {
  threadId: string;
  currentId: string;
  onSelectMessage: (id: string) => void;
}) {
  const { t } = useTranslation();
  const fmt = useDateFormat();
  const query = useThread(threadId);
  const items = query.data?.items ?? [];

  if (query.isError && !items.length)
    return <ReadError message={query.error.message} retry={() => void query.refetch()} />;
  if (items.length <= 1) return null;

  return (
    <Section title={t("mailbox.thread.sectionTitle", { count: items.length })}>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((item) => {
          const isCurrent = item.id === currentId;
          return (
            <li key={item.id}>
              <button
                type="button"
                disabled={isCurrent}
                onClick={() => onSelectMessage(item.id)}
                className={cn(
                  "flex w-full flex-col gap-1 rounded-inner border px-3.5 py-2.5 text-left transition-colors",
                  isCurrent
                    ? "cursor-default border-glaze-accent/40 bg-glaze-active-bg"
                    : "cursor-pointer border-glaze-line/60 bg-glaze-soft hover:bg-glaze-pill",
                )}
              >
                <div className="flex w-full min-w-0 items-center justify-between gap-2 text-[12px]">
                  <span className="truncate font-semibold text-glaze-ink">
                    {item.direction === "outbound"
                      ? `${t("mailbox.sentBadge")} → ${item.toAddress}`
                      : senderOf(item)}
                  </span>
                  <span className="shrink-0 font-glaze-mono text-[11.5px] text-glaze-muted">
                    {isCurrent ? t("mailbox.thread.current") : fmt.short(item.receivedAt)}
                  </span>
                </div>
                {(item.summary || item.snippet) && (
                  <p className="m-0 line-clamp-1 text-[12px] text-glaze-muted">
                    {item.summary || item.snippet}
                  </p>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

const FEEDBACK_ACTIONS = ["forward", "inbox", "quarantine"] as const;

function FeedbackPanel({ m }: { m: V1MessageDetailDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useId();
  const feedback = useMessageFeedback();
  const [ruleScope, setRuleScope] = useState<"none" | "domain" | "address">("none");

  const address = m.fromAddress.toLowerCase();
  const domain = address.slice(address.lastIndexOf("@") + 1);
  const scopes = [
    ["none", t("mailbox.feedback.scopeNone")],
    ...(domain ? [["domain", t("mailbox.feedback.scopeDomain", { value: domain })] as const] : []),
    ...(address
      ? [["address", t("mailbox.feedback.scopeAddress", { value: address })] as const]
      : []),
  ] as const;

  async function applyFeedback(action: Action) {
    const actionLabel = t(`mailbox.feedback.to.${action as (typeof FEEDBACK_ACTIONS)[number]}`);
    try {
      const res = await feedback.mutateAsync({
        id: m.id,
        action,
        ...(ruleScope !== "none" ? { createSenderRule: { match: ruleScope } } : {}),
      });
      toast({
        title: res.senderRule
          ? t("mailbox.feedback.savedWithRuleToast", {
              action: actionLabel,
              value: res.senderRule.value,
            })
          : t("mailbox.feedback.savedToast", { action: actionLabel }),
        status: "normal",
      });
    } catch (err) {
      toast({
        title: t("mailbox.feedback.failedToast", {
          message: err instanceof Error ? err.message : String(err),
        }),
        status: "error",
      });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
        <legend className="mb-1 text-[12.5px] text-glaze-muted">
          {t("mailbox.feedback.scopeLegend")}
        </legend>
        {scopes.map(([val, label]) => {
          const radioId = `${groupId}-${val}`;
          return (
            <div key={val} className="flex min-w-0 items-center gap-2">
              <input
                id={radioId}
                type="radio"
                name={`rule-scope-${groupId}`}
                value={val}
                checked={ruleScope === val}
                onChange={() => setRuleScope(val)}
                className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-glaze-accent"
              />
              <label
                htmlFor={radioId}
                className="min-w-0 cursor-pointer text-[12.5px] text-glaze-ink [overflow-wrap:anywhere]"
              >
                {label}
              </label>
            </div>
          );
        })}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        {FEEDBACK_ACTIONS.map((action) => {
          const isCurrent = m.action === action;
          return (
            <Button
              key={action}
              type="button"
              variant="secondary"
              size="sm"
              // 只改这一封时，选当前方式没有任何效果
              disabled={feedback.isPending || (isCurrent && ruleScope === "none")}
              onClick={() => void applyFeedback(action)}
            >
              {isCurrent && <Check size={14} weight="bold" aria-hidden="true" />}
              {t(`mailbox.feedback.to.${action}`)}
              {isCurrent && (
                <span className="text-glaze-muted">{t("mailbox.feedback.current")}</span>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
