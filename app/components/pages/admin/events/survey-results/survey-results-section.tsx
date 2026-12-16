import { Link2, MessageSquareWarning } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import type { SurveyResults } from "~/business/survey/survey-results.server"
import { Button } from "~/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { adminSurveyCopy } from "~/copy/admin/survey"
import { ByPerson } from "./by-person"
import { ByQuestion } from "./by-question"
import { discussTone } from "./tones"
import { ResultsTable } from "./results-table"
import { cn } from "~/lib/utils"

const copy = adminSurveyCopy.results

type View = "question" | "person" | "table"

type SurveyResultsSectionProps = {
  eventId: string
  surveyUrl: string
  surveyEnabled: boolean
  results: SurveyResults
}

export function SurveyResultsSection({
  eventId,
  surveyUrl,
  surveyEnabled,
  results,
}: SurveyResultsSectionProps) {
  const [view, setView] = useState<View>("question")
  const [onlyDiscuss, setOnlyDiscuss] = useState(false)
  const [profileId, setProfileId] = useState(results.respondents[0]?.profileId ?? "")
  const viewsRef = useRef<HTMLDivElement>(null)

  const discussCount = results.answers.filter(({ discuss }) => discuss).length

  // With the filter on, only those with something marked.
  const people = onlyDiscuss
    ? results.respondents.filter((person) =>
        results.answers.some(
          (answer) => answer.discuss && answer.profileId === person.profileId,
        ),
      )
    : results.respondents

  const openPerson = (id: string) => {
    setProfileId(id)
    setView("person")
    viewsRef.current?.scrollIntoView?.({ block: "start" })
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(surveyUrl)
      toast.success(copy.linkCopied)
    } catch {
      toast.error(copy.copyFailed)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2>{copy.title}</h2>
          <p className="flex flex-wrap gap-x-4 font-medium">
            <span>{copy.attended(results.attended)}</span>
            <span>{copy.answered(results.respondents.length)}</span>
            {discussCount > 0 && <span>{copy.toDiscuss(discussCount)}</span>}
          </p>
        </div>
        {surveyEnabled ? (
          <Button variant="outline" onClick={copyLink} className="gap-2">
            <Link2 className="size-4" aria-hidden />
            {copy.copyLink}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{copy.switchedOff}</p>
        )}
      </div>

      {results.respondents.length === 0 ? (
        <p className="text-muted-foreground">{copy.noRespondents}</p>
      ) : (
        <div ref={viewsRef} className="scroll-mt-4">
          <Tabs value={view} onValueChange={(value) => setView(value as View)}>
            <div className="flex flex-wrap items-center gap-3">
              <TabsList aria-label={copy.viewsLabel}>
                <TabsTrigger value="question">{copy.byQuestion}</TabsTrigger>
                <TabsTrigger value="person">{copy.byPerson}</TabsTrigger>
                <TabsTrigger value="table">{copy.table}</TabsTrigger>
              </TabsList>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-pressed={onlyDiscuss}
                onClick={() => setOnlyDiscuss((on) => !on)}
                className={cn("gap-2 rounded-full", onlyDiscuss && discussTone)}
              >
                <MessageSquareWarning className="size-4" aria-hidden />
                {copy.onlyDiscuss}
              </Button>
            </div>

            {onlyDiscuss && people.length === 0 ? (
              <p className="mt-4 text-muted-foreground">{copy.nothingToDiscuss}</p>
            ) : (
              <>
                <TabsContent value="question" className="mt-4">
                  <ByQuestion
                    eventId={eventId}
                    results={results}
                    onlyDiscuss={onlyDiscuss}
                    onOpenPerson={openPerson}
                  />
                </TabsContent>
                <TabsContent value="person" className="mt-4">
                  <ByPerson
                    eventId={eventId}
                    results={results}
                    people={people}
                    profileId={profileId}
                    onlyDiscuss={onlyDiscuss}
                    onOpenPerson={openPerson}
                  />
                </TabsContent>
                <TabsContent value="table" className="mt-4">
                  <ResultsTable
                    results={results}
                    people={people}
                    onOpenPerson={openPerson}
                  />
                </TabsContent>
              </>
            )}
          </Tabs>
        </div>
      )}
    </section>
  )
}
