import { describe, expect, it } from "vitest"
import { createProductionReadClient } from "./production-read-client.server"
import { systemCopyContract, systemCopyQuery } from "./system-copy"
import { SYSTEM_COPY_PAGES, type SystemCopyPage } from "./system-copy-pages"
import { surveySystemCopy } from "~/copy/system/survey"

// Texts whose migration runs in production only after this code is live:
// until then production may lack them, and the site shows their code copy.
// Once present they are held to the contract like any other. Delete each entry
// with the migration that writes it (studio/migrations/age-gate-copy,
// studio/migrations/survey-copy-into-survey, studio/migrations/my-parties-copy;
// the survey's Suas respostas texts, studio/migrations/survey-answers-copy).
const AWAITING_MIGRATION: Readonly<Record<string, readonly string[]>> = {
  systemCopyShared: ["ageGateTitle", "ageGateQuestion"],
  postEventSurvey: Object.keys(surveySystemCopy),
  systemCopyDashboard: ["myPartiesTitle", "myPartiesIntro", "myPartiesEmpty"],
}

function withoutAwaited(page: SystemCopyPage, document: unknown): SystemCopyPage {
  const awaited = AWAITING_MIGRATION[page.documentId] ?? []
  const texts = (document ?? {}) as Record<string, unknown>
  const missing = awaited.filter((key) => texts[key] == null)
  return {
    ...page,
    fields: Object.fromEntries(
      Object.entries(page.fields).filter(([key]) => !missing.includes(key)),
    ),
  }
}

describe.each(SYSTEM_COPY_PAGES.map((page) => [page.title, page] as const))(
  "the published %s system copy in production",
  (_title, page) => {
    it("is published with every text valid", async () => {
      const document = await createProductionReadClient().fetch(
        systemCopyQuery(page),
      )

      const result = systemCopyContract(withoutAwaited(page, document)).safeParse(
        document,
      )
      expect(result.error?.issues ?? []).toEqual([])
    })
  },
)
