import { TextIcon } from "@sanity/icons/Text"
import { defineField, defineType, type PortableTextBlock } from "sanity"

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
          rule.required().custom<PortableTextBlock[]>(validation),
      })
}

// The fields come from the texts in code, so a text added there shows up here
// with its title, and the site and the Studio never disagree on the names.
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
