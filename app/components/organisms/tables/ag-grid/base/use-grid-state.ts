import { useCallback, useEffect, useRef, useState } from "react"
import type {
  GridApi,
  GridState,
  PaginationChangedEvent,
} from "ag-grid-community"
import type {
  UseGridStateOptions,
  UseGridStateReturn,
  StoredGridState,
} from "./types"

const STORAGE_KEY_PREFIX = "ag-grid-state-"
const DEFAULT_DEBOUNCE_MS = 500

// An auto-sized grid restores its state before it has measured its page size,
// so it counts pages at the default size and clamps the saved page to the last
// of those. Once the real size is known, the saved page exists again.
function restorePageOnceAutoSized(api: GridApi, page: number | undefined) {
  if (
    !page ||
    !api.getGridOption("paginationAutoPageSize") ||
    api.paginationGetCurrentPage() === page
  ) {
    return
  }

  const onPaginationChanged = (event: PaginationChangedEvent) => {
    if (!event.newPageSize) return
    api.removeEventListener("paginationChanged", onPaginationChanged)
    api.paginationGoToPage(page)
  }
  api.addEventListener("paginationChanged", onPaginationChanged)
}

// A table that keeps its filters elsewhere keeps them out of the layout, so
// one event's filters neither land in nor come back from what every event shares.
function withoutFilter(state: GridState, omitFilter: boolean): GridState {
  if (!omitFilter) return state
  const { filter: _filter, ...rest } = state
  return rest
}

/**
 * Hook for persisting AG Grid state to local storage.
 *
 * Handles saving and restoring grid state (column widths, sort, filters)
 * with automatic versioning for state invalidation when schema changes.
 * Uses localStorage for persistence across browser sessions.
 *
 * @param tableId - Unique identifier for the table (used as storage key)
 * @param options - Configuration options including version number
 * @returns Object with restoreState, saveState, clearState functions and isRestored flag
 *
 * @example
 * ```tsx
 * const { restoreState, saveState } = useGridState('participants-table', { version: 1 })
 *
 * <AGDataTable
 *   onGridReady={(e) => restoreState(e.api)}
 *   onStateUpdated={(e) => saveState(e.state)}
 * />
 * ```
 */
export function useGridState(
  tableId: string,
  options: UseGridStateOptions
): UseGridStateReturn {
  const {
    version,
    debounceMs = DEFAULT_DEBOUNCE_MS,
    omitFilter = false,
  } = options
  const storageKey = `${STORAGE_KEY_PREFIX}${tableId}`

  const [isRestored, setIsRestored] = useState(false)
  const [hasSavedState, setHasSavedState] = useState(false)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const storedData = localStorage.getItem(storageKey)
      if (!storedData) {
        setHasSavedState(false)
        return
      }
      const parsed: StoredGridState = JSON.parse(storedData)
      setHasSavedState(parsed.version === version)
    } catch {
      setHasSavedState(false)
    }
  }, [storageKey, version])

  // Cleanup debounce timer on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  const restoreState = useCallback(
    (api: GridApi) => {
      try {
        const storedData = localStorage.getItem(storageKey)

        if (!storedData) {
          setIsRestored(true)
          return
        }

        const parsed: StoredGridState = JSON.parse(storedData)

        if (parsed.version !== version) {
          localStorage.removeItem(storageKey)
          setIsRestored(true)
          return
        }

        api.setState(withoutFilter(parsed.gridState, omitFilter))
        restorePageOnceAutoSized(api, parsed.gridState.pagination?.page)
        setIsRestored(true)
      } catch (error) {
        // Only clear storage on parse errors, not on api.setState failures
        if (error instanceof SyntaxError) {
          localStorage.removeItem(storageKey)
        }
        setIsRestored(true)
      }
    },
    [storageKey, version, omitFilter]
  )

  const saveState = useCallback(
    (state: GridState) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }

      debounceTimerRef.current = setTimeout(() => {
        const dataToStore: StoredGridState = {
          version,
          savedAt: Date.now(),
          gridState: withoutFilter(state, omitFilter),
        }

        try {
          localStorage.setItem(storageKey, JSON.stringify(dataToStore))
        } catch {
          // Storage full or other error - fail silently
        }
      }, debounceMs)
    },
    [storageKey, version, debounceMs, omitFilter]
  )

  const clearState = useCallback(() => {
    // Cancel any pending debounced save to prevent race condition
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    localStorage.removeItem(storageKey)
  }, [storageKey])

  return {
    restoreState,
    saveState,
    clearState,
    isRestored,
    hasSavedState,
  }
}
