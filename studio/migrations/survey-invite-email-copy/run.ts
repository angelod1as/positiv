import { parseArgs } from "node:util"

import { surveyInviteMailContent } from "../../../app/copy/emails/survey-invite"
import { EMAIL_TEMPLATES_ID } from "../../singletons"

export type Store = {
  read(id: string): Promise<Record<string, unknown> | null>
  // Adds the copy only while the document still has none, so an Editor's text
  // written since the read is never overwritten. Says whether it wrote.
  addSurveyInvite(
    id: string,
    content: typeof surveyInviteMailContent,
  ): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

// The E-mails singleton gained the post-event survey e-mail (WEB-132). This
// writes its baseline copy where the singleton has none, so the Editors find
// text to edit; copy already there is left alone, and a second run changes
// nothing.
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
  const added: string[] = []

  for (const id of [EMAIL_TEMPLATES_ID, `drafts.${EMAIL_TEMPLATES_ID}`]) {
    const document = await store.read(id)
    if (!document || document.surveyInvite !== undefined) continue

    if (dryRun || (await store.addSurveyInvite(id, surveyInviteMailContent))) {
      added.push(id)
    }
  }

  return { dryRun, added }
}
