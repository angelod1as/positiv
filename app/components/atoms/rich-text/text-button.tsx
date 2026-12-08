import type { TextButton as TextButtonContent } from "~/business/cms/content.schema"
import { ContentLink } from "~/components/atoms/content-link/content-link"
import { cn } from "~/lib/utils"

// The block around a Botão picks its colour through --button-accent and
// --button-accent-foreground, as a Callout does for its own colour; elsewhere
// the button takes the primary colour.
const STYLES: Record<TextButtonContent["style"], string> = {
  primary:
    "bg-[var(--button-accent,var(--color-primary))] text-[color:var(--button-accent-foreground,var(--color-primary-foreground))] hover:opacity-90",
  secondary:
    "border-2 border-[var(--button-accent,var(--color-primary))] text-foreground hover:bg-[color-mix(in_oklab,var(--button-accent,var(--color-primary))_15%,transparent)]",
}

type TextButtonProps = { value: TextButtonContent }

export const TextButton = ({ value }: TextButtonProps) => (
  <ContentLink
    href={value.href}
    variant="unstyled"
    className={cn(
      "inline-flex min-h-10 items-center justify-center rounded-md px-6 py-2 text-center text-sm font-medium transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
      STYLES[value.style],
    )}
  >
    {value.label}
  </ContentLink>
)

type TextButtonRowProps = {
  buttons: TextButtonContent[]
  atEnd: boolean
}

// Buttons in a row sit side by side; a row that ends the text drops to the
// foot of a block that stretches, so buttons in a Lado-a-lado line up.
export const TextButtonRow = ({ buttons, atEnd }: TextButtonRowProps) => (
  <div className={cn("flex flex-wrap gap-3", atEnd && "mt-auto")}>
    {buttons.map((button) => (
      <TextButton key={button._key} value={button} />
    ))}
  </div>
)
