import { isAdminPath } from "~/lib/analytics/admin-pages"
import paths from "~/lib/paths"

// Where a "Não" goes: out of the site, with nothing of it on screen.
export const AGE_GATE_EXIT_URL = "https://www.google.com"

// The admin, and the pages an e-mail link opens to unsubscribe or choose
// e-mails: someone who got there already has an account with Positiv.
const EXEMPT_PATHS = ["/newsletter/unsubscribe", paths.root.EMAILS]

export function isAgeGateExempt(path: string): boolean {
  // React Router serves /emails/ as /emails, so the slash makes no difference.
  const page = path.length > 1 ? path.replace(/\/+$/, "") : path
  return isAdminPath(page) || EXEMPT_PATHS.includes(page)
}
