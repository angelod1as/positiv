import userEvent from "@testing-library/user-event"
import type { FetcherWithComponents } from "react-router"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderWithRouter, screen, waitFor } from "~/test/test-utils"
import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import { downloadCSV } from "~/lib/helpers/download-csv"
import type {
  ComposableFetcherData,
  Event,
} from "~types/database/entities.types"
import { Buttons } from "./buttons"

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock("~/lib/helpers/download-csv", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/lib/helpers/download-csv")>()),
  downloadCSV: vi.fn(),
}))

function createMockFetcher(
  state: "idle" | "submitting" | "loading" = "idle",
  intent?: string,
) {
  const formData = intent ? new FormData() : undefined
  if (formData && intent) {
    formData.set("intent", intent)
  }
  return {
    Form: ({ children, ...props }: { children: React.ReactNode }) => (
      <form {...props}>{children}</form>
    ),
    state,
    data: undefined,
    formData,
    submit: vi.fn(),
    load: vi.fn(),
  } as unknown as FetcherWithComponents<ComposableFetcherData>
}

const event = {
  id: "event-1",
  event_status: "Registration Open",
  listmonk_list_id: null,
} as Event

const goingParticipant = {
  id: "1",
  full_name: "João Silva",
  social_name: "João",
  cpf: "52998224725",
  rg: "12345678",
  rg_issuer: "SSP",
  approved_to_attend: "approved",
  application_status: "finalised",
  attendance_status: "pending",
  spot_type: "regular",
} as ProfileWithExtraData

const withdrewParticipant = {
  ...goingParticipant,
  id: "2",
  full_name: "Maria Santos",
  social_name: "Maria",
  rg: "87654321",
  attendance_status: "withdrew",
} as ProfileWithExtraData

const rulesUrl =
  "https://positiv.test/dashboard/regras?festa=event-1&utm_source=whatsapp&utm_medium=grupo&utm_campaign=regras"

const renderButtons = (
  participants: ProfileWithExtraData[],
  {
    eventOverrides = {},
    isListStale = false,
    fetcher = createMockFetcher(),
  }: {
    eventOverrides?: Partial<Event>
    isListStale?: boolean
    fetcher?: FetcherWithComponents<ComposableFetcherData>
  } = {},
) =>
  renderWithRouter(
    <Buttons
      event={{ ...event, ...eventOverrides }}
      participants={participants}
      isListStale={isListStale}
      fetcher={fetcher}
      rulesUrl={rulesUrl}
    />,
  )

const openMoreActions = () =>
  userEvent.click(screen.getByRole("button", { name: /mais ações/i }))

describe("Buttons", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("should download the names and CPF sheet when clicking 'Baixar dados'", async () => {
    renderButtons([goingParticipant])

    await openMoreActions()
    await userEvent.click(screen.getByRole("menuitem", { name: /baixar dados/i }))

    await waitFor(() => expect(downloadCSV).toHaveBeenCalled())
    expect(downloadCSV).toHaveBeenCalledWith(
      "\uFEFFNome completo;Nome social ou apelido;CPF;Staff\r\n" +
        "João Silva;João;529.982.247-25;\r\n",
    )
  })

  it("should leave out participants who will not go to the event", async () => {
    renderButtons([goingParticipant, withdrewParticipant])

    await openMoreActions()
    await userEvent.click(screen.getByRole("menuitem", { name: /baixar dados/i }))

    await waitFor(() => expect(downloadCSV).toHaveBeenCalled())
    const [content] = vi.mocked(downloadCSV).mock.calls[0]
    expect(content).toContain("João Silva")
    expect(content).not.toContain("Maria Santos")
  })

  describe("the party's rules link (WEB-179)", () => {
    it("copies the party's rules link for its WhatsApp group", async () => {
      const user = userEvent.setup()
      const writeText = vi
        .spyOn(navigator.clipboard, "writeText")
        .mockResolvedValue(undefined)
      renderButtons([goingParticipant])

      await user.click(
        screen.getByRole("button", { name: "Copiar link de regras" }),
      )

      expect(writeText).toHaveBeenCalledWith(rulesUrl)
      expect(toast.success).toHaveBeenCalledWith("Link de regras copiado")
    })

    it("says so when the link cannot be copied", async () => {
      const user = userEvent.setup()
      vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
        new Error("denied"),
      )
      renderButtons([goingParticipant])

      await user.click(
        screen.getByRole("button", { name: "Copiar link de regras" }),
      )

      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível copiar o link de regras",
      )
    })
  })

  it("links to the edit page", () => {
    renderButtons([goingParticipant])

    expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute(
      "href",
      "/admin/eventos/novo/event-1",
    )
  })

  it("offers to create the newsletter list when the event has none", async () => {
    renderButtons([goingParticipant])

    await openMoreActions()

    expect(
      screen.getByRole("menuitem", { name: /criar lista da newsletter/i }),
    ).toBeInTheDocument()
  })

  it("offers to update the newsletter list when the event has one", async () => {
    renderButtons([goingParticipant], { eventOverrides: { listmonk_list_id: 123 } })

    await openMoreActions()

    expect(
      screen.getByRole("menuitem", { name: /atualizar lista da newsletter/i }),
    ).toBeInTheDocument()
  })

  it("leaves the newsletter list out of a draft", async () => {
    renderButtons([goingParticipant], { eventOverrides: { event_status: "Draft" } })

    await openMoreActions()

    expect(screen.getByRole("menuitem", { name: /baixar dados/i })).toBeInTheDocument()
    expect(
      screen.queryByRole("menuitem", { name: /lista da newsletter/i }),
    ).not.toBeInTheDocument()
  })

  it("opens the newsletter filters from the menu", async () => {
    renderButtons([goingParticipant])

    await openMoreActions()
    await userEvent.click(
      screen.getByRole("menuitem", { name: /criar lista da newsletter/i }),
    )

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("warns on the closed menu when the newsletter list is stale", () => {
    renderButtons([goingParticipant], {
      eventOverrides: { listmonk_list_id: 123 },
      isListStale: true,
    })

    expect(screen.getByTestId("stale-warning")).toBeInTheDocument()
  })

  it("shows no warning when the newsletter list is up to date", () => {
    renderButtons([goingParticipant], { eventOverrides: { listmonk_list_id: 123 } })

    expect(screen.queryByTestId("stale-warning")).not.toBeInTheDocument()
  })

  it("says the list is being updated while it syncs", async () => {
    renderButtons([goingParticipant], {
      eventOverrides: { listmonk_list_id: 123 },
      fetcher: createMockFetcher("submitting", "sync-listmonk-list"),
    })

    await openMoreActions()

    const item = screen.getByRole("menuitem", { name: /atualizando/i })
    expect(item).toHaveAttribute("aria-disabled", "true")
  })

  it("says the list is being created while it syncs", async () => {
    renderButtons([goingParticipant], {
      fetcher: createMockFetcher("submitting", "sync-listmonk-list"),
    })

    await openMoreActions()

    expect(screen.getByRole("menuitem", { name: /criando/i })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  it("shows on the closed menu that the newsletter list is syncing", () => {
    renderButtons([goingParticipant], {
      eventOverrides: { listmonk_list_id: 123 },
      fetcher: createMockFetcher("submitting", "sync-listmonk-list"),
    })

    expect(screen.getByTestId("listmonk-syncing")).toBeInTheDocument()
  })

  it("is not busy while the fetcher submits another intent", async () => {
    renderButtons([goingParticipant], {
      eventOverrides: { listmonk_list_id: 123 },
      fetcher: createMockFetcher("submitting", "update-event-participant"),
    })

    await openMoreActions()

    expect(
      screen.getByRole("menuitem", { name: /atualizar lista da newsletter/i }),
    ).not.toHaveAttribute("aria-disabled")
  })
})
