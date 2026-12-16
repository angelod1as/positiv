import { describe, expect, it } from "vitest"
import { createProductionReadClient } from "./production-read-client.server"
import { systemCopyContract, systemCopyQuery } from "./system-copy"
import {
  SYSTEM_COPY_PAGES,
  type SystemCopyPage,
  surveySystemCopyPage,
} from "./system-copy-pages"

// Whole documents a migration creates in production once the app that reads
// them is live. Until then the site shows the code copy; the commit that
// deletes the migration takes the document out of this list
// (studio/migrations/post-event-survey-copy).
const AWAITING_DOCUMENT: readonly string[] = [surveySystemCopyPage.documentId]

// Texts whose migration runs in production only after this code is live:
// until then production may lack them, and the site shows their code copy.
// Once present they are held to the contract like any other. Delete each entry
// with the migration that writes it (studio/migrations/age-gate-copy).
const AWAITING_MIGRATION: Readonly<Record<string, readonly string[]>> = {
  systemCopyShared: ["ageGateTitle", "ageGateQuestion"],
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

      if (
        AWAITING_DOCUMENT.includes(page.documentId) &&
        (document === null || document === undefined)
      ) {
        return
      }

      const result = systemCopyContract(withoutAwaited(page, document)).safeParse(
        document,
      )
      expect(result.error?.issues ?? []).toEqual([])
    })
  },
)
