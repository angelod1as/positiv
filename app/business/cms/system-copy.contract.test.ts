import { describe, expect, it } from "vitest"
import { createProductionReadClient } from "./production-read-client.server"
import { systemCopyContract, systemCopyQuery } from "./system-copy"
import { SYSTEM_COPY_PAGES } from "./system-copy-pages"

describe.each(SYSTEM_COPY_PAGES.map((page) => [page.title, page] as const))(
  "the published %s system copy in production",
  (_title, page) => {
    it("satisfies the system copy contract once it is published", async () => {
      const document = await createProductionReadClient().fetch(
        systemCopyQuery(page),
      )

      // The migration creates it; until it runs the site shows the code copy,
      // which is not a contract breach. Once present, every text must be valid.
      if (document === null || document === undefined) return

      const result = systemCopyContract(page).safeParse(document)
      expect(result.error?.issues ?? []).toEqual([])
    })
  },
)
