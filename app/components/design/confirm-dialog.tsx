import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog"
import type { ReactElement, ReactNode } from "react"
import { dialogCopy } from "~/copy/layout"
import { Button } from "./button"
import {
  dialogContentClassName,
  dialogDescriptionClassName,
  dialogOverlayClassName,
  dialogStripClassName,
  dialogTitleClassName,
} from "./dialog-styles"

type ConfirmDialogProps = {
  /** The button that asks; it receives the trigger's behavior. */
  trigger: ReactElement
  title: ReactNode
  description: ReactNode
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Renders the dialog somewhere other than the body. */
  container?: HTMLElement | null
}

/**
 * Asks before something that cannot be undone. It opens on the safe choice,
 * only the two buttons close it (not a click outside), and the confirm is
 * the one filled action.
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = dialogCopy.cancel,
  onConfirm,
  open,
  onOpenChange,
  container,
}: ConfirmDialogProps) {
  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Trigger asChild>{trigger}</AlertDialogPrimitive.Trigger>
      <AlertDialogPrimitive.Portal container={container}>
        <AlertDialogPrimitive.Overlay className={dialogOverlayClassName} />
        <AlertDialogPrimitive.Content className={dialogContentClassName}>
          <div aria-hidden className={dialogStripClassName} />
          <div className="flex flex-col gap-4 p-6">
            <AlertDialogPrimitive.Title className={dialogTitleClassName}>
              {title}
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description
              className={dialogDescriptionClassName}
            >
              {description}
            </AlertDialogPrimitive.Description>
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <AlertDialogPrimitive.Cancel asChild>
                <Button variant="outlined">{cancelLabel}</Button>
              </AlertDialogPrimitive.Cancel>
              <AlertDialogPrimitive.Action asChild>
                <Button onClick={onConfirm}>{confirmLabel}</Button>
              </AlertDialogPrimitive.Action>
            </div>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  )
}
