import { RefreshCwIcon, PlusIcon } from "lucide-react"
import type { FetcherWithComponents } from "react-router"
import { DropdownMenuItem } from "~/components/ui/dropdown-menu"
import { adminEventsCopy } from "~/copy/admin/events"
import type { ComposableFetcherData } from "~types/database/entities.types"

const listmonkCopy = adminEventsCopy.listmonk

interface ListmonkSyncItemProps {
  listmonkListId: number | null
  fetcher: FetcherWithComponents<ComposableFetcherData>
  onSelect: () => void
}

// The "Mais ações" entry that opens the newsletter filters. The filters
// themselves live outside the menu, which closes as soon as this is picked.
export function ListmonkSyncItem({
  listmonkListId,
  fetcher,
  onSelect,
}: ListmonkSyncItemProps) {
  const hasExistingList = listmonkListId !== null
  const isSubmitting =
    fetcher.state !== "idle" &&
    fetcher.formData?.get("intent") === "sync-listmonk-list"

  return (
    <DropdownMenuItem disabled={isSubmitting} onSelect={onSelect}>
      {hasExistingList ? (
        <>
          <RefreshCwIcon />
          {isSubmitting ? listmonkCopy.updating : listmonkCopy.updateList}
        </>
      ) : (
        <>
          <PlusIcon />
          {isSubmitting ? listmonkCopy.creating : listmonkCopy.createList}
        </>
      )}
    </DropdownMenuItem>
  )
}
