import { Copy, MagnifyingGlass, PaperPlaneTilt, TelegramLogo } from "@phosphor-icons/react";
import type { Settings } from "@server/policy/schema";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTelegramChats, useTelegramStatus, useTelegramTest } from "@/api";
import { Checkbox } from "@/components/controls";
import { Dialog } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { Tile } from "@/components/ui/tile";
import { useToast } from "@/components/ui/toast";
import { useCopy } from "@/lib/use-copy";

export interface TelegramCardProps {
  settings: Pick<Settings, "telegramSummaries" | "telegramQuiet">;
  onChange: (key: "telegramSummaries" | "telegramQuiet", value: boolean) => void;
  headerMeta?: ReactNode;
}

export function TelegramCard({ settings, onChange, headerMeta }: TelegramCardProps) {
  const { t } = useTranslation();
  const status = useTelegramStatus();
  const chats = useTelegramChats();
  const test = useTelegramTest();
  const toast = useToast();
  const copy = useCopy();
  const s = status.data;
  const ready = Boolean(s?.bot && s.chatId && !s.issue && !status.isError);
  const [confirmTest, setConfirmTest] = useState(false);

  return (
    <Tile
      render={<section />}
      size="f"
      tone="white"
      aria-labelledby="h-telegram"
      className="justify-start gap-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2
            id="h-telegram"
            className="m-0 font-glaze-display text-[17.5px] font-extrabold text-glaze-ink"
          >
            {t("settings.telegram.title")}
          </h2>
          {status.isFetching ? (
            <span className="text-[12px] text-glaze-subtle">{t("settings.telegram.checking")}</span>
          ) : ready ? (
            <StatusPill
              status="normal"
              size="sm"
              className="max-w-full whitespace-normal [overflow-wrap:anywhere]"
            >
              {t("settings.telegram.connected")}
              {s?.bot ? ` · @${s.bot.username}` : ""}
            </StatusPill>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <StatusPill status="warning" size="sm">
                {t("settings.telegram.disconnected")}
              </StatusPill>
            </span>
          )}
        </div>
        {headerMeta}
      </header>

      <div className="flex flex-col gap-3.5">
        {!status.isFetching && !ready && !status.isError && !s?.botError && (
          <p className="m-0 text-[13px] text-glaze-muted [overflow-wrap:anywhere]">
            {t(s?.tokenSet ? "settings.telegram.setupChat" : "settings.telegram.setupBot")}
          </p>
        )}
        {s && (s.issue || s.botError) && (
          <div
            role="alert"
            className="[overflow-wrap:anywhere] rounded-inner bg-glaze-warn-bg px-3.5 py-2 text-[12.5px] font-medium text-glaze-warn-fg"
          >
            {s.issue || s.botError}
          </div>
        )}
        {status.isError && (
          <p
            role="alert"
            className="m-0 rounded-inner bg-glaze-danger-bg px-3.5 py-2.5 text-[13px] text-glaze-danger-fg"
          >
            {t("settings.telegram.statusError", { message: status.error.message })}
          </p>
        )}

        <div className="flex flex-col gap-3 rounded-inner bg-glaze-soft p-3.5">
          <Checkbox
            checked={settings.telegramSummaries}
            onCheckedChange={(v) => onChange("telegramSummaries", Boolean(v))}
            label={t("settings.telegram.pushInstant")}
            description={t("settings.telegram.pushInstantDesc")}
          />
          <Checkbox
            checked={settings.telegramQuiet}
            disabled={!settings.telegramSummaries}
            onCheckedChange={(v) => onChange("telegramQuiet", Boolean(v))}
            label={t("settings.telegram.quietMode")}
            description={t(
              settings.telegramSummaries
                ? "settings.telegram.quietModeDesc"
                : "settings.telegram.quietInactive",
            )}
          />
          {!status.isFetching && !ready && !status.isError && settings.telegramSummaries && (
            <p className="m-0 text-[12px] font-medium text-glaze-warn-fg">
              {t("settings.telegram.pendingConnectHint")}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setConfirmTest(true)}
            disabled={!ready || status.isFetching || test.isPending}
          >
            <PaperPlaneTilt aria-hidden="true" size={14} weight="bold" />
            {test.isPending ? t("settings.telegram.sending") : t("settings.telegram.testSummary")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => chats.mutate()}
            disabled={!s?.tokenSet || status.isFetching || chats.isPending}
          >
            <MagnifyingGlass aria-hidden="true" size={14} weight="bold" />
            {chats.isPending
              ? t("settings.telegram.findingChats")
              : t("settings.telegram.findChats")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={status.isFetching}
            onClick={() => void status.refetch()}
          >
            {t("settings.telegram.recheck")}
          </Button>
        </div>
        <Dialog
          open={confirmTest}
          onOpenChange={setConfirmTest}
          title={t("settings.telegram.testSummary")}
          description={
            <span className="[overflow-wrap:anywhere]">
              {t("settings.telegram.testConfirm", { bot: s?.bot?.username, chat: s?.chatId })}
            </span>
          }
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmTest(false)}>
                {t("messages.cancel")}
              </Button>
              <Button
                variant="primary"
                disabled={!ready || test.isPending || status.isFetching}
                onClick={() => {
                  setConfirmTest(false);
                  test.mutate(undefined, {
                    onSuccess: () =>
                      toast({ title: t("settings.telegram.testSummarySent"), status: "normal" }),
                  });
                }}
              >
                {t("settings.telegram.sendTest")}
              </Button>
            </>
          }
        />
        <div aria-live="polite" className="flex flex-col gap-2">
          {test.isError && (
            <p
              role="alert"
              className="m-0 rounded-inner bg-glaze-danger-bg px-3.5 py-2.5 text-[13px] text-glaze-danger-fg"
            >
              {t("settings.telegram.sendFailed", { message: test.error.message })}
            </p>
          )}
          {chats.isError && (
            <p
              role="alert"
              className="m-0 rounded-inner bg-glaze-danger-bg px-3.5 py-2.5 text-[13px] text-glaze-danger-fg"
            >
              {chats.error.message}
            </p>
          )}
          {chats.data &&
            (chats.data.items.length === 0 ? (
              <p className="m-0 text-[12.5px] text-glaze-subtle">
                {t("settings.telegram.noChats")}
              </p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {chats.data.items.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-inner bg-glaze-soft px-3.5 py-2"
                  >
                    <span className="inline-flex min-w-0 flex-wrap items-center gap-2 text-[13px]">
                      <TelegramLogo
                        aria-hidden="true"
                        size={16}
                        weight="fill"
                        className="shrink-0 text-(--glaze-sky-500)"
                      />
                      <span className="font-medium text-glaze-ink [overflow-wrap:anywhere]">
                        {c.label}
                      </span>
                      <code className="font-mono text-[12px] text-glaze-muted tabular-nums">
                        {c.id}
                      </code>
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("settings.telegram.copyId", { name: c.label })}
                      onClick={() => void copy(c.id, t("settings.telegram.copiedChatId"))}
                    >
                      <Copy aria-hidden="true" size={14} weight="bold" />
                      {t("common.copy")}
                    </Button>
                  </li>
                ))}
              </ul>
            ))}
        </div>
      </div>
    </Tile>
  );
}
