import { parseArgs } from "node:util"

import { codeRulesQuiz } from "../../../app/business/cms/rules-quiz"
import { type RulesQuizItem, rulesQuizItems } from "../../../app/business/cms/rules-quiz-items"
import { RULES_ID } from "../../singletons"

export type Store = {
  read(id: string): Promise<Record<string, unknown> | null>
  // Writes the quiz only while the document still has none, so a quiz an
  // Editor wrote since the read is never overwritten. Says whether it wrote.
  setQuiz(id: string, quiz: RulesQuizItem[]): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

// The rules quiz moved from code to the Regras document: the quiz in code is
// written into the published Regras and its draft, where they have no quiz
// yet. A quiz already there is left alone, so a second run changes nothing.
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
  const quiz = rulesQuizItems(codeRulesQuiz())
  const written: string[] = []

  for (const id of [RULES_ID, `drafts.${RULES_ID}`]) {
    const document = await store.read(id)
    if (!document || document.quiz !== undefined) continue

    if (dryRun || (await store.setQuiz(id, quiz))) written.push(id)
  }

  return { dryRun, written, quiz }
}
