import { describe, expect, it } from "vitest"
import * as createEditEvent from "./events/create-edit-event"
import * as viewEvent from "./events/view-event-page/view-event-page"
import * as viewEventParticipant from "./events/view-event-participant/view-event-participant"
import * as dashboard from "./dashboard/dashboard-page"
import * as events from "./events/events-page"
import * as dataviz from "./dataviz/dataviz-page"
import * as feedbacks from "./feedbacks/feedbacks-page"
import * as likertSubmission from "./participants/likert-submission-page"
import * as participants from "./participants/participants-page"
import * as viewProfile from "./participants/view-profile-page"
import * as settings from "./settings/settings-page"

// Every admin page names itself the same way in the browser tab and in the
// breadcrumb, from its own loader data.
type Page = {
  meta: (args: never) => Array<{ title?: string }>
  handle: { trail: (data: never) => Array<{ label: string }> }
}

function titleOf(page: unknown, loaderData?: unknown) {
  const { meta } = page as Page
  return (meta as (args: unknown) => Array<{ title?: string }>)({
    loaderData,
  }).find((tag) => "title" in tag)?.title
}

function trailOf(page: unknown, loaderData?: unknown) {
  const { handle } = page as Page
  return (handle.trail as (data: unknown) => Array<{ label: string }>)(
    loaderData,
  ).map(({ label }) => label)
}

const event = { id: "e1", title: "Festa de Verão" }
const profile = { social_name: "Ana", full_name: "Ana Maria" }

describe("Admin page titles", () => {
  it.each([
    ["dashboard", dashboard, "Admin · Painel | Positiv Party"],
    ["events", events, "Admin · Eventos | Positiv Party"],
    ["profiles", participants, "Admin · Perfis | Positiv Party"],
    ["feedbacks", feedbacks, "Admin · Feedbacks | Positiv Party"],
    ["dataviz", dataviz, "Admin · Números | Positiv Party"],
    ["settings", settings, "Admin · Configurações | Positiv Party"],
  ])("titles the %s section", (_, page, title) => {
    expect(titleOf(page)).toBe(title)
    expect(trailOf(page)).toHaveLength(1)
  })

  it("titles an event after its title", () => {
    expect(titleOf(viewEvent, { event })).toBe(
      "Admin · Eventos · Festa de Verão | Positiv Party",
    )
    expect(trailOf(viewEvent, { event })).toEqual(["Eventos", "Festa de Verão"])
  })

  it("titles the event form after what it does", () => {
    expect(titleOf(createEditEvent, { event: undefined })).toBe(
      "Admin · Eventos · Criar evento | Positiv Party",
    )
    expect(titleOf(createEditEvent, { event })).toBe(
      "Admin · Eventos · Festa de Verão · Editar | Positiv Party",
    )
  })

  it("titles an event's participant after the event and the person", () => {
    expect(
      trailOf(viewEventParticipant, {
        eventId: "e1",
        profile,
        eventParticipant: { event_title: "Festa de Verão" },
      }),
    ).toEqual(["Eventos", "Festa de Verão", "Ana"])
  })

  it("titles a profile and its Likert answers after the person", () => {
    expect(trailOf(viewProfile, { profile })).toEqual(["Perfis", "Ana"])
    expect(
      trailOf(likertSubmission, { profileId: "p1", name: "Ana" }),
    ).toEqual(["Perfis", "Ana", "Escala de Likert"])
  })

  it("still titles a page whose loader failed", () => {
    expect(titleOf(viewEvent)).toBe("Admin · Eventos | Positiv Party")
    expect(trailOf(viewProfile)).toEqual(["Perfis"])
  })
})

// Every route under the admin layout, read from the route config, so a page
// added later without a handle fails here instead of showing no path and no
// tab title.
type RouteNode = { file: string; children?: RouteNode[] }
const pageModules = import.meta.glob<Record<string, unknown>>(
  ["./**/*.tsx", "!./**/*.test.tsx"],
  { eager: true },
)
// Only redirect, so they never render a title.
const REDIRECT_ONLY = [
  "pages/redirect/admin-participants-redirect-page.tsx",
]

async function adminPages() {
  const routes = (await import("~/routes")).default as RouteNode[]
  const find = (nodes: RouteNode[]): RouteNode | undefined =>
    nodes.reduce<RouteNode | undefined>(
      (found, node) =>
        found ??
        (node.file === "pages/admin/layout.tsx"
          ? node
          : find(node.children ?? [])),
      undefined,
    )
  const files = (nodes: RouteNode[]): string[] =>
    nodes.flatMap((node) => [node.file, ...files(node.children ?? [])])
  return files(find(routes)?.children ?? []).filter(
    (file) => !REDIRECT_ONLY.includes(file),
  )
}

describe("Every admin page", () => {
  it("names its path and its tab title", async () => {
    const pages = await adminPages()
    expect(pages.length).toBeGreaterThan(5)

    const missing = pages.filter((file) => {
      const page = pageModules[file.replace("pages/admin/", "./")]
      return (
        typeof (page?.handle as { trail?: unknown } | undefined)?.trail !==
          "function" || typeof page?.meta !== "function"
      )
    })
    expect(missing).toEqual([])
  })
})
