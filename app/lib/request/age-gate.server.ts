import { ENV } from "varlock/env"
import { AGE_CONFIRMED_COOKIE, AGE_CONFIRMED_VALUE } from "./age-gate-cookie"

export function isAgeConfirmed(request: Request): boolean {
  const header = request.headers.get("Cookie") ?? ""
  return header
    .split(";")
    .some(
      (pair) => pair.trim() === `${AGE_CONFIRMED_COOKIE}=${AGE_CONFIRMED_VALUE}`,
    )
}

// No Max-Age nor Expires: a session cookie, as the ticket asks. In production
// the Studio frames the site on another origin, so, like the draft-mode cookie,
// it is a third-party cookie there: SameSite=None (hence Secure) and
// Partitioned, or an Editor would be asked again on every framed page.
export function ageConfirmedSetCookie(): string {
  const base = `${AGE_CONFIRMED_COOKIE}=${AGE_CONFIRMED_VALUE}; Path=/; HttpOnly`
  return ENV.APP_ENV === "production"
    ? `${base}; SameSite=None; Secure; Partitioned`
    : `${base}; SameSite=Lax`
}
