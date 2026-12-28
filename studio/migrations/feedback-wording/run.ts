import { parseArgs } from "node:util"

import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"

export type Change = { from: string; to: string }

export type Store = {
  // Replaces a field only while it still holds the old text, so a text an
  // Editor rewrote is never overwritten; does nothing when the document is
  // missing. Says whether the document exists.
  replaceIfEqual(id: string, changes: Record<string, Change>): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

const { fallback } = surveySystemCopyPage

// The survey texts that called the form "pesquisa", as they were stored before
// it became "feedback pós-festa", with the text they become.
export const FEEDBACK_WORDING: Record<string, Change> = {
  unavailable: {
    from: "A pesquisa não está disponível agora. Tente de novo mais tarde.",
    to: fallback.unavailable,
  },
  surveyChanged: {
    from: "Não foi possível enviar: a pesquisa mudou enquanto você respondia ou alguma resposta não foi aceita. Recarregue a página e confira suas respostas.",
    to: fallback.surveyChanged,
  },
  notOpen: {
    from: "A pesquisa desta festa ainda não está aberta.",
    to: fallback.notOpen,
  },
  closed: {
    from: "A pesquisa desta festa já foi encerrada. Ela fica aberta por 5 dias depois do fim da festa.",
    to: fallback.closed,
  },
  notAttended: {
    from: "Só quem esteve na festa pode responder esta pesquisa.",
    to: fallback.notAttended,
  },
  answered: {
    from: "Você já respondeu a pesquisa desta festa. Agradecemos!",
    to: fallback.answered,
  },
  answersIntro: {
    from: "O que você respondeu na pesquisa desta festa, com cada pergunta como você viu. Só você vê esta página.",
    to: fallback.answersIntro,
  },
  answersEmpty: {
    from: "Você enviou a pesquisa sem responder nenhuma pergunta.",
    to: fallback.answersEmpty,
  },
}

// The new text of every field that still holds its old text.
export function matchingChanges(
  document: Record<string, unknown>,
  changes: Record<string, Change>,
) {
  return Object.fromEntries(
    Object.entries(changes)
      .filter(([key, { from }]) => document[key] === from)
      .map(([key, { to }]) => [key, to]),
  )
}

// Swaps "pesquisa" for "feedback" in the texts already stored in the survey
// document and its draft. A second run changes nothing.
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
  const replaced: string[] = []

  if (!dryRun) {
    const id = surveySystemCopyPage.documentId
    for (const target of [id, `drafts.${id}`]) {
      if (await store.replaceIfEqual(target, FEEDBACK_WORDING)) {
        replaced.push(target)
      }
    }
  }

  return { dryRun, changes: FEEDBACK_WORDING, replaced }
}
