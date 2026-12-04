import type {
  GridSlot,
  NoteContext,
} from "~/components/forms/runtime/presentations/grid"
import { fallbackSystemCopy, type SystemCopy as Texts } from "~/business/cms/system-copy"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import {
  type CpfExemptionLinks,
  ExemptionRequest,
  ExemptNotice,
} from "./cpf-exemption-notes"

/**
 * The twelve-column arrangement the two screens had between them, now read as
 * one. The notes are slots rather than text above the form: what the documents
 * are for belongs immediately before the documents are asked for.
 */
type AccountTexts = Texts<keyof typeof accountSystemCopyPage.fields>

export function buildBasicDataLayout({
  cpfExempt = false,
  links = null,
  text = fallbackSystemCopy(accountSystemCopyPage),
}: {
  cpfExempt?: boolean
  links?: CpfExemptionLinks | null
  text?: AccountTexts
} = {}): GridSlot[] {
  const exemption: GridSlot[] = links
    ? [
        {
          kind: "note",
          id: "cpf_exemption",
          render: cpfExempt
            ? <ExemptNotice links={links} />
            : (note: NoteContext) => (
                <ExemptionRequest
                  links={links}
                  pending={text.cpfExemptionPending}
                  {...note}
                />
              ),
        },
      ]
    : []

  return [
    { kind: "question", id: "full_name", span: 5 },
    { kind: "question", id: "social_name", span: 4 },
    { kind: "question", id: "date_of_birth", span: 3 },
    { kind: "question", id: "where_lives", span: 6 },
    { kind: "question", id: "how_came_to_us", span: 6 },
    { kind: "question", id: "phone_is_international", span: 12 },
    { kind: "question", id: "phone", span: 6 },
    { kind: "question", id: "confirm_phone", span: 6 },
    {
      kind: "note",
      id: "documents",
      render: (
        <p className="mt-4 text-sm text-muted-foreground">
          <SystemCopy inline value={text.documentsNotice} />
        </p>
      ),
    },
    ...(cpfExempt
      ? []
      : [{ kind: "question", id: "cpf", span: 4 } satisfies GridSlot]),
    { kind: "question", id: "rg", span: cpfExempt ? 6 : 4 },
    { kind: "question", id: "rg_issuer", span: cpfExempt ? 6 : 4 },
    ...exemption,
    { kind: "question", id: "gender", span: 6 },
    { kind: "question", id: "orientation", span: 6 },
    { kind: "question", id: "pronouns", span: 6 },
    { kind: "question", id: "race_color", span: 6 },
    {
      kind: "note",
      id: "race",
      render: (
        <p className="mt-4 text-sm text-muted-foreground">
          <SystemCopy inline value={text.raceNotice} />
        </p>
      ),
    },
    { kind: "question", id: "places_attended", span: 6 },
    { kind: "question", id: "non_monogamy_since", span: 6 },
  ]
}
