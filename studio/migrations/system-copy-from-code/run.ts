import { parseArgs } from "node:util"

import {
  SYSTEM_COPY_PAGES,
  type SystemCopyPage,
} from "../../../app/business/cms/system-copy-pages"
import { markdownToLongPortableText } from "../../seed/markdown"

export type SystemCopyDocument = {
  _id: string
  _type: string
} & Record<string, unknown>

export type Store = {
  createIfNotExists(document: SystemCopyDocument): Promise<unknown>
  // Sets only the fields the document lacks; does nothing when it is missing.
  fillMissing(id: string, fields: Record<string, unknown>): Promise<unknown>
  read(id: string): Promise<Record<string, unknown> | null>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

export function systemCopyDocument(page: SystemCopyPage): SystemCopyDocument {
  return {
    _id: page.documentId,
    _type: page.documentType ?? page.documentId,
    ...Object.fromEntries(
      Object.entries(page.fields).map(([key, field]) => [
        key,
        field.format === "plain"
          ? page.fallback[key]
          : markdownToLongPortableText(page.fallback[key]),
      ]),
    ),
  }
}

// Never overwrites: an existing document holds an Editor's text. A page's own
// document is created where it is missing; every document then only gets the
// texts it lacks - a page's new texts, or a joined document's (the Escala de
// Likert's statements) - in the published document and in its draft.
export async function run(
  args: string[],
  connect: (dataset: string) => Store,
  pages: readonly SystemCopyPage[] = SYSTEM_COPY_PAGES,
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
  const documents = pages.map(systemCopyDocument)
  const dryRun = !values["no-dry-run"]

  if (!dryRun) {
    for (const [index, page] of pages.entries()) {
      const document = documents[index]
      if (page.documentType === undefined) {
        await store.createIfNotExists(document)
      }
      const { _id, _type, ...texts } = document
      await store.fillMissing(_id, texts)
      // The draft takes the published text, which may be an Editor's.
      const published = await store.read(_id)
      const draftTexts = Object.fromEntries(
        Object.entries(texts).map(([key, text]) => [
          key,
          published?.[key] ?? text,
        ]),
      )
      await store.fillMissing(`drafts.${_id}`, draftTexts)
    }
  }

  return { dryRun, documents }
}
