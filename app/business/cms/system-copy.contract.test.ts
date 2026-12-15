import { describe, expect, it } from "vitest"
import { createProductionReadClient } from "./production-read-client.server"
import { systemCopyContract, systemCopyQuery } from "./system-copy"
import { SYSTEM_COPY_PAGES, surveySystemCopyPage } from "./system-copy-pages"

// A document the post-event-survey-copy migration creates in production once
// the app that reads it is live. Until then the site shows the code copy; the
// commit that deletes the migration takes the document out of this list.
const AWAITING_MIGRATION: readonly string[] = [surveySystemCopyPage.documentId]

describe.each(SYSTEM_COPY_PAGES.map((page) => [page.title, page] as const))(
  "the published %s system copy in production",
  (_title, page) => {
    it("is published with every text valid", async () => {
      const document = await createProductionReadClient().fetch(
        systemCopyQuery(page),
      )

      if (
        AWAITING_MIGRATION.includes(page.documentId) &&
        (document === null || document === undefined)
      ) {
        return
      }

      const result = systemCopyContract(page).safeParse(document)
      expect(result.error?.issues ?? []).toEqual([])
    })
  },
)
