// What the dialog and the confirm dialog share (docs/design-system.md,
// Dialog). The page behind fades into the page color, never blurs.
export const dialogOverlayClassName =
  "fixed inset-0 z-50 bg-bg/85 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0"

export const dialogContentClassName = [
  "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col",
  "overflow-y-auto rounded-card border-2 border-ink bg-bg text-ink outline-none",
  "motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95",
].join(" ")

// A strip of the texture on top: the brand in a small piece.
export const dialogStripClassName = "h-3 shrink-0 bg-malha"

export const dialogTitleClassName = "font-dm text-card-title font-black"

export const dialogDescriptionClassName = "text-body text-soft"
