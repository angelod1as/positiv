import { fileURLToPath } from "node:url"

import { getCliClient } from "sanity/cli"

import { liveAppDeps, requireLiveApp } from "../live-app"
import { run } from "./run"

const separator = process.argv.indexOf("--")
const args = process.argv.slice(separator === -1 ? 2 : separator + 1)
const here = fileURLToPath(new URL(".", import.meta.url))

await requireLiveApp(args, here, liveAppDeps(here))

const { dryRun, added } = await run(args, (dataset) => {
  const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
    dataset,
    useCdn: false,
  })
  return {
    read: (id) => client.getDocument(id).then((document) => document ?? null),
    addSurveyInvite: async (id, content) => {
      const document = await client.getDocument(id)
      if (!document || document.surveyInvite !== undefined) return false
      await client
        .patch(id)
        .ifRevisionId(document._rev)
        .setIfMissing({ surveyInvite: content })
        .commit()
      return true
    },
  }
})

console.log(
  added.length === 0
    ? "Nothing to add: the survey e-mail already has its copy."
    : dryRun
      ? `Dry run: nothing was written. Add --no-dry-run to add the survey e-mail copy to: ${added.join(", ")}.`
      : `Added the survey e-mail copy to: ${added.join(", ")}.`,
)
