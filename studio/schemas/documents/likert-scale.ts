import { ClipboardIcon } from "@sanity/icons/Clipboard"
import { defineArrayMember, defineField, defineType } from "sanity"

import {
  duplicateKeys,
  LIKERT_KEY_PATTERN,
} from "../../../app/business/cms/likert-key"
import { likertSystemCopyPage } from "../../../app/business/cms/system-copy-pages"
import { systemCopyFields, systemCopyFieldsets } from "./system-copy"

export function newLikertKey() {
  return crypto.randomUUID()
}

type Keyed = { key?: string }

const statements = defineField({
      name: "statements",
      title: "Afirmações",
      description:
        "As afirmações da Escala de Likert, respondidas uma por vez. Podem mudar — perguntas podem ser adicionadas ou removidas — sem perda de dados.",
      fieldset: "answer",
      type: "array",
      validation: (rule) => rule.required().min(1),
      of: [
        defineArrayMember({
          name: "likertStatement",
          title: "Afirmação",
          type: "object",
          validation: (rule) =>
            rule.custom((statement: Keyed | undefined, context) => {
              const keys = (
                (context.document?.statements as Keyed[] | undefined) ?? []
              )
                .map((other) => other.key)
                .filter((key): key is string => key !== undefined)
              return statement?.key &&
                duplicateKeys(keys).includes(statement.key)
                ? "Esta afirmação é uma cópia de outra. Apague-a e crie de novo."
                : true
            }),
          fields: [
            defineField({
              name: "text",
              title: "Texto",
              type: "string",
              validation: (rule) =>
                rule
                  .required()
                  .custom((value: string | undefined) =>
                    value !== undefined && value.trim().length === 0
                      ? "A afirmação não pode ficar em branco."
                      : true,
                  ),
            }),
            // Answers are stored against this key, so editing the text keeps
            // the history attached. Generated on creation, never shown.
            defineField({
              name: "key",
              title: "Chave",
              type: "string",
              hidden: true,
              initialValue: newLikertKey,
              validation: (rule) =>
                rule.required().regex(LIKERT_KEY_PATTERN, {
                  name: "letras minúsculas, números e hífens",
                }),
            }),
          ],
          preview: { select: { title: "text" } },
        }),
      ],
    })

// The statements sit right after the text that introduces them.
const fields = systemCopyFields(likertSystemCopyPage).flatMap((field) =>
  field.name === "answerIntro" ? [field, statements] : [field],
)

export const likertScale = defineType({
  name: "likertScale",
  title: "Escala de Likert",
  type: "document",
  icon: ClipboardIcon,
  fieldsets: systemCopyFieldsets(likertSystemCopyPage),
  fields,
  preview: {
    prepare: () => ({ title: "Escala de Likert" }),
  },
})
