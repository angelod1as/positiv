import { X } from "lucide-react"
import { useState, type KeyboardEvent } from "react"
import { Button } from "~/components/atoms/button/button"
import { Button as NewDesignButton } from "~/components/design/button"
import { fieldBoxClassName } from "~/components/design/field"
import { Badge } from "~/components/ui/badge"
import { Input } from "~/components/ui/input"
import { chipSelectCopy } from "~/copy/forms"
import { cn } from "~/lib/utils"

type Option = { label: string; value: string }

type ChipSelectProps = {
  options: Option[]
  value: string[]
  onChange: (value: string[]) => void
  /** Lets someone add what the list does not offer. Without it there is no field. */
  allowOther?: boolean
  /** The invitation written in the free field — each question may word its own. */
  otherPlaceholder?: string
  id?: string
  labelledBy?: string
  describedBy?: string
  className?: string
  /** Draws the new design's pills, field and button. */
  newDesign?: boolean
}

/**
 * A comma is how the field this replaces asked for more than one value, so it
 * still ends one here — along with a semicolon, for a list pasted from
 * elsewhere. Neither is advertised: the button and Enter are.
 */
const SEPARATORS = /[,;]/

const fold = (value: string) => value.trim().toLowerCase()

// An outlined pill, filled with ink when on: 44px, as every target of the
// new design.
const newDesignPillClassName = cn(
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-ink px-4 text-support font-bold text-ink",
  "motion-safe:transition-colors motion-safe:duration-150",
  "hover:border-acc hover:bg-acc hover:text-on-acc",
  "aria-pressed:bg-ink aria-pressed:text-bg",
)

/**
 * Multiple choice where the answer may be something the list never thought of.
 *
 * The array is the whole truth: a value the options know draws its pill turned
 * on, and a value they do not draws a chip of its own. Nothing records that
 * someone is "adding an other" — there is no such state to get out of step, and
 * an answer loaded from elsewhere needs no unpacking to show up right.
 */
export const ChipSelect = ({
  options,
  value,
  onChange,
  allowOther = false,
  otherPlaceholder,
  id,
  labelledBy,
  describedBy,
  className,
  newDesign = false,
}: ChipSelectProps) => {
  const [draft, setDraft] = useState("")
  const [announcement, setAnnouncement] = useState("")

  const known = new Set(options.map((option) => option.value))
  const custom = value.filter((item) => !known.has(item))

  const toggle = (option: string) => {
    const isOn = value.includes(option)
    onChange(
      isOn ? value.filter((item) => item !== option) : [...value, option],
    )
  }

  const remove = (item: string) => {
    onChange(value.filter((current) => current !== item))
    setAnnouncement(chipSelectCopy.removed(item))
  }

  const commitDraft = () => {
    const taken = new Set([...value, ...known].map(fold))
    const added: string[] = []

    for (const piece of draft.split(SEPARATORS)) {
      const candidate = piece.trim()
      if (!candidate || taken.has(fold(candidate))) continue

      taken.add(fold(candidate))
      added.push(candidate)
    }

    setDraft("")
    if (added.length === 0) return

    onChange([...value, ...added])
    setAnnouncement(chipSelectCopy.added(added.join(", ")))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter inside a form submits it, which here would send the whole run off
    // while someone is still writing an answer.
    if (event.key === "Enter" || SEPARATORS.test(event.key)) {
      event.preventDefault()
      commitDraft()
      return
    }

    if (event.key === "Backspace" && draft === "" && custom.length > 0) {
      remove(custom[custom.length - 1])
    }
  }

  return (
    <div
      id={id}
      role="group"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={cn("flex flex-col gap-2", className)}
    >
      <div
        className={newDesign ? "flex flex-wrap gap-2" : "flex flex-wrap gap-1.5"}
      >
        {options.map((option) => {
          const isOn = value.includes(option.value)

          if (newDesign) {
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(option.value)}
                className={newDesignPillClassName}
              >
                {option.label}
              </button>
            )
          }

          return (
            <Badge
              key={option.value}
              asChild
              variant={isOn ? "default" : "outline"}
              // Small enough to sit four abreast in a form of many questions;
              // still 44px where the pointer is a finger, which is the size a
              // touch target has to be however tidy the desktop looks.
              className="min-h-7 cursor-pointer rounded-full px-3 py-0.5 text-xs leading-4 pointer-coarse:min-h-11"
            >
              <button
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(option.value)}
              >
                {option.label}
              </button>
            </Badge>
          )
        })}

        {custom.map((item) =>
          newDesign ? (
            <span
              key={item}
              className="inline-flex min-h-11 items-center gap-1 rounded-full border-2 border-ink bg-ink pr-1 pl-4 text-support font-bold text-bg"
            >
              {item}
              <button
                type="button"
                aria-label={chipSelectCopy.remove(item)}
                onClick={() => remove(item)}
                className="grid size-9 cursor-pointer place-items-center rounded-full motion-safe:transition-colors hover:bg-acc hover:text-on-acc"
              >
                <X aria-hidden className="size-4" />
              </button>
            </span>
          ) : (
            <Badge
              key={item}
              variant="secondary"
              className="min-h-7 gap-1 rounded-full px-3 py-0.5 text-xs leading-4 pointer-coarse:min-h-11"
            >
              {item}
              <button
                type="button"
                aria-label={chipSelectCopy.remove(item)}
                onClick={() => remove(item)}
                className="cursor-pointer rounded-full opacity-70 hover:opacity-100"
              >
                <X className="size-3" />
              </button>
            </Badge>
          ),
        )}
      </div>

      {allowOther && newDesign ? (
        <div className="flex gap-2">
          <input
            aria-label={otherPlaceholder ?? chipSelectCopy.otherPlaceholder}
            className={fieldBoxClassName}
            value={draft}
            placeholder={otherPlaceholder ?? chipSelectCopy.otherPlaceholder}
            enterKeyHint="done"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            onBlur={commitDraft}
          />
          <NewDesignButton
            variant="outlined"
            disabled={draft.trim() === ""}
            onClick={commitDraft}
          >
            {chipSelectCopy.otherAdd}
          </NewDesignButton>
        </div>
      ) : allowOther ? (
        <div className="flex gap-2">
          <Input
            className="h-8 text-xs md:text-xs"
            value={draft}
            placeholder={otherPlaceholder ?? chipSelectCopy.otherPlaceholder}
            // A soft keyboard has no key called Enter; this is what turns the
            // one it does have into something that reads like finishing.
            enterKeyHint="done"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            onBlur={commitDraft}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs"
            disabled={draft.trim() === ""}
            onClick={commitDraft}
          >
            {chipSelectCopy.otherAdd}
          </Button>
        </div>
      ) : null}

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  )
}
