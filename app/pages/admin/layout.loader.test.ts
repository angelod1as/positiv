import { beforeEach, describe, expect, it, vi } from "vitest"
import { getUserContext } from "~/business/auth/auth.server"
import { PERMISSIONS } from "~/business/auth/permissions"
import { loader } from "./layout"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/business/cms/sanity-client.server", () => ({
  sanityStudioUrl: () => "https://studio.example.com",
}))

vi.mock("~/business/payment/payment-provider.server", () => ({
  paymentProvider: () => ({
    chargeDashboardUrl: (ref: string | null) =>
      ref ? "unexpected" : "https://sandbox.asaas.com/payment/list",
  }),
}))

const runLoader = () =>
  loader({
    request: new Request("http://localhost/admin"),
    params: {},
  } as Parameters<typeof loader>[0])

const signedInWith = (permissions: string[]) =>
  vi.mocked(getUserContext).mockResolvedValue({
    currentProfile: { permissions },
  } as unknown as Awaited<ReturnType<typeof getUserContext>>)

describe("Admin layout loader", () => {
  beforeEach(() => vi.clearAllMocks())

  it("hands the menu the Studio and the Asaas dashboard", async () => {
    signedInWith([PERMISSIONS.ADMIN_PANEL, PERMISSIONS.PAYMENTS_MANAGE])

    expect(await runLoader()).toEqual({
      studioUrl: "https://studio.example.com",
      asaasUrl: "https://sandbox.asaas.com/payment/list",
    })
  })

  it("keeps Asaas from whoever may not manage payments", async () => {
    signedInWith([PERMISSIONS.ADMIN_PANEL])

    expect(await runLoader()).toEqual({
      studioUrl: "https://studio.example.com",
      asaasUrl: null,
    })
  })
})
