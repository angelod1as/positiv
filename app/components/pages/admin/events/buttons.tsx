import {
  AlertTriangleIcon,
  ChevronDownIcon,
  DownloadIcon,
  Link2Icon,
  RefreshCwIcon,
} from "lucide-react"
import { useState, type FC } from "react"
import type { FetcherWithComponents } from "react-router"
import { toast } from "sonner"

import type { ProfileWithExtraData } from "~/business/application/event-participants.server"
import { Button } from "~/components/atoms/button/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { adminEventsCopy } from "~/copy/admin/events"
import { sharedCopy } from "~/copy/shared"
import { buildCsv, downloadCSV } from "~/lib/helpers/download-csv"
import { mapParticipantsToDownloadFormat } from "./download-helpers"
import { getWillGoToEventParticipants } from "./get-filtered-participants"
import paths from "~/lib/paths"
import type { ComposableFetcherData, Event } from "~types/database/entities.types"
import { ListmonkFilterModal } from "./listmonk-filter-modal"
import { ListmonkSyncItem } from "./listmonk-sync-item"

const {
  admin: {
    events: { ADMIN_EDIT_EVENT },
  },
} = paths

type ButtonProps = {
  event: Event
  participants: ProfileWithExtraData[]
  isListStale: boolean
  fetcher: FetcherWithComponents<ComposableFetcherData>
  // The party's rules link for its WhatsApp group (WEB-179).
  rulesUrl: string
}
export const Buttons: FC<ButtonProps> = ({
  event,
  participants,
  isListStale,
  fetcher,
  rulesUrl,
}) => {
  const { id, event_status, listmonk_list_id } = event
  const [isListmonkModalOpen, setIsListmonkModalOpen] = useState(false)
  const offersListmonk = event_status !== "Draft"
  const isSyncingListmonk =
    fetcher.state !== "idle" &&
    fetcher.formData?.get("intent") === "sync-listmonk-list"

  const handleDownload = () => {
    const filteredParticipants =
      getWillGoToEventParticipants(participants).participants
    downloadCSV(buildCsv(mapParticipantsToDownloadFormat(filteredParticipants)))
  }

  const copyRulesLink = async () => {
    try {
      await navigator.clipboard.writeText(rulesUrl)
      toast.success(adminEventsCopy.buttons.rulesLinkCopied)
    } catch {
      toast.error(adminEventsCopy.buttons.rulesLinkCopyFailed)
    }
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      <Button
        variant="outline"
        className="w-full sm:w-auto"
        to={ADMIN_EDIT_EVENT(id)}
      >
        {sharedCopy.actions.edit}
      </Button>
      <Button
        variant="outline"
        className="order-last col-span-2 flex items-center justify-center gap-2 sm:order-none"
        onClick={copyRulesLink}
      >
        <Link2Icon className="h-4 w-4" aria-hidden />
        {adminEventsCopy.buttons.copyRulesLink}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="flex w-full items-center justify-center gap-2 sm:w-auto"
          >
            {/* The menu hides the newsletter entry, so what it would say
                (syncing, or out of date) sits on the button that opens it. */}
            {offersListmonk && isSyncingListmonk && (
              <RefreshCwIcon
                className="h-4 w-4 animate-spin"
                data-testid="listmonk-syncing"
              />
            )}
            {offersListmonk && !isSyncingListmonk && isListStale && (
              <AlertTriangleIcon
                className="h-4 w-4 text-amber-500"
                data-testid="stale-warning"
              />
            )}
            {adminEventsCopy.buttons.moreActions}
            <ChevronDownIcon className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={handleDownload}>
            <DownloadIcon />
            {adminEventsCopy.buttons.download}
          </DropdownMenuItem>
          {offersListmonk && (
            <ListmonkSyncItem
              listmonkListId={listmonk_list_id}
              fetcher={fetcher}
              onSelect={() => setIsListmonkModalOpen(true)}
            />
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {offersListmonk && (
        <ListmonkFilterModal
          isOpen={isListmonkModalOpen}
          onClose={() => setIsListmonkModalOpen(false)}
          fetcher={fetcher}
          hasExistingList={listmonk_list_id !== null}
        />
      )}
    </div>
  )
}
