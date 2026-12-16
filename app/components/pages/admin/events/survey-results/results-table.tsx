import type {
  CellClassParams,
  ColDef,
  ICellRendererParams,
} from "ag-grid-community"
import { useMemo } from "react"
import type {
  SurveyRespondent,
  SurveyResultAnswer,
  SurveyResults,
} from "~/business/survey/survey-results.server"
import { AGDataTable } from "~/components/organisms/tables/ag-grid/base/ag-data-table"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { averageScore, isScore } from "./summarize"
import { scoreTones } from "./tones"

const copy = adminSurveyCopy.table

type Row = {
  profileId: string
  name: string
  answers: Record<string, SurveyResultAnswer | undefined>
  /** The averages row kept under the people */
  averages?: Record<string, number | null>
}

type TableContext = { onOpenPerson: (profileId: string) => void }

function NameRenderer({
  data,
  node,
  context,
}: ICellRendererParams<Row, unknown, TableContext>) {
  if (!data) return null
  return (
    <>
      {node.rowPinned ? (
        <span className="font-semibold">{data.name}</span>
      ) : (
        <button
          type="button"
          onClick={() => context.onOpenPerson(data.profileId)}
          className="font-medium underline underline-offset-2 hover:text-primary"
        >
          {data.name}
        </button>
      )}
    </>
  )
}

function TextRenderer({ value }: ICellRendererParams<Row, string>) {
  return (
    <span className="line-clamp-2 whitespace-normal leading-snug">{value}</span>
  )
}

const discussClasses = [
  "outline",
  "outline-2",
  "-outline-offset-2",
  "outline-amber-500",
]

const toneOf = (score: number | null | undefined) =>
  score == null ? [] : (scoreTones[Math.round(score)] ?? "").split(" ")

const ROW_HEIGHT = 52

// Inline, since the grid's own styles outrank utility classes on a cell.
const centred = { display: "flex", alignItems: "center" }

type ResultsTableProps = {
  results: SurveyResults
  people: SurveyRespondent[]
  onOpenPerson: (profileId: string) => void
}

/** A row per person, a column per question, the scores coloured to compare. */
export function ResultsTable({ results, people, onOpenPerson }: ResultsTableProps) {
  const rows = useMemo<Row[]>(
    () =>
      people.map(({ profileId, name }) => ({
        profileId,
        name,
        answers: Object.fromEntries(
          results.answers
            .filter((answer) => answer.profileId === profileId)
            .map((answer) => [answer.questionKey, answer]),
        ),
      })),
    [people, results.answers],
  )

  const averagesRow = useMemo<Row[]>(
    () => [
      {
        profileId: "averages",
        name: copy.average,
        answers: {},
        averages: Object.fromEntries(
          results.questions.map((question) => [
            question.key,
            isScore(question.answerType) ? averageScore(question, results) : null,
          ]),
        ),
      },
    ],
    [results],
  )

  const columnDefs = useMemo<ColDef<Row>[]>(
    () => [
      {
        colId: "name",
        headerName: copy.person,
        field: "name",
        pinned: "left",
        sortable: true,
        cellRenderer: NameRenderer,
        cellStyle: centred,
        tooltipValueGetter: () => null,
        width: 170,
      },
      ...results.questions.map((question): ColDef<Row> => {
        const answerOf = (row: Row | undefined) => row?.answers[question.key]
        const discussed = (params: CellClassParams<Row>) =>
          answerOf(params.data)?.discuss ? discussClasses : []
        const base: ColDef<Row> = {
          colId: question.key,
          headerName: question.text,
          headerTooltip: question.text,
          wrapHeaderText: true,
          autoHeaderHeight: true,
          sortable: true,
        }

        if (isScore(question.answerType)) {
          return {
            ...base,
            width: 140,
            valueGetter: (params) =>
              params.data?.averages
                ? (params.data.averages[question.key] ?? null)
                : (answerOf(params.data)?.rating ?? null),
            valueFormatter: ({ value, node }) =>
              value == null
                ? ""
                : node?.rowPinned
                  ? copy.averageValue(value as number)
                  : String(value),
            cellStyle: { ...centred, justifyContent: "center" },
            // The comment beside the score, on hover.
            tooltipValueGetter: (params) => answerOf(params.data)?.comment ?? null,
            cellClass: (params) => [
              "font-semibold",
              "tabular-nums",
              params.node.rowPinned ? "text-lg" : "text-base",
              ...toneOf(params.value as number | null),
              ...discussed(params),
            ],
          }
        }

        return {
          ...base,
          width: question.answerType === "text" ? 320 : 220,
          valueGetter: (params) => {
            const answer = answerOf(params.data)
            return answer?.text ?? answer?.choiceLabels?.join(", ") ?? ""
          },
          // The whole answer, and any comment, on hover.
          tooltipValueGetter: (params) => {
            const answer = answerOf(params.data)
            const value = answer?.text ?? answer?.choiceLabels?.join(", ")
            return [value, answer?.comment].filter(Boolean).join("\n\n") || null
          },
          cellRenderer: TextRenderer,
          cellStyle: centred,
          cellClass: discussed,
        }
      }),
    ],
    [results],
  )

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{copy.hint}</p>
      <AGDataTable<Row>
        id="survey-results"
        data={rows}
        columnDefs={columnDefs}
        context={{ onOpenPerson } satisfies TableContext}
        getRowId={(params) => params.data.profileId}
        pinnedBottomRowData={averagesRow}
        rowHeight={ROW_HEIGHT}
        autoSizeColumns={false}
        persistState={false}
        showToolbar={false}
        suppressColumnVirtualisation
        // Room for the rows there are, up to a screenful.
        height={String(Math.min(680, 205 + (people.length + 1) * ROW_HEIGHT))}
      />
    </div>
  )
}
