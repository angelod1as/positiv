import { randomUUID } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { PostEventSurvey } from "~/business/cms/post-event-survey.schema"
import {
  isSurveyEnabled,
  setSurveyEnabled,
} from "~/business/settings/app-settings.server"
import {
  createTestEvent,
  createTestEventParticipant,
  createTestProfile,
} from "~/test/db-test-utils"
import {
  cleanupAfterTest,
  setupIntegrationTest,
} from "~/test/integration-setup"
import {
  getOwnSurveyAnswers,
  hasAnsweredSurvey,
  saveSurveySubmission,
} from "./survey-submissions.server"

const ended = new Date("2026-12-10T05:00:00.000Z")
const day = 24 * 60 * 60 * 1000
const nextDay = new Date(ended.getTime() + day)

const questions: PostEventSurvey["questions"] = [
  {
    key: "nota-geral",
    text: "Que nota você dá para a festa?",
    required: true,
    answerType: "rating",
    hasComment: true,
    commentRequired: false,
  },
  {
    key: "como-soube",
    text: "Como você soube da festa?",
    required: false,
    answerType: "single",
    hasComment: false,
    commentRequired: false,
    options: [
      { key: "amigos", label: "Amigos" },
      { key: "instagram", label: "Instagram" },
    ],
  },
]

const survey: PostEventSurvey = {
  opening: null,
  items: questions.map((question) => ({ kind: "question", question })),
  questions,
}

const answers = [
  { questionKey: "nota-geral", rating: 5, comment: "Linda" },
  { questionKey: "como-soube", choiceKeys: ["amigos"] },
]

describe("saving a person's answers to an event's survey", () => {
  const { tracker, kysely } = setupIntegrationTest()

  let eventId: string
  let profileId: string
  let surveyWasEnabled: boolean

  const save = (
    input: unknown = answers,
    options: Parameters<typeof saveSurveySubmission>[3] = {},
  ) =>
    saveSurveySubmission({ id: profileId }, eventId, input, {
      loadSurvey: async () => survey,
      now: nextDay,
      ...options,
    })

  const attend = (attendance_status: "attended" | "not-attended" = "attended") =>
    createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: profileId,
      attendance_status,
    })

  const storedSubmissions = () =>
    kysely
      .selectFrom("survey_submissions")
      .select("id")
      .where("event_id", "=", eventId)
      .execute()

  beforeEach(async () => {
    const event = await createTestEvent(tracker, kysely, {
      title: "Survey event",
      event_status: "Completed",
      time_event_start: "2026-12-09T22:00:00.000Z",
      time_event_end: ended.toISOString(),
    })
    eventId = event.id

    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `survey-save-${randomUUID()}@test.com`,
      full_name: "Survey Person",
    })
    profileId = profile.id

    surveyWasEnabled = await isSurveyEnabled()
    await setSurveyEnabled({ enabled: true, profileId: undefined })
  })

  afterEach(async () => {
    await setSurveyEnabled({ enabled: surveyWasEnabled, profileId: undefined })
    await cleanupAfterTest(tracker, kysely)
  })

  it("stores one submission and a row per answer, with the texts the person saw", async () => {
    await attend()

    const result = await save()

    expect(result).toEqual({ ok: true, id: expect.any(String) })
    const rows = await kysely
      .selectFrom("survey_answers")
      .select([
        "position",
        "question_key",
        "question_text",
        "answer_type",
        "rating",
        "choice_keys",
        "choice_labels",
        "text_answer",
        "comment",
        "discuss",
      ])
      .where("submission_id", "=", result.ok ? result.id : "")
      .orderBy("position")
      .execute()
    expect(rows).toEqual([
      {
        position: 0,
        question_key: "nota-geral",
        question_text: "Que nota você dá para a festa?",
        answer_type: "rating",
        rating: 5,
        choice_keys: null,
        choice_labels: null,
        text_answer: null,
        comment: "Linda",
        discuss: false,
      },
      {
        position: 1,
        question_key: "como-soube",
        question_text: "Como você soube da festa?",
        answer_type: "single",
        rating: null,
        choice_keys: ["amigos"],
        choice_labels: ["Amigos"],
        text_answer: null,
        comment: null,
        discuss: false,
      },
    ])
    expect(await hasAnsweredSurvey(eventId, profileId)).toBe(true)
  })

  it("refuses a second send and keeps the first", async () => {
    await attend()
    const first = await save()

    const second = await save([{ questionKey: "nota-geral", rating: 1 }])

    expect(second).toEqual({ ok: false, reason: "already-answered" })
    expect(await storedSubmissions()).toEqual([
      { id: first.ok ? first.id : "" },
    ])
  })

  it("lets only one of two sends at once through", async () => {
    await attend()

    const results = await Promise.all([save(), save()])

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.filter((result) => !result.ok)).toEqual([
      { ok: false, reason: "already-answered" },
    ])
    expect(await storedSubmissions()).toHaveLength(1)
  })

  it("stores nothing while the survey is switched off", async () => {
    await attend()
    await setSurveyEnabled({ enabled: false, profileId: undefined })

    expect(await save()).toEqual({ ok: false, reason: "not-open" })
    expect(await storedSubmissions()).toEqual([])
  })

  it("stores nothing from someone not marked as attended", async () => {
    await attend("not-attended")

    expect(await save()).toEqual({ ok: false, reason: "not-attended" })
    expect(await storedSubmissions()).toEqual([])
  })

  it("stores nothing from someone who never took part", async () => {
    expect(await save()).toEqual({ ok: false, reason: "not-attended" })
    expect(await storedSubmissions()).toEqual([])
  })

  it("stores nothing once five days have passed since the event ended", async () => {
    await attend()

    const result = await save(answers, {
      now: new Date(ended.getTime() + 5 * day + 1),
    })

    expect(result).toEqual({ ok: false, reason: "closed" })
    expect(await storedSubmissions()).toEqual([])
  })

  it("stores nothing for an event that does not exist", async () => {
    eventId = randomUUID()

    expect(await save()).toEqual({ ok: false, reason: "not-found" })
  })

  it("stores nothing when the answers do not fit the current survey", async () => {
    await attend()

    const result = await save([{ questionKey: "como-soube", choiceKeys: ["amigos"] }])

    expect(result).toEqual({ ok: false, reason: "invalid" })
    expect(await storedSubmissions()).toEqual([])
    expect(await hasAnsweredSurvey(eventId, profileId)).toBe(false)
  })

  it("stores nothing when there is no published survey", async () => {
    await attend()

    const result = await save(answers, { loadSurvey: async () => null })

    expect(result).toEqual({ ok: false, reason: "no-survey" })
    expect(await storedSubmissions()).toEqual([])
  })

  it("stores nothing when the survey cannot be loaded from Sanity", async () => {
    await attend()

    const result = await save(answers, {
      loadSurvey: () => Promise.reject(new Error("Sanity is down")),
    })

    expect(result).toEqual({ ok: false, reason: "no-survey" })
    expect(await storedSubmissions()).toEqual([])
  })

  it("refuses an answer whose option labels do not match its options", async () => {
    await attend()
    const result = await save()

    await expect(
      kysely
        .insertInto("survey_answers")
        .values({
          submission_id: result.ok ? result.id : "",
          position: 9,
          question_key: "outra",
          question_text: "Outra?",
          answer_type: "multiple",
          choice_keys: ["a", "b"],
          choice_labels: ["A"],
        })
        .execute(),
    ).rejects.toThrow(/survey_answers_choice_labels_match/)
  })

  it("loses the answers with the profile they belong to", async () => {
    await attend()
    const result = await save()

    await kysely.deleteFrom("event_participants").where("profile_id", "=", profileId).execute()
    await kysely.deleteFrom("profiles").where("id", "=", profileId).execute()

    expect(await storedSubmissions()).toEqual([])
    const orphans = await kysely
      .selectFrom("survey_answers")
      .select("id")
      .where("submission_id", "=", result.ok ? result.id : "")
      .execute()
    expect(orphans).toEqual([])
  })
})

describe("reading a person's own answers to an event's survey", () => {
  const { tracker, kysely } = setupIntegrationTest()

  let eventId: string
  let profileId: string
  let surveyWasEnabled: boolean

  const newPerson = async () => {
    const profile = await createTestProfile(tracker, kysely, {
      user_id: null,
      email: `survey-own-${randomUUID()}@test.com`,
      full_name: "Survey Person",
    })
    await createTestEventParticipant(tracker, kysely, {
      event_id: eventId,
      profile_id: profile.id,
      attendance_status: "attended",
    })
    return profile.id
  }

  const answer = (id: string, input: unknown = answers) =>
    saveSurveySubmission({ id }, eventId, input, {
      loadSurvey: async () => survey,
      now: nextDay,
    })

  beforeEach(async () => {
    const event = await createTestEvent(tracker, kysely, {
      title: "Survey event",
      event_status: "Completed",
      time_event_start: "2026-12-09T22:00:00.000Z",
      time_event_end: ended.toISOString(),
    })
    eventId = event.id
    profileId = await newPerson()

    surveyWasEnabled = await isSurveyEnabled()
    await setSurveyEnabled({ enabled: true, profileId: undefined })
  })

  afterEach(async () => {
    await setSurveyEnabled({ enabled: surveyWasEnabled, profileId: undefined })
    await cleanupAfterTest(tracker, kysely)
  })

  it("gives the answers as sent, in the survey's order, with the texts the person saw", async () => {
    // Sent in another order than the survey asks them.
    await answer(profileId, [...answers].reverse())

    const own = await getOwnSurveyAnswers(eventId, { id: profileId })

    expect(own).toEqual({
      eventTitle: "Survey event",
      submittedAt: expect.any(Date),
      answers: [
        {
          questionText: "Que nota você dá para a festa?",
          answerType: "rating",
          rating: 5,
          choiceLabels: null,
          text: null,
          comment: "Linda",
        },
        {
          questionText: "Como você soube da festa?",
          answerType: "single",
          rating: null,
          choiceLabels: ["Amigos"],
          text: null,
          comment: null,
        },
      ],
    })
  })

  it("keeps giving them once the survey is closed and switched off", async () => {
    await answer(profileId)
    await setSurveyEnabled({ enabled: false, profileId: undefined })

    const own = await getOwnSurveyAnswers(eventId, { id: profileId })

    expect(own?.answers).toHaveLength(2)
  })

  it("gives a submission with no answer as an empty list", async () => {
    await answer(profileId, [{ questionKey: "nota-geral", rating: 3 }])
    await kysely
      .deleteFrom("survey_answers")
      .where("submission_id", "in", (eb) =>
        eb
          .selectFrom("survey_submissions")
          .select("id")
          .where("profile_id", "=", profileId),
      )
      .execute()

    const own = await getOwnSurveyAnswers(eventId, { id: profileId })

    expect(own?.answers).toEqual([])
  })

  it("refuses someone else's answers, even to a person who went to the party", async () => {
    await answer(profileId)
    const other = await newPerson()

    expect(await getOwnSurveyAnswers(eventId, { id: other })).toBeNull()
  })

  it("gives nothing to whoever has not answered, or for an event that does not exist", async () => {
    expect(await getOwnSurveyAnswers(eventId, { id: profileId })).toBeNull()
    expect(
      await getOwnSurveyAnswers(randomUUID(), { id: profileId }),
    ).toBeNull()
  })
})
