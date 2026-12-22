import { parseArgs } from "node:util"

import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { POST_EVENT_SURVEY_ID } from "../../singletons"

// Where the Pesquisa pós-festa texts lived, under Sistema, before they moved
// into the survey itself (WEB-161).
export const OLD_COPY_ID = "systemCopyPostEventSurvey"

type Document = Record<string, unknown>

export type Plan = {
  // Fields to set where the survey has none yet.
  patches: { id: string; set: Document }[]
  // Drafts to start, created only if still absent.
  creates: Document[]
  deletes: string[]
}

export type Store = {
  read(id: string): Promise<Document | null>
  // Creates each draft if absent, sets each patch only where the field is
  // still missing, and deletes, in one transaction: the texts are never gone from both places at once.
  apply(plan: Plan): Promise<void>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

const TEXT_KEYS = Object.keys(surveySystemCopyPage.fields)

const draft = (id: string) => `drafts.${id}`

// What the survey lacks of the old document: each text it has not written,
// and the old introduction as its opening when it has none.
function missingFrom(survey: Document, old: Document): Document {
  const set: Document = Object.fromEntries(
    TEXT_KEYS.filter((key) => survey[key] == null && old[key] != null).map(
      (key) => [key, old[key]],
    ),
  )
  if (survey.opening == null && old.intro != null) {
    set.opening = { body: old.intro }
  }
  return set
}

// The Pesquisa pós-festa texts move from their Sistema document into the
// survey, after its questions, and the text before the questions becomes the
// survey's opening. Then the old document goes. Whatever the survey already
// has is kept, so a second run changes nothing.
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

  const [old, oldDraft, survey, surveyDraft] = await Promise.all(
    [OLD_COPY_ID, draft(OLD_COPY_ID), POST_EVENT_SURVEY_ID, draft(POST_EVENT_SURVEY_ID)].map(
      (id) => store.read(id),
    ),
  )

  const plan: Plan = { patches: [], creates: [], deletes: [] }
  if (!old && !oldDraft) return { dryRun, plan }

  if (!survey) {
    throw new Error(
      "Publish the Pesquisa pós-festa first: its texts would have nowhere to go.",
    )
  }

  // The published survey takes only published texts: an unpublished edit
  // must never go live through the migration.
  const published = old ? missingFrom(survey, old) : {}
  if (Object.keys(published).length > 0) {
    plan.patches.push({ id: POST_EVENT_SURVEY_ID, set: published })
  }

  // A draft of the survey would drop the texts when published, so it gets
  // them too, with the unpublished edits of the old document when there are.
  if (surveyDraft) {
    const drafted = missingFrom(surveyDraft, oldDraft ?? old ?? {})
    if (Object.keys(drafted).length > 0) {
      plan.patches.push({ id: draft(POST_EVENT_SURVEY_ID), set: drafted })
    }
  } else if (oldDraft) {
    // The old draft is deleted with the rest, so its unpublished edits start
    // a draft of the survey rather than being lost.
    const { _rev, _createdAt, _updatedAt, ...published } = survey
    plan.creates.push({
      ...published,
      _id: draft(POST_EVENT_SURVEY_ID),
      ...missingFrom(survey, oldDraft),
    })
  }

  plan.deletes = [
    ...(old ? [OLD_COPY_ID] : []),
    ...(oldDraft ? [draft(OLD_COPY_ID)] : []),
  ]

  if (!dryRun) await store.apply(plan)
  return { dryRun, plan }
}
