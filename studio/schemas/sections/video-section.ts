import { PlayIcon } from "@sanity/icons/Play"
import { createElement } from "react"
import { defineField, defineType } from "sanity"

import {
  youtubeEmbedUrl,
  youtubeThumbnailUrl,
} from "../../../app/lib/helpers/youtube-embed-url"

export const videoSection = defineType({
  name: "videoSection",
  title: "Vídeo",
  description:
    "Um vídeo do YouTube, sempre num quadro horizontal, com título opcional",
  type: "object",
  icon: PlayIcon,
  fields: [
    defineField({
      name: "title",
      title: "Título",
      description: "Opcional",
      type: "string",
    }),
    defineField({
      name: "videoUrl",
      title: "Link do vídeo",
      description:
        "Cole o link do vídeo no YouTube, como aparece na barra do navegador ou no botão Compartilhar. Vídeos verticais (Shorts) aparecem num quadro horizontal",
      type: "url",
      validation: (rule) =>
        rule
          .required()
          .uri({ scheme: ["https"] })
          .custom<string>((url) =>
            url === undefined || youtubeEmbedUrl(url) !== null
              ? true
              : "Use um link de vídeo do YouTube",
          ),
    }),
    defineField({
      name: "videoTitle",
      title: "Descrição do vídeo",
      description: "Lida por leitores de tela no lugar do vídeo",
      type: "string",
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: "title", videoTitle: "videoTitle", videoUrl: "videoUrl" },
    prepare: ({ title, videoTitle, videoUrl }) => {
      const thumbnail = videoUrl ? youtubeThumbnailUrl(videoUrl) : null
      return {
        title: title || videoTitle || "Vídeo",
        subtitle: `Vídeo · ${videoUrl || "sem link"}`,
        media: thumbnail
          ? createElement("img", { src: thumbnail, alt: "" })
          : undefined,
      }
    },
  },
})
