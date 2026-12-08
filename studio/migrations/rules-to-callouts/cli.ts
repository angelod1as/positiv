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
      write: async (id, revision, parts) => {
        try {
          await client.patch(id).ifRevisionId(revision).set(parts).commit()
          return true
        } catch (error) {
          // Only a revision mismatch is a skip; anything else stops the run.
          if ((error as { statusCode?: number }).statusCode !== 409) throw error
          console.error(
            `Skipped ${id}: it changed since it was read. Run the migration again.`,
          )
          process.exitCode = 1
          return false
        }
      },
    }
  },
)

console.log(JSON.stringify(converted, null, 2))
console.log(
  converted.length === 0
    ? "Nothing to convert: the Rules hold only Callouts."
    : dryRun
      ? "Dry run: nothing was written. Add --no-dry-run to convert the Rules."
      : `Converted the Rules of: ${converted.map(({ id }) => id).join(", ")}.`,
)
