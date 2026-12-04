import { TextIcon } from "@sanity/icons/Text"
import { defineField, defineType, type PortableTextBlock } from "sanity"

import { splitVariables } from "../../../app/business/cms/placeholders"
import {
  SYSTEM_COPY_PAGES,
  type SystemCopyField,
  type SystemCopyPage,
} from "../../../app/business/cms/system-copy-pages"
import { contentProblem } from "../objects/long-rich-text"
import { richTextProblem } from "../objects/rich-text"
import { placeholderText, unknownVariableProblem } from "../placeholder-validation"

const variablesHelp = (variables: readonly string[]) =>
  variables.length === 0
    ? ""
    : ` Variáveis: ${variables.map((name) => `{{${name}}}`).join(", ")}.`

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

  const description = `${field.description}${variablesHelp(field.variables)}`

  if (field.format === "long") {
    return defineField({
      name,
      title: field.title,
      description: `${description} Títulos, listas, negrito, itálico e links.`,
      fieldset: field.section,
      type: "longRichText",
      // A field's own rules replace its type's, so the content rule comes too.
      validation: (rule) =>
        rule
          .required()
          .custom<PortableTextBlock[]>(contentProblem)
          .custom<PortableTextBlock[]>(validation)
          .custom<PortableTextBlock[]>(richSplitProblem),
    })
  }

  return field.format === "plain"
    ? defineField({
        name,
        title: field.title,
        description,
        fieldset: field.section,
        type: "text",
        rows: 3,
        validation: (rule) => rule.required().custom<string>(validation),
      })
    : defineField({
        name,
        title: field.title,
        description: `${description} Negrito, itálico e links.`,
        fieldset: field.section,
        type: "richText",
        validation: (rule) =>
          rule
            .required()
            .custom<PortableTextBlock[]>(richTextProblem)
            .custom<PortableTextBlock[]>(validation)
            .custom<PortableTextBlock[]>(richSplitProblem),
      })
}

export function systemCopyFields(page: SystemCopyPage) {
  return Object.entries(page.fields).map(([name, field]) =>
    fieldFor(name, field),
  )
}

export function systemCopyFieldsets(page: SystemCopyPage) {
  return Object.entries(page.sections).map(([name, section]) => ({
    name,
    title: section.title,
    description: `Aparece em ${section.path}.`,
  }))
}

export function systemCopyType(page: SystemCopyPage) {
  return defineType({
    name: page.documentId,
    title: page.title,
    type: "document",
    icon: TextIcon,
    fieldsets: systemCopyFieldsets(page),
    fields: systemCopyFields(page),
    preview: {
      prepare: () => ({ title: page.title, subtitle: "Textos do sistema" }),
    },
  })
}

export const systemCopyTypes = SYSTEM_COPY_PAGES.filter(
  (page) => page.documentType === undefined,
).map(systemCopyType)
