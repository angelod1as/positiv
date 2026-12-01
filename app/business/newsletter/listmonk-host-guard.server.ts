import { ENV } from "varlock/env"

const RESERVED_TEST_HOSTS = ["localhost", "127.0.0.1", "[::1]"]
const RESERVED_TEST_SUFFIXES = [".localhost", ".test", ".invalid"]
const RESERVED_TEST_DOMAINS = ["example.com", "example.net", "example.org"]
const RESERVED_TEST_TLDS = [...RESERVED_TEST_SUFFIXES, ".example"]

export function isReservedHost(hostname: string) {
  return (
    RESERVED_TEST_HOSTS.includes(hostname) ||
    RESERVED_TEST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  )
}

function isDeployedProduction() {
  return (
    ENV.APP_ENV === "production" &&
    ENV.NODE_ENV !== "test" &&
    !ENV.E2E_MODE
  )
}

// Only the deployed app (Coolify sets APP_ENV=production) may reach a Listmonk
// that sends mail. Everything else — vitest, the e2e server, `pnpm dev`, a
// production build served locally, a script — gets an RFC 2606/6761 reserved
// host only: every developer's .env holds the production credentials, and a
// local run carries the test users the shared database is full of (WEB-95).
export function assertOnlyProductionReachesRealListmonk(listmonkApiUrl: string) {
  const { hostname } = new URL(listmonkApiUrl)

  if (!isDeployedProduction() && !isReservedHost(hostname)) {
    throw new Error(
      `Refusing to reach Listmonk at ${hostname} outside the deployed production app`
    )
  }
}

export function isTestAddress(email: string) {
  const domain = email
    .slice(email.lastIndexOf("@") + 1)
    .trim()
    .replace(/\.+$/, "")
    .toLowerCase()

  return (
    RESERVED_TEST_DOMAINS.some(
      (reserved) => domain === reserved || domain.endsWith(`.${reserved}`)
    ) || RESERVED_TEST_TLDS.some((tld) => domain.endsWith(tld))
  )
}
