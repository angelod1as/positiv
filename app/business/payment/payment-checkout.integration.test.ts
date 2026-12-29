import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestPayment,
  createTestProfile,
} from "~/test/db-test-utils"
import { paymentsCopy } from "~/copy/payments"

const {
  createAsaasCustomer,
  findAsaasCustomerByCpf,
  createAsaasPayment,
  deleteAsaasPayment,
  deleteAsaasInstallment,
  logger,
  paymentsEnabled,
  cardEnabled,
  prod,
  alertBreaks,
} = vi.hoisted(() => ({
  createAsaasCustomer: vi.fn(),
  findAsaasCustomerByCpf: vi.fn(),
  createAsaasPayment: vi.fn(),
  deleteAsaasPayment: vi.fn(),
  deleteAsaasInstallment: vi.fn(),
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
  paymentsEnabled: { value: true },
  cardEnabled: { value: true },
  prod: { value: false },
  alertBreaks: { value: false },
}))

// The refusals are pinned to the code copy: the published text is an Editor's,
// and a test of the checkout should not depend on it.
vi.mock("~/business/cms/system-copy.server", async () => {
  const { fallbackSystemCopy } = await import("~/business/cms/system-copy")
  const { paymentSystemCopyPage } = await import(
    "~/business/cms/system-copy-pages"
  )
  return {
    loadPublishedSystemCopy: vi.fn(async () =>
      fallbackSystemCopy(paymentSystemCopyPage),
    ),
  }
})

vi.mock("./payment-alert.server", async (importOriginal) => {
  const original = await importOriginal<typeof import("./payment-alert.server")>()
  return {
    ...original,
    paymentAlertContext: (...args: Parameters<typeof original.paymentAlertContext>) => {
      if (alertBreaks.value) throw new RangeError("Invalid time value")
      return original.paymentAlertContext(...args)
    },
  }
})

vi.mock("~/lib/env/is-prod.server", () => ({
  isProd: () => prod.value,
  isCI: () => false,
}))

vi.mock("./provider/asaas/asaas-client.server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./provider/asaas/asaas-client.server")>()
  return {
    ...original,
    createAsaasCustomer,
    findAsaasCustomerByCpf,
    createAsaasPayment,
    deleteAsaasPayment,
    deleteAsaasInstallment,
  }
})

vi.mock("~/lib/logger/logger.server", () => ({
  logger: { ...logger, child: () => logger },
}))

// The admin switches, pinned per test. Everything else reads the real settings.
vi.mock("~/business/payment/online-payments.server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("~/business/payment/online-payments.server")
  >()),
  isOnlinePaymentsEnabled: async () => paymentsEnabled.value,
}))

vi.mock("~/business/settings/app-settings.server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("~/business/settings/app-settings.server")
  >()),
  isCardPaymentsEnabled: async () => cardEnabled.value,
}))

import { AsaasError } from "./provider/asaas/asaas-client.server"
import { pickOption } from "./payment-checkout.server"
import { paymentSystemCopy } from "~/copy/system/payment"

describe("pickOption", () => {
  const { tracker, kysely } = setupIntegrationTest()
  let profileId: string
  let otherProfileId: string
  let participantId: string
  let otherParticipantId: string
  let eventId: string

  beforeEach(async () => {
    vi.clearAllMocks()
    paymentsEnabled.value = true
    cardEnabled.value = true
    prod.value = false
    alertBreaks.value = false
    createAsaasCustomer.mockResolvedValue("cus_new")
    findAsaasCustomerByCpf.mockResolvedValue(null)
    createAsaasPayment.mockResolvedValue({
      id: "pay_1",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_1",
      invoiceNumber: "00005101",
      installmentId: null,
    })
    deleteAsaasPayment.mockResolvedValue(true)
    deleteAsaasInstallment.mockResolvedValue(true)

    tracker.clear()
    const testId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const event = await createTestEvent(tracker, kysely, {
      title: "Checkout Event",
      ticket_price: 22000,
    })
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${testId}-payer@example.com`,
      full_name: "Ana Souza",
      cpf: "529.982.247-25",
    })
    const other = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `test${testId}-other@example.com`,
      full_name: "Someone Else",
      cpf: "111.444.777-35",
    })
    profileId = profile.id
    otherProfileId = other.id
    eventId = event.id
    participantId = (
      await createTestEventParticipant(tracker, kysely, {
        event_id: event.id,
        profile_id: profile.id,
      })
    ).id
    otherParticipantId = (
      await createTestEventParticipant(tracker, kysely, {
        event_id: event.id,
        profile_id: other.id,
      })
    ).id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  const openCharge = (forParticipant = participantId) =>
    createTestPayment(tracker, kysely, {
      event_participant_id: forParticipant,
      kind: "online",
      status: "pending",
      amount: null,
      method: null,
      paid_at: null,
      base_amount: 22000,
    })

  const rowOf = (paymentId: string) =>
    kysely
      .selectFrom("payments")
      .selectAll()
      .where("id", "=", paymentId)
      .executeTakeFirstOrThrow()

  it("creates the Asaas customer once and reuses it afterwards", async () => {
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(createAsaasCustomer).toHaveBeenCalledTimes(1)
    const profile = await kysely
      .selectFrom("profiles")
      .select("provider_customer_id")
      .where("id", "=", profileId)
      .executeTakeFirstOrThrow()
    expect(profile.provider_customer_id).toBe("cus_new")

    // A second event, same person: the customer is already on the profile.
    await kysely
      .updateTable("payments")
      .set({ status: "cancelled" })
      .where("id", "=", payment.id)
      .execute()
    const second = await openCharge()
    await pickOption({ paymentId: second.id, profileId, optionId: "pix" })

    expect(createAsaasCustomer).toHaveBeenCalledTimes(1)
  })

  it("sends Asaas a Brazilian mobile", async () => {
    await kysely
      .updateTable("profiles")
      .set({ phone: 11987654321, phone_is_international: false })
      .where("id", "=", profileId)
      .execute()
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(createAsaasCustomer).toHaveBeenCalledWith(
      expect.objectContaining({ mobilePhone: "11987654321" }),
    )
  })

  // Asaas reads every number as Brazilian, and a +1 number such as 1 291
  // 234-5678 has the shape of a mobile under DDD 12.
  it("keeps a phone flagged international away from Asaas, even one shaped like a Brazilian mobile", async () => {
    await kysely
      .updateTable("profiles")
      .set({ phone: 12912345678, phone_is_international: true })
      .where("id", "=", profileId)
      .execute()
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(createAsaasCustomer).toHaveBeenCalledWith(
      expect.objectContaining({ mobilePhone: undefined }),
    )
  })

  it("explains, rather than crashing, when the CPF's customer belongs to another profile", async () => {
    // A profile that took the customer under a CPF it no longer carries.
    await kysely
      .updateTable("profiles")
      .set({ provider_customer_id: "cus_existing" })
      .where("id", "=", otherProfileId)
      .execute()
    findAsaasCustomerByCpf.mockResolvedValueOnce("cus_existing")
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(result.success).toBe(false)
    expect(result.success === false && result.errors[0]?.message).toBe(
      paymentSystemCopy.customerTaken,
    )
    expect(createAsaasPayment).not.toHaveBeenCalled()
  })

  it("explains a CPF Asaas refuses in words the participant can act on", async () => {
    createAsaasCustomer.mockRejectedValueOnce(
      new AsaasError(
        "POST",
        400,
        [{ code: "invalid_cpfCnpj", description: "O CPF/CNPJ informado é inválido." }],
        "/customers",
      ),
    )
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(result.success === false && result.errors[0]?.message).toBe(
      paymentsCopy.providerErrors.checkoutCpf,
    )
  })

  it("says the payment system did not answer rather than 'fetch failed'", async () => {
    createAsaasPayment.mockRejectedValueOnce(new TypeError("fetch failed"))
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(result.success === false && result.errors[0]?.message).toBe(
      paymentsCopy.providerErrors.unavailable,
    )
  })

  it("adopts a customer Asaas already has for that CPF", async () => {
    findAsaasCustomerByCpf.mockResolvedValueOnce("cus_existing")
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(createAsaasCustomer).not.toHaveBeenCalled()
    const profile = await kysely
      .selectFrom("profiles")
      .select("provider_customer_id")
      .where("id", "=", profileId)
      .executeTakeFirstOrThrow()
    expect(profile.provider_customer_id).toBe("cus_existing")
  })

  it("charges the event price on the card and records what came back", async () => {
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "card_3",
    })

    expect(createAsaasPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "credit_card",
        amount: 22000,
        installmentCount: 3,
        externalReference: payment.id,
        customerId: "cus_new",
      }),
    )

    const after = await rowOf(payment.id)
    expect(after).toMatchObject({
      status: "awaiting_payment",
      method: "credit_card",
      installment_count: 3,
      provider_customer_id: "cus_new",
      provider_charge_id: "pay_1",
      provider_checkout_url: "https://sandbox.asaas.com/i/pay_1",
      provider_dashboard_ref: "00005101",
    })
    expect(after.amount).toBe(22000)
    expect(result.success && result.data.invoiceUrl).toBe(
      "https://sandbox.asaas.com/i/pay_1",
    )
  })

  it("charges Pix at 10% off while card payments are on", async () => {
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(createAsaasPayment).toHaveBeenCalledWith(
      expect.objectContaining({ method: "pix", amount: 19800 }),
    )
    expect((await rowOf(payment.id)).amount).toBe(19800)
  })

  it("charges Pix at the full price while card payments are off", async () => {
    cardEnabled.value = false
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(createAsaasPayment).toHaveBeenCalledWith(
      expect.objectContaining({ method: "pix", amount: 22000 }),
    )
    expect((await rowOf(payment.id)).amount).toBe(22000)
  })

  it("refuses a card option while card payments are off", async () => {
    cardEnabled.value = false
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "card_1",
    })

    expect(result.success).toBe(false)
    expect(createAsaasPayment).not.toHaveBeenCalled()
  })

  it("returns the same invoice when the same option is picked twice", async () => {
    const payment = await openCharge()
    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })
    createAsaasPayment.mockClear()

    const again = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(createAsaasPayment).not.toHaveBeenCalled()
    expect(again.success && again.data.invoiceUrl).toBe(
      "https://sandbox.asaas.com/i/pay_1",
    )
  })

  it("deletes the previous charge when the participant changes their mind", async () => {
    const payment = await openCharge()
    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })
    createAsaasPayment.mockResolvedValue({
      id: "pay_2",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_2",
      installmentId: null,
    })

    await pickOption({ paymentId: payment.id, profileId, optionId: "card_1" })

    expect(deleteAsaasPayment).toHaveBeenCalledWith("pay_1")
    const after = await rowOf(payment.id)
    expect(after.provider_charge_id).toBe("pay_2")
  })

  it("deletes the whole card plan when the participant switches from installments to Pix", async () => {
    const payment = await openCharge()
    createAsaasPayment.mockResolvedValue({
      id: "pay_card_1",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_card_1",
      invoiceNumber: "00005102",
      installmentId: "inst_card",
    })
    await pickOption({ paymentId: payment.id, profileId, optionId: "card_2" })
    createAsaasPayment.mockResolvedValue({
      id: "pay_pix",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_pix",
      installmentId: null,
    })

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    // Deleting only the first installment's charge would leave the second one
    // live at Asaas, still pointing at this row.
    expect(deleteAsaasInstallment).toHaveBeenCalledWith("inst_card")
    expect(deleteAsaasPayment).not.toHaveBeenCalled()
    const after = await rowOf(payment.id)
    expect(after).toMatchObject({
      provider_charge_id: "pay_pix",
      provider_plan_id: null,
    })
  })

  it("shouts when Asaas refuses to delete the replaced card plan", async () => {
    const payment = await openCharge()
    createAsaasPayment.mockResolvedValue({
      id: "pay_card_1",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_card_1",
      installmentId: "inst_card",
    })
    await pickOption({ paymentId: payment.id, profileId, optionId: "card_2" })
    createAsaasPayment.mockResolvedValue({
      id: "pay_pix",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_pix",
      installmentId: null,
    })
    deleteAsaasInstallment.mockResolvedValue(false)

    const result = await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    // The participant still gets the Pix; the plan left live is for a person.
    expect(result.success).toBe(true)
    expect(logger.error).toHaveBeenCalledWith(
      "The payment provider refused to delete the charge",
      expect.objectContaining({
        paymentId: payment.id,
        chargeId: "pay_card_1",
        planId: "inst_card",
      }),
    )
    expect((await rowOf(payment.id)).provider_charge_id).toBe("pay_pix")
  })

  it("logs the charge it creates and the one it deletes, by ids alone", async () => {
    const payment = await openCharge()
    createAsaasPayment.mockResolvedValue({
      id: "pay_card_1",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_card_1",
      installmentId: "inst_card",
    })
    await pickOption({ paymentId: payment.id, profileId, optionId: "card_2" })
    createAsaasPayment.mockResolvedValue({
      id: "pay_pix",
      status: "PENDING",
      invoiceUrl: "https://sandbox.asaas.com/i/pay_pix",
      installmentId: null,
    })

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    const steps = logger.info.mock.calls.map(([, context]) => context)
    expect(steps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          step: "charge_created",
          paymentId: payment.id,
          eventParticipantId: participantId,
          chargeId: "pay_card_1",
          planId: "inst_card",
        }),
        expect.objectContaining({
          step: "charge_created",
          paymentId: payment.id,
          chargeId: "pay_pix",
          planId: null,
          previousChargeId: "pay_card_1",
        }),
        expect.objectContaining({
          step: "charge_deleted",
          paymentId: payment.id,
          eventParticipantId: participantId,
          chargeId: "pay_card_1",
          planId: "inst_card",
        }),
      ]),
    )
    const logged = JSON.stringify(logger.info.mock.calls)
    expect(logged).not.toContain("Ana Souza")
    expect(logged).not.toContain("529.982.247-25")
    expect(logged).not.toContain("-payer@example.com")
  })

  it("deletes the charge it just created when the row is no longer open", async () => {
    const payment = await openCharge()
    // The row closes between the read and the guarded update: an admin
    // cancelled it, or the expiry cron reached it.
    createAsaasPayment.mockImplementationOnce(async () => {
      await kysely
        .updateTable("payments")
        .set({ status: "cancelled" })
        .where("id", "=", payment.id)
        .execute()
      return {
        id: "pay_1",
        status: "PENDING",
        invoiceUrl: "https://sandbox.asaas.com/i/pay_1",
        installmentId: null,
      }
    })

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(result.success).toBe(false)
    expect(deleteAsaasPayment).toHaveBeenCalledWith("pay_1")
    const after = await rowOf(payment.id)
    expect(after.status).toBe("cancelled")
    expect(after.provider_charge_id).toBeNull()
  })

  // Asaas refuses a callback whose domain does not match the commercial data on
  // the account, and fails the whole charge with invalid_callback. A developer
  // machine's APP_URL never matches, so outside production none is sent.
  it("sends no callback outside production", async () => {
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    expect(createAsaasPayment).toHaveBeenCalledWith(
      expect.objectContaining({ successUrl: null }),
    )
  })

  // The token thanks page, so a payer who came in signed out is not met by a
  // login wall, and an owner who is signed in lands just as well.
  it("sends the token thank-you page as the callback in production", async () => {
    prod.value = true
    const payment = await openCharge()

    await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

    const [call] = createAsaasPayment.mock.calls.at(-1) ?? []
    expect(call.successUrl).toMatch(
      new RegExp(`/pagamento/t/${payment.access_token}/obrigado$`),
    )
  })

  // A charge with no invoice is a charge the participant cannot reach. Leaving
  // it at Asaas and the row at awaiting_payment would mean money that could
  // still arrive against a link nobody has.
  it("deletes a charge Asaas gave no invoice for, and leaves the row open", async () => {
    const payment = await openCharge()
    createAsaasPayment.mockResolvedValueOnce({
      id: "pay_no_url",
      status: "PENDING",
      invoiceUrl: null,
      installmentId: null,
    })

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(result.success).toBe(false)
    expect(deleteAsaasPayment).toHaveBeenCalledWith("pay_no_url")

    const after = await rowOf(payment.id)
    expect(after.status).toBe("pending")
    expect(after.provider_charge_id).toBeNull()
    expect(after.provider_checkout_url).toBeNull()
  })

  // Two picks racing: both read the row before either writes, so both reach
  // Asaas. Only one may end up recorded, and the charge the loser opened must
  // not survive — the participant could still pay it, against a row that has
  // stopped naming it.
  it("leaves no live charge behind when two picks race", async () => {
    const payment = await openCharge()
    let created = 0
    // Both calls are held inside createAsaasPayment until the second arrives,
    // so neither can write before the other has read. Without the barrier the
    // two serialise and the second simply finds the first's invoice.
    let release = () => {}
    const bothArrived = new Promise<void>((resolve) => {
      release = resolve
    })
    createAsaasPayment.mockImplementation(async () => {
      created += 1
      const mine = created
      if (created === 2) release()
      await bothArrived
      return {
        id: `pay_race_${mine}`,
        status: "PENDING",
        invoiceUrl: `https://sandbox.asaas.com/i/pay_race_${mine}`,
        installmentId: null,
      }
    })

    const [first, second] = await Promise.all([
      pickOption({ paymentId: payment.id, profileId, optionId: "pix" }),
      pickOption({ paymentId: payment.id, profileId, optionId: "pix" }),
    ])

    const after = await rowOf(payment.id)
    const survivor = after.provider_charge_id

    expect(created).toBe(2)
    expect(survivor).not.toBeNull()

    // Whichever lost had its charge deleted, and nothing else was.
    const deleted = deleteAsaasPayment.mock.calls.map(([id]) => id)
    expect(deleted).toHaveLength(1)
    expect(deleted[0]).not.toBe(survivor)

    // Both callers still get the invoice the row actually names, so a
    // double-click does not land anyone on a charge nobody is tracking.
    expect(first.success).toBe(true)
    expect(second.success).toBe(true)
    const urls = [first, second].map((r) => r.success && r.data.invoiceUrl)
    expect(urls).toEqual([
      after.provider_checkout_url,
      after.provider_checkout_url,
    ])
  })

  // The page gates on the CPF before it offers the options, but the action is
  // reachable on its own. Refused here with the sentence the gate uses, rather
  // than by Asaas rejecting the customer.
  it("refuses to charge a profile whose CPF does not check out", async () => {
    await kysely
      .updateTable("profiles")
      .set({ cpf: "111.111.111-11" })
      .where("id", "=", profileId)
      .execute()
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(result.success).toBe(false)
    expect(createAsaasCustomer).not.toHaveBeenCalled()
    expect(createAsaasPayment).not.toHaveBeenCalled()
  })

  // The same race the charge path guards against, one function up: two picks
  // for a profile with no customer yet both create one, and the loser's is
  // left at Asaas attached to nobody.
  it("keeps one Asaas customer when two picks race for the same profile", async () => {
    const payment = await openCharge()
    let made = 0
    let release = () => {}
    const bothArrived = new Promise<void>((resolve) => {
      release = resolve
    })
    createAsaasCustomer.mockImplementation(async () => {
      made += 1
      const mine = made
      if (made === 2) release()
      await bothArrived
      return `cus_race_${mine}`
    })
    createAsaasPayment.mockImplementation(async () => ({
      id: `pay_race_${made}`,
      status: "PENDING",
      invoiceUrl: `https://sandbox.asaas.com/i/pay_race_${made}`,
      installmentId: null,
    }))

    await Promise.all([
      pickOption({ paymentId: payment.id, profileId, optionId: "pix" }),
      pickOption({ paymentId: payment.id, profileId, optionId: "pix" }),
    ])

    const profile = await kysely
      .selectFrom("profiles")
      .select("provider_customer_id")
      .where("id", "=", profileId)
      .executeTakeFirstOrThrow()

    // Both reached Asaas — that much the app cannot prevent — but only one id
    // is kept, and every charge written names that same one.
    expect(made).toBe(2)
    const rows = await kysely
      .selectFrom("payments")
      .select("provider_customer_id")
      .where("id", "=", payment.id)
      .execute()
    expect(rows[0]?.provider_customer_id).toBe(profile.provider_customer_id)
  })

  it("refuses an unknown option", async () => {
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "card_9",
    })

    expect(result.success).toBe(false)
    expect(createAsaasPayment).not.toHaveBeenCalled()
  })

  it("refuses someone else's charge", async () => {
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId: otherProfileId,
      optionId: "pix",
    })

    expect(result.success).toBe(false)
    expect(createAsaasPayment).not.toHaveBeenCalled()
  })

  it("refuses a charge that is not open", async () => {
    const cancelled = await createTestPayment(tracker, kysely, {
      event_participant_id: otherParticipantId,
      kind: "online",
      status: "cancelled",
      amount: null,
      method: null,
      paid_at: null,
    })

    const result = await pickOption({
      paymentId: cancelled.id,
      profileId: otherProfileId,
      optionId: "pix",
    })

    expect(result.success).toBe(false)
    expect(createAsaasPayment).not.toHaveBeenCalled()
  })

  it("creates nothing while payments are switched off", async () => {
    paymentsEnabled.value = false
    const payment = await openCharge()

    const result = await pickOption({
      paymentId: payment.id,
      profileId,
      optionId: "pix",
    })

    expect(result.success).toBe(false)
    expect(createAsaasPayment).not.toHaveBeenCalled()
    expect(createAsaasCustomer).not.toHaveBeenCalled()
  })

  describe("alerts", () => {
    const pixRefusal = () =>
      new AsaasError(
        "POST",
        400,
        [
          {
            code: "invalid_billingType",
            description: "Não há nenhuma chave Pix disponível para receber cobranças.",
          },
        ],
        "/payments",
      )

    // logger.error reaches a Telegram group in production.
    const expectNoPersonalData = () => {
      const logged = JSON.stringify(logger.error.mock.calls)
      for (const value of ["Ana Souza", "payer@example.com", "529.982.247-25", "52998224725"]) {
        expect(logged).not.toContain(value)
      }
      for (const key of ["full_name", "social_name", "email", "cpf", "phone"]) {
        expect(logged).not.toContain(`"${key}"`)
      }
    }

    it("logs a refused charge once, with who was paying for what", async () => {
      createAsaasPayment.mockRejectedValueOnce(pixRefusal())
      const payment = await openCharge()

      const result = await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

      expect(result.success).toBe(false)
      expect(logger.error).toHaveBeenCalledTimes(1)
      expect(logger.error).toHaveBeenCalledWith(
        "Could not create the charge at the payment provider",
        expect.objectContaining({
          profileId,
          paymentId: payment.id,
          eventId,
          eventTitle: "Checkout Event",
          method: "pix",
          installmentCount: null,
          amount: 19800,
          customerId: "cus_new",
          dueDate: expect.any(String),
          statusBefore: "pending",
          previousChargeId: null,
          links: {
            "Payment in the admin": expect.stringContaining(
              `/admin/eventos/${eventId}/participantes/${profileId}`,
            ),
            "Customer in Asaas": expect.stringContaining("/customerAccount/show/cus_new"),
          },
          provider: {
            method: "POST",
            path: "/payments",
            status: 400,
            errors: pixRefusal().errors,
          },
        }),
      )
      expectNoPersonalData()
    })

    it("still tells the participant what the provider said when the alert cannot be built", async () => {
      alertBreaks.value = true
      createAsaasPayment.mockRejectedValueOnce(pixRefusal())
      const payment = await openCharge()

      const result = await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

      expect(result.success === false && result.errors[0]?.message).toBe(
        paymentsCopy.providerErrors.checkoutRefused(pixRefusal().errors[0].description),
      )
      expect(logger.error).toHaveBeenCalledTimes(1)
      expect(logger.error).toHaveBeenCalledWith(
        "Could not create the charge at the payment provider",
        expect.objectContaining({
          paymentId: payment.id,
          provider: expect.objectContaining({ status: 400, path: "/payments" }),
        }),
      )
    })

    it("logs the charge it replaces as the one before the attempt", async () => {
      const payment = await openCharge()
      await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })
      logger.error.mockClear()
      createAsaasPayment.mockRejectedValueOnce(pixRefusal())

      await pickOption({ paymentId: payment.id, profileId, optionId: "card_1" })

      expect(logger.error).toHaveBeenCalledTimes(1)
      expect(logger.error).toHaveBeenCalledWith(
        "Could not create the charge at the payment provider",
        expect.objectContaining({
          method: "credit_card",
          statusBefore: "awaiting_payment",
          previousChargeId: "pay_1",
        }),
      )
    })

    it("logs a refused customer once, before any customer exists", async () => {
      createAsaasCustomer.mockRejectedValueOnce(
        new AsaasError(
          "POST",
          400,
          [{ code: "invalid_cpfCnpj", description: "O CPF/CNPJ informado é inválido." }],
          "/customers",
        ),
      )
      const payment = await openCharge()

      await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

      expect(logger.error).toHaveBeenCalledTimes(1)
      const [message, meta] = logger.error.mock.calls[0]
      expect(message).toBe("Could not find or create the customer at the payment provider")
      expect(meta).toMatchObject({
        profileId,
        paymentId: payment.id,
        eventId,
        method: "pix",
        customerId: null,
        provider: { method: "POST", path: "/customers", status: 400 },
      })
      expect(meta.links).not.toHaveProperty("Customer in Asaas")
      expectNoPersonalData()
    })

    it("logs a failed delete of an orphan charge once, with the payment's context", async () => {
      createAsaasPayment.mockResolvedValueOnce({
        id: "pay_orphan",
        status: "PENDING",
        invoiceUrl: null,
        invoiceNumber: null,
        installmentId: null,
      })
      deleteAsaasPayment.mockRejectedValueOnce(
        new AsaasError("DELETE", 404, [], "/payments/pay_orphan"),
      )
      const payment = await openCharge()

      await pickOption({ paymentId: payment.id, profileId, optionId: "pix" })

      expect(logger.error).toHaveBeenCalledTimes(1)
      expect(logger.error).toHaveBeenCalledWith(
        "Could not delete the charge at the payment provider",
        expect.objectContaining({
          profileId,
          paymentId: payment.id,
          eventId,
          chargeId: "pay_orphan",
          customerId: "cus_new",
          provider: { method: "DELETE", path: "/payments/pay_orphan", status: 404, errors: [] },
        }),
      )
      expectNoPersonalData()
    })
  })
})
