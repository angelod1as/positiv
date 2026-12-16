import {
  defineDocuments,
  defineLocations,
  type PresentationPluginOptions,
} from "sanity/presentation"

import {
  authSystemCopyPage,
  sharedSystemCopyPage,
} from "../app/business/cms/system-copy-pages"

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

// The public screens the "Entrar e criar conta" texts appear on. The rest of
// their sections are messages after a redirect, with no screen to preview.
const { sections: authSections } = authSystemCopyPage
const authScreens = [
  authSections.login,
  authSections.forgot,
  authSections.register,
  authSections.confirmEmail,
  authSections.registrationError,
]

// The one public screen of the Textos compartilhados; the rest need a login
// or a link of the person's own.
const sharedScreens = [sharedSystemCopyPage.sections.feedback]
// The age question covers every public page, so it is previewed over the
// homepage, which stays its Page's: the Textos compartilhados only list it.
const sharedLocations = [...sharedScreens, sharedSystemCopyPage.sections.ageGate]

export const resolve: PresentationPluginOptions["resolve"] = {
  mainDocuments: defineDocuments([
    {
      route: authScreens.map((screen) => screen.path),
      filter: `_id == "${authSystemCopyPage.documentId}"`,
    },
    {
      route: sharedScreens.map((screen) => screen.path),
      filter: `_id == "${sharedSystemCopyPage.documentId}"`,
    },
    {
      route: pageRoutes,
      resolve: ({ path }) => ({
        filter: `_type == "page" && address == $address`,
        params: { address: path },
      }),
    },
  ]),
  locations: {
    page: defineLocations({
      select: { title: "title", address: "address" },
      resolve: (doc) => ({
        locations: [
          { title: doc?.title || "Página", href: doc?.address || "/" },
        ],
      }),
    }),
    [authSystemCopyPage.documentId]: defineLocations({
      locations: authScreens.map(({ title, path }) => ({ title, href: path })),
    }),
    [sharedSystemCopyPage.documentId]: defineLocations({
      locations: sharedLocations.map(({ title, path }) => ({
        title,
        href: path,
      })),
    }),
    siteSettings: defineLocations({
      message: "Aparece em todas as páginas do site",
      tone: "positive",
      locations: [{ title: "Página inicial", href: "/" }],
    }),
  },
}
