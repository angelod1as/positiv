import { randomUUID } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { PERMISSIONS } from "~/business/auth/permissions"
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
  getSurveyOverview,
  getSurveyResponse,
  setSurveyAnswerDiscuss,
} from "./survey-results.server"

const anAdmin = {
  id: "00000000-0000-4000-8000-0000000000ad",
  permissions: [PERMISSIONS.ADMIN_PANEL],
}

const notAnAdmin = {
  id: "00000000-0000-4000-8000-0000000000ee",
  permissions: [PERMISSIONS.EVENTS_APPLY_DIRECT],
}

describe("an event's survey results", () => {
  const { tracker, kysely } = setupIntegrationTest()

  let eventId: string

  const aPerson = (full_name: string, social_name: string | null = null) =>
    createTestProfile(tracker, kysely, {
      user_id: null,
      email: `survey-results-${randomUUID()}@test.com`,
      full_name,
      social_name,
    })

  const attend = (
    profileId: string,
    attendance_status: "attended" | "not-attended" = "attended",
    event_id = eventId,
  ) =>
    createTestEventParticipant(tracker, kysely, {
      event_id,
      profile_id: profileId,
      attendance_status,
    })

  // Written straight to the tables: saving is WEB-133's, tested there.
  const answer = async (
    profileId: string,
    submitted_at: string,
    event_id = eventId,
  ) => {
    const submission = await kysely
      .insertInto("survey_submissions")
      .values({ event_id, profile_id: profileId, submitted_at })
      .returning("id")
      .executeTakeFirstOrThrow()

    const answers = await kysely
      .insertInto("survey_answers")
      .values([
        {
          submission_id: submission.id,
          position: 1,
          question_key: "como-soube",
          question_text: "Como você soube da festa?",
          answer_type: "multiple",
          choice_keys: ["amigos", "instagram"],
          choice_labels: ["Amigos", "Instagram"],
        },
        {
          submission_id: submission.id,
          position: 0,
          question_key: "nota-geral",
          question_text: "Que nota você dá para a festa?",
          answer_type: "rating",
          rating: 5,
          comment: "Linda do começo ao fim.",
        },
        {
          submission_id: submission.id,
          position: 2,
          question_key: "sugestao",
          question_text: "Alguma sugestão?",
          answer_type: "text",
          text_answer: "Mais água no bar.",
        },
      ])
      .returning(["id", "question_key"])
      .execute()

    return Object.fromEntries(
      answers.map((row) => [row.question_key, row.id]),
    ) as Record<"nota-geral" | "como-soube" | "sugestao", string>
  }

  beforeEach(async () => {
    tracker.clear()
    const event = await createTestEvent(tracker, kysely, {
      title: "Survey results event",
      event_status: "Completed",
      time_event_start: "2026-12-09T22:00:00.000Z",
      time_event_end: "2026-12-10T05:00:00.000Z",
    })
    eventId = event.id
  })

  afterEach(async () => {
    await cleanupAfterTest(tracker, kysely)
  })

  describe("the overview", () => {
    it("counts who attended and lists who answered, earliest first", async () => {
      const ana = await aPerson("Ana Souza", "Ana")
      const bia = await aPerson("Beatriz Lima")
      const caio = await aPerson("Caio Dias")
      const dani = await aPerson("Daniela Reis")
      await attend(ana.id)
      await attend(bia.id)
      await attend(caio.id)
      await attend(dani.id, "not-attended")
      await answer(bia.id, "2026-12-11T10:00:00.000Z")
      await answer(ana.id, "2026-12-12T10:00:00.000Z")

      const overview = await getSurveyOverview(eventId, anAdmin)

      expect(overview).toEqual({
        attended: 3,
        respondents: [
          {
            profileId: bia.id,
            name: "Beatriz Lima",
            submittedAt: new Date("2026-12-11T10:00:00.000Z"),
            discussCount: 0,
          },
          {
            profileId: ana.id,
            name: "Ana",
            submittedAt: new Date("2026-12-12T10:00:00.000Z"),
            discussCount: 0,
          },
        ],
      })
    })

    it("says how many of a person's answers are marked to discuss", async () => {
      const ana = await aPerson("Ana Souza")
      await attend(ana.id)
      const ids = await answer(ana.id, "2026-12-11T10:00:00.000Z")
      await kysely
        .updateTable("survey_answers")
        .set({ discuss: true })
        .where("id", "in", [ids["nota-geral"], ids.sugestao])
        .execute()

      const overview = await getSurveyOverview(eventId, anAdmin)

      expect(overview?.respondents[0]?.discussCount).toBe(2)
    })

    it("leaves out the answers to another event", async () => {
      const other = await createTestEvent(tracker, kysely, {
        title: "Another event",
        event_status: "Completed",
      })
      const ana = await aPerson("Ana Souza")
      await attend(ana.id, "attended", other.id)
      await answer(ana.id, "2026-12-11T10:00:00.000Z", other.id)

      expect(await getSurveyOverview(eventId, anAdmin)).toEqual({
        attended: 0,
        respondents: [],
      })
    })

    it("refuses whoever is not an admin", async () => {
      const ana = await aPerson("Ana Souza")
      await attend(ana.id)
      await answer(ana.id, "2026-12-11T10:00:00.000Z")

      expect(await getSurveyOverview(eventId, notAnAdmin)).toBeNull()
      expect(await getSurveyOverview(eventId, { id: ana.id })).toBeNull()
      expect(await getSurveyOverview(eventId, null)).toBeNull()
    })
  })

  describe("one person's answers", () => {
    it("gives every answer in the order the person saw the questions", async () => {
      const ana = await aPerson("Ana Souza", "Ana")
      await attend(ana.id)
      const ids = await answer(ana.id, "2026-12-11T10:00:00.000Z")

      const response = await getSurveyResponse(eventId, ana.id, anAdmin)

      expect(response).toEqual({
        name: "Ana",
        submittedAt: new Date("2026-12-11T10:00:00.000Z"),
        answers: [
          {
            id: ids["nota-geral"],
            questionText: "Que nota você dá para a festa?",
            answerType: "rating",
            rating: 5,
            choiceLabels: null,
            text: null,
            comment: "Linda do começo ao fim.",
            discuss: false,
          },
          {
            id: ids["como-soube"],
            questionText: "Como você soube da festa?",
            answerType: "multiple",
            rating: null,
            choiceLabels: ["Amigos", "Instagram"],
            text: null,
            comment: null,
            discuss: false,
          },
          {
            id: ids.sugestao,
            questionText: "Alguma sugestão?",
            answerType: "text",
            rating: null,
            choiceLabels: null,
            text: "Mais água no bar.",
            comment: null,
            discuss: false,
          },
        ],
      })
    })

    it("finds nothing for someone who did not answer", async () => {
      const ana = await aPerson("Ana Souza")
      await attend(ana.id)

      expect(await getSurveyResponse(eventId, ana.id, anAdmin)).toBeNull()
    })

    it("refuses whoever is not an admin, the person included", async () => {
      const ana = await aPerson("Ana Souza")
      await attend(ana.id)
      await answer(ana.id, "2026-12-11T10:00:00.000Z")

      expect(await getSurveyResponse(eventId, ana.id, notAnAdmin)).toBeNull()
      expect(await getSurveyResponse(eventId, ana.id, { id: ana.id })).toBeNull()
      expect(await getSurveyResponse(eventId, ana.id, null)).toBeNull()
    })
  })

  describe("marking an answer to discuss", () => {
    it("marks and unmarks the answer, for every admin to see", async () => {
      const ana = await aPerson("Ana Souza")
      await attend(ana.id)
      const ids = await answer(ana.id, "2026-12-11T10:00:00.000Z")
      const target = { eventId, profileId: ana.id, answerId: ids.sugestao }

      expect(
        await setSurveyAnswerDiscuss({ ...target, discuss: true }, anAdmin),
      ).toBe(true)

      const otherAdmin = { ...anAdmin, id: randomUUID() }
      const marked = await getSurveyResponse(eventId, ana.id, otherAdmin)
      expect(
        marked?.answers.map(({ id, discuss }) => ({ id, discuss })),
      ).toEqual([
        { id: ids["nota-geral"], discuss: false },
        { id: ids["como-soube"], discuss: false },
        { id: ids.sugestao, discuss: true },
      ])

      expect(
        await setSurveyAnswerDiscuss({ ...target, discuss: false }, otherAdmin),
      ).toBe(true)

      const unmarked = await getSurveyResponse(eventId, ana.id, anAdmin)
      expect(unmarked?.answers.every(({ discuss }) => !discuss)).toBe(true)
    })

    it("changes nothing when the answer belongs to someone else", async () => {
      const ana = await aPerson("Ana Souza")
      const bia = await aPerson("Beatriz Lima")
      await attend(ana.id)
      await attend(bia.id)
      await answer(ana.id, "2026-12-11T10:00:00.000Z")
      const biaIds = await answer(bia.id, "2026-12-11T11:00:00.000Z")

      expect(
        await setSurveyAnswerDiscuss(
          {
            eventId,
            profileId: ana.id,
            answerId: biaIds.sugestao,
            discuss: true,
          },
          anAdmin,
        ),
      ).toBe(false)

      const response = await getSurveyResponse(eventId, bia.id, anAdmin)
      expect(response?.answers.every(({ discuss }) => !discuss)).toBe(true)
    })

    it("refuses whoever is not an admin and changes nothing", async () => {
      const ana = await aPerson("Ana Souza")
      await attend(ana.id)
      const ids = await answer(ana.id, "2026-12-11T10:00:00.000Z")
      const target = {
        eventId,
        profileId: ana.id,
        answerId: ids.sugestao,
        discuss: true,
      }

      expect(await setSurveyAnswerDiscuss(target, notAnAdmin)).toBe(false)
      expect(await setSurveyAnswerDiscuss(target, { id: ana.id })).toBe(false)
      expect(await setSurveyAnswerDiscuss(target, null)).toBe(false)

      const response = await getSurveyResponse(eventId, ana.id, anAdmin)
      expect(response?.answers.every(({ discuss }) => !discuss)).toBe(true)
    })
  })
})
