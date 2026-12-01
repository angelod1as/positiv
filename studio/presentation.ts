import {
  defineDocuments,
  defineLocations,
  type DocumentLocationResolvers,
  type PresentationPluginOptions,
} from "sanity/presentation"

import { SYSTEM_COPY_PAGES } from "../app/business/cms/system-copy-pages"
import paths from "../app/lib/paths"

const {
  preview: { SYSTEM_COPY_PREVIEW, LIKERT_ANSWER_PREVIEW },
} = paths

// The screens, beyond the text preview, where a page's system copy can be seen
// for real in the Presentation tool — without signing in, in draft mode only.
const systemCopyScreens: Record<string, { title: string; href: string }[]> = {
  likert: [{ title: "Tela de responder", href: LIKERT_ANSWER_PREVIEW }],
}

const systemCopyLocations: DocumentLocationResolvers = Object.fromEntries(
  SYSTEM_COPY_PAGES.map((page) => [
    page.documentId,
    defineLocations({
      message: "Textos do sistema: veja como aparecem nas telas abaixo",
      tone: "positive",
      locations: [
        { title: "Prévia de textos", href: SYSTEM_COPY_PREVIEW(page.slug) },
        ...(systemCopyScreens[page.slug] ?? []),
      ],
    }),
  ]),
)

export const previewOrigin =
  process.env.SANITY_STUDIO_PREVIEW_ORIGIN || "http://localhost:5173"

// A Page's address is its whole path, so the route only has to fire on the URL;
// the Page is found from the pathname, not the segments. The schema puts no
// limit on address depth, so cover more levels than any realistic page needs.
// A Page nested deeper than this gets no route match and so no Presentation
// document mapping: it still renders, but loses the "Used on" banner and
// open-in-Studio. Raise MAX_PAGE_DEPTH if pages ever go deeper.
const MAX_PAGE_DEPTH = 6
const pageRoutes = [
  "/",
  ...Array.from({ length: MAX_PAGE_DEPTH }, (_, depth) =>
    Array.from({ length: depth + 1 }, (_, segment) => `:s${segment}`).join("/"),
  ).map((pattern) => `/${pattern}`),
]

export const resolve: PresentationPluginOptions["resolve"] = {
  mainDocuments: defineDocuments([
    ...SYSTEM_COPY_PAGES.map((page) => ({
      route: [
        SYSTEM_COPY_PREVIEW(page.slug),
        `${SYSTEM_COPY_PREVIEW(page.slug)}/:screen`,
      ],
      resolve: () => ({
        filter: `_id == $id`,
        params: { id: page.documentId },
      }),
    })),
    {
      route: pageRoutes,
      resolve: ({ path }) => ({
        filter: `_type == "page" && address == $address`,
        params: { address: path },
      }),
    },
  ]),
  locations: {
    ...systemCopyLocations,
    page: defineLocations({
      select: { title: "title", address: "address" },
      resolve: (doc) => ({
        locations: [
          { title: doc?.title || "Página", href: doc?.address || "/" },
        ],
      }),
    }),
    siteSettings: defineLocations({
      message: "Aparece em todas as páginas do site",
      tone: "positive",
      locations: [{ title: "Página inicial", href: "/" }],
    }),
  },
}
