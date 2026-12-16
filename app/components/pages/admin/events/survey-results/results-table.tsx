import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { useMemo } from "react"
import type {
  SurveyRespondent,
  SurveyResultAnswer,
  SurveyResults,
} from "~/business/survey/survey-results.server"
import { AGDataTable } from "~/components/organisms/tables/ag-grid/base/ag-data-table"
import { TextViewModalRenderer } from "~/components/organisms/tables/ag-grid/renderers/text-view-modal-renderer"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { ScoreChip } from "./score"
import { averageScore, isScore } from "./summarize"

const copy = adminSurveyCopy.table

type Row = SurveyRespondent & {
  answers: Record<string, SurveyResultAnswer | undefined>
}

type TableContext = { onOpenPerson: (profileId: string) => void }

function NameRenderer({ data, context }: ICellRendererParams<Row, unknown, TableContext>) {
  if (!data) return null
  return (
    <button
      type="button"
      onClick={() => context.onOpenPerson(data.profileId)}
      className="font-medium underline underline-offset-2 hover:text-primary"
    >
      {data.name}
    </button>
  )
}

const discussClasses = [
  "!bg-amber-50",
  "outline",
  "outline-2",
  "-outline-offset-2",
  "outline-amber-500",
  "dark:!bg-amber-950/40",
]

type ResultsTableProps = {
  results: SurveyResults
  people: SurveyRespondent[]
  onOpenPerson: (profileId: string) => void
}

/** A row per person, a column per question, the scores coloured to compare. */
export function ResultsTable({ results, people, onOpenPerson }: ResultsTableProps) {
  const rows = useMemo<Row[]>(
    () =>
      people.map((person) => ({
        ...person,
        answers: Object.fromEntries(
          results.answers
            .filter(({ profileId }) => profileId === person.profileId)
            .map((answer) => [answer.questionKey, answer]),
        ),
      })),
    [people, results.answers],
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
        tooltipValueGetter: () => null,
        width: 180,
      },
      ...results.questions.map((question): ColDef<Row> => {
        const average = averageScore(question, results)
        const answerOf = (row: Row | undefined) => row?.answers[question.key]
        const base: ColDef<Row> = {
          colId: question.key,
          headerName:
            average === null ? question.text : copy.headerAverage(question.text, average),
          headerTooltip: question.text,
          wrapHeaderText: true,
          autoHeaderHeight: true,
          sortable: true,
          cellClass: (params) =>
            answerOf(params.data)?.discuss ? discussClasses : undefined,
        }

        if (isScore(question.answerType)) {
          return {
            ...base,
            width: 150,
            valueGetter: (params) => answerOf(params.data)?.rating ?? null,
            // The comment beside the score, on hover.
            tooltipValueGetter: (params) => answerOf(params.data)?.comment ?? null,
            cellRenderer: ({ value }: ICellRendererParams<Row, number | null>) =>
              value == null ? null : (
                <ScoreChip answerType={question.answerType} score={value} short />
              ),
          }
        }

        return {
          ...base,
          width: question.answerType === "text" ? 280 : 200,
          valueGetter: (params) => {
            const answer = answerOf(params.data)
            const value = answer?.text ?? answer?.choiceLabels?.join(", ") ?? ""
            return answer?.comment ? `${value}\n\n${answer.comment}` : value
          },
          cellRenderer: TextViewModalRenderer,
          tooltipValueGetter: () => null,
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
        persistState={false}
        showToolbar={false}
        suppressColumnVirtualisation
        // Room for the rows there are, up to a screenful.
        height={String(Math.min(640, 200 + people.length * 40))}
      />
    </div>
  )
}
