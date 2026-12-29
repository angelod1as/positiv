import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type {
  ProfileApprovedToAttendStatus,
  ProfileFlagStatus,
} from "~types/database/entities.types"
import { adminParticipantsCopy } from "~/copy/admin/participants"
import { AdminNotesBox } from "./admin-notes-box"

const notesCopy = adminParticipantsCopy.adminNotes

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}))

const createMockFetcher = (data?: { success: boolean; intent?: string; errors?: Record<string, string[]> }) => ({
  submit: vi.fn(),
  state: "idle" as const,
  formData: undefined,
  data,
  formAction: undefined,
  formMethod: undefined,
  formEncType: undefined,
  text: undefined,
  json: undefined,
  key: "",
  Form: () => null,
  load: vi.fn(),
})

let mockFetcher = createMockFetcher()

vi.mock("react-router", async (importOriginal) => {
  const original = await importOriginal<typeof import("react-router")>()
  return {
    ...original,
    useFetcher: () => mockFetcher,
  }
})

describe("AdminNotesBox", () => {
  const defaultProps: {
    profileId: string
    flag: ProfileFlagStatus
    flagNotes: string | null
    generalNotes: string | null
    isVeteran: boolean
    approvedToAttend: ProfileApprovedToAttendStatus | null
  } = {
    profileId: "test-profile-id",
    flag: "none",
    flagNotes: null,
    generalNotes: null,
    isVeteran: false,
    approvedToAttend: null,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockFetcher = createMockFetcher()
  })

  const createTestRouter = (props: typeof defaultProps) => {
    return createMemoryRouter([
      {
        path: "/",
        element: <AdminNotesBox {...props} />,
      },
    ])
  }

  it("should render the component with title", () => {
    const router = createTestRouter(defaultProps)
    render(<RouterProvider router={router} />)

    expect(screen.getByText(notesCopy.title)).toBeInTheDocument()
  })

  it("should render flag select with correct value", () => {
    const router = createTestRouter({ ...defaultProps, flag: "yellow" })
    render(<RouterProvider router={router} />)

    const flagSelect = screen.getByLabelText(notesCopy.flag)
    expect(flagSelect).toBeInTheDocument()
  })

  it("should render flag notes textarea", () => {
    const router = createTestRouter({
      ...defaultProps,
      flagNotes: "Some warning",
    })
    render(<RouterProvider router={router} />)

    const textarea = screen.getByLabelText(notesCopy.flagNotes)
    expect(textarea).toHaveValue("Some warning")
  })

  it("should render general notes textarea", () => {
    const router = createTestRouter({
      ...defaultProps,
      generalNotes: "General admin notes",
    })
    render(<RouterProvider router={router} />)

    const textarea = screen.getByLabelText(notesCopy.generalNotes)
    expect(textarea).toHaveValue("General admin notes")
  })

  it("should render veteran checkbox with correct checked state", () => {
    const router = createTestRouter({ ...defaultProps, isVeteran: true })
    render(<RouterProvider router={router} />)

    const checkbox = screen.getByRole("checkbox", { name: /veterano/i })
    expect(checkbox).toBeChecked()
  })

  it("should submit form when flag changes to none", async () => {
    const user = userEvent.setup()

    // Start with a non-none flag so we can change to none
    const router = createTestRouter({
      ...defaultProps,
      flag: "yellow",
      flagNotes: "Some notes",
    })
    render(<RouterProvider router={router} />)

    // Click the trigger to open the dropdown
    const flagSelect = screen.getByLabelText(notesCopy.flag)
    await user.click(flagSelect)

    // Click the "Sem flag" option (none flag)
    const noneOption = await screen.findByRole("option", { name: /sem flag/i })
    await user.click(noneOption)

    await waitFor(() => {
      expect(mockFetcher.submit).toHaveBeenCalled()
    })

    const submitCall = mockFetcher.submit.mock.calls[0]
    expect(submitCall[0]).toBeInstanceOf(FormData)
    expect(submitCall[1]).toMatchObject({ method: "POST" })
  })

  it("should submit form when veteran checkbox changes", async () => {
    const user = userEvent.setup()

    const router = createTestRouter(defaultProps)
    render(<RouterProvider router={router} />)

    const checkbox = screen.getByRole("checkbox", { name: /veterano/i })
    await user.click(checkbox)

    await waitFor(() => {
      expect(mockFetcher.submit).toHaveBeenCalled()
    })

    const submitCall = mockFetcher.submit.mock.calls[0]
    expect(submitCall[0]).toBeInstanceOf(FormData)
  })

  it("should include profile_id and intent in submitted form data", async () => {
    const user = userEvent.setup()

    const router = createTestRouter(defaultProps)
    render(<RouterProvider router={router} />)

    const checkbox = screen.getByRole("checkbox", { name: /veterano/i })
    await user.click(checkbox)

    await waitFor(() => {
      expect(mockFetcher.submit).toHaveBeenCalled()
    })

    const formData = mockFetcher.submit.mock.calls[0][0] as FormData
    expect(formData.get("profile_id")).toBe("test-profile-id")
    expect(formData.get("intent")).toBe("update-profile-admin-notes")
  })

  describe("textarea submission behavior", () => {
    it("should NOT submit while typing in flag_notes textarea", async () => {
      const user = userEvent.setup()

      const router = createTestRouter(defaultProps)
      render(<RouterProvider router={router} />)

      const textarea = screen.getByLabelText(notesCopy.flagNotes)
      await user.type(textarea, "typing some notes")

      // Should NOT have submitted while typing
      expect(mockFetcher.submit).not.toHaveBeenCalled()
    })

    it("should submit flag_notes on blur when value changed", async () => {
      const user = userEvent.setup()

      const router = createTestRouter(defaultProps)
      render(<RouterProvider router={router} />)

      const textarea = screen.getByLabelText(notesCopy.flagNotes)
      await user.type(textarea, "new notes")
      await user.tab() // Move focus away (blur)

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalledTimes(1)
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("flag_notes")).toBe("new notes")
    })

    it("should NOT submit flag_notes on blur when value unchanged", async () => {
      const user = userEvent.setup()

      const router = createTestRouter({
        ...defaultProps,
        flagNotes: "existing notes",
      })
      render(<RouterProvider router={router} />)

      const textarea = screen.getByLabelText(notesCopy.flagNotes)
      // Just focus and blur without changing
      await user.click(textarea)
      await user.tab()

      expect(mockFetcher.submit).not.toHaveBeenCalled()
    })

    it("should prevent clearing flag_notes when a flag is set", async () => {
      const user = userEvent.setup()

      const router = createTestRouter({
        ...defaultProps,
        flag: "yellow",
        flagNotes: "existing notes",
      })
      render(<RouterProvider router={router} />)

      const textarea = screen.getByLabelText(notesCopy.flagNotes)
      await user.clear(textarea)
      await user.tab()

      // Should show warning toast
      expect(toast.warning).toHaveBeenCalledWith(
        notesCopy.flagNotesEmpty,
      )
      // Should NOT submit
      expect(mockFetcher.submit).not.toHaveBeenCalled()
    })

    it("should NOT submit general_notes while typing", async () => {
      const user = userEvent.setup()

      const router = createTestRouter(defaultProps)
      render(<RouterProvider router={router} />)

      const textarea = screen.getByLabelText(notesCopy.generalNotes)
      await user.type(textarea, "typing general notes")

      expect(mockFetcher.submit).not.toHaveBeenCalled()
    })

    it("should submit general_notes on blur when value changed", async () => {
      const user = userEvent.setup()

      const router = createTestRouter(defaultProps)
      render(<RouterProvider router={router} />)

      const textarea = screen.getByLabelText(notesCopy.generalNotes)
      await user.type(textarea, "new general notes")
      await user.tab()

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalledTimes(1)
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("general_notes")).toBe("new general notes")
    })
  })

  describe("general note required by the evaluation", () => {
    it.each(["rejected", "approved_with_reservations"] as const)(
      "does not let the note be emptied for someone %s",
      async (approvedToAttend) => {
        const user = userEvent.setup()
        const router = createTestRouter({
          ...defaultProps,
          generalNotes: "Motivo",
          approvedToAttend,
        })
        render(<RouterProvider router={router} />)

        const textarea = screen.getByLabelText(notesCopy.generalNotes)
        await user.clear(textarea)
        await user.tab()

        expect(toast.warning).toHaveBeenCalledWith(notesCopy.generalNoteRequired)
        expect(mockFetcher.submit).not.toHaveBeenCalled()
        expect(textarea).toHaveValue("Motivo")
      },
    )

    it("lets the note be emptied when the evaluation does not need one", async () => {
      const user = userEvent.setup()
      const router = createTestRouter({
        ...defaultProps,
        generalNotes: "Motivo",
        approvedToAttend: "approved",
      })
      render(<RouterProvider router={router} />)

      await user.clear(screen.getByLabelText(notesCopy.generalNotes))
      await user.tab()

      await waitFor(() => expect(mockFetcher.submit).toHaveBeenCalledTimes(1))
    })

    it("shows the reason the server gave when it refuses a save", async () => {
      mockFetcher = createMockFetcher({
        success: false,
        intent: "update-profile-admin-notes",
        errors: { _global: [notesCopy.generalNoteRequired] },
      })
      const router = createTestRouter(defaultProps)
      render(<RouterProvider router={router} />)

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(notesCopy.generalNoteRequired),
      )
    })
  })

  describe("flag validation and toast feedback", () => {
    it("should show error toast when changing flag to non-none with empty flag_notes", async () => {
      const user = userEvent.setup()

      const router = createTestRouter(defaultProps)
      render(<RouterProvider router={router} />)

      // Click the trigger to open the dropdown
      const flagSelect = screen.getByLabelText(notesCopy.flag)
      await user.click(flagSelect)

      // Click the "Amarela" option (yellow flag)
      const yellowOption = await screen.findByRole("option", { name: /amarela/i })
      await user.click(yellowOption)

      await waitFor(() => {
        expect(toast.warning).toHaveBeenCalledWith(
          notesCopy.flagNotesRequired
        )
      })

      // Should NOT have called submit
      expect(mockFetcher.submit).not.toHaveBeenCalled()
    })

    it("should submit both flag and flag_notes when changing flag to non-none with existing flag_notes", async () => {
      const user = userEvent.setup()

      const router = createTestRouter({
        ...defaultProps,
        flagNotes: "Existing warning notes",
      })
      render(<RouterProvider router={router} />)

      // Click the trigger to open the dropdown
      const flagSelect = screen.getByLabelText(notesCopy.flag)
      await user.click(flagSelect)

      // Click the "Amarela" option (yellow flag)
      const yellowOption = await screen.findByRole("option", { name: /amarela/i })
      await user.click(yellowOption)

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalled()
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("flag")).toBe("yellow")
      expect(formData.get("flag_notes")).toBe("Existing warning notes")
    })

    it("should show success toast when fetcher returns success", async () => {
      // Create fetcher with success response - toast should show on mount
      mockFetcher = createMockFetcher({ success: true, intent: "update-profile-admin-notes" })

      const router = createTestRouter({
        ...defaultProps,
        flagNotes: "Existing notes",
      })
      render(<RouterProvider router={router} />)

      // Toast should be shown immediately when fetcher.data has success
      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith(notesCopy.saved)
      })
    })

    it("should show error toast when fetcher returns failure", async () => {
      // Create fetcher with error response - toast should show on mount
      mockFetcher = createMockFetcher({
        success: false,
        intent: "update-profile-admin-notes",
        errors: { _global: ["Erro ao salvar"] }
      })

      const router = createTestRouter({
        ...defaultProps,
        flagNotes: "Existing notes",
      })
      render(<RouterProvider router={router} />)

      // Toast should be shown immediately when fetcher.data has error
      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Erro ao salvar")
      })
    })

    it("should allow changing flag to none without flag_notes", async () => {
      const user = userEvent.setup()

      const router = createTestRouter({
        ...defaultProps,
        flag: "yellow",
        flagNotes: "Some notes",
      })
      render(<RouterProvider router={router} />)

      // Click the trigger to open the dropdown
      const flagSelect = screen.getByLabelText(notesCopy.flag)
      await user.click(flagSelect)

      // Click the "Sem flag" option (none flag)
      const noneOption = await screen.findByRole("option", { name: /sem flag/i })
      await user.click(noneOption)

      await waitFor(() => {
        expect(mockFetcher.submit).toHaveBeenCalled()
      })

      const formData = mockFetcher.submit.mock.calls[0][0] as FormData
      expect(formData.get("flag")).toBe("none")
      // Should NOT include flag_notes when setting to none
      expect(formData.has("flag_notes")).toBe(false)
    })
  })
})
