import { defineArrayMember, defineType } from "sanity"

import { blockProblem, decorators, link } from "./rich-text"

const styles = [
  { title: "Parágrafo", value: "normal" },
  { title: "Título 1", value: "h2" },
  { title: "Subtítulo 1", value: "subtitle1" },
  { title: "Título 2", value: "h3" },
  { title: "Subtítulo 2", value: "subtitle2" },
  { title: "Título 3", value: "h4" },
  { title: "Subtítulo 3", value: "subtitle3" },
  { title: "Citação", value: "blockquote" },
]

const lists = [
  { title: "Lista com marcadores", value: "bullet" },
  { title: "Lista numerada", value: "number" },
]

export const contentProblem = blockProblem(
  "Só são permitidos parágrafos, títulos, subtítulos, citações e listas, com negrito, itálico e links",
)

export const longRichText = defineType({
  name: "longRichText",
  title: "Texto longo",
  type: "array",
  validation: (rule) => rule.custom(contentProblem),
  of: [
    defineArrayMember({
      type: "block",
      styles,
      lists,
      marks: { decorators, annotations: [link] },
    }),
  ],
})

export const sectionTextProblem = blockProblem(
  "Só são permitidos parágrafos, títulos, subtítulos, citações e listas, com negrito, itálico e links, e botões",
  ["textButton"],
)

// The text of a Texto Section: a long text that may also hold a Botão. Kept
// apart from longRichText, which system copy uses too, where a button has no
// place.
export const sectionText = defineType({
  name: "sectionText",
  title: "Texto da seção",
  type: "array",
  validation: (rule) => rule.custom(sectionTextProblem),
  of: [
    defineArrayMember({
      type: "block",
      styles,
      lists,
      marks: { decorators, annotations: [link] },
    }),
    defineArrayMember({ type: "textButton" }),
  ],
})
