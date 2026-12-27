import { useTranslation } from 'react-i18next'
import * as React from 'react'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { X } from '@phosphor-icons/react'
import { cn } from 'cn'
import { PRESS_CLASS } from '@/lib/motion'

export const DialogClose = BaseDialog.Close

export interface DialogProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: React.ReactElement
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  initialFocus?: React.RefObject<HTMLElement | null>
  maxWidth?: string
}

export function Dialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  initialFocus,
  maxWidth = '480px',
}: DialogProps) {
  const { t } = useTranslation()
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="glaze-dialog-backdrop fixed inset-0 z-50" />
        <BaseDialog.Viewport className="fixed inset-0 z-50 flex flex-col overflow-y-auto p-4">
          <BaseDialog.Popup
            initialFocus={initialFocus}
            className="glaze-dialog-popup m-auto w-full shrink-0 rounded-tile border border-glaze-line/60 bg-glaze-popup p-4 outline-none sm:p-6"
            style={{ maxWidth }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <BaseDialog.Title className="font-glaze-display text-[20px] font-extrabold text-glaze-ink">
                  {title}
                </BaseDialog.Title>
                {description && (
                  <BaseDialog.Description className="text-[14px] text-glaze-muted">
                    {description}
                  </BaseDialog.Description>
                )}
              </div>
              <BaseDialog.Close
                aria-label={t('common.close')}
                className={cn(
                  'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-glaze-pill text-glaze-label hover:bg-glaze-line hover:text-glaze-ink',
                  PRESS_CLASS,
                )}
              >
                <X size={16} weight="bold" />
              </BaseDialog.Close>
            </div>
            {children && <div className="mt-4">{children}</div>}
            {footer && (
              <div className="mt-6 flex items-center justify-end gap-2">{footer}</div>
            )}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
