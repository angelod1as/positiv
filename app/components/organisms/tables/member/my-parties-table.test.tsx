import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { AttendedEvent } from "~/business/application/attended-events"
import { renderWithRouter as render, screen } from "~/test/test-utils"
import { MyPartiesTable } from "./my-parties-table"

let captured: {
  columnDefs: ColDef<AttendedEvent>[]
  props: Record<string, unknown>
} = { columnDefs: [], props: {} }

vi.mock("~/components/organisms/tables/ag-grid/base/ag-data-table", () => ({
  AGDataTable: (props: {
    columnDefs: ColDef<AttendedEvent>[]
    data: AttendedEvent[]
  }) => {
    captured = { columnDefs: props.columnDefs, props }
    return <div data-testid="ag-data-table" />
  },
}))

const party = (overrides: Partial<AttendedEvent> = {}): AttendedEvent => ({
  eventId: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
  title: "Festa da Colheita",
  emoji: "🌾",
  startsAt: "2026-12-13T22:00:00.000Z",
  staff: false,
  survey: "none",
  ...overrides,
})

const renderCell = (header: string, data: AttendedEvent) => {
  const column = captured.columnDefs.find((c) => c.headerName === header)
  const Renderer = column?.cellRenderer as (
    params: ICellRendererParams<AttendedEvent>,
  ) => React.ReactNode
  return render(<>{Renderer({ data } as ICellRendererParams<AttendedEvent>)}</>)
}

describe("MyPartiesTable", () => {
  beforeEach(() => {
    captured = { columnDefs: [], props: {} }
  })

  it("hands the grid the parties in the order given, without the admin toolbar", () => {
    const parties = [party({ eventId: "b" }), party({ eventId: "a" })]
    render(<MyPartiesTable parties={parties} />)

    expect(captured.props.data).toEqual(parties)
    expect(captured.props.showToolbar).toBe(false)
    expect(captured.props.persistState).toBe(false)
    expect(captured.columnDefs.map((c) => c.headerName)).toEqual([
      "Festa",
      "Pesquisa",
    ])
  })

  it("shows the party with its emoji and date, untagged by default", () => {
    render(<MyPartiesTable parties={[party()]} />)
    renderCell("Festa", party())

    expect(screen.getByText("🌾 Festa da Colheita")).toBeInTheDocument()
    expect(screen.getByText("13 de dezembro de 2026")).toBeInTheDocument()
    expect(screen.queryByText("Staff")).toBeNull()
  })

  it("tags a party the person worked as staff", () => {
    render(<MyPartiesTable parties={[party()]} />)
    renderCell("Festa", party({ staff: true }))

    expect(screen.getByText("Staff")).toBeInTheDocument()
  })

  it("points to the open survey and to the answers once it was answered", () => {
    render(<MyPartiesTable parties={[party()]} />)
    renderCell("Pesquisa", party({ survey: "open" }))

    expect(
      screen.getByRole("link", { name: "Responder pesquisa" }),
    ).toHaveAttribute("href", "/pesquisa/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c")

    renderCell("Pesquisa", party({ survey: "answered" }))
    expect(
      screen.getByRole("link", { name: "Ver minhas respostas" }),
    ).toHaveAttribute(
      "href",
      "/pesquisa/3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c/respostas",
    )
  })

  it("leaves the survey cell empty when there is nothing to do", () => {
    render(<MyPartiesTable parties={[party()]} />)
    const { container } = renderCell("Pesquisa", party({ survey: "none" }))

    expect(container).toBeEmptyDOMElement()
  })
})
