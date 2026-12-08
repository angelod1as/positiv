import { UsersIcon } from "@sanity/icons/Users"
import { defineArrayMember, defineField, defineType } from "sanity"

// Deliberately not taught Shorts links: these fields are deprecated, and a new
// video, Short or not, goes in the Vídeo block.
const youtubeLink =
  /^https:\/\/(www\.)?(youtube\.com\/(watch\?v=|embed\/)|youtu\.be\/)[\w-]+/

// The video now lives in its own Vídeo Section; a migration moves the one
// already here. These fields only show while they still hold that video, and
// go away once the migration has run in production.
const movedToVideoBlock =
  "O vídeo agora fica no bloco Vídeo, logo abaixo deste bloco"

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
    defineField({
      name: "videoUrl",
      title: "Vídeo",
      description:
        "Cole o link do vídeo no YouTube, como aparece na barra do navegador ou no botão Compartilhar",
      type: "url",
      deprecated: { reason: movedToVideoBlock },
      hidden: ({ value }) => !value,
      validation: (rule) =>
        rule
          .uri({ scheme: ["https"] })
          .custom<string>((url) =>
            url === undefined || youtubeLink.test(url)
              ? true
              : "Use um link de vídeo do YouTube",
          ),
    }),
    defineField({
      name: "videoTitle",
      title: "Descrição do vídeo",
      description: "Lida por leitores de tela no lugar do vídeo",
      type: "string",
      deprecated: { reason: movedToVideoBlock },
      hidden: ({ value }) => !value,
      validation: (rule) =>
        rule.custom<string>((videoTitle, context) =>
          videoTitle || !(context.parent as { videoUrl?: string })?.videoUrl
            ? true
            : "Descreva o vídeo para leitores de tela",
        ),
    }),
  ],
})
