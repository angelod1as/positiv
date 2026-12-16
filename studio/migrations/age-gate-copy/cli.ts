import { fileURLToPath } from "node:url"

import { getCliClient } from "sanity/cli"

import { liveAppDeps, requireLiveApp } from "../live-app"
import { run } from "./run"

const separator = process.argv.indexOf("--")
const args = process.argv.slice(separator === -1 ? 2 : separator + 1)
const here = fileURLToPath(new URL(".", import.meta.url))

await requireLiveApp(args, here, liveAppDeps(here))

const { dryRun, texts, filled } = await run(args, (dataset) => {
  const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
    dataset,
    useCdn: false,
  })
  return {
    fillMissing: async (id, fields) => {
      if (!(await client.getDocument(id))) return false
      await client.patch(id).setIfMissing(fields).commit()
      return true
    },
  }
})

console.log(JSON.stringify(texts, null, 2))
console.log(
  dryRun
    ? "Dry run: nothing was written. Add --no-dry-run to write the texts the documents lack."
    : filled.length === 0
      ? "No Textos compartilhados document to fill in."
      : `Filled in, where missing: ${filled.join(", ")}.`,
)
