import { describe, expect, it, vi } from "vitest"
import { assertGeneralNoteKept } from "./general-note-rule.server"

const executorWith = (row: unknown) => {
  const executeTakeFirst = vi.fn().mockResolvedValue(row)
  const forUpdate = vi.fn().mockReturnValue({ executeTakeFirst })
  const where = vi.fn().mockReturnValue({ forUpdate })
  const select = vi.fn().mockReturnValue({ where })
  const selectFrom = vi.fn().mockReturnValue({ select })
  return { selectFrom } as unknown as Parameters<
    typeof assertGeneralNoteKept
  >[0]
}

const ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f"
const MESSAGE = /nota geral/i

describe("assertGeneralNoteKept", () => {
  it("refuses a status that needs a note when the profile has none", async () => {
    const executor = executorWith({ approved_to_attend: "pending", general_notes: null })
    await expect(
      assertGeneralNoteKept(executor, ID, { approved_to_attend: "rejected" }),
    ).rejects.toThrow(MESSAGE)
  })

  it("accepts it when the same change brings the note", async () => {
    const executor = executorWith({ approved_to_attend: "pending", general_notes: null })
    await expect(
      assertGeneralNoteKept(executor, ID, {
        approved_to_attend: "approved_with_reservations",
        general_notes: "Motivo",
      }),
    ).resolves.toBeUndefined()
  })

  it("accepts it when the profile already has a note", async () => {
    const executor = executorWith({ approved_to_attend: "pending", general_notes: "Antiga" })
    await expect(
      assertGeneralNoteKept(executor, ID, { approved_to_attend: "rejected" }),
    ).resolves.toBeUndefined()
  })

  it("refuses emptying the note of someone rejected", async () => {
    const executor = executorWith({ approved_to_attend: "rejected", general_notes: "Motivo" })
    await expect(
      assertGeneralNoteKept(executor, ID, { general_notes: "  " }),
    ).rejects.toThrow(MESSAGE)
  })

  it("lets the note be emptied when the status does not need one", async () => {
    const executor = executorWith({ approved_to_attend: "approved", general_notes: "Motivo" })
    await expect(
      assertGeneralNoteKept(executor, ID, { general_notes: "" }),
    ).resolves.toBeUndefined()
  })

  it("leaves an already evaluated profile alone when the change is about something else", async () => {
    const executor = executorWith({ approved_to_attend: "rejected", general_notes: null })
    await expect(assertGeneralNoteKept(executor, ID, {})).resolves.toBeUndefined()
  })

  it("keeps other statuses optional", async () => {
    const executor = executorWith({ approved_to_attend: "pending", general_notes: null })
    await expect(
      assertGeneralNoteKept(executor, ID, { approved_to_attend: "approved" }),
    ).resolves.toBeUndefined()
  })
})
