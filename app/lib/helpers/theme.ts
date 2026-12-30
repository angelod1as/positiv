// The new design's light or dark choice. Without one the page follows the
// system. The browser writes the cookie when the person flips the switch and
// the server reads it, so the first paint already has the chosen theme.
export const THEME_COOKIE = "theme"

export type Theme = "light" | "dark"

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365

export function themeFromCookieHeader(header: string | null): Theme | null {
  const value = (header ?? "")
    .split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${THEME_COOKIE}=`))
    ?.slice(THEME_COOKIE.length + 1)

  return value === "light" || value === "dark" ? value : null
}

export function themeCookie(theme: Theme): string {
  return `${THEME_COOKIE}=${theme}; Path=/; Max-Age=${ONE_YEAR_IN_SECONDS}; SameSite=Lax`
}

export function forgetThemeCookie(): string {
  return `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
}
