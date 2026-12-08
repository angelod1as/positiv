import { useSyncExternalStore } from "react"

// Below Tailwind's md breakpoint: the width where the admin turns to phone layouts.
export const PHONE_QUERY = "(max-width: 767px)"

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(PHONE_QUERY)
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

const getSnapshot = () => window.matchMedia(PHONE_QUERY).matches

// The server cannot know the screen: it renders the computer layout.
const getServerSnapshot = () => false

/** Whether the screen is phone-wide, following it as it changes. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
