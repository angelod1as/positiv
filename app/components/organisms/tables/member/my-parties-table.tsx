import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { useMemo } from "react"
import type { AttendedEvent } from "~/business/application/attended-events"
import { Link } from "~/components/atoms/link/link"
import { AGDataTable } from "~/components/organisms/tables/ag-grid/base/ag-data-table"
import { Badge } from "~/components/ui/badge"
import { dashboardCopy } from "~/copy/dashboard"
import { formatDateTime } from "~/lib/helpers/format-date-time"
import paths from "~/lib/paths"

const {
  root: { SURVEY, SURVEY_ANSWERS },
} = paths

const copy = dashboardCopy.myParties

const ROW_HEIGHT = 64
const HEADER_HEIGHT = 48
// AGDataTable takes this much off the height for a toolbar this table hides.
const WRAPPER_OFFSET = 115

type Params = ICellRendererParams<AttendedEvent>

function PartyRenderer({ data }: Params) {
  if (!data) return null
  const name = [data.emoji, data.title].filter(Boolean).join(" ")
  return (
    <div className="flex h-full flex-col justify-center gap-0.5 leading-tight">
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate text-[15px] font-semibold">{name}</span>
        {data.staff && <Badge variant="outline">{copy.staff}</Badge>}
      </span>
      {data.startsAt && (
        <span className="text-[13px] text-muted-foreground">
          {formatDateTime(data.startsAt).date}
        </span>
      )}
    </div>
  )
}

function SurveyRenderer({ data }: Params) {
  if (data?.survey === "open") {
    return (
      <div className="flex h-full items-center leading-tight">
        <Link to={SURVEY(data.eventId)} className="font-bold">
          {copy.survey.open}
        </Link>
      </div>
    )
  }
  if (data?.survey === "answered") {
    return (
      <div className="flex h-full items-center leading-tight">
        <Link to={SURVEY_ANSWERS(data.eventId)}>{copy.survey.answered}</Link>
      </div>
    )
  }
  return null
}

/** The parties the person went to, as the admin's tables show them. */
export function MyPartiesTable({ parties }: { parties: AttendedEvent[] }) {
  const columnDefs: ColDef<AttendedEvent>[] = useMemo(
    () => [
      {
        headerName: copy.columns.party,
        cellRenderer: PartyRenderer,
        flex: 1,
        minWidth: 170,
      },
      {
        headerName: copy.columns.survey,
        cellRenderer: SurveyRenderer,
        width: 150,
        wrapText: true,
        cellClass: "text-[14px]",
      },
    ],
    [],
  )

  return (
    <AGDataTable
      id="my-parties"
      data={parties}
      columnDefs={columnDefs}
      getRowId={({ data }) => data.eventId}
      rowHeight={ROW_HEIGHT}
      height={String(
        WRAPPER_OFFSET + HEADER_HEIGHT + parties.length * ROW_HEIGHT + 2,
      )}
      // The height below the grid is kept for a toolbar this table hides.
      className="!h-auto"
      showToolbar={false}
      persistState={false}
      autoSizeColumns={false}
    />
  )
}
