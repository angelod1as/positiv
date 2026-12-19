import { useState, useCallback, useMemo, useEffect, useRef } from "react"
import { useGridFilter } from "ag-grid-react"
import type { GridApi, IRowNode } from "ag-grid-community"
import { Checkbox } from "~/components/ui/checkbox"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { adminTablesCopy } from "~/copy/admin/tables"
import { cn } from "~/lib/utils"

interface BaseMultiSelectFilterProps {
  /** Filter options to display */
  options: Array<{ value: string; label: string }>
  /** Field name to extract value from row data (alternative to getValue) */
  field?: string
  /** Custom function to extract value from row (alternative to field) */
  getValue?: (node: IRowNode) => unknown
  /** Controlled model state (optional - uses internal state if not provided) */
  model?: string[] | null
  /** Callback when model changes (optional - uses internal state if not provided) */
  onModelChange?: (model: string[] | null) => void
  /** How to match values: 'exact' for single values, 'array' for array fields (gender/orientation) */
  matchMode?: "exact" | "array"
  /** Only show options that exist in the data (default: true) */
  filterToExistingValues?: boolean
  /** Grid API - passed automatically by AG Grid */
  api?: GridApi
  placeholder?: string
  selectAllLabel?: string
  clearLabel?: string
  noResultsLabel?: string
}

export function BaseMultiSelectFilter({
  options,
  field,
  getValue: getValueProp,
  model: controlledModel,
  onModelChange: controlledOnModelChange,
  matchMode = "exact",
  filterToExistingValues = true,
  api,
  placeholder = adminTablesCopy.filter.searchPlaceholder,
  selectAllLabel = adminTablesCopy.filter.selectAll,
  clearLabel = adminTablesCopy.filter.clear,
  noResultsLabel = adminTablesCopy.filter.noResults,
}: BaseMultiSelectFilterProps) {
  // Internal state for uncontrolled mode (when used directly via filterParams)
  const [internalModel, setInternalModel] = useState<string[] | null>(null)
  const [dataVersion, setDataVersion] = useState(0)

  // Listen for data changes to refresh filter options
  useEffect(() => {
    if (!api || !filterToExistingValues) return

    const onRowDataUpdated = () => {
      setDataVersion((prev) => prev + 1)
    }

    api.addEventListener("rowDataUpdated", onRowDataUpdated)
    return () => {
      if (api.isDestroyed()) return
      api.removeEventListener("rowDataUpdated", onRowDataUpdated)
    }
  }, [api, filterToExistingValues])

  // Use controlled or internal state
  const model = controlledModel !== undefined ? controlledModel : internalModel
  const onModelChange = controlledOnModelChange ?? setInternalModel

  // Create getValue from field prop if getValue not provided
  const getValue = useCallback(
    (node: IRowNode) => {
      if (getValueProp) return getValueProp(node)
      if (field) return node.data?.[field]
      return undefined
    },
    [getValueProp, field],
  )

  // Filter options to only show values that exist in the data
  const filteredOptions = useMemo(() => {
    if (!filterToExistingValues || !api) return options

    const existingValues = new Set<string>()
    api.forEachNode((node) => {
      const value = getValue(node)
      if (value !== null && value !== undefined) {
        if (matchMode === "array" && Array.isArray(value)) {
          value.forEach((v) => {
            if (v !== null && v !== undefined) {
              existingValues.add(String(v).toLowerCase())
            }
          })
        } else {
          existingValues.add(String(value).toLowerCase())
        }
      }
    })

    return options.filter((opt) =>
      existingValues.has(opt.value.toLowerCase()),
    )
  }, [api, options, getValue, matchMode, filterToExistingValues, dataVersion])

  const selectedValues = model || []

  const doesFilterPass = useCallback(
    ({ node }: { node: IRowNode }) => {
      const values = model || []
      if (values.length === 0) return true
      const cellValue = getValue(node)
      if (cellValue === null || cellValue === undefined) return false

      if (matchMode === "array") {
        if (!Array.isArray(cellValue) || cellValue.length === 0) return false
        const normalizedCellValues = new Set(
          cellValue
            .filter((v): v is NonNullable<typeof v> => v !== null && v !== undefined)
            .map((v) => String(v).toLowerCase())
        )
        return values.some((selected) =>
          normalizedCellValues.has(selected.toLowerCase())
        )
      }

      const normalizedCellValue = String(cellValue).toLowerCase()
      return values.some((v) => v.toLowerCase() === normalizedCellValue)
    },
    [model, getValue, matchMode]
  )

  useGridFilter({ doesFilterPass })

  // A model the grid hands over by itself, as when it restores saved state,
  // reaches the grid's filtering before this filter's new doesFilterPass does,
  // and the grid does not filter again on its own: the filter shows as on and
  // every row stays. A change made here already filters again through the
  // grid, so only the handed-over model asks for it. The grid hands back the
  // very array this filter sent, so a reference check tells the two apart.
  const sentModelRef = useRef<string[] | null | undefined>(undefined)
  useEffect(() => {
    if (model === sentModelRef.current) return
    if (model && model.length > 0) api?.onFilterChanged()
  }, [model, api])

  const changeModel = (next: string[] | null) => {
    sentModelRef.current = next
    onModelChange(next)
  }

  const handleToggle = (value: string) => {
    const newSelected = selectedValues.includes(value)
      ? selectedValues.filter((v) => v !== value)
      : [...selectedValues, value]
    changeModel(newSelected.length > 0 ? newSelected : null)
  }

  const handleSelectAll = () => {
    changeModel(filteredOptions.map((o) => o.value))
  }

  const handleClear = () => {
    changeModel(null)
  }

  const [searchTerm, setSearchTerm] = useState("")

  const displayedOptions = useMemo(() => {
    if (!searchTerm) return filteredOptions
    const term = searchTerm.toLowerCase()
    return filteredOptions.filter((opt) =>
      opt.label.toLowerCase().includes(term)
    )
  }, [filteredOptions, searchTerm])

  return (
    <div className="ag-custom-component-popup w-64 bg-popover border rounded-md shadow-md">
      <div className="p-2 border-b">
        <Input
          placeholder={placeholder}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label={adminTablesCopy.filter.searchAriaLabel}
          className="h-8"
        />
      </div>
      <div className="flex gap-2 p-2 border-b">
        <Button
          variant="outline"
          size="sm"
          onClick={handleSelectAll}
          type="button"
        >
          {selectAllLabel}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleClear}
          type="button"
        >
          {clearLabel}
        </Button>
      </div>
      <div className="max-h-60 overflow-y-auto">
        {displayedOptions.length === 0 ? (
          <div className="p-2 text-sm text-muted-foreground">{noResultsLabel}</div>
        ) : (
          displayedOptions.map((option) => (
            <div
              key={option.value}
              role="checkbox"
              aria-checked={selectedValues.includes(option.value)}
              tabIndex={0}
              className={cn(
                "flex items-center gap-2 px-2 py-1.5 cursor-pointer hover:bg-accent focus:outline-none focus:ring-2 focus:ring-ring",
                selectedValues.includes(option.value) && "bg-accent/50",
              )}
              onClick={() => handleToggle(option.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  handleToggle(option.value)
                }
              }}
            >
              <Checkbox
                checked={selectedValues.includes(option.value)}
                readOnly
              />
              <span className="text-sm">{option.label}</span>
            </div>
          ))
        )}
      </div>
      <div className="text-xs text-muted-foreground p-2 border-t">
        {adminTablesCopy.filter.selectedCount(
          selectedValues.length,
          filteredOptions.length,
        )}
      </div>
    </div>
  )
}
