// Relative imports, not the ~ alias: the Studio package imports this module to
// generate its "Sistema" documents, and its build cannot resolve ~.
import { likertSystemCopy } from "../../copy/system/likert"
import paths from "../../lib/paths"

// Plain text renders as written; rich text is Portable Text in the Studio and
// Markdown in the code fallback, both limited to bold, italic and links.
export type SystemCopyFormat = "plain" | "rich"

export type SystemCopyField = {
  readonly title: string
  readonly description: string
  readonly format: SystemCopyFormat
  readonly variables: readonly string[]
}

// A real screen of the page, drawn with a sample participant in the Studio's
// Presentation tool, besides the text preview every page gets.
export type SystemCopyScreen = { readonly title: string; readonly path: string }

export type SystemCopyPage<Key extends string = string> = {
  readonly documentId: `systemCopy${string}`
  readonly title: string
  readonly slug: string
  readonly screens: readonly SystemCopyScreen[]
  readonly fallback: Readonly<Record<Key, string>>
  readonly fields: Readonly<Record<Key, SystemCopyField>>
}

const plain = (title: string, description: string): SystemCopyField => ({
  title,
  description,
  format: "plain",
  variables: [],
})

export const likertSystemCopyPage = {
  documentId: "systemCopyLikert",
  title: "Escala de Likert",
  slug: "likert",
  screens: [
    { title: "Tela de responder", path: paths.preview.LIKERT_ANSWER_PREVIEW },
  ],
  fallback: likertSystemCopy,
  fields: {
    answerIntro: plain(
      "Texto antes das perguntas",
      "Aparece no topo da tela de responder, antes da primeira afirmação.",
    ),
    beforeApplying: plain(
      "Aviso antes da inscrição",
      "Aparece na tela de responder quando a pessoa chega pela inscrição de um evento.",
    ),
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
    unavailable: plain(
      "Escala indisponível",
      "Aparece quando a escala não está publicada ou não pôde ser lida.",
    ),
    scaleChanged: plain(
      "Escala mudou",
      "Aparece ao enviar, quando as afirmações mudaram enquanto a pessoa respondia.",
    ),
  },
} as const satisfies SystemCopyPage<keyof typeof likertSystemCopy>

export const SYSTEM_COPY_PAGES: readonly SystemCopyPage[] = [
  likertSystemCopyPage,
]
