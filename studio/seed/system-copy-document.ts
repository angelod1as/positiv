import type { SystemCopyPage } from "../../app/business/cms/system-copy-pages"
import { markdownToLongPortableText } from "./markdown"

export type SystemCopyDocument = {
  _id: string
  _type: string
} & Record<string, unknown>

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
