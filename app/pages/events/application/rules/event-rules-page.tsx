import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  redirect,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from "react-router"
import { ENV } from "varlock/env"
import { getUserContext } from "~/business/auth/auth.server"
import { loadRules } from "~/business/cms/load-rules.server"
import { loadRulesQuiz } from "~/business/cms/load-rules-quiz.server"
import { systemCopyText } from "~/business/cms/system-copy"
import { rulesSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import type { Rules } from "~/business/cms/rules.schema"
import { findVisibleEvent } from "~/business/event/find-visible-event.server"
import { isVeteran } from "~/business/profile/is-veteran.server"
import { mustAnswerLikertBeforeApplying } from "~/business/profile/likert-answers.server"
import { buildCorrectRulesAnswers } from "~/components/forms/custom/rules/build-correct-rules-answers"
import {
  buildRulesFlow,
  SHORT_RUN_LENGTH,
} from "~/components/forms/custom/rules/build-rules-flow"
import {
  buildRulesQuestions,
  dealOf,
} from "~/components/forms/custom/rules/build-rules-questions"
import {
  clearRulesDeal,
  readRulesDeal,
  writeRulesDeal,
} from "~/components/forms/custom/rules/rules-order"
import type { CommitResult } from "~types/forms/commit.types"
import { trackEvent } from "~/lib/analytics/umami"
import { FormRunner } from "~/components/forms/runtime/form-runner"
import { OneAtATime } from "~/components/forms/runtime/presentations/one-at-a-time"
import type { Answers } from "~/components/forms/runtime/question.types"
import {
  RulesText,
  type RulesTexts,
} from "~/components/pages/events/rules/rules-text"
import { Button } from "~/components/atoms/button/button"
import { Button as NewDesignButton } from "~/components/design/button"
import { Card as NewDesignCard } from "~/components/design/card"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { assertUuidParams } from "~/lib/helpers/assert-uuid-params"
import { useNewDesignContext } from "~/lib/hooks/new-design-context"
import paths from "~/lib/paths"
import type { FCC } from "~types/utils/utils.types"
import type { Route } from "./+types/event-rules-page"
import { rulesQuizCopy } from "~/copy/events"

const {
  dash: {
    DASHBOARD,
    account: { LIKERT_ANSWER_BEFORE_APPLYING },
    events: { EVENT_DATA, EVENT_RULES_QUIZ_CHECK },
  },
} = paths

export async function loader({ request, params }: Route.LoaderArgs) {
  assertUuidParams(params.id)

  if (!params.id) return redirect(DASHBOARD)

  const { currentProfile } = await getUserContext(request, params)

  const event = await findVisibleEvent(params.id)

  if (!event) return redirect(DASHBOARD)

  if (
    currentProfile &&
    (await mustAnswerLikertBeforeApplying(currentProfile))
  ) {
    return redirect(LIKERT_ANSWER_BEFORE_APPLYING(params.id))
  }

  // Asked here rather than taken from the browser: the quiz is a gate, and the
  // shorter run behind it has to be earned against the database.
  //
  // The quiz is the published one even in a preview: it is graded against
  // what is published, so a draft would deal questions nobody can pass.
  const [veteran, rules, systemCopy, quiz] = await Promise.all([
    currentProfile ? isVeteran(currentProfile.id) : false,
    loadRules(),
    loadSystemCopy(rulesSystemCopyPage, request),
    loadRulesQuiz(),
  ])

  return {
    eventStatus: event.event_status,
    isVeteran: veteran,
    profileId: currentProfile?.id ?? "",
    rules,
    systemCopy,
    quiz,
  }
}

type WrapperProps = {
  notice?: string
  rules: Rules | null
  text: RulesTexts
  newDesign: boolean
}

const Wrapper: FCC<WrapperProps> = ({
  children,
  notice,
  rules,
  text,
  newDesign,
}) => (
  <>
    <RulesText rules={rules} text={text} />

    {newDesign ? (
      // The quiz is a quiet group of its own under the rules: the card
      // color, no border, no shadow.
      <NewDesignCard className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h2>
            <SystemCopy inline value={text.quizTitle} />
          </h2>
          <div className="text-support text-soft">
            <SystemCopy value={text.shuffleNotice} />
            {notice ? (
              <p className="mt-2 font-bold text-ink">{notice}</p>
            ) : null}
          </div>
        </div>
        {children}
      </NewDesignCard>
    ) : (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="mt-4">
            <SystemCopy inline value={text.quizTitle} />
          </h2>
        </CardTitle>
        <CardDescription>
          <SystemCopy value={text.shuffleNotice} />
          {notice ? <p className="mt-2">{notice}</p> : null}
        </CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
    )}
  </>
)

const STEP_PARAM = "q"

const EventRulesPage = ({ params, loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    rulesSystemCopyPage,
    loaderData.systemCopy,
  )
  const newDesign = useNewDesignContext()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const [searchParams, setSearchParams] = useSearchParams()
  const eventId = params.id

  // A tab can see two people sign in, and the run kept in session storage
  // outlives the sign-out. Keyed by the event alone, the second person resumed
  // the first one's quiz — on a question the flow they are owed may never ask,
  // with answers that were not theirs.
  const runId = `${eventId}:${loaderData.profileId}`

  // How long the run says it will be, which is the only thing that knows
  // whether a veteran is still on the short path: the wager is on while three
  // screens are promised, and off the moment the quiz grows.
  //
  // Stamped with the run it belongs to rather than reset when that changes:
  // the runner reports its length after it has restored itself, so a plain
  // reset would leave the person who just signed in reading the line the last
  // one earned until the report lands.
  const [screens, setScreens] = useState<{
    runId: string
    total: number
  } | null>(null)

  const screensAhead = screens?.runId === runId ? screens.total : null

  const mirrored = searchParams.get(STEP_PARAM) ?? undefined

  // The last question the reader asked for: the one the page opened on, and
  // then whichever the back and forward buttons land on. It has to keep up with
  // them, because the quiz takes a beat to follow and this page writes down the
  // question it is leaving in the meantime — pinning this to where the page
  // opened would hand that write back as an instruction.
  const askedFor = useRef(mirrored)

  // Only to carry it forward: on the render a back or forward button causes,
  // the branch below already reads the right thing, because navigationType and
  // the url change together. This is what keeps it around for the renders after
  // that, which are this page's own writes.
  useEffect(() => {
    if (navigationType === "POP") askedFor.current = mirrored
  }, [navigationType, mirrored])

  // The url says where the reader is only when the reader put them there: the
  // question the page opened on, and the back and forward buttons. Every other
  // change to it is this page writing down the question it is showing, and that
  // write can land after the quiz has already moved on — obeying it then drags
  // the reader back to a question they have answered.
  const requestedStep = navigationType === "POP" ? mirrored : askedFor.current

  // Entries this page pushed for questions the reader walked to. The quiz's own
  // back button pops one instead of adding another, so that both back buttons
  // walk the same trail: an added entry would leave the question just left
  // sitting behind the reader for the browser's to hand straight back.
  //
  // Never more than were pushed, so it cannot walk anyone off the site. A run
  // restored into a fresh tab has none, and replaces the entry it stands on.
  const pushed = useRef(0)

  // A run keeps the deal it was given. Shuffling again on every mount moved the
  // remaining questions around underneath the reader, and the progress count
  // with them — the same question read "1 de 14" before a refresh and "6 de 14"
  // after it — while the alternatives swapped places under a question that had
  // not changed.
  const questions = useMemo(
    () =>
      buildRulesQuestions(
        readRulesDeal(runId) ?? undefined,
        loaderData.quiz.questions,
      ),
    [runId, loaderData.quiz],
  )

  useEffect(() => {
    writeRulesDeal(runId, dealOf(questions))
  }, [runId, questions])

  const commit = useCallback(
    async (answers: Answers): Promise<CommitResult> => {
      const response = await fetch(EVENT_RULES_QUIZ_CHECK(eventId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answers),
      })

      const result = (await response.json()) as CommitResult
      if (result.ok) trackEvent("rules_quiz_passed", { eventId })

      return result
    },
    [eventId],
  )

  // Once per visit to the page: a run resumed after a refresh is a new visit as
  // far as the funnel is concerned, and Umami folds it into the same session.
  // Holding the event rather than a flag: the route stays mounted when only its
  // id changes.
  const started = useRef<string | null>(null)
  const failed = useRef<string | null>(null)

  const reportStarted = useCallback(() => {
    if (started.current === eventId) return
    started.current = eventId
    trackEvent("rules_quiz_started", { eventId })
  }, [eventId])

  const reportFailed = useCallback(
    (question: string) => {
      reportStarted()
      if (failed.current === eventId) return
      failed.current = eventId
      trackEvent("rules_quiz_failed", { eventId, question })
    },
    [eventId, reportStarted],
  )

  const flow = useMemo(
    () =>
      buildRulesFlow(questions, commit, {
        isVeteran: loaderData.isVeteran,
        opening: loaderData.quiz.opening,
      }),
    [questions, commit, loaderData.isVeteran, loaderData.quiz.opening],
  )

  // Answering fourteen screens to reach the next page is the cost of testing
  // anything past the quiz, and it is a cost only development pays. The answers
  // still travel to the same check, so the gate is the one everyone passes.
  const skipQuiz = useCallback(async () => {
    const result = await commit(buildCorrectRulesAnswers(loaderData.quiz.questions))
    if (!result.ok) return

    void navigate(EVENT_DATA(eventId))
  }, [commit, eventId, navigate, loaderData.quiz])

  const notice = !loaderData.isVeteran
    ? undefined
    : screensAhead !== null && screensAhead > SHORT_RUN_LENGTH
      ? systemCopyText(text.veteranLostWager)
      : systemCopyText(text.veteranWager)

  const statusNotice =
    loaderData.eventStatus === "Cancelled"
      ? text.eventCancelled
      : loaderData.eventStatus === "Completed"
        ? text.eventCompleted
        : null

  if (statusNotice && newDesign) {
    return (
      <NewDesignCard variant="outlined" className="flex flex-col gap-3">
        {live}
        <h2>
          <SystemCopy inline value={text.closedTitle} />
        </h2>
        <SystemCopy value={statusNotice} />
      </NewDesignCard>
    )
  }

  if (statusNotice) {
    return (
      <Alert>
        {live}
        <AlertTitle>
          <h2 className="mt-4">
            <SystemCopy inline value={text.closedTitle} />
          </h2>
        </AlertTitle>
        <AlertDescription>
          <SystemCopy value={statusNotice} />
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Wrapper
      notice={notice}
      rules={loaderData.rules}
      text={text}
      newDesign={newDesign}
    >
      {live}
      <FormRunner
        // The runtime seeds its answers and its first-attempt records once, at
        // mount. A loader that comes back with someone else while the route
        // stays put would otherwise leave them holding the previous person's
        // run — in memory, where no storage key can separate them.
        key={runId}
        questions={questions}
        flow={flow}
        presentation={OneAtATime}
        persistence={{ formId: "rules", scopeId: runId }}
        stepId={requestedStep}
        onProgressChange={(progress) => {
          setScreens(progress ? { runId, total: progress.total } : null)
          if (progress && progress.index > 1) reportStarted()
        }}
        onFirstTryWrong={reportFailed}
        onStepChange={(step, { direction }) => {
          if (direction === "back" && pushed.current > 0) {
            pushed.current -= 1
            void navigate(-1)
            return
          }

          // The question the quiz opens on is where the reader already is;
          // only the ones they walk to are worth a trip back. Neither is a
          // step reached backwards with nothing of the quiz's own to pop.
          const replace = !mirrored || direction === "back"
          if (!replace) pushed.current += 1

          setSearchParams(
            (current) => {
              const next = new URLSearchParams(current)
              next.set(STEP_PARAM, step)
              return next
            },
            {
              replace,
              // Every step is a navigation, and the quiz sits under the whole
              // rules text. Letting the router reset the scroll would throw the
              // reader back to the top of the rules on every answer.
              preventScrollReset: true,
            },
          )
        }}
        onDone={() => {
          // The run is over, so the deal goes with it — a second attempt is
          // dealt again, which is the point of shuffling.
          clearRulesDeal(runId)
          void navigate(EVENT_DATA(eventId))
        }}
      />

      {ENV.NODE_ENV !== "production" && newDesign && (
        <NewDesignButton
          variant="outlined"
          onClick={() => {
            void skipQuiz()
          }}
        >
          {rulesQuizCopy.skipQuizDev}
        </NewDesignButton>
      )}

      {ENV.NODE_ENV !== "production" && !newDesign && (
        <Button
          className="mt-8"
          variant="outline"
          onClick={() => {
            void skipQuiz()
          }}
        >
          {rulesQuizCopy.skipQuizDev}
        </Button>
      )}
    </Wrapper>
  )
}

export default EventRulesPage
