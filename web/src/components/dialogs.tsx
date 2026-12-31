import { X } from "@phosphor-icons/react";
import { cn } from "cn";
import type { ReactNode, RefObject } from "react";
import { useTranslation } from "react-i18next";
import * as Alert from "./ui/alert-dialog";
import * as Modal from "./ui/dialog";
import * as Panel from "./ui/drawer";

interface OverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}
const closeStyle =
  "absolute top-3 end-3 sm:top-5 sm:end-5 inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-glaze-n50 text-glaze-n700 hover:bg-glaze-n100 focus-visible:ring-2 focus-visible:ring-glaze-accent-500";

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  initialFocus,
  maxWidth = "480px",
  scrollBody = false,
  className,
}: OverlayProps & {
  initialFocus?: RefObject<HTMLElement | null>;
  maxWidth?: string;
  scrollBody?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Modal.Dialog open={open} onOpenChange={onOpenChange}>
      <Modal.DialogContent
        initialFocus={initialFocus}
        showCloseButton={false}
        style={{ maxWidth }}
        className={cn("max-sm:p-4", scrollBody && "compose-panel", className)}
      >
        <Modal.DialogHeader>
          <Modal.DialogTitle>{title}</Modal.DialogTitle>
          {description && <Modal.DialogDescription>{description}</Modal.DialogDescription>}
        </Modal.DialogHeader>
        {children && <Modal.DialogBody>{children}</Modal.DialogBody>}
        {footer && <Modal.DialogFooter>{footer}</Modal.DialogFooter>}
        <Modal.DialogClose aria-label={t("common.close")} className={closeStyle}>
          <X size={16} weight="bold" />
        </Modal.DialogClose>
      </Modal.DialogContent>
    </Modal.Dialog>
  );
}
export function AlertDialog({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel,
  confirmLabel,
  onConfirm,
}: Pick<OverlayProps, "open" | "onOpenChange" | "title" | "description"> & {
  cancelLabel: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  return (
    <Alert.AlertDialog open={open} onOpenChange={onOpenChange}>
      <Alert.AlertDialogContent>
        <Alert.AlertDialogHeader>
          <Alert.AlertDialogTitle>{title}</Alert.AlertDialogTitle>
          <Alert.AlertDialogDescription>{description}</Alert.AlertDialogDescription>
        </Alert.AlertDialogHeader>
        <Alert.AlertDialogFooter className="flex-wrap">
          <Alert.AlertDialogCancel>{cancelLabel}</Alert.AlertDialogCancel>
          <Alert.AlertDialogAction variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Alert.AlertDialogAction>
        </Alert.AlertDialogFooter>
      </Alert.AlertDialogContent>
    </Alert.AlertDialog>
  );
}
export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  bodyKey,
}: OverlayProps & { bodyKey?: string }) {
  const { t } = useTranslation();
  return (
    <Panel.Drawer open={open} onOpenChange={onOpenChange} swipeDirection="right">
      <Panel.DrawerContent
        showCloseButton={false}
        className="mail-reader w-[calc(100vw-24px)] sm:w-[min(calc(100vw-24px),max(50vw,640px))]"
      >
        <Panel.DrawerHeader className="min-w-0 [overflow-wrap:anywhere] max-sm:ps-4">
          <Panel.DrawerTitle className="max-h-[18dvh] overflow-y-auto">{title}</Panel.DrawerTitle>
          {description && (
            <Panel.DrawerDescription className="max-h-[12dvh] overflow-y-auto">
              {description}
            </Panel.DrawerDescription>
          )}
        </Panel.DrawerHeader>
        <Panel.DrawerClose className={closeStyle} aria-label={t("common.close")}>
          <X size={16} weight="bold" />
        </Panel.DrawerClose>
        <Panel.DrawerBody key={bodyKey} className="min-h-0 overscroll-contain max-sm:px-4">
          {children}
        </Panel.DrawerBody>
        {footer && (
          <Panel.DrawerFooter className="shrink-0 py-3 max-sm:px-4">{footer}</Panel.DrawerFooter>
        )}
      </Panel.DrawerContent>
    </Panel.Drawer>
  );
}
