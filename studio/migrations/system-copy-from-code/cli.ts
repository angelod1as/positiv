import { getCliClient } from "sanity/cli"

import { run } from "./run"

const separator = process.argv.indexOf("--")

const { dryRun, documents } = await run(
  process.argv.slice(separator === -1 ? 2 : separator + 1),
  (dataset) => {
    const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
      dataset,
      useCdn: false,
    })
    return { createIfNotExists: (document) => client.createIfNotExists(document) }
  },
)

console.log(JSON.stringify(documents, null, 2))
console.log(
  dryRun
    ? "Dry run: nothing was written. Add --no-dry-run to create the documents that do not exist yet."
    : `Created, where missing: ${documents.map((document) => document._id).join(", ")}.`,
)
