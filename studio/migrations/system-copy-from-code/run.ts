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
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

export function systemCopyDocument(page: SystemCopyPage): SystemCopyDocument {
  return {
    _id: page.documentId,
    _type: page.documentId,
    ...Object.fromEntries(
      Object.entries(page.fields).map(([key, field]) => [
        key,
        field.format === "rich"
          ? markdownToLongPortableText(page.fallback[key])
          : page.fallback[key],
      ]),
    ),
  }
}

// Copies the texts in code into one published document per page. Only creates:
// a document that already exists holds an Editor's text and is left alone.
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
    for (const document of documents) {
      await store.createIfNotExists(document)
    }
  }

  return { dryRun, documents }
}
