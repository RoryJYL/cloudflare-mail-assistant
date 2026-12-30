import { type ComponentProps, lazy, Suspense, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Dialog } from "@/components/dialogs";
import { LoadFailure } from "@/components/load-failure";
import type { MessageDetail as Reader } from "./message-detail";

type ReaderProps = ComponentProps<typeof Reader>;

function ReaderFailure({ id, onClose }: ReaderProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={Boolean(id)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("messages.detail.loadFailed")}
    >
      <LoadFailure />
    </Dialog>
  );
}

const LazyReader = lazy(() =>
  import("./message-detail")
    .then((module) => ({ default: module.MessageDetail }))
    .catch(() => ({ default: ReaderFailure })),
);

export function MessageDetail(props: ReaderProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (props.id) setOpened(true);
  }, [props.id]);
  if (!opened && !props.id) return null;
  return (
    <Suspense
      fallback={
        props.id ? (
          <div
            role="status"
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-glaze-popup px-4 py-2 text-glaze-ink shadow-md"
          >
            {t("common.loading")}
          </div>
        ) : null
      }
    >
      <LazyReader {...props} />
    </Suspense>
  );
}
