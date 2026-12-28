import { fileURLToPath } from "node:url"

import { getCliClient } from "sanity/cli"

import { liveAppDeps, requireLiveApp } from "../live-app"
import { run } from "./run"

const separator = process.argv.indexOf("--")
const args = process.argv.slice(separator === -1 ? 2 : separator + 1)
const here = fileURLToPath(new URL(".", import.meta.url))

await requireLiveApp(args, here, liveAppDeps(here))

const { dryRun, changes, replaced } = await run(args, (dataset) => {
  const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
    dataset,
    useCdn: false,
  })
  return {
    replaceIfEqual: async (id, wanted) => {
      const document = await client.getDocument(id)
      if (!document) return false
      const set = Object.fromEntries(
        Object.entries(wanted)
          .filter(([key, { from }]) => document[key] === from)
          .map(([key, { to }]) => [key, to]),
      )
      if (Object.keys(set).length > 0) await client.patch(id).set(set).commit()
      return true
    },
  }
})

console.log(JSON.stringify(changes, null, 2))
console.log(
  dryRun
    ? "Dry run: nothing was written. Add --no-dry-run to replace the old texts."
    : replaced.length === 0
      ? "No Feedback pós-festa document to update."
      : `Updated, where the old text was still there: ${replaced.join(", ")}.`,
)
