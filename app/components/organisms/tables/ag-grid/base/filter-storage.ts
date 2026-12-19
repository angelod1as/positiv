import type { FilterModel } from "ag-grid-community"

const STORAGE_KEY_PREFIX = "ag-grid-filters-"

/**
 * What a table remembers of its filters under a key of its own, such as one
 * event's applications, apart from the column layout every event shares.
 */
export type StoredFilters = {
  filterModel: FilterModel | null
  search: string
}

const EMPTY: StoredFilters = { filterModel: null, search: "" }

export function readStoredFilters(key: string): StoredFilters {
  try {
    const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${key}`)
    if (!stored) return EMPTY
    const parsed = JSON.parse(stored) as Partial<StoredFilters>
    return {
      filterModel:
        parsed.filterModel && typeof parsed.filterModel === "object"
          ? parsed.filterModel
          : null,
      search: typeof parsed.search === "string" ? parsed.search : "",
    }
  } catch {
    return EMPTY
  }
}

export function writeStoredFilters(
  key: string,
  change: Partial<StoredFilters>,
): void {
  try {
    const next = { ...readStoredFilters(key), ...change }
    // One key per event an admin opens: an empty one is dropped, not kept.
    if (!next.filterModel && !next.search) {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}${key}`)
      return
    }
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${key}`, JSON.stringify(next))
  } catch {
    // Storage full or unavailable: the filters just are not remembered
  }
}
