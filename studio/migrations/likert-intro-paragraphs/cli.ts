import { getCliClient } from "sanity/cli"

import { run } from "./run"

const separator = process.argv.indexOf("--")

const { dryRun, converted } = await run(
  process.argv.slice(separator === -1 ? 2 : separator + 1),
  (dataset) => {
    const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
      dataset,
      useCdn: false,
    })
    return {
      read: (id) => client.getDocument(id).then((document) => document ?? null),
      setIntro: async (id, text, blocks) => {
        const document = await client.getDocument(id)
        if (document?.answerIntro !== text) return false
        await client
          .patch(id)
          .ifRevisionId(document._rev)
          .set({ answerIntro: blocks })
          .commit()
        return true
      },
    }
  },
)

console.log(JSON.stringify(converted, null, 2))
console.log(
  converted.length === 0
    ? "Nothing to convert: the introduction is already formatted."
    : dryRun
      ? "Dry run: nothing was written. Add --no-dry-run to convert the introduction."
      : `Converted the introduction of: ${converted.map(({ id }) => id).join(", ")}.`,
)
