import { UsersIcon } from "@sanity/icons/Users"
import { defineArrayMember, defineField, defineType } from "sanity"

export const founders = defineType({
  name: "founders",
  title: "Quem faz a Positiv",
  type: "object",
  icon: UsersIcon,
  fields: [
    defineField({
      name: "title",
      title: "Título",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "people",
      title: "Pessoas",
      type: "array",
      of: [defineArrayMember({ type: "reference", to: [{ type: "person" }] })],
      validation: (rule) => rule.required().min(1).unique(),
    }),
  ],
})
