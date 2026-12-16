export const discussTone =
  "border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-950/40"

// Low to high, told apart by lightness as well as hue.
export const scoreTones: Record<number, string> = {
  1: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100",
  2: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-100",
  3: "bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-100",
  4: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100",
  5: "bg-green-300 text-green-950 dark:bg-green-800 dark:text-green-50",
}

export const scoreBars: Record<number, string> = {
  1: "bg-red-600",
  2: "bg-orange-500",
  3: "bg-stone-400",
  4: "bg-green-500",
  5: "bg-green-700",
}
