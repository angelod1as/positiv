import { parseArgs } from "node:util"

import {
  type ParagraphBlock,
  paragraphBlocks,
} from "../../../app/business/cms/paragraphs"
import { LIKERT_SCALE_ID } from "../../singletons"

export type Store = {
  read(id: string): Promise<Record<string, unknown> | null>
  // Writes the blocks only while the introduction is still this text, so an
  // Editor's change made since the read is never overwritten. Says whether it
  // wrote.
  setIntro(id: string, text: string, blocks: ParagraphBlock[]): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

// The Escala de Likert's introduction became formatted text: the plain text
// already saved becomes its paragraphs, word for word. Formatted text is left
// alone, so a second run changes nothing.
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
  const converted: { id: string; blocks: ParagraphBlock[] }[] = []

  for (const id of [LIKERT_SCALE_ID, `drafts.${LIKERT_SCALE_ID}`]) {
    const intro = (await store.read(id))?.answerIntro
    if (typeof intro !== "string") continue

    const blocks = paragraphBlocks(intro)
    if (dryRun || (await store.setIntro(id, intro, blocks))) {
      converted.push({ id, blocks })
    }
  }

  return { dryRun, converted }
}
