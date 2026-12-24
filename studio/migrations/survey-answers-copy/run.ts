import { parseArgs } from "node:util"

import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { systemCopyDocument } from "../../seed/system-copy-document"

export type Store = {
  // Sets only the fields the document lacks, so an Editor's text is never
  // overwritten; does nothing when the document is missing. Says whether the
  // document exists.
  fillMissing(id: string, fields: Record<string, unknown>): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

const KEYS = ["answersTitle", "answersIntro", "answersEmpty"] as const

// The Suas respostas page's three texts, written from their code copy the way
// the Studio stores them.
export const SURVEY_ANSWERS_TEXTS = Object.fromEntries(
  KEYS.map((key) => [key, systemCopyDocument(surveySystemCopyPage)[key]]),
)

// The Pesquisa pós-festa document gained the texts of the page where a person
// reads their own answers. They are written into the published document and
// its draft, where missing, so a second run changes nothing.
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
    const id = surveySystemCopyPage.documentId
    for (const target of [id, `drafts.${id}`]) {
      if (await store.fillMissing(target, SURVEY_ANSWERS_TEXTS)) filled.push(target)
    }
  }

  return { dryRun, texts: SURVEY_ANSWERS_TEXTS, filled }
}
