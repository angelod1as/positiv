import userEvent from "@testing-library/user-event"
import type { ColDef, GridApi } from "ag-grid-community"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, render, screen, waitFor } from "~/test/test-utils"
import { BaseMultiSelectFilter } from "../filters/base-multi-select-filter"
import { AGDataTable } from "./ag-data-table"

// A real grid with the real multi-select filter: what an admin sees when they
// come back to a table, through the browser's back button or a link.

type Row = { id: string; name: string; status: string }

const rows: Row[] = [
  { id: "1", name: "Ana", status: "a" },
  { id: "2", name: "Bia", status: "b" },
  { id: "3", name: "Caio", status: "b" },
]

const columnDefs: ColDef<Row>[] = [
  { field: "name" },
  {
    field: "status",
    filter: BaseMultiSelectFilter,
    filterParams: {
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      field: "status",
    },
  },
]

const LAYOUT_KEY = "ag-grid-state-filters-test"
const filtersKey = (key: string) => `ag-grid-filters-${key}`
const readJson = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null")

function renderTable(props: { filterStorageKey?: string } = {}) {
  let api: GridApi<Row> | undefined
  const utils = render(
    <AGDataTable
      id="filters-test"
      data={rows}
      columnDefs={columnDefs}
      getRowId={(params) => params.data.id}
      showSearch
      searchAriaLabel="Buscar"
      persistState
      stateVersion={1}
      showToolbar
      onGridReady={(event) => {
        api = event.api
      }}
      {...props}
    />,
  )
  const grid = async () => {
    await waitFor(() => expect(api).toBeDefined())
    return api as GridApi<Row>
  }
  return { ...utils, grid }
}

const displayedCount = async (grid: GridApi<Row>, expected: number) =>
  waitFor(() => expect(grid.getDisplayedRowCount()).toBe(expected))

// A restored filter can apply and then fall off as the filter re-renders, so
// the count that matters is the one left once the grid has settled.
const settledCount = async (grid: GridApi<Row>, expected: number) => {
  await act(() => new Promise((resolve) => setTimeout(resolve, 600)))
  expect(grid.getDisplayedRowCount()).toBe(expected)
}

describe("AGDataTable filters when coming back to the table", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    localStorage.clear()
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
  })

  it("applies a filter restored from the saved table state", async () => {
    localStorage.setItem(
      LAYOUT_KEY,
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        gridState: { filter: { filterModel: { status: ["a"] } } },
      }),
    )

    const { grid } = renderTable()

    await settledCount(await grid(), 1)
  })

  it("applies the filters saved under its filter key", async () => {
    localStorage.setItem(
      filtersKey("event-a"),
      JSON.stringify({ filterModel: { status: ["a"] }, search: "" }),
    )

    const { grid } = renderTable({ filterStorageKey: "event-a" })

    await settledCount(await grid(), 1)
    // Restoring the layout first must not wipe the filters saved for the key.
    expect(readJson(filtersKey("event-a")).filterModel).toEqual({
      status: ["a"],
    })
  })

  it("does not carry one key's filters to another", async () => {
    localStorage.setItem(
      filtersKey("event-a"),
      JSON.stringify({ filterModel: { status: ["a"] }, search: "Ana" }),
    )

    const { grid } = renderTable({ filterStorageKey: "event-b" })

    await settledCount(await grid(), 3)
    expect(screen.getByRole("textbox", { name: "Buscar" })).toHaveValue("")
  })

  it("ignores the filter in the shared layout state when it has a filter key", async () => {
    localStorage.setItem(
      LAYOUT_KEY,
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        gridState: { filter: { filterModel: { status: ["a"] } } },
      }),
    )

    const { grid } = renderTable({ filterStorageKey: "event-b" })

    await settledCount(await grid(), 3)
  })

  it("restores the search text saved under its filter key", async () => {
    localStorage.setItem(
      filtersKey("event-a"),
      JSON.stringify({ filterModel: null, search: "Bia" }),
    )

    const { grid } = renderTable({ filterStorageKey: "event-a" })

    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Buscar" })).toHaveValue(
        "Bia",
      ),
    )
    await displayedCount(await grid(), 1)
  })

  it("saves filter and search changes under its filter key, not in the layout", async () => {
    const user = userEvent.setup()
    const { grid } = renderTable({ filterStorageKey: "event-a" })
    const api = await grid()

    act(() => api.setFilterModel({ status: ["b"] }))
    await user.type(screen.getByRole("textbox", { name: "Buscar" }), "Caio")

    await waitFor(() =>
      expect(readJson(filtersKey("event-a"))).toEqual({
        filterModel: { status: ["b"] },
        search: "Caio",
      }),
    )
    await waitFor(() => expect(localStorage.getItem(LAYOUT_KEY)).not.toBeNull())
    expect(
      readJson(LAYOUT_KEY).gridState.filter,
    ).toBeUndefined()
  })

  it("clears the saved filters and search with the clear filters button", async () => {
    const user = userEvent.setup()
    localStorage.setItem(
      filtersKey("event-a"),
      JSON.stringify({ filterModel: { status: ["a"] }, search: "Ana" }),
    )
    const { grid } = renderTable({ filterStorageKey: "event-a" })
    const api = await grid()
    await displayedCount(api, 1)

    await user.click(screen.getByRole("button", { name: /limpar filtros/i }))

    await displayedCount(api, 3)
    // Nothing left to remember: the key goes rather than linger empty.
    expect(localStorage.getItem(filtersKey("event-a"))).toBeNull()
  })

  it("marks the clear filters button while a filter or search is on", async () => {
    const user = userEvent.setup()
    const { grid } = renderTable({ filterStorageKey: "event-a" })
    const api = await grid()
    const clear = () => screen.getByRole("button", { name: /limpar filtros/i })

    expect(clear()).toHaveAttribute("data-active", "false")

    act(() => api.setFilterModel({ status: ["a"] }))
    await waitFor(() => expect(clear()).toHaveAttribute("data-active", "true"))

    act(() => api.setFilterModel(null))
    await waitFor(() => expect(clear()).toHaveAttribute("data-active", "false"))

    await user.type(screen.getByRole("textbox", { name: "Buscar" }), "Ana")
    await waitFor(() => expect(clear()).toHaveAttribute("data-active", "true"))
  })
})
