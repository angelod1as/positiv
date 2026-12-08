import { LaunchIcon } from "@sanity/icons/Launch"
import { defineField, defineType } from "sanity"

import { hrefRule } from "./rich-text"
import { targetProblem } from "./site-link"

const styles = [
  { title: "Principal", value: "primary" },
  { title: "Secundário", value: "secondary" },
]

const styleNames: Record<string, string> = {
  primary: "principal",
  secondary: "secundário",
}

// A Botão inside a page text: it leads where a site link does, to a Page or to
// an address.
export const textButton = defineType({
  name: "textButton",
  title: "Botão",
  type: "object",
  icon: LaunchIcon,
  fields: [
    defineField({
      name: "label",
      title: "Texto",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "page",
      title: "Página",
      description: "Uma página publicada do site. Deixe vazio se usar um endereço.",
      type: "reference",
      to: [{ type: "page" }],
    }),
    defineField({
      name: "url",
      title: "Endereço",
      description:
        "Deixe vazio se escolher uma página. Começando com / (por exemplo /eventos) ou com https://",
      type: "url",
      validation: hrefRule,
    }),
    defineField({
      name: "style",
      title: "Estilo",
      description:
        "Principal é cheio, Secundário tem só o contorno. A cor acompanha o fundo.",
      type: "string",
      options: { list: styles, layout: "radio", direction: "horizontal" },
      initialValue: "primary",
      validation: (rule) => rule.required(),
    }),
  ],
  validation: (rule) =>
    rule.custom<{ page?: unknown; url?: string }>(
      (button) => targetProblem(button) ?? true,
    ),
  preview: {
    select: {
      title: "label",
      style: "style",
      url: "url",
      pageTitle: "page.title",
    },
    prepare: ({ title, style, url, pageTitle }) => ({
      title: title || "Botão sem texto",
      subtitle: [`Botão ${styleNames[style] ?? "sem estilo"}`, url ?? pageTitle]
        .filter(Boolean)
        .join(", "),
    }),
  },
})
