import { useId, useState } from "react"
import { headerCopy } from "~/copy/layout"
import { cn } from "~/lib/utils"
import { forgetThemeCookie, type Theme, themeCookie } from "~/lib/helpers/theme"

type Choice = Theme | "system"

const choices: { value: Choice; label: string }[] = [
  { value: "light", label: headerCopy.themeLight },
  { value: "dark", label: headerCopy.themeDark },
  { value: "system", label: headerCopy.themeSystem },
]

// The new design's light, dark or system choice. The server renders the
// stored choice, so the pressed button is right on the first paint; with no
// choice the page follows the system in CSS.
// onChoose reports the choice (null for the system) to a parent that may
// unmount this and draw it again, so it comes back with the right one pressed.
export function ThemeChoice({
  theme,
  onChoose,
}: {
  theme: Theme | null
  onChoose?: (theme: Theme | null) => void
}) {
  const labelId = useId()
  const [choice, setChoice] = useState<Choice>(theme ?? "system")

  const choose = (next: Choice) => {
    const root = document.documentElement
    if (next === "system") {
      root.removeAttribute("data-theme")
      document.cookie = forgetThemeCookie()
    } else {
      root.setAttribute("data-theme", next)
      document.cookie = themeCookie(next)
    }
    setChoice(next)
    onChoose?.(next === "system" ? null : next)
  }

  return (
    <div role="group" aria-labelledby={labelId}>
      <p
        id={labelId}
        className="mb-2 text-label font-bold uppercase text-soft"
      >
        {headerCopy.theme}
      </p>
      <div className="flex overflow-hidden rounded-field border-2 border-ink">
        {choices.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={choice === value}
            onClick={() => choose(value)}
            // text-support stays outside cn: tailwind-merge takes it for a
            // color and drops it beside text-ink.
            className={`text-support ${cn(
              "min-h-11 flex-1 font-bold text-ink not-first:border-l-2 not-first:border-ink",
              "hover:bg-acc hover:text-on-acc focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-acc",
              choice === value && "bg-ink text-bg",
            )}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
