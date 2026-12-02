import { TextIcon } from "@sanity/icons/Text"
import { defineField, defineType, type PortableTextBlock } from "sanity"

import { splitVariables } from "../../../app/business/cms/placeholders"
import {
  SYSTEM_COPY_PAGES,
  type SystemCopyField,
  type SystemCopyPage,
} from "../../../app/business/cms/system-copy-pages"
import { placeholderText, unknownVariableProblem } from "../placeholder-validation"

const variablesHelp = (variables: readonly string[]) =>
  variables.length === 0
    ? "Sem variáveis."
    : `Variáveis: ${variables.map((name) => `{{${name}}}`).join(", ")}.`

export function richSplitProblem(value: PortableTextBlock[] | undefined) {
  const [split] = splitVariables(
    (value ?? []) as { children?: { text?: string }[] }[],
  )
  return split === undefined
    ? true
    : `A variável {{${split}}} está com só uma parte formatada. Formate a variável inteira ou nenhuma parte dela.`
}

function fieldFor(name: string, field: SystemCopyField) {
  const validation = (value: string | PortableTextBlock[] | undefined) => {
    if (value !== undefined && placeholderText(value).trim().length === 0) {
      return "O texto não pode ficar em branco."
    }
    return unknownVariableProblem(value, field.variables)
  }

  const description = `${field.description} ${variablesHelp(field.variables)}`

  return field.format === "plain"
    ? defineField({
        name,
        title: field.title,
        description,
        type: "text",
        rows: 3,
        validation: (rule) => rule.required().custom<string>(validation),
      })
    : defineField({
        name,
        title: field.title,
        description: `${description} Negrito, itálico e links.`,
        type: "richText",
        validation: (rule) =>
          rule
            .required()
            .custom<PortableTextBlock[]>(validation)
            .custom<PortableTextBlock[]>(richSplitProblem),
      })
}

export function systemCopyType(page: SystemCopyPage) {
  return defineType({
    name: page.documentId,
    title: page.title,
    type: "document",
    icon: TextIcon,
    fields: Object.entries(page.fields).map(([name, field]) =>
      fieldFor(name, field),
    ),
    preview: {
      prepare: () => ({ title: page.title, subtitle: "Textos do sistema" }),
    },
  })
}

export const systemCopyTypes = SYSTEM_COPY_PAGES.map(systemCopyType)
