import { useState, type ReactNode } from "react"

const themes = [
  { theme: "light", title: "Claro" },
  { theme: "dark", title: "Escuro" },
] as const

/**
 * The same content side by side in light and dark, whatever the page's theme.
 * Each panel repeats data-design, because the tokens switch theme only where
 * both attributes sit on one element. Lists that open (a select) render
 * inside the panel through the container, so they keep its theme.
 */
export function ThemePanels({
  title,
  children,
}: {
  title: string
  children: (portalContainer: HTMLElement | null) => ReactNode
}) {
  return (
    <section className="flex flex-col gap-6">
      <h2>{title}</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        {themes.map(({ theme, title: themeTitle }) => (
          <ThemePanel
            key={theme}
            theme={theme}
            title={`${title}, ${themeTitle}`}
          >
            {children}
          </ThemePanel>
        ))}
      </div>
    </section>
  )
}

function ThemePanel({
  theme,
  title,
  children,
}: {
  theme: (typeof themes)[number]["theme"]
  title: string
  children: (portalContainer: HTMLElement | null) => ReactNode
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null)
  return (
    <div
      ref={setContainer}
      role="region"
      aria-label={title}
      data-design="new"
      data-theme={theme}
      className="flex flex-col gap-8 rounded-card border-2 border-ink bg-bg p-6 text-ink"
    >
      {children(container)}
    </div>
  )
}
