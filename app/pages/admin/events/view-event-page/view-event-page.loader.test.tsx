import { beforeEach, describe, expect, it, vi } from "vitest"
import { getAdminEventById } from "~/business/event/event.server"
import {
  countPaidApplications,
  getProfilesWithExtraDataById,
  getRejectedEventParticipants,
} from "~/business/application/event-participants.server"
import { listInvitesForEvent } from "~/business/event/event-invites.server"
import { getPaymentsForEvent } from "~/business/payment/payment-totals.server"
import { isOnlinePaymentsEnabled } from "~/business/payment/online-payments.server"
import { getAdminContext } from "~/business/auth/admin-context.server"
import { PERMISSIONS } from "~/business/auth/permissions"
import { isSurveyEnabled } from "~/business/settings/app-settings.server"
import { getSurveyResults } from "~/business/survey/survey-results.server"
import { loader } from "./view-event-page"

const { logger } = vi.hoisted(() => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}))

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { ...logger, child: () => logger },
}))

vi.mock("~/business/auth/admin-context.server", () => ({
  getAdminContext: vi.fn(),
}))
vi.mock("~/business/application/event-participants.server", () => ({
  getProfilesWithExtraDataById: vi.fn(),
  getRejectedEventParticipants: vi.fn(),
  countPaidApplications: vi.fn(),
}))
vi.mock("~/business/event/event.server", () => ({
  getAdminEventById: vi.fn(),
  getEventDemographicsById: vi.fn(),
}))

vi.mock("~/business/settings/app-settings.server", () => ({
  isCardPaymentsEnabled: vi.fn(async () => true),
  isSurveyEnabled: vi.fn(async () => true),
}))

vi.mock("~/business/survey/survey-results.server", () => ({
  getSurveyResults: vi.fn(),
}))

vi.mock("~/business/payment/online-payments.server", () => ({
  isOnlinePaymentsEnabled: vi.fn(),
}))

vi.mock("~/business/event/event-invites.server", () => ({
  listInvitesForEvent: vi.fn(),
}))

vi.mock("~/business/payment/payment-totals.server", () => ({
  getPaymentsForEvent: vi.fn(),
}))

vi.mock("~/business/payment/payment-messages.server", async (importActual) => ({
  ...(await importActual<
    typeof import("~/business/payment/payment-messages.server")
  >()),
  loadWhatsappPaymentMessage: vi.fn(
    async () => "Oi {{nome}}, pague {{link}} até {{data}}.",
  ),
}))

const runLoader = () =>
  loader({
    request: new Request(
      "http://localhost/admin/eventos/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
    ),
    params: { id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" },
  } as Parameters<typeof loader>[0])

describe("view event page loader", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isOnlinePaymentsEnabled).mockResolvedValue(false)
    vi.mocked(getAdminEventById).mockResolvedValue({
      success: true,
      data: {
        id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
        event_status: "Open",
      },
      errors: [],
    } as unknown as Awaited<ReturnType<typeof getAdminEventById>>)
    vi.mocked(getProfilesWithExtraDataById).mockResolvedValue({
      success: true,
      data: [],
      errors: [],
    } as unknown as Awaited<ReturnType<typeof getProfilesWithExtraDataById>>)
    vi.mocked(getPaymentsForEvent).mockResolvedValue({})
    vi.mocked(listInvitesForEvent).mockResolvedValue([])
    vi.mocked(countPaidApplications).mockResolvedValue(12)
    vi.mocked(getSurveyResults).mockResolvedValue({
      attended: 0,
      respondents: [],
      questions: [],
      answers: [],
    })
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: { permissions: [PERMISSIONS.PAYMENTS_MANAGE] },
    } as unknown as Awaited<ReturnType<typeof getAdminContext>>)
  })

  it("sends no payment data to a person without payments.manage", async () => {
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: { permissions: [PERMISSIONS.ADMIN_PANEL] },
    } as unknown as Awaited<ReturnType<typeof getAdminContext>>)
    vi.mocked(isOnlinePaymentsEnabled).mockResolvedValue(true)
    vi.mocked(getRejectedEventParticipants).mockResolvedValue([])
    vi.mocked(getProfilesWithExtraDataById).mockResolvedValue({
      success: true,
      data: [
        {
          id: "ep-1",
          full_name: "Ana",
          paid_gross: 22000,
          net: 21000,
          refunded: 0,
          payment_status: "paid",
          active_payment_id: "pay-1",
        },
      ],
      errors: [],
    } as unknown as Awaited<ReturnType<typeof getProfilesWithExtraDataById>>)

    const data = await runLoader()

    expect(getPaymentsForEvent).not.toHaveBeenCalled()
    expect(data).toMatchObject({
      canManagePayments: false,
      paymentsEnabled: false,
      paymentsByParticipant: {},
      whatsappMessageByParticipant: {},
      participants: [
        {
          id: "ep-1",
          full_name: "Ana",
          paid_gross: 0,
          net: 0,
          refunded: 0,
          payment_status: null,
          active_payment_id: null,
        },
      ],
    })
  })

  it("tells the page a person with payments.manage handles payments", async () => {
    vi.mocked(getRejectedEventParticipants).mockResolvedValue([])

    const data = await runLoader()

    expect(data.canManagePayments).toBe(true)
    expect(getPaymentsForEvent).toHaveBeenCalled()
  })

  it.each([
    { permissions: [PERMISSIONS.PARTICIPANTS_ADD_DIRECTLY], expected: true },
    { permissions: [PERMISSIONS.ADMIN_PANEL], expected: false },
  ])(
    "tells the page whether the admin may add participants directly: $permissions",
    async ({ permissions, expected }) => {
      vi.mocked(getAdminContext).mockResolvedValue({
        currentProfile: { permissions },
      } as unknown as Awaited<ReturnType<typeof getAdminContext>>)
      vi.mocked(getRejectedEventParticipants).mockResolvedValue([])

      const data = await runLoader()

      expect(data.canAddParticipantsDirectly).toBe(expected)
    },
  )

  it("logs a failed rejected-participants fetch and still renders the page", async () => {
    const error = new Error("connection lost")
    vi.mocked(getRejectedEventParticipants).mockRejectedValue(error)

    const data = await runLoader()

    expect(data.rejectedParticipants).toEqual([])
    expect(logger.error).toHaveBeenCalledWith(
      "Failed to fetch rejected participants",
      { error },
    )
  })

  it.each([true, false])(
    "hands the payment modal the online payments switch (%s)",
    async (enabled) => {
      vi.mocked(isOnlinePaymentsEnabled).mockResolvedValue(enabled)
      vi.mocked(getRejectedEventParticipants).mockResolvedValue([])

      const result = await runLoader()

      expect(result).toMatchObject({
        paymentsEnabled: enabled,
        providerName: "Asaas",
      })
    },
  )

  it("builds a WhatsApp message per participant, keyed by id, for the active charge", async () => {
    vi.mocked(getProfilesWithExtraDataById).mockResolvedValue({
      success: true,
      data: [
        {
          id: "ep-1",
          active_payment_id: "pay-1",
          social_name: "Ana Social",
          full_name: "Ana Legal",
        },
        {
          id: "ep-2",
          active_payment_id: null,
          social_name: null,
          full_name: "Bia",
        },
      ],
      errors: [],
    } as unknown as Awaited<ReturnType<typeof getProfilesWithExtraDataById>>)
    vi.mocked(getPaymentsForEvent).mockResolvedValue({
      "ep-1": [
        { id: "pay-1", access_token: "tok-1", due_at: "2026-09-01T12:00:00Z", base_amount: 25000 },
      ],
    } as unknown as Awaited<ReturnType<typeof getPaymentsForEvent>>)

    const { whatsappMessageByParticipant } = (await runLoader()) as {
      whatsappMessageByParticipant: Record<string, string | null>
    }

    // The active charge's message, named by social_name over full_name.
    expect(whatsappMessageByParticipant["ep-1"]).toContain("Ana Social")
    expect(whatsappMessageByParticipant["ep-1"]).toContain("/pagamento/t/tok-1")
    // No active charge: no message to copy.
    expect(whatsappMessageByParticipant["ep-2"]).toBeNull()
  })

  it("hands the paid count to a person with payments.manage", async () => {
    vi.mocked(getRejectedEventParticipants).mockResolvedValue([])

    const data = await runLoader()

    expect(countPaidApplications).toHaveBeenCalledWith(
      "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
    )
    expect(data.paidCount).toBe(12)
  })

  it("leaves the paid count out for a person without payments.manage", async () => {
    vi.mocked(getAdminContext).mockResolvedValue({
      currentProfile: { permissions: [PERMISSIONS.ADMIN_PANEL] },
    } as unknown as Awaited<ReturnType<typeof getAdminContext>>)
    vi.mocked(getRejectedEventParticipants).mockResolvedValue([])

    const data = await runLoader()

    expect(countPaidApplications).not.toHaveBeenCalled()
    expect(data.paidCount).toBeNull()
  })

  it.each([true, false])(
    "hands the survey tab the link, the switch (%s) and the results",
    async (enabled) => {
      vi.mocked(isSurveyEnabled).mockResolvedValue(enabled)
      vi.mocked(getRejectedEventParticipants).mockResolvedValue([])
      const results = {
        attended: 3,
        respondents: [
          {
            profileId: "11111111-1111-4111-8111-111111111111",
            name: "Ana",
            submittedAt: new Date("2026-12-11T13:00:00.000Z"),
          },
        ],
        questions: [],
        answers: [],
      }
      vi.mocked(getSurveyResults).mockResolvedValue(results)

      const data = await runLoader()

      expect(getSurveyResults).toHaveBeenCalledWith(
        "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
        expect.objectContaining({ permissions: [PERMISSIONS.PAYMENTS_MANAGE] }),
      )
      expect(data).toMatchObject({
        surveyEnabled: enabled,
        surveyResults: results,
      })
      expect(data.surveyUrl).toMatch(
        /\/pesquisa\/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c$/,
      )
    },
  )

  it("hands the buttons the party's rules link, marked for the WhatsApp group (WEB-179)", async () => {
    vi.mocked(getRejectedEventParticipants).mockResolvedValue([])

    const data = await runLoader()

    expect(data.rulesUrl).toMatch(
      /\/dashboard\/regras\?festa=3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c&utm_source=whatsapp&utm_medium=grupo&utm_campaign=regras$/,
    )
    expect(data.rulesUrl.startsWith(data.appOrigin)).toBe(true)
  })
})
