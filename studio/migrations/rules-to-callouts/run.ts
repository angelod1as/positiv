import { parseArgs } from "node:util"

import { ruleParts } from "../../../app/business/cms/rule-parts"
import { RULES_ID } from "../../singletons"
import { calloutsFromRules, holdsRules } from "./transform"

type Parts = Partial<Record<(typeof ruleParts)[number], unknown[]>>

export type Store = {
  read(id: string): Promise<Record<string, unknown> | null>
  // Writes the parts only while the document is still at this revision, so an
  // Editor's change made since the read is never overwritten. Says whether it
  // wrote.
  write(id: string, revision: string, parts: Parts): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

// Every rule in the Regras Gerais, Acordos and Regras Privadas becomes a
// Callout. A part holding only Callouts is left alone, so a second run changes
// nothing.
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
  const converted: { id: string; parts: Parts }[] = []

  for (const id of [RULES_ID, `drafts.${RULES_ID}`]) {
    const document = await store.read(id)
    if (!document) continue

    const parts: Parts = {}
    for (const part of ruleParts) {
      const items = document[part]
      if (holdsRules(items)) parts[part] = calloutsFromRules(items)
    }
    if (Object.keys(parts).length === 0) continue

    if (dryRun || (await store.write(id, String(document._rev), parts))) {
      converted.push({ id, parts })
    }
  }

  return { dryRun, converted }
}
