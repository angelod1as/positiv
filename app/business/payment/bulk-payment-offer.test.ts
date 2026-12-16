import { describe, expect, it } from "vitest"
import {
  BULK_PAYMENT_OFFER_LIMIT,
  bulkPaymentSkipReason,
  summarizeBulkPaymentOffer,
  type BulkPaymentRow,
} from "./bulk-payment-offer"

const eligible: BulkPaymentRow = {
  id: "ep-1",
  full_name: "Ana Souza",
  social_name: null,
  approved_to_attend: "approved",
  attendance_status: "pending",
  application_status: "talking",
  spot_type: "regular",
  cpf_exempt: false,
  is_veteran: false,
  payment_status: null,
  active_payment_id: null,
}

describe("bulkPaymentSkipReason", () => {
  it("lets an approved regular participant with no payment through", () => {
    expect(bulkPaymentSkipReason(eligible)).toBeNull()
  })

  it("lets a participant approved with reservations through", () => {
    expect(
      bulkPaymentSkipReason({
        ...eligible,
        approved_to_attend: "approved_with_reservations",
      }),
    ).toBeNull()
  })

  it("lets someone whose earlier charge expired or was cancelled through", () => {
    expect(
      bulkPaymentSkipReason({ ...eligible, payment_status: "expired" }),
    ).toBeNull()
    expect(
      bulkPaymentSkipReason({ ...eligible, payment_status: "cancelled" }),
    ).toBeNull()
  })

  it.each([
    ["pending", "not_approved"],
    ["rejected", "not_approved"],
  ] as const)("skips approval %s as %s", (approval, reason) => {
    expect(
      bulkPaymentSkipReason({ ...eligible, approved_to_attend: approval }),
    ).toBe(reason)
  })

  it("skips someone who withdrew", () => {
    expect(
      bulkPaymentSkipReason({ ...eligible, attendance_status: "withdrew" }),
    ).toBe("withdrew")
  })

  it.each(["social", "staff"] as const)(
    "skips a %s spot, which pays an agreed amount",
    (spot) => {
      expect(bulkPaymentSkipReason({ ...eligible, spot_type: spot })).toBe(
        "special_spot",
      )
    },
  )

  it("skips a CPF-exempt participant, who pays by hand", () => {
    expect(bulkPaymentSkipReason({ ...eligible, cpf_exempt: true })).toBe(
      "cpf_exempt",
    )
  })

  it("skips someone who already paid", () => {
    expect(bulkPaymentSkipReason({ ...eligible, payment_status: "paid" })).toBe(
      "paid",
    )
  })

  it.each(["refunded", "partially_refunded"] as const)(
    "skips a %s participant, who needs the individual modal",
    (status) => {
      expect(
        bulkPaymentSkipReason({ ...eligible, payment_status: status }),
      ).toBe("refunded")
    },
  )

  it("skips someone who already holds an open link", () => {
    expect(
      bulkPaymentSkipReason({
        ...eligible,
        payment_status: "pending",
        active_payment_id: "pay-1",
      }),
    ).toBe("open_link")
  })

  it("names payment before anything else, being the strongest reason", () => {
    expect(
      bulkPaymentSkipReason({
        ...eligible,
        payment_status: "paid",
        spot_type: "staff",
        approved_to_attend: "pending",
      }),
    ).toBe("paid")
  })
})

describe("summarizeBulkPaymentOffer", () => {
  it("splits the selection into who receives and who is skipped, by reason", () => {
    const veteran = { ...eligible, id: "ep-2", is_veteran: true }
    const staff = { ...eligible, id: "ep-3", spot_type: "staff" as const }
    const paid = { ...eligible, id: "ep-4", payment_status: "paid" as const }

    const summary = summarizeBulkPaymentOffer([eligible, veteran, staff, paid])

    expect(summary.eligible.map((row) => row.id)).toEqual(["ep-1", "ep-2"])
    expect(summary.skipped).toEqual([
      { reason: "special_spot", rows: [staff] },
      { reason: "paid", rows: [paid] },
    ])
  })

  it("counts who receives by application status and veteran mark", () => {
    const summary = summarizeBulkPaymentOffer([
      eligible,
      { ...eligible, id: "ep-2", is_veteran: true },
      { ...eligible, id: "ep-3", application_status: "pending" },
      { ...eligible, id: "ep-4", spot_type: "social" },
    ])

    expect(summary.byApplicationStatus).toEqual({ talking: 2, pending: 1 })
    expect(summary.rookies).toBe(2)
    expect(summary.veterans).toBe(1)
  })

  it("says when the selection is over the limit of one send", () => {
    const many = Array.from(
      { length: BULK_PAYMENT_OFFER_LIMIT + 1 },
      (_, index) => ({ ...eligible, id: `ep-${index}` }),
    )

    expect(summarizeBulkPaymentOffer(many).overLimit).toBe(true)
    expect(summarizeBulkPaymentOffer(many.slice(1)).overLimit).toBe(false)
  })
})
