import { BookIcon } from "@sanity/icons/Book"
import { defineArrayMember, defineField, defineType } from "sanity"

import {
  questionProblems,
  quizProblems,
  type RulesQuizKind,
} from "../../../app/business/cms/rules-quiz"
import { rulesSystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { systemCopyFields, systemCopyFieldsets } from "./system-copy"

function rulesList(
  name: string,
  title: string,
  description: string,
  { optional = false } = {},
) {
  return defineField({
    name,
    title,
    description,
    type: "array",
    of: [
      defineArrayMember({ type: "callout" }),
      defineArrayMember({ type: "rule" }),
    ],
    validation: (rule) => (optional ? rule : rule.required().min(1)),
  })
}

const KIND_TITLES: Record<RulesQuizKind, string> = {
  single: "Resposta única",
  multiple: "Resposta múltipla",
}

type QuizQuestion = {
  key?: string
  kind?: RulesQuizKind
  question?: string
  correctAnswers?: string[]
  incorrectAnswers?: string[]
}

function answerList(name: string, title: string, description: string) {
  return defineField({
    name,
    title,
    description,
    type: "array",
    of: [defineArrayMember({ type: "text", rows: 2 })],
  })
}

const quiz = defineField({
  name: "quiz",
  title: "Teste",
  description:
    "As perguntas do teste, embaralhadas para cada pessoa. A primeira da lista é a de abertura: quem já foi a uma Positiv sempre responde ela, mais duas. Vale a versão publicada: quem já passou continua aprovade quando o teste muda.",
  fieldset: "eventRules",
  type: "array",
  validation: (rule) =>
    rule.required().custom((questions: QuizQuestion[] | undefined) => {
      const problems = quizProblems(questions ?? [])
      return problems.length === 0 ? true : problems.join(" ")
    }),
  of: [
    defineArrayMember({
      name: "rulesQuizQuestion",
      title: "Pergunta",
      type: "object",
      validation: (rule) =>
        rule.custom((value: QuizQuestion | undefined) => {
          if (!value) return true
          const problems = questionProblems({
            question: value.question ?? "",
            kind: value.kind ?? "single",
            answers: {
              correct: value.correctAnswers ?? [],
              incorrect: value.incorrectAnswers ?? [],
            },
          })
          return problems.length === 0 ? true : problems.join(" ")
        }),
      fields: [
        defineField({
          name: "question",
          title: "Pergunta",
          type: "text",
          rows: 3,
          validation: (rule) => rule.required(),
        }),
        defineField({
          name: "kind",
          title: "Formato",
          description:
            "Resposta única: a pessoa escolhe uma opção. Resposta múltipla: marca todas as certas, e nenhuma errada.",
          type: "string",
          initialValue: "single",
          options: {
            list: Object.entries(KIND_TITLES).map(([value, title]) => ({
              value,
              title,
            })),
            layout: "radio",
            direction: "horizontal",
          },
          validation: (rule) => rule.required(),
        }),
        answerList(
          "correctAnswers",
          "Respostas certas",
          "Resposta única tem exatamente uma. Resposta múltipla tem pelo menos duas.",
        ),
        answerList(
          "incorrectAnswers",
          "Respostas erradas",
          "Pelo menos uma. As respostas aparecem embaralhadas.",
        ),
        // Answers in progress and the order a run was dealt are kept against
        // this key, so editing the text never moves anyone's place. Generated
        // on creation, never shown.
        defineField({
          name: "key",
          title: "Chave",
          type: "string",
          hidden: true,
          initialValue: () => crypto.randomUUID(),
          validation: (rule) => rule.required(),
        }),
      ],
      preview: {
        select: { title: "question", kind: "kind" },
        prepare: ({ title, kind }: { title?: string; kind?: RulesQuizKind }) => ({
          title,
          subtitle: kind ? KIND_TITLES[kind] : undefined,
        }),
      },
    }),
  ],
})

// The questions sit right after the notice that they are shuffled.
const pageFields = systemCopyFields(rulesSystemCopyPage).flatMap((field) =>
  field.name === "shuffleNotice" ? [field, quiz] : [field],
)

export const rules = defineType({
  name: "rules",
  title: "Regras",
  type: "document",
  icon: BookIcon,
  fieldsets: systemCopyFieldsets(rulesSystemCopyPage),
  fields: [
    rulesList(
      "generalRules",
      "Regras Gerais",
      "Aparecem no site para todo mundo, onde houver um bloco Regras Gerais, e na candidatura aos eventos.",
    ),
    rulesList(
      "agreements",
      "Acordos",
      "Aparecem no site para todo mundo, onde houver um bloco Acordos, e na candidatura aos eventos.",
    ),
    rulesList(
      "privateRules",
      "Regras Privadas",
      "Só aparecem para quem entrou na conta: na candidatura aos eventos e onde houver um bloco Regras Privadas. Podem ficar vazias enquanto são escritas.",
      { optional: true },
    ),
    ...pageFields,
  ],
  preview: {
    prepare: () => ({ title: "Regras" }),
  },
})
