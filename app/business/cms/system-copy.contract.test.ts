import { describe, expect, it } from "vitest"
import { createProductionReadClient } from "./production-read-client.server"
import { systemCopyContract, systemCopyQuery } from "./system-copy"
import { SYSTEM_COPY_PAGES } from "./system-copy-pages"

describe.each(SYSTEM_COPY_PAGES.map((page) => [page.title, page] as const))(
  "the published %s system copy in production",
  (_title, page) => {
    it("is published with every text valid", async () => {
      const document = await createProductionReadClient().fetch(
        systemCopyQuery(page),
      )

      const result = systemCopyContract(page).safeParse(document)
      expect(result.error?.issues ?? []).toEqual([])
    })
  },
)
