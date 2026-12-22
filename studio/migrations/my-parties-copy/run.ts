import { parseArgs } from "node:util"

import { dashboardSystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { systemCopyDocument } from "../../seed/system-copy-document"

export type Store = {
  // Sets only the fields the document lacks, so an Editor's text is never
  // overwritten; does nothing when the document is missing. Says whether the
  // document exists.
  fillMissing(id: string, fields: Record<string, unknown>): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

const KEYS = ["myPartiesTitle", "myPartiesIntro", "myPartiesEmpty"] as const

// The Minhas festas page's three texts, written from their code copy the way the
// Studio stores them.
export const MY_PARTIES_TEXTS = Object.fromEntries(
  KEYS.map((key) => [key, systemCopyDocument(dashboardSystemCopyPage)[key]]),
)

// The Painel e candidatura document gained the Minhas festas page's texts. They
// are written into the published document and its draft, where missing, so a
// second run changes nothing.
export async function run(
  args: string[],
  connect: (dataset: string) => Store,
) {
  const { values } = parseArgs({
    args,
    options: {
      dataset: { type: "string" },
      "no-dry-run": { type: "boolean", default: false },
    },
  })

  if (!values.dataset) {
    throw new Error(`Pass the dataset explicitly with --dataset. ${usage}`)
  }

  const store = connect(values.dataset)
  const dryRun = !values["no-dry-run"]
  const filled: string[] = []

  if (!dryRun) {
    const id = dashboardSystemCopyPage.documentId
    for (const target of [id, `drafts.${id}`]) {
      if (await store.fillMissing(target, MY_PARTIES_TEXTS)) filled.push(target)
    }
  }

  return { dryRun, texts: MY_PARTIES_TEXTS, filled }
}
