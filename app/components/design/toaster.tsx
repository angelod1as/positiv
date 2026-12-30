import { CheckIcon, InfoIcon, TriangleAlertIcon, XIcon } from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { toasterCopy } from "~/copy/layout"

/**
 * The notices of the new design, for every `toast()` the site sends
 * (sonner). Each sits on the page color, outlined in ink, with a texture
 * square for its icon; an error is outlined in `danger`. No shadow, no
 * colored fill. A caller's toastOptions (duration, closeButton...) are kept,
 * but not its classNames or unstyled: the look is the system's.
 */
export function Toaster({ toastOptions, ...props }: ToasterProps) {
  return (
    <Sonner
      position="top-center"
      gap={8}
      icons={{
        success: <CheckIcon aria-hidden strokeWidth={3} />,
        info: <InfoIcon aria-hidden strokeWidth={3} />,
        warning: <TriangleAlertIcon aria-hidden strokeWidth={3} />,
        error: <TriangleAlertIcon aria-hidden strokeWidth={3} />,
        close: <XIcon aria-hidden className="size-5" />,
      }}
      {...props}
      toastOptions={{
        ...toastOptions,
        unstyled: true,
        closeButtonAriaLabel: toasterCopy.closeLabel,
        classNames: {
          toast:
            "relative flex w-(--width) min-h-11 items-center gap-3 rounded-field border-2 bg-bg p-3 text-body text-ink",
          default: "border-ink",
          success: "border-ink",
          info: "border-ink",
          warning: "border-ink",
          loading: "border-ink",
          error: "border-danger",
          icon: "flex size-9 shrink-0 items-center justify-center rounded-box bg-malha-dim text-white [&_svg]:size-5",
          content: "flex grow flex-col gap-0.5",
          title: "font-bold",
          description: "text-support text-soft",
          closeButton:
            "order-last inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-acc hover:text-on-acc",
          actionButton:
            "min-h-11 shrink-0 cursor-pointer rounded-full border-2 border-ink px-4 font-bold hover:border-acc hover:bg-acc hover:text-on-acc",
          cancelButton:
            "min-h-11 shrink-0 cursor-pointer rounded-full px-4 font-bold underline",
        },
      }}
    />
  )
}
