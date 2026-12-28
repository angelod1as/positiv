import { MoonIcon, SunIcon } from "lucide-react"
import { Button } from "~/components/atoms/button/button"
import { headerCopy } from "~/copy/layout"
import { type Theme, themeCookie } from "~/lib/helpers/theme"

// The new design's light and dark switch. The server cannot know the
// system's theme, so the icon swaps in CSS (dark:) instead of in React: the
// first paint is right and nothing changes on hydration.
function currentTheme(): Theme {
  const chosen = document.documentElement.getAttribute("data-theme")
  if (chosen === "light" || chosen === "dark") return chosen
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light"
}

export function ThemeToggle() {
  const toggle = () => {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark"
    document.documentElement.setAttribute("data-theme", next)
    document.cookie = themeCookie(next)
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="size-11 rounded-full"
      aria-label={headerCopy.themeToggle}
      title={headerCopy.themeToggle}
      onClick={toggle}
    >
      <MoonIcon aria-hidden className="dark:hidden" />
      <SunIcon aria-hidden className="hidden dark:block" />
    </Button>
  )
}
