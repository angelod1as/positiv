import * as DialogPrimitive from "@radix-ui/react-dialog"
import { XIcon } from "lucide-react"
import type { ReactNode } from "react"
import { dialogCopy } from "~/copy/layout"
import { cn } from "~/lib/utils"
import {
  dialogContentClassName,
  dialogDescriptionClassName,
  dialogOverlayClassName,
  dialogStripClassName,
  dialogTitleClassName,
} from "./dialog-styles"

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close

type DialogContentProps = {
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  className?: string
  /** Renders the dialog somewhere other than the body. */
  container?: HTMLElement | null
}

/**
 * A dialog with its title, an optional description and a close button.
 * Escape, the button and a click outside close it; focus stays inside while
 * open and goes back to the trigger after. For a question that must be
 * answered, use ConfirmDialog.
 */
export function DialogContent({
  title,
  description,
  children,
  className,
  container,
}: DialogContentProps) {
  return (
    <DialogPrimitive.Portal container={container}>
      <DialogPrimitive.Overlay className={dialogOverlayClassName} />
      <DialogPrimitive.Content
        className={cn(dialogContentClassName, className)}
        // Without a description, say so, or Radix warns about a missing one.
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <div aria-hidden className={dialogStripClassName} />
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <DialogPrimitive.Title className={dialogTitleClassName}>
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label={dialogCopy.close}
              className="-mt-1 -mr-2 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-acc hover:text-on-acc motion-safe:transition-colors"
            >
              <XIcon aria-hidden className="size-5" />
            </DialogPrimitive.Close>
          </div>
          {description && (
            <DialogPrimitive.Description className={dialogDescriptionClassName}>
              {description}
            </DialogPrimitive.Description>
          )}
          {children}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
