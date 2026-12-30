import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// The new design's text sizes (app/app.css, --text-*). Without them
// tailwind-merge takes text-body for a color and drops it beside text-ink.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["cover", "section", "card-title", "body", "support", "label"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Used for testing
export const sleep = (time: number) =>
  new Promise((resolve) => setTimeout(resolve, time))

export const dateRegex =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/

export const dateTimeFormat = "yyyy-MM-dd'T'HH:mm"
