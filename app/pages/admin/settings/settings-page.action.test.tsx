import { beforeEach, describe, expect, it, vi } from "vitest"
import { getAdminContext } from "~/business/auth/admin-context.server"
import { PERMISSIONS } from "~/business/auth/permissions"
import {
  cleanupListmonkTestCampaign,
  testListmonkConnection,
} from "~/business/newsletter/test-listmonk-connection.server"
import {
  setCardPaymentsEnabled,
  setLikertEnabled,
  setLikertRequired,
  setOnlinePaymentsEnabled,
  setRegistrationLimit,
  setSurveyEnabled,
} from "~/business/settings/app-settings.server"
import { action } from "./settings-page"

vi.mock("~/business/auth/admin-context.server", () => ({
  getAdminContext: vi.fn(),
}))

vi.mock("~/business/newsletter/test-listmonk-connection.server", () => ({
  cleanupListmonkTestCampaign: vi.fn(),
  testListmonkConnection: vi.fn(),
}))

vi.mock("~/business/settings/app-settings.server", () => ({
  setCardPaymentsEnabled: vi.fn(),
  setLikertEnabled: vi.fn(),
  setLikertRequired: vi.fn(),
  setOnlinePaymentsEnabled: vi.fn(),
  setRegistrationLimit: vi.fn(),
  setSurveyEnabled: vi.fn(),
}))

const buildRequest = (fields: Record<string, string>) =>
  new Request("http://localhost/admin/configuracoes", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  })

const runAction = (fields: Record<string, string>) =>
  action({ request: buildRequest(fields), params: {} } as Parameters<
    typeof action
  >[0])

const INTENTS = [
  { intent: "test-listmonk", fields: {}, mutation: testListmonkConnection },
  {
    intent: "cleanup-listmonk",
    fields: { campaignId: "1" },
    mutation: cleanupListmonkTestCampaign,
  },
  {
    intent: "set-online-payments",
    fields: { enabled: "false" },
    mutation: setOnlinePaymentsEnabled,
  },
  {
    intent: "set-card-payments",
    fields: { enabled: "false" },
    mutation: setCardPaymentsEnabled,
  },
  {
    intent: "set-registration-limit",
    fields: { limit: "90" },
    mutation: setRegistrationLimit,
  },
  {
    intent: "set-likert",
    fields: { enabled: "false" },
    mutation: setLikertEnabled,
  },
  {
    intent: "set-likert-required",
    fields: { enabled: "false" },
    mutation: setLikertRequired,
  },
  {
    intent: "set-survey",
    fields: { enabled: "false" },
    mutation: setSurveyEnabled,
  },
] as const

const PAYMENT_INTENTS: readonly string[] = [
  "set-online-payments",
  "set-card-payments",
]

describe("SettingsPage action", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: {
        id: "admin-1",
        permissions: [PERMISSIONS.ADMIN_PANEL, PERMISSIONS.PAYMENTS_MANAGE],
      },
    } as Awaited<ReturnType<typeof getAdminContext>>)
    vi.mocked(testListmonkConnection).mockResolvedValue({} as never)
    vi.mocked(cleanupListmonkTestCampaign).mockResolvedValue({} as never)
  })

  describe.each(INTENTS)("$intent", ({ intent, fields, mutation }) => {
    it("should refuse to run for a non-admin", async () => {
      vi.mocked(getAdminContext).mockRejectedValue(
        new Response(null, { status: 302 }),
      )

      await expect(runAction({ intent, ...fields })).rejects.toBeInstanceOf(
        Response,
      )

      expect(mutation).not.toHaveBeenCalled()
    })

    it("should run for an admin", async () => {
      await runAction({ intent, ...fields })

      expect(getAdminContext).toHaveBeenCalledTimes(1)
      expect(mutation).toHaveBeenCalledTimes(1)
    })
  })

  it.each([
    ["true", true],
    ["false", false],
  ])(
    "should switch online payments to %s on behalf of the admin",
    async (enabled, expected) => {
      await runAction({ intent: "set-online-payments", enabled })

      expect(setOnlinePaymentsEnabled).toHaveBeenCalledWith({
        enabled: expected,
        profileId: "admin-1",
      })
    },
  )

  it.each([
    ["true", true],
    ["false", false],
  ])(
    "should switch card payments to %s on behalf of the admin",
    async (enabled, expected) => {
      await runAction({ intent: "set-card-payments", enabled })

      expect(setCardPaymentsEnabled).toHaveBeenCalledWith({
        enabled: expected,
        profileId: "admin-1",
      })
    },
  )

  it.each([
    ["true", true],
    ["false", false],
  ])(
    "should switch the Likert scale to %s on behalf of the admin",
    async (enabled, expected) => {
      await runAction({ intent: "set-likert", enabled })

      expect(setLikertEnabled).toHaveBeenCalledWith({
        enabled: expected,
        profileId: "admin-1",
      })
    },
  )

  it.each([
    ["true", true],
    ["false", false],
  ])(
    "should switch the Likert requirement to %s on behalf of the admin",
    async (enabled, expected) => {
      await runAction({ intent: "set-likert-required", enabled })

      expect(setLikertRequired).toHaveBeenCalledWith({
        enabled: expected,
        profileId: "admin-1",
      })
      expect(setLikertEnabled).not.toHaveBeenCalled()
    },
  )

  it.each([
    ["true", true],
    ["false", false],
  ])(
    "should switch the post-event survey to %s on behalf of the admin",
    async (enabled, expected) => {
      await runAction({ intent: "set-survey", enabled })

      expect(setSurveyEnabled).toHaveBeenCalledWith({
        enabled: expected,
        profileId: "admin-1",
      })
    },
  )

  it("should save the registration limit on behalf of the admin", async () => {
    const result = await runAction({
      intent: "set-registration-limit",
      limit: "120",
    })

    expect(setRegistrationLimit).toHaveBeenCalledWith({
      limit: 120,
      profileId: "admin-1",
    })
    expect(result).toEqual({ intent: "set-registration-limit" })
  })

  it.each(["0", "-5", "1.5", "abc", "", "10001", "3000000000"])(
    "should refuse a registration limit of %j without saving it",
    async (limit) => {
      const result = await runAction({ intent: "set-registration-limit", limit })

      expect(setRegistrationLimit).not.toHaveBeenCalled()
      expect(result).toEqual({
        intent: "set-registration-limit",
        error: expect.any(String),
      })
    },
  )
})

describe.each(
  INTENTS.filter(({ intent }) => PAYMENT_INTENTS.includes(intent)),
)("$intent without payments.manage", ({ intent, fields, mutation }) => {
  it("should refuse to run", async () => {
    vi.clearAllMocks()
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: { id: "staff-1", permissions: [PERMISSIONS.ADMIN_PANEL] },
    } as Awaited<ReturnType<typeof getAdminContext>>)

    await expect(runAction({ intent, ...fields })).rejects.toBeInstanceOf(
      Response,
    )

    expect(mutation).not.toHaveBeenCalled()
  })
})

describe.each(
  INTENTS.filter(({ intent }) => !PAYMENT_INTENTS.includes(intent)),
)("$intent with admin.panel only", ({ intent, fields, mutation }) => {
  it("should run", async () => {
    vi.clearAllMocks()
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: { id: "staff-1", permissions: [PERMISSIONS.ADMIN_PANEL] },
    } as Awaited<ReturnType<typeof getAdminContext>>)
    vi.mocked(testListmonkConnection).mockResolvedValue({} as never)
    vi.mocked(cleanupListmonkTestCampaign).mockResolvedValue({} as never)

    await runAction({ intent, ...fields })

    expect(mutation).toHaveBeenCalled()
  })
})

describe("SettingsPage action - non-form body", () => {
  it("answers a JSON body with 415", async () => {
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: { permissions: [PERMISSIONS.ADMIN_PANEL] },
    } as Awaited<ReturnType<typeof getAdminContext>>)

    const thrown = await action({
      request: new Request("http://localhost/admin/configuracoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
      params: {},
    } as Parameters<typeof action>[0]).catch((error: unknown) => error)

    expect(thrown).toBeInstanceOf(Response)
    expect((thrown as Response).status).toBe(415)
  })
})
