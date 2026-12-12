const PALETTE_SIZE = 8

export const chartColor = (index: number) =>
  `var(--chart-${(index % PALETTE_SIZE) + 1})`

export const chartHighlight = "var(--chart-highlight)"

// The text colour that reads at 4.5:1 on a slot, for labels drawn inside it.
export const chartForeground = (index: number) =>
  `var(--chart-${(index % PALETTE_SIZE) + 1}-foreground)`

export const chartHighlightForeground = "var(--chart-highlight-foreground)"
