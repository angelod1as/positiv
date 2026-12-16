import { fileURLToPath } from "node:url"

import { getCliClient } from "sanity/cli"

import { liveAppDeps, requireLiveApp } from "../live-app"
import { run } from "./run"

const separator = process.argv.indexOf("--")
const args = process.argv.slice(separator === -1 ? 2 : separator + 1)
const here = fileURLToPath(new URL(".", import.meta.url))

await requireLiveApp(args, here, liveAppDeps(here))

const { dryRun, document } = await run(args, (dataset) => {
  const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
    dataset,
    useCdn: false,
  })
  return { createIfNotExists: (created) => client.createIfNotExists(created) }
})

console.log(JSON.stringify(document, null, 2))
console.log(
  dryRun
    ? "Dry run: nothing was written. Add --no-dry-run to create the Pesquisa pós-festa texts where they do not exist yet."
    : `Created, where missing: ${document._id}.`,
)
