import { beforeEach, describe, expect, it, vi } from "vitest"
import { paymentSystemCopyPage } from "~/business/cms/system-copy-pages"
import {
  loadPublishedSystemCopy,
  loadSystemCopy,
} from "~/business/cms/system-copy.server"
import { studioCopy } from "~/test/studio-copy"
import * as authServer from "~/business/auth/auth.server"
import { isCardPaymentsEnabled } from "~/business/settings/app-settings.server"
import { isOnlinePaymentsEnabled } from "~/business/payment/online-payments.server"
import type { Route } from "./+types/payment-page"
import { loader } from "./payment-page"
import { loadPaymentPage } from "~/business/payment/payment-page.server"

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
  loadPublishedSystemCopy: vi.fn(),
}))

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/business/settings/app-settings.server", () => ({
  isCardPaymentsEnabled: vi.fn(),
}))

vi.mock("~/business/payment/online-payments.server", () => ({
  isOnlinePaymentsEnabled: vi.fn(),
}))

vi.mock("~/business/payment/payment-page.server", () => ({
  loadPaymentPage: vi.fn(async () => ({ state: "closed", eventTitle: "" })),
}))

const context = {
  currentUser: { id: "user-1", email: "ana@example.com" },
  currentProfile: { id: "profile-1" },
} as unknown as Awaited<ReturnType<typeof authServer.getUserContext>>

const load = () =>
  loader({
    request: new Request(
      "http://localhost/pagamento/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
    ),
    params: { paymentId: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" },
    context: {},
  } as unknown as Route.LoaderArgs)

const systemCopy = { copy: studioCopy(paymentSystemCopyPage), live: null }

beforeEach(() => {
  vi.mocked(loadSystemCopy).mockResolvedValue(systemCopy)
  vi.mocked(loadPublishedSystemCopy).mockResolvedValue(systemCopy.copy)
})

describe("payment page loader", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([true, false])(
    "hands the page the online and card payments switches (%s)",
    async (enabled) => {
      vi.mocked(authServer.getUserContext).mockResolvedValue(context)
      vi.mocked(isOnlinePaymentsEnabled).mockResolvedValue(enabled)
      vi.mocked(isCardPaymentsEnabled).mockResolvedValue(!enabled)

      await load()

      expect(loadPaymentPage).toHaveBeenCalledWith({
        paymentId: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
        profileId: "profile-1",
        onlinePaymentsEnabled: enabled,
        cardPaymentsEnabled: !enabled,
      })
    },
  )

  it("gives the page its texts", async () => {
    vi.mocked(authServer.getUserContext).mockResolvedValue(context)

    await expect(load()).resolves.toMatchObject({ systemCopy })
    expect(loadSystemCopy).toHaveBeenCalledWith(
      paymentSystemCopyPage,
      expect.any(Request),
    )
  })

  it("turns away a visitor with no profile, with the text published in the Studio", async () => {
    vi.mocked(authServer.getUserContext).mockResolvedValue({
      ...context,
      currentProfile: null,
    } as unknown as typeof context)

    const thrown = (await load().catch((error: unknown) => error)) as Response

    expect(thrown.headers.get("Location")).toBe("/dashboard")
    const { getToast } = await import("remix-toast")
    const toast = await getToast(
      new Request("http://localhost", {
        headers: { Cookie: thrown.headers.get("Set-Cookie") ?? "" },
      }),
    )
    expect(toast.toast?.message).toBe("Studio: notYours")
  })
})
