import { getCliClient } from "sanity/cli"

import { run } from "./run"

const separator = process.argv.indexOf("--")

const { dryRun, written, quiz } = await run(
  process.argv.slice(separator === -1 ? 2 : separator + 1),
  (dataset) => {
    const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
      dataset,
      useCdn: false,
    })
    return {
      read: (id) => client.getDocument(id).then((document) => document ?? null),
      setQuiz: async (id, items) => {
        const document = await client.getDocument(id)
        if (!document || document.quiz !== undefined) return false
        try {
          await client
            .patch(id)
            .ifRevisionId(document._rev)
            .setIfMissing({ quiz: items })
            .commit()
        } catch (error) {
          // Changed since the read: an Editor got there first, so leave it.
          if ((error as { statusCode?: number }).statusCode === 409) return false
          throw error
        }
        return true
      },
    }
  },
)

console.log(JSON.stringify(quiz.map(({ key, question }) => ({ key, question })), null, 2))
console.log(
  written.length === 0
    ? "Nothing to write: the Regras already have a quiz, or do not exist."
    : dryRun
      ? `Dry run: nothing was written. Add --no-dry-run to write the quiz into: ${written.join(", ")}.`
      : `Wrote the quiz into: ${written.join(", ")}.`,
)
