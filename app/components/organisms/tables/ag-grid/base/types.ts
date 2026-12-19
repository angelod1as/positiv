import type {
  CellValueChangedEvent,
  ColDef,
  GetRowIdParams,
  GridApi,
  GridReadyEvent,
  GridState,
  IFilterParams,
  IRowNode,
  RowClickedEvent,
  StateUpdatedEvent,
} from "ag-grid-community"
import type { FetcherWithComponents } from "react-router"

export interface AutoSaveParams {
  field: string
  oldValue: unknown
  newValue: unknown
  rowData: unknown
  rowId: string | undefined
}

export interface AutoSaveOptions {
  debounceMs?: number
  errorMessage?: string
}

export interface AGDataTableProps<TData> {
  id: string
  data: TData[]
  columnDefs: ColDef<TData>[]
  context?: Record<string, unknown>
  getRowId?: (params: GetRowIdParams<TData>) => string

  loading?: boolean
  emptyMessage?: string

  pagination?: boolean
  paginationPageSize?: number
  paginationPageSizeSelector?: number[] | boolean
  paginationAutoPageSize?: boolean

  rowSelection?: "single" | "multiple"
  onRowSelectionChange?: (selectedRows: TData[]) => void

  quickFilterText?: string

  showSearch?: boolean
  searchPlaceholder?: string
  searchAriaLabel?: string
  /** Rendered beside the search input, given what was typed there */
  searchAction?: (searchText: string) => React.ReactNode

  onSave?: (params: AutoSaveParams) => Promise<void>
  autoSaveOptions?: AutoSaveOptions
  // Only what the toolbar's save indicator reads, so a table that writes
  // through fetch rather than a fetcher can still say how the save went.
  fetcher?: Pick<
    FetcherWithComponents<{ success?: boolean; error?: string }>,
    "state" | "data"
  >

  onCellValueChanged?: (params: CellValueChangedEvent<TData>) => void
  onGridReady?: (params: GridReadyEvent<TData>) => void
  onStateUpdated?: (params: StateUpdatedEvent<TData>) => void
  onRowClicked?: (params: RowClickedEvent<TData>) => void

  className?: string
  height?: string

  persistState?: boolean
  stateVersion?: number
  /**
   * Remembers the filters and the search under this key rather than with the
   * column layout, so each key, such as one event, keeps its own.
   */
  filterStorageKey?: string
  suppressColumnVirtualisation?: boolean

  showToolbar?: boolean
  onClearFilters?: () => void
  headerContent?: React.ReactNode

  /** External filter: returns true if external filter is active */
  isExternalFilterPresent?: () => boolean
  /** External filter: returns true if row passes the filter */
  doesExternalFilterPass?: (node: IRowNode<TData>) => boolean

  /** Rows kept under the others, such as a line of totals */
  pinnedBottomRowData?: TData[]
  /** Rows kept above the others, such as a line of averages */
  pinnedTopRowData?: TData[]
  rowHeight?: number
  /** Off when the columns set their own widths */
  autoSizeColumns?: boolean
}

export interface UseGridStateOptions {
  version: number
  debounceMs?: number
  /** Leaves the filters out of what is saved and restored */
  omitFilter?: boolean
}

export interface StoredGridState {
  version: number
  savedAt: number
  gridState: GridState
}

export interface UseGridStateReturn {
  restoreState: (api: GridApi) => void
  saveState: (state: GridState) => void
  clearState: () => void
  isRestored: boolean
  hasSavedState: boolean
}

export interface CustomFilterParams extends IFilterParams {
  options: Array<{ value: string; label: string }>
  placeholder?: string
  selectAllLabel?: string
  clearLabel?: string
  noResultsLabel?: string
}
