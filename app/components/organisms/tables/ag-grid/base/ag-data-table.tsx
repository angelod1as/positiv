import { AG_GRID_LOCALE_BR } from "@ag-grid-community/locale"
import {
  CellStyleModule,
  CheckboxEditorModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  CustomFilterModule,
  EventApiModule,
  ExternalFilterModule,
  GridStateModule,
  LargeTextEditorModule,
  LocaleModule,
  PaginationModule,
  PinnedRowModule,
  QuickFilterModule,
  RenderApiModule,
  RowApiModule,
  RowSelectionModule,
  RowStyleModule,
  SelectEditorModule,
  TextEditorModule,
  TooltipModule,
  ValidationModule,
  ModuleRegistry,
  themeQuartz,
  type CellClassParams,
  type CellValueChangedEvent,
  type FilterChangedEvent,
  type GridApi,
  type GridReadyEvent,
  type ITooltipParams,
  type SelectionChangedEvent,
  type StateUpdatedEvent,
} from "ag-grid-community"
import { AgGridReact } from "ag-grid-react"
import { Search } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Input } from "~/components/ui/input"
import { adminTablesCopy } from "~/copy/admin/tables"
import { escapeHtml } from "~/lib/helpers/escape-html"
import { cn } from "~/lib/utils"
import { AGDataTableToolbar } from "./ag-data-table-toolbar"
import { readStoredFilters, writeStoredFilters } from "./filter-storage"
import { SaveStatusIndicator, type SaveStatus } from "./save-status-indicator"
import type { AGDataTableProps } from "./types"
import { useAutoSave } from "./use-auto-save"
import { useGridState } from "./use-grid-state"

let modulesRegistered = false

// A grid feature not covered here fails at runtime: register its module and
// exercise it in ag-data-table.modules.test.tsx.
function ensureModulesRegistered() {
  if (!modulesRegistered) {
    ModuleRegistry.registerModules([
      CellStyleModule,
      CheckboxEditorModule,
      ClientSideRowModelModule,
      ColumnApiModule,
      ColumnAutoSizeModule,
      CustomFilterModule,
      EventApiModule,
      ExternalFilterModule,
      GridStateModule,
      LargeTextEditorModule,
      LocaleModule,
      PaginationModule,
      PinnedRowModule,
      QuickFilterModule,
      RenderApiModule,
      RowApiModule,
      RowSelectionModule,
      RowStyleModule,
      SelectEditorModule,
      TextEditorModule,
      TooltipModule,
      ...(import.meta.env.DEV ? [ValidationModule] : []),
    ])
    modulesRegistered = true
  }
}

const DEFAULT_EMPTY_MESSAGE = adminTablesCopy.base.emptyMessage

const gridTheme = themeQuartz.withParams({
  rowBorder: true,
  columnBorder: true,
  headerRowBorder: true,
  headerColumnBorder: true,
  spacing: 7,
})

export function AGDataTable<TData>({
  id,
  data,
  columnDefs,
  context,
  getRowId,
  loading,
  emptyMessage,
  pagination = false,
  paginationPageSize = 25,
  paginationPageSizeSelector,
  paginationAutoPageSize,
  rowSelection,
  onRowSelectionChange,
  quickFilterText,
  showSearch = false,
  searchPlaceholder = adminTablesCopy.base.searchPlaceholder,
  searchAriaLabel = adminTablesCopy.base.searchAriaLabel,
  searchAction,
  onSave,
  autoSaveOptions,
  fetcher,
  onCellValueChanged,
  onGridReady,
  onStateUpdated,
  onRowClicked,
  className,
  height,
  persistState = true,
  stateVersion = 1,
  filterStorageKey,
  suppressColumnVirtualisation = false,
  showToolbar = true,
  onClearFilters,
  headerContent,
  isExternalFilterPresent,
  doesExternalFilterPass,
  pinnedBottomRowData,
  pinnedTopRowData,
  rowHeight,
  autoSizeColumns = true,
}: AGDataTableProps<TData>) {
  ensureModulesRegistered()

  const [gridApi, setGridApi] = useState<GridApi | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [internalSearchText, setInternalSearchText] = useState(
    quickFilterText ?? "",
  )

  const effectiveQuickFilterText = showSearch
    ? internalSearchText
    : quickFilterText

  const { restoreState, saveState, clearState, hasSavedState } = useGridState(
    id,
    {
      version: stateVersion,
      omitFilter: filterStorageKey !== undefined,
    },
  )

  const [columnFiltersActive, setColumnFiltersActive] = useState(false)
  const filtersActive = columnFiltersActive || internalSearchText !== ""

  const changeSearchText = useCallback(
    (text: string) => {
      setInternalSearchText(text)
      if (filterStorageKey) {
        writeStoredFilters(filterStorageKey, { search: text })
      }
    },
    [filterStorageKey],
  )

  const {
    handleCellValueChanged: autoSaveHandler,
    hasPendingSave,
    isSaving,
  } = useAutoSave({
    onSave,
    debounceMs: autoSaveOptions?.debounceMs,
    errorMessage: autoSaveOptions?.errorMessage,
  })

  // Derive save status from fetcher state and local state
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle")
  const saveStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (saveStatusTimerRef.current) {
      clearTimeout(saveStatusTimerRef.current)
      saveStatusTimerRef.current = null
    }

    if (hasPendingSave || isSaving) {
      setSaveStatus("saving")
      return
    }

    if (fetcher?.state === "submitting" || fetcher?.state === "loading") {
      setSaveStatus("saving")
      return
    }

    if (fetcher?.data?.success === false) {
      setSaveStatus("error")
      saveStatusTimerRef.current = setTimeout(() => {
        setSaveStatus("idle")
        saveStatusTimerRef.current = null
      }, 3000)
      return
    }

    if (fetcher?.data?.success === true) {
      setSaveStatus("success")
      saveStatusTimerRef.current = setTimeout(() => {
        setSaveStatus("idle")
        saveStatusTimerRef.current = null
      }, 5000)
      return
    }

    setSaveStatus("idle")
  }, [hasPendingSave, isSaving, fetcher?.state, fetcher?.data])

  useEffect(() => {
    return () => {
      if (saveStatusTimerRef.current) {
        clearTimeout(saveStatusTimerRef.current)
        saveStatusTimerRef.current = null
      }
    }
  }, [])

  const safeMessage = escapeHtml(emptyMessage || DEFAULT_EMPTY_MESSAGE)
  const noRowsTemplate = `<span>${safeMessage}</span>`

  const rowSelectionConfig = rowSelection
    ? {
        mode:
          rowSelection === "multiple"
            ? ("multiRow" as const)
            : ("singleRow" as const),
        checkboxes: rowSelection === "multiple",
      }
    : undefined

  const handleSelectionChanged = useCallback(
    (event: SelectionChangedEvent<TData>) => {
      if (onRowSelectionChange) {
        const selectedRows = event.api.getSelectedRows()
        onRowSelectionChange(selectedRows)
      }
    },
    [onRowSelectionChange],
  )

  const handleCellValueChanged = useCallback(
    (event: CellValueChangedEvent<TData>) => {
      if (onSave && event.oldValue !== event.newValue) {
        autoSaveHandler(event)
      }
      onCellValueChanged?.(event)
    },
    [onSave, autoSaveHandler, onCellValueChanged],
  )

  const handleGridReady = useCallback(
    (event: GridReadyEvent<TData>) => {
      setGridApi(event.api)
      if (persistState) {
        restoreState(event.api)
      }
      // After the layout, which would otherwise put its own filters back.
      if (filterStorageKey) {
        const stored = readStoredFilters(filterStorageKey)
        if (stored.filterModel) event.api.setFilterModel(stored.filterModel)
        if (stored.search) setInternalSearchText(stored.search)
      }
      onGridReady?.(event)
    },
    [persistState, restoreState, filterStorageKey, onGridReady],
  )

  const handleFilterChanged = useCallback(
    (event: FilterChangedEvent<TData>) => {
      const filterModel = event.api.getFilterModel()
      const hasColumnFilters = Object.keys(filterModel).length > 0
      setColumnFiltersActive(hasColumnFilters)
      if (filterStorageKey) {
        writeStoredFilters(filterStorageKey, {
          filterModel: hasColumnFilters ? filterModel : null,
        })
      }
    },
    [filterStorageKey],
  )

  const handleToggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev)
  }, [])

  const handleClearFilters = useCallback(() => {
    changeSearchText("")
    onClearFilters?.()
  }, [changeSearchText, onClearFilters])

  const handleStateUpdated = useCallback(
    (event: StateUpdatedEvent<TData>) => {
      if (persistState) {
        saveState(event.state)
      }
      onStateUpdated?.(event)
    },
    [persistState, saveState, onStateUpdated],
  )

  const defaultColDef = useMemo(
    () => ({
      minWidth: 30,
      tooltipValueGetter: (params: ITooltipParams) => {
        return params.valueFormatted ?? params.value
      },
      cellStyle: (params: CellClassParams) => {
        if (params.colDef?.editable === true) {
          return { backgroundColor: "rgba(148, 163, 184, 0.15)" }
        }
        return undefined
      },
    }),
    [],
  )

  // Height offset for: header content (~50px) + pagination panel (~40px) + margins/padding (~25px)
  const GRID_WRAPPER_OFFSET = 115
  const DEFAULT_CONTAINER_HEIGHT = 515

  const parsedHeight = height ? parseInt(height, 10) : DEFAULT_CONTAINER_HEIGHT
  const gridHeight = parsedHeight - GRID_WRAPPER_OFFSET

  const containerClasses = cn(
    isFullscreen && "fixed inset-0 z-50 bg-background flex flex-col",
    !isFullscreen && "relative",
    isFullscreen && "h-full",
    className,
  )

  return (
    <div
      data-testid={`ag-data-table-${id}`}
      className={containerClasses}
      style={!isFullscreen ? { height: `${parsedHeight}px` } : undefined}
    >
      {showSearch && (
        <div
          className={cn("flex items-center gap-2 mb-2", isFullscreen && "px-4")}
        >
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder={searchPlaceholder}
              value={internalSearchText}
              onChange={(e) => changeSearchText(e.target.value)}
              className="pl-9"
              aria-label={searchAriaLabel}
            />
          </div>
          {searchAction?.(internalSearchText)}
        </div>
      )}
      {headerContent && (
        <div className={cn("mb-2", isFullscreen && "px-4 pt-4")}>
          {headerContent}
        </div>
      )}
      <div
        className={cn(isFullscreen && "flex-1")}
        style={!isFullscreen ? { height: `${gridHeight}px` } : undefined}
      >
        <AgGridReact
          theme={gridTheme}
          localeText={AG_GRID_LOCALE_BR}
          defaultColDef={defaultColDef}
          rowData={data}
          columnDefs={columnDefs}
          context={context}
          getRowId={getRowId}
          loading={loading}
          rowStyle={onRowClicked ? { cursor: "pointer" } : undefined}
          overlayNoRowsTemplate={noRowsTemplate}
          pagination={pagination}
          paginationPageSize={paginationPageSize}
          paginationPageSizeSelector={paginationPageSizeSelector}
          paginationAutoPageSize={paginationAutoPageSize}
          rowSelection={rowSelectionConfig}
          // Ahead of any pinned column, so the tick sits before the name.
          selectionColumnDef={rowSelectionConfig ? { pinned: "left" } : undefined}
          onSelectionChanged={handleSelectionChanged}
          quickFilterText={effectiveQuickFilterText}
          onCellValueChanged={handleCellValueChanged}
          onGridReady={handleGridReady}
          onStateUpdated={handleStateUpdated}
          onFilterChanged={handleFilterChanged}
          onRowClicked={onRowClicked}
          maintainColumnOrder={persistState}
          enableCellTextSelection
          suppressColumnVirtualisation={suppressColumnVirtualisation}
          tooltipShowDelay={0}
          tooltipInteraction={true}
          pinnedBottomRowData={pinnedBottomRowData}
          pinnedTopRowData={pinnedTopRowData}
          rowHeight={rowHeight}
          autoSizeStrategy={
            hasSavedState || !autoSizeColumns
              ? undefined
              : {
                  type: "fitCellContents",
                  defaultMinWidth: 30,
                }
          }
          isExternalFilterPresent={isExternalFilterPresent}
          doesExternalFilterPass={doesExternalFilterPass}
        />
      </div>
      {(fetcher || showToolbar) && (
        <div className="flex flex-wrap justify-between items-center gap-2">
          {fetcher && <SaveStatusIndicator status={saveStatus} />}
          {showToolbar && (
            <div className="mt-2 flex justify-end">
              <AGDataTableToolbar
                gridApi={gridApi}
                clearState={clearState}
                onClearFilters={handleClearFilters}
                filtersActive={filtersActive}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
