import { fileURLToPath } from "node:url"

import { getCliClient } from "sanity/cli"

import { liveAppDeps, requireLiveApp } from "../live-app"
import { run } from "./run"

const separator = process.argv.indexOf("--")
const args = process.argv.slice(separator === -1 ? 2 : separator + 1)
const here = fileURLToPath(new URL(".", import.meta.url))

await requireLiveApp(args, here, liveAppDeps(here))

const { dryRun, plan } = await run(args, (dataset) => {
  const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
    dataset,
    useCdn: false,
  })
  return {
    read: (id) => client.getDocument(id).then((document) => document ?? null),
    apply: async ({ patches, creates, deletes }) => {
      const transaction = client.transaction()
      for (const document of creates) {
        transaction.createIfNotExists(document as { _id: string; _type: string })
      }
      for (const { id, set } of patches) {
        transaction.patch(id, (patch) => patch.setIfMissing(set))
      }
      for (const id of deletes) transaction.delete(id)
      await transaction.commit()
    },
  }
})

console.log(JSON.stringify(plan, null, 2))
console.log(
  plan.patches.length === 0 &&
  plan.creates.length === 0 &&
  plan.deletes.length === 0
    ? "Nothing to move: the texts are already in the Pesquisa pós-festa."
    : dryRun
      ? "Dry run: nothing was written. Add --no-dry-run to move the texts."
      : `Moved the texts into ${[...plan.patches.map(({ id }) => id), ...plan.creates.map(({ _id }) => _id)].join(", ") || "nothing"} and deleted ${plan.deletes.join(", ")}.`,
)
