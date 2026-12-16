import { parseArgs } from "node:util"

import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import {
  type SystemCopyDocument,
  systemCopyDocument,
} from "../../seed/system-copy-document"

export type Store = {
  createIfNotExists(document: SystemCopyDocument): Promise<unknown>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

// The Pesquisa pós-festa texts get their published document from the code
// copy. Only creates: a document that exists holds an Editor's text and is
// left alone, so a second run changes nothing.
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
  const document = systemCopyDocument(surveySystemCopyPage)
  const dryRun = !values["no-dry-run"]

  if (!dryRun) await store.createIfNotExists(document)

  return { dryRun, document }
}
