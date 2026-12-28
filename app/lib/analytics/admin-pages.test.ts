import { afterEach, describe, expect, it } from "vitest"
import {
  isAdminPath,
  UMAMI_BEFORE_SEND,
  UMAMI_UNMEASURED,
  umamiBeforeSendScript,
} from "./admin-pages"

describe("isAdminPath", () => {
  it.each(["/admin", "/admin/", "/admin/eventos/123"])(
    "counts %s as an admin page",
    (pathname) => {
      expect(isAdminPath(pathname)).toBe(true)
    },
  )

  it.each(["/", "/eventos", "/administracao", "/dashboard/admin"])(
    "does not count %s as an admin page",
    (pathname) => {
      expect(isAdminPath(pathname)).toBe(false)
    },
  )
})

describe("umamiBeforeSendScript", () => {
  type BeforeSend = (type: string, payload: unknown) => unknown

  function installHook(): BeforeSend {
    new Function(umamiBeforeSendScript)()
    return (window as unknown as Record<string, BeforeSend>)[UMAMI_BEFORE_SEND]
  }

  afterEach(() => {
    window.history.replaceState(null, "", "/")
    Reflect.deleteProperty(window, UMAMI_UNMEASURED)
  })

  // A team member who signs in on the public site keeps the tracker the page
  // already loaded; the flag the app sets for them silences it everywhere.
  it("drops whatever Umami would send for a team member on any page", () => {
    const beforeSend = installHook()
    ;(window as unknown as Record<string, unknown>)[UMAMI_UNMEASURED] = true

    expect(beforeSend("event", { url: "/" })).toBe(false)
  })

  it("drops whatever Umami would send while the browser is on an admin page", () => {
    const beforeSend = installHook()
    window.history.replaceState(null, "", "/admin/eventos")

    expect(beforeSend("event", { url: "/admin/eventos" })).toBe(false)
  })

  it("lets through what Umami sends from any other page", () => {
    const beforeSend = installHook()
    const payload = { url: "/administracao" }
    window.history.replaceState(null, "", "/administracao")

    expect(beforeSend("event", payload)).toBe(payload)
  })

  // A token in the URL is the whole authorization for that page, and Umami
  // would keep it for anyone with analytics access to read.
  it.each([
    ["/pagamento/t/abc123", "/pagamento/t/:token"],
    ["/pagamento/t/abc123/obrigado", "/pagamento/t/:token/obrigado"],
    ["https://positivparty.com/pagamento/t/abc123?x=1", "https://positivparty.com/pagamento/t/:token?x=1"],
    ["/convite/abc123", "/convite/:token"],
  ])("masks the token in %s", (sent, masked) => {
    const beforeSend = installHook()
    window.history.replaceState(null, "", "/pagamento/t/abc123")

    expect(beforeSend("event", { url: sent, referrer: sent })).toEqual({
      url: masked,
      referrer: masked,
    })
  })

  it("leaves a payment id link alone", () => {
    const beforeSend = installHook()

    expect(beforeSend("event", { url: "/pagamento/123" })).toEqual({
      url: "/pagamento/123",
    })
  })

  it.each([
    "/",
    "/admin",
    "/admin/",
    "/admin/eventos/123",
    "/administracao",
    "/dashboard/admin",
    "/eventos/admin",
  ])("agrees with isAdminPath on %s", (pathname) => {
    const beforeSend = installHook()
    const payload = { url: pathname }
    window.history.replaceState(null, "", pathname)

    expect(beforeSend("event", payload) === false).toBe(isAdminPath(pathname))
  })
})
