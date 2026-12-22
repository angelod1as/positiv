import { CommentIcon } from "@sanity/icons/Comment"
import { TextIcon } from "@sanity/icons/Text"
import {
  defineArrayMember,
  defineField,
  defineType,
  type PortableTextBlock,
} from "sanity"

import {
  duplicateKeys,
  LIKERT_KEY_PATTERN,
} from "../../../app/business/cms/likert-key"
import { surveySystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { contentProblem } from "../objects/long-rich-text"
import { systemCopyFields, systemCopyFieldsets } from "./system-copy"

// The same kind of key a Likert statement carries: answers are stored
// against it, so it never changes once published.
export function newSurveyKey() {
  return crypto.randomUUID()
}

type Keyed = { key?: string }

type QuestionFields = {
  answerType?: string
  hasComment?: boolean
}

const CHOICE_TYPES = ["single", "multiple"]

const isChoice = (parent: QuestionFields | undefined) =>
  CHOICE_TYPES.includes(parent?.answerType ?? "")

const notBlank = (message: string) => (value: string | undefined) =>
  value !== undefined && value.trim().length === 0 ? message : true

// The key is hidden, so a copied entry is flagged on the entry itself: on a
// long list the editor can see which one to delete.
const uniqueKeyAmong =
  (siblings: (context: { document?: unknown; parent?: unknown }) => unknown) =>
  (
    entry: Keyed | undefined,
    context: { document?: unknown; parent?: unknown },
  ) => {
    const keys = ((siblings(context) as Keyed[] | undefined) ?? [])
      .map((other) => other.key)
      .filter((key): key is string => key !== undefined)
    return entry?.key && duplicateKeys(keys).includes(entry.key)
      ? "Esta entrada é uma cópia de outra. Apague-a e crie de novo."
      : true
  }

const keyField = defineField({
  name: "key",
  title: "Chave",
  type: "string",
  hidden: true,
  initialValue: newSurveyKey,
  validation: (rule) =>
    rule.required().regex(LIKERT_KEY_PATTERN, {
      name: "letras minúsculas, números e hífens",
    }),
})

const ANSWER_TYPES = [
  { value: "rating", title: "Avaliação (1 a 5)" },
  {
    value: "likert",
    title: "Likert (Discordo totalmente a Concordo totalmente)",
  },
  { value: "single", title: "Escolha única" },
  { value: "multiple", title: "Escolhas múltiplas" },
  { value: "text", title: "Texto" },
]

const ANSWER_TYPE_TITLES = Object.fromEntries(
  ANSWER_TYPES.map(({ value, title }) => [value, title]),
)

const options = defineField({
  name: "options",
  title: "Opções",
  description:
    "O que a pessoa pode escolher. Mudou o sentido de uma opção? Apague e crie uma nova.",
  type: "array",
  hidden: ({ parent }) => !isChoice(parent as QuestionFields | undefined),
  validation: (rule) =>
    rule.custom((value: unknown[] | undefined, context) =>
      isChoice(context.parent as QuestionFields | undefined) &&
      (value?.length ?? 0) < 2
        ? "Uma escolha precisa de pelo menos duas opções."
        : true,
    ),
  of: [
    defineArrayMember({
      name: "surveyOption",
      title: "Opção",
      type: "object",
      validation: (rule) =>
        rule.custom(
          // An option's parent is the list it sits in.
          uniqueKeyAmong(({ parent }) => parent),
        ),
      fields: [
        defineField({
          name: "label",
          title: "Texto",
          type: "string",
          validation: (rule) =>
            rule
              .required()
              .custom(notBlank("A opção não pode ficar em branco.")),
        }),
        keyField,
      ],
      preview: { select: { title: "label" } },
    }),
  ],
})

const FORMATTING = "Parágrafos, títulos, listas, negrito, itálico e links."

// The first words of a formatted text, to name it in a list.
const firstLine = (blocks: PortableTextBlock[] | undefined) =>
  (blocks ?? [])
    .flatMap((block) =>
      ((block.children ?? []) as { text?: string }[]).map(
        (span) => span.text ?? "",
      ),
    )
    .join("")
    .trim() || undefined

const textBlock = defineArrayMember({
  name: "surveyTextBlock",
  title: "Bloco de texto",
  type: "object",
  icon: TextIcon,
  fields: [
    defineField({
      name: "title",
      title: "Título",
      description: "Opcional.",
      type: "string",
    }),
    defineField({
      name: "body",
      title: "Texto",
      description: `Aparece numa tela só dele, entre as perguntas. ${FORMATTING}`,
      type: "longRichText",
      // A field's own rules replace its type's, so the content rule comes too.
      validation: (rule) =>
        rule.required().custom<PortableTextBlock[]>(contentProblem),
    }),
  ],
  preview: {
    select: { title: "title", body: "body" },
    prepare: ({ title, body }) => ({
      title: title || firstLine(body as PortableTextBlock[] | undefined),
      subtitle: "Bloco de texto",
    }),
  },
})

const isQuestion = (entry: unknown) =>
  (entry as { _type?: string } | undefined)?._type === "surveyQuestion"

const questions = defineField({
  name: "questions",
  title: "Perguntas",
  description:
    "As perguntas da pesquisa, na ordem em que aparecem, iguais para todas as festas, e os blocos de texto entre elas. Corrigir o texto mantém as respostas ligadas à pergunta — mudou o sentido? apague e crie uma pergunta nova.",
  type: "array",
  validation: (rule) =>
    rule
      .required()
      .custom((value: unknown[] | undefined) =>
        (value ?? []).some(isQuestion)
          ? true
          : "A pesquisa precisa de pelo menos uma pergunta.",
      ),
  of: [
    defineArrayMember({
      name: "surveyQuestion",
      title: "Pergunta",
      type: "object",
      validation: (rule) =>
        rule.custom(
          uniqueKeyAmong(
            ({ document }) =>
              (document as { questions?: unknown } | undefined)?.questions,
          ),
        ),
      fields: [
        defineField({
          name: "text",
          title: "Pergunta",
          type: "text",
          rows: 2,
          validation: (rule) =>
            rule
              .required()
              .custom(notBlank("A pergunta não pode ficar em branco.")),
        }),
        defineField({
          name: "description",
          title: "Texto de apoio",
          description: `Opcional. Aparece embaixo da pergunta, para explicar algo; não é uma resposta. ${FORMATTING}`,
          type: "longRichText",
        }),
        defineField({
          name: "answerType",
          title: "Resposta",
          type: "string",
          options: { list: ANSWER_TYPES, layout: "radio" },
          validation: (rule) => rule.required(),
        }),
        options,
        defineField({
          name: "required",
          title: "Resposta obrigatória",
          type: "boolean",
          initialValue: true,
        }),
        defineField({
          name: "hasComment",
          title: "Tem comentário",
          description: "Uma caixa de texto embaixo da resposta.",
          type: "boolean",
          initialValue: true,
          hidden: ({ parent }) =>
            (parent as QuestionFields | undefined)?.answerType === "text",
        }),
        defineField({
          name: "commentRequired",
          title: "Comentário obrigatório",
          description:
            "Vale mesmo com a resposta opcional: a pessoa pode deixar a resposta em branco, mas só segue depois de comentar.",
          type: "boolean",
          initialValue: false,
          hidden: ({ parent }) => {
            const question = parent as QuestionFields | undefined
            return (
              question?.answerType === "text" || question?.hasComment !== true
            )
          },
        }),
        keyField,
      ],
      preview: {
        select: {
          title: "text",
          answerType: "answerType",
          required: "required",
        },
        prepare: ({ title, answerType, required }) => ({
          title,
          subtitle: [
            ANSWER_TYPE_TITLES[answerType as string] ?? "Sem tipo de resposta",
            required ? "obrigatória" : "opcional",
          ].join(" · "),
        }),
      },
    }),
    textBlock,
  ],
})

const opening = defineField({
  name: "opening",
  title: "Abertura",
  description:
    "Opcional. A primeira tela da pesquisa, antes da primeira pergunta. Vazia, a pesquisa começa direto na pergunta.",
  type: "object",
  fields: [
    defineField({ name: "title", title: "Título", type: "string" }),
    defineField({
      name: "body",
      title: "Texto",
      description: FORMATTING,
      type: "longRichText",
    }),
  ],
})

export const postEventSurvey = defineType({
  name: "postEventSurvey",
  title: "Pesquisa pós-festa",
  type: "document",
  icon: CommentIcon,
  fieldsets: systemCopyFieldsets(surveySystemCopyPage),
  // The texts of the survey's screens come after what it asks.
  fields: [opening, questions, ...systemCopyFields(surveySystemCopyPage)],
  preview: {
    prepare: () => ({ title: "Pesquisa pós-festa" }),
  },
})
