// Relative imports, not the ~ alias: the Studio package imports this module to
// generate its system copy documents, and its build cannot resolve ~.
import {
  likertAnswerSystemCopy,
  likertHistorySystemCopy,
} from "../../copy/system/likert"
import paths from "../../lib/paths"

export type SystemCopyFormat = "plain" | "rich"

export type SystemCopyField = {
  readonly title: string
  readonly description: string
  readonly format: SystemCopyFormat
  readonly variables: readonly string[]
}

export type SystemCopyScreen = { readonly title: string; readonly path: string }

export type SystemCopyPage<Key extends string = string> = {
  readonly documentId: `systemCopy${string}`
  readonly title: string
  readonly slug: string
  readonly screens: readonly SystemCopyScreen[]
  readonly fallback: Readonly<Record<Key, string>>
  readonly fields: Readonly<Record<Key, SystemCopyField>>
}

// An area groups the pages of one part of the site under "Sistema" in the
// Studio, one document per page.
export type SystemCopyArea = {
  readonly id: string
  readonly title: string
  readonly pages: readonly SystemCopyPage[]
}

const plain = (title: string, description: string): SystemCopyField => ({
  title,
  description,
  format: "plain",
  variables: [],
})

export const likertAnswerSystemCopyPage = {
  documentId: "systemCopyLikertAnswer",
  title: "Responder",
  slug: "likert-responder",
  screens: [
    { title: "Tela de responder", path: paths.preview.LIKERT_ANSWER_PREVIEW },
  ],
  fallback: likertAnswerSystemCopy,
  fields: {
    answerIntro: plain(
      "Texto antes das perguntas",
      "Aparece no topo da tela de responder, antes da primeira afirmação.",
    ),
    beforeApplying: plain(
      "Aviso antes da inscrição",
      "Aparece na tela de responder quando a pessoa chega pela inscrição de um evento.",
    ),
    unavailable: plain(
      "Escala indisponível",
      "Aparece quando a escala não está publicada ou não pôde ser lida.",
    ),
    scaleChanged: plain(
      "Escala mudou",
      "Aparece ao enviar, quando as afirmações mudaram enquanto a pessoa respondia.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof likertAnswerSystemCopy>

export const likertHistorySystemCopyPage = {
  documentId: "systemCopyLikertHistory",
  title: "Histórico",
  slug: "likert-historico",
  screens: [],
  fallback: likertHistorySystemCopy,
  fields: {
    sent: plain(
      "Confirmação de envio",
      "Aparece no histórico logo depois que a pessoa envia as respostas.",
    ),
    historyIntro: plain(
      "Introdução do histórico",
      "Aparece no topo do histórico de envios, em /conta/escala.",
    ),
    empty: plain(
      "Histórico vazio",
      "Aparece no histórico quando a pessoa ainda não respondeu a escala.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof likertHistorySystemCopy>

export const SYSTEM_COPY_AREAS: readonly SystemCopyArea[] = [
  {
    id: "likert",
    title: "Escala de Likert",
    pages: [likertAnswerSystemCopyPage, likertHistorySystemCopyPage],
  },
]

export const SYSTEM_COPY_PAGES: readonly SystemCopyPage[] =
  SYSTEM_COPY_AREAS.flatMap((area) => area.pages)
