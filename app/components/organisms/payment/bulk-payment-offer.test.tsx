import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { BulkPaymentRow } from "~/business/payment/bulk-payment-offer"
import { paymentsCopy } from "~/copy/payments"
import { render, screen, within } from "~/test/test-utils"
import { BulkPaymentOffer } from "./bulk-payment-offer"

const submit = vi.fn()
let fetcherData: unknown = undefined
let fetcherState = "idle"

vi.mock("react-router", async () => {
  const actual =
    await vi.importActual<typeof import("react-router")>("react-router")
  return {
    ...actual,
    useFetcher: () => ({ submit, state: fetcherState, data: fetcherData }),
  }
})

const copy = paymentsCopy.bulk

const row = (overrides: Partial<BulkPaymentRow>): BulkPaymentRow => ({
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
  ...overrides,
})

const ana = row({})
const bia = row({ id: "ep-2", full_name: "Bia Lima", is_veteran: true })
const caio = row({
  id: "ep-3",
  full_name: "Caio Reis",
  application_status: "pending",
})
const staff = row({ id: "ep-4", full_name: "Duda Staff", spot_type: "staff" })

const openDialog = async (rows: BulkPaymentRow[], onSent = vi.fn()) => {
  const user = userEvent.setup()
  const view = render(
    <BulkPaymentOffer rows={rows} disabledReason={null} onSent={onSent} />,
  )
  await user.click(screen.getByRole("button", { name: copy.button(rows.length) }))
  return { user, onSent, view }
}

describe("BulkPaymentOffer", () => {
  beforeEach(() => {
    submit.mockClear()
    fetcherData = undefined
    fetcherState = "idle"
  })

  it("shows nothing while nobody is ticked", () => {
    render(<BulkPaymentOffer rows={[]} disabledReason={null} onSent={vi.fn()} />)

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("is disabled, saying why, when the event cannot take a bulk send", () => {
    render(
      <BulkPaymentOffer
        rows={[ana]}
        disabledReason={copy.noTicketPrice}
        onSent={vi.fn()}
      />,
    )

    expect(screen.getByRole("button", { name: copy.button(1) })).toBeDisabled()
    expect(screen.getByText(copy.noTicketPrice)).toBeInTheDocument()
  })

  it("asks first, counting who receives by status and veteran mark", async () => {
    await openDialog([ana, bia, caio, staff])

    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText(copy.title(3))).toBeInTheDocument()
    expect(within(dialog).getByText(copy.statusCount("Conversando", 2))).toBeInTheDocument()
    expect(within(dialog).getByText(copy.statusCount("Pendente", 1))).toBeInTheDocument()
    expect(within(dialog).getByText(copy.rookiesAndVeterans(2, 1))).toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()
  })

  it("lists who will not receive, by reason, with their names", async () => {
    const { user } = await openDialog([ana, staff])

    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText(copy.skippedLabel(1))).toBeInTheDocument()
    await user.click(
      within(dialog).getByText(
        copy.skippedGroup(1, copy.skippedReason.special_spot),
      ),
    )
    expect(within(dialog).getByText("Duda Staff")).toBeVisible()
  })

  it("posts every ticked participant once confirmed", async () => {
    const { user } = await openDialog([ana, staff])

    await user.click(screen.getByRole("button", { name: copy.confirm(1) }))

    expect(submit).toHaveBeenCalledTimes(1)
    const [body, options] = submit.mock.calls[0]
    expect(options).toEqual({ method: "post" })
    expect((body as FormData).get("intent")).toBe("payment-offer-bulk")
    expect((body as FormData).getAll("eventParticipantIds")).toEqual([
      "ep-1",
      "ep-4",
    ])
  })

  it("will not send when nobody ticked can receive", async () => {
    await openDialog([staff])

    expect(screen.getByText(copy.nobodyEligible)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: copy.confirm(0) })).toBeDisabled()
  })

  it("will not send more than one send allows", async () => {
    const many = Array.from({ length: 101 }, (_, index) =>
      row({ id: `ep-${index}` }),
    )
    await openDialog(many)

    expect(screen.getByText(copy.overLimit(100))).toBeInTheDocument()
    expect(screen.getByRole("button", { name: copy.confirm(101) })).toBeDisabled()
  })

  it("holds the send while the charges are being made", async () => {
    const { user, view } = await openDialog([ana])
    await user.click(screen.getByRole("button", { name: copy.confirm(1) }))

    fetcherState = "submitting"
    view.rerender(
      <BulkPaymentOffer rows={[ana]} disabledReason={null} onSent={vi.fn()} />,
    )

    expect(screen.getByRole("button", { name: copy.sending })).toBeDisabled()
  })

  it("shows the outcome and lets the table clear its selection", async () => {
    const onSent = vi.fn()
    const { user, view } = await openDialog([ana, staff], onSent)
    await user.click(screen.getByRole("button", { name: copy.confirm(1) }))

    fetcherData = {
      success: true,
      intent: "payment-offer-bulk",
      bulk: {
        sent: [{ id: "ep-1", name: "Ana Souza" }],
        skipped: [
          { reason: "special_spot", people: [{ id: "ep-4", name: "Duda Staff" }] },
        ],
        failed: [{ id: "ep-9", name: "Eva", message: "Esta pessoa já pagou." }],
      },
    }
    view.rerender(
      <BulkPaymentOffer rows={[ana, staff]} disabledReason={null} onSent={onSent} />,
    )

    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText(copy.resultTitle)).toBeInTheDocument()
    expect(within(dialog).getByText(copy.resultSent(1))).toBeInTheDocument()
    expect(within(dialog).getByText(copy.failedLabel(1))).toBeInTheDocument()
    expect(
      within(dialog).getByText(copy.failedPerson("Eva", "Esta pessoa já pagou.")),
    ).toBeInTheDocument()
    expect(onSent).toHaveBeenCalledTimes(1)

    // The table clears its ticks: the outcome stays, the button goes.
    view.rerender(
      <BulkPaymentOffer rows={[]} disabledReason={null} onSent={onSent} />,
    )
    expect(screen.getByText(copy.resultTitle)).toBeInTheDocument()
    expect(
      // hidden: the open dialog hides the page behind it from the role query.
      screen.queryByRole("button", { name: copy.button(0), hidden: true }),
    ).not.toBeInTheDocument()
  })

  it("shows a refusal from the server", async () => {
    const { user, view } = await openDialog([ana])
    await user.click(screen.getByRole("button", { name: copy.confirm(1) }))

    fetcherData = {
      success: false,
      intent: "payment-offer-bulk",
      errors: [{ message: copy.errors.disabled }],
    }
    view.rerender(
      <BulkPaymentOffer rows={[ana]} disabledReason={null} onSent={vi.fn()} />,
    )

    expect(screen.getByText(copy.errors.disabled)).toBeInTheDocument()
  })
})
