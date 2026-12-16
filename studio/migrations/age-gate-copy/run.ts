import { parseArgs } from "node:util"

import { sharedSystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { systemCopyDocument } from "../../seed/system-copy-document"

export type Store = {
  // Sets only the fields the document lacks, so an Editor's text is never
  // overwritten; does nothing when the document is missing. Says whether the
  // document exists.
  fillMissing(id: string, fields: Record<string, unknown>): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

const KEYS = ["ageGateTitle", "ageGateQuestion"] as const

// The age question's two texts, written from their code copy the way the
// Studio stores them.
export const AGE_GATE_TEXTS = Object.fromEntries(
  KEYS.map((key) => [key, systemCopyDocument(sharedSystemCopyPage)[key]]),
)

// The Textos compartilhados gained the age question's title and question. They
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
    const id = sharedSystemCopyPage.documentId
    for (const target of [id, `drafts.${id}`]) {
      if (await store.fillMissing(target, AGE_GATE_TEXTS)) filled.push(target)
    }
  }

  return { dryRun, texts: AGE_GATE_TEXTS, filled }
}
