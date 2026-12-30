import {
  ArrowsClockwise,
  CaretUpDown,
  DownloadSimple,
  ShieldCheck,
  SignOut,
} from "@phosphor-icons/react";
import { cn } from "cn";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMe } from "@/api";
import { Menu } from "@/components/action-menu";
import { AlertDialog, Dialog } from "@/components/dialogs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { promptInstall, setUnreadBadge, showUpdate, useAppStatus } from "@/lib/pwa";
import { signOut } from "@/lib/session";
import { discardUnsavedWork, hasUnsavedWork } from "@/lib/unsaved-work";

function endSession() {
  void setUnreadBadge(0).finally(signOut);
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const me = useMe();
  const [guide, setGuide] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const { installed, standalone, offline, update, dismissed, available } = useAppStatus();
  const showInstall =
    import.meta.env.PROD &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    !standalone &&
    !installed;
  const email = me.data?.email ?? "";
  const shortName = email.split("@")[0] || t("header.authenticated");
  const initial = Array.from(shortName)[0]?.toUpperCase() ?? "U";

  return (
    <>
      <Menu
        align="end"
        side={compact ? "right" : "bottom"}
        items={[
          {
            id: "identity",
            label: email ? t("header.accessIdentity", { email }) : t("header.loadingIdentity"),
            icon: <ShieldCheck size={15} weight="duotone" />,
            disabled: true,
          },
          ...(showInstall
            ? [
                {
                  id: "install",
                  label: t(available ? "pwa.install" : "pwa.guide"),
                  icon: <DownloadSimple size={15} weight="bold" />,
                  disabled: offline,
                  onSelect: () =>
                    void promptInstall().then((handled) => {
                      if (!handled) setGuide(true);
                    }),
                },
              ]
            : []),
          ...(update && dismissed
            ? [
                {
                  id: "update",
                  label: t("pwa.newVersion"),
                  icon: <ArrowsClockwise size={15} weight="bold" />,
                  onSelect: showUpdate,
                },
              ]
            : []),
          {
            id: "logout",
            label: t("header.logout"),
            icon: <SignOut size={15} weight="bold" />,
            danger: true,
            separatorBefore: true,
            disabled: offline,
            onSelect: () => {
              if (hasUnsavedWork()) setConfirmSignOut(true);
              else endSession();
            },
          },
        ]}
        trigger={
          <button
            type="button"
            title={email ? t("header.accountMenuFor", { email }) : t("header.accountMenu")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-full bg-glaze-soft text-glaze-ink transition-colors outline-none hover:bg-glaze-soft-hover focus-visible:ring-2 focus-visible:ring-glaze-accent",
              compact ? "h-9 w-9 justify-center p-0" : "h-9 justify-center px-1 lg:pr-2.5",
            )}
          >
            <span className="sr-only">{t("header.accountMenu")} </span>
            <span aria-hidden="true">
              <Avatar hue="periwinkle" size="sm">
                <AvatarFallback>{initial}</AvatarFallback>
              </Avatar>
            </span>
            {!compact && (
              <>
                <span className="sr-only lg:not-sr-only lg:max-w-28 lg:truncate lg:text-[12.5px] lg:font-semibold">
                  {shortName}
                  {email && <span className="sr-only">{email.slice(shortName.length)}</span>}
                </span>
                <CaretUpDown
                  size={12}
                  weight="bold"
                  className="hidden text-glaze-subtle lg:inline"
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        }
      />
      <AlertDialog
        open={confirmSignOut}
        onOpenChange={setConfirmSignOut}
        title={t("policy.leaveTitle")}
        description={t("policy.leaveDesc")}
        cancelLabel={t("policy.stayBtn")}
        confirmLabel={t("policy.leaveBtn")}
        onConfirm={() => {
          discardUnsavedWork();
          endSession();
        }}
      />
      <Dialog
        open={guide}
        onOpenChange={setGuide}
        title={t("pwa.install")}
        description={t("pwa.intro")}
      >
        <ul className="m-0 list-disc space-y-3 ps-5 text-sm leading-relaxed text-glaze-label">
          <li>{t("pwa.apple")}</li>
          <li>{t("pwa.android")}</li>
          <li>{t("pwa.desktop")}</li>
        </ul>
      </Dialog>
    </>
  );
}
