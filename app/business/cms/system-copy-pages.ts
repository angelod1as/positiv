// Relative imports, not the ~ alias: the Studio package imports this module to
// generate its system copy fields, and its build cannot resolve ~.
import { likertSystemCopy } from "../../copy/system/likert"
import paths from "../../lib/paths"

const {
  dash: {
    account: { LIKERT, LIKERT_ANSWER },
  },
} = paths

// A long text also takes headings and lists.
export type SystemCopyFormat = "plain" | "rich" | "long"

export type SystemCopyField = {
  readonly title: string
  readonly description: string
  readonly format: SystemCopyFormat
  readonly variables: readonly string[]
  readonly section: string
}

// A part of the document, titled after the screen whose texts it holds.
export type SystemCopySection = { readonly title: string; readonly path: string }

export type SystemCopyPage<Key extends string = string> = {
  readonly documentId: string
  // The Studio type of a document the texts join; without it the page gets a
  // document type of its own, named after documentId.
  readonly documentType?: string
  readonly title: string
  readonly sections: Readonly<Record<string, SystemCopySection>>
  readonly fallback: Readonly<Record<Key, string>>
  readonly fields: Readonly<Record<Key, SystemCopyField>>
}

const plain = (
  section: string,
  title: string,
  description: string,
): SystemCopyField => ({
  title,
  description,
  format: "plain",
  variables: [],
  section,
})

export const likertSystemCopyPage = {
  documentId: "likertScale",
  documentType: "likertScale",
  title: "Escala de Likert",
  sections: {
    answer: { title: "Afirmações", path: LIKERT_ANSWER },
    history: { title: "Histórico", path: LIKERT },
  },
  fallback: likertSystemCopy,
  fields: {
    answerIntro: plain(
      "answer",
      "Texto antes das perguntas",
      "No topo da tela, antes da primeira afirmação.",
    ),
    beforeApplying: plain(
      "answer",
      "Aviso antes da inscrição",
      "No topo da tela, só quando a pessoa chega pela inscrição num evento e responder a escala é obrigatório.",
    ),
    unavailable: plain(
      "answer",
      "Escala indisponível",
      "No lugar das afirmações, quando a escala não está publicada ou não pôde ser lida. Também aparece como erro ao enviar.",
    ),
    scaleChanged: plain(
      "answer",
      "Escala mudou",
      "Como erro ao enviar, quando as afirmações mudaram enquanto a pessoa respondia.",
    ),
    sent: plain(
      "history",
      "Confirmação de envio",
      "No topo do histórico, logo depois que a pessoa envia as respostas.",
    ),
    historyIntro: plain(
      "history",
      "Introdução do histórico",
      "No topo do histórico, antes da lista de envios.",
    ),
    empty: plain(
      "history",
      "Histórico vazio",
      "No lugar da lista de envios, quando a pessoa ainda não respondeu a escala.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof likertSystemCopy>

export const SYSTEM_COPY_PAGES: readonly SystemCopyPage[] = [
  likertSystemCopyPage,
]
