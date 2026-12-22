import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/business/application/attended-events.server", () => ({
  listAttendedEvents: vi.fn(),
}))

vi.mock("~/business/profile/likert-answers.server", () => ({
  canSeeLikert: vi.fn(),
  showsLikertEntryPoints: vi.fn(),
}))

vi.mock("~/business/profile/likert-submissions.server", () => ({
  listLikertSubmissions: vi.fn(),
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn(),
}))

vi.mock("~/components/organisms/tables/member/my-parties-table", () => ({
  MyPartiesTable: ({ parties }: { parties: { title: string }[] }) => (
    <ul aria-label="tabela">
      {parties.map((party) => (
        <li key={party.title}>{party.title}</li>
      ))}
    </ul>
  ),
}))

import { getUserContext } from "~/business/auth/auth.server"
import { listAttendedEvents } from "~/business/application/attended-events.server"
import {
  canSeeLikert,
  showsLikertEntryPoints,
} from "~/business/profile/likert-answers.server"
import { listLikertSubmissions } from "~/business/profile/likert-submissions.server"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import {
  dashboardSystemCopyPage,
  likertSystemCopyPage,
} from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { likertSystemCopy } from "~/copy/system/likert"
import MyPartiesPage, { loader } from "./my-parties-page"

type PageProps = Parameters<typeof MyPartiesPage>[0]
type LoaderArgs = Parameters<typeof loader>[0]

const currentProfile = { id: "profile-1", permissions: [] }

const dashboardCopy = {
  copy: fallbackSystemCopy(dashboardSystemCopyPage),
  live: null,
}
const likertCopy = { copy: fallbackSystemCopy(likertSystemCopyPage), live: null }

const party = {
  eventId: "e1",
  title: "Festa da Colheita",
  emoji: "🌾",
  startsAt: "2026-12-13T22:00:00.000Z",
  staff: false,
  survey: "answered" as const,
}

const runLoader = () =>
  loader({
    request: new Request("http://localhost/dashboard/minhas-festas"),
    params: {},
  } as unknown as LoaderArgs)

const renderPage = (
  loaderData: Partial<PageProps["loaderData"]>,
  state?: unknown,
) =>
  render(
    <MemoryRouter
      initialEntries={[{ pathname: "/dashboard/minhas-festas", state }]}
    >
      <MyPartiesPage
        {...({
          loaderData: {
            parties: [],
            likert: null,
            systemCopy: dashboardCopy,
            ...loaderData,
          },
        } as PageProps)}
      />
    </MemoryRouter>,
  )

describe("MyPartiesPage loader", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getUserContext).mockResolvedValue({
      currentProfile,
    } as unknown as Awaited<ReturnType<typeof getUserContext>>)
    vi.mocked(listAttendedEvents).mockResolvedValue([party])
    vi.mocked(loadSystemCopy).mockImplementation(async (page) =>
      page === likertSystemCopyPage ? likertCopy : dashboardCopy,
    )
  })

  it("reads the person's own parties and, with the scale required, their submissions", async () => {
    vi.mocked(canSeeLikert).mockResolvedValue(true)
    vi.mocked(showsLikertEntryPoints).mockResolvedValue(true)
    vi.mocked(listLikertSubmissions).mockResolvedValue([
      { id: "b", submittedAt: new Date("2026-11-18T17:00:00.000Z") },
    ])

    expect(await runLoader()).toEqual({
      parties: [party],
      likert: {
        submissions: [{ id: "b", submittedAt: "2026-11-18T17:00:00.000Z" }],
        systemCopy: likertCopy,
      },
      systemCopy: dashboardCopy,
    })
    expect(listAttendedEvents).toHaveBeenCalledWith("profile-1")
    expect(listLikertSubmissions).toHaveBeenCalledWith(
      "profile-1",
      currentProfile,
    )
  })

  it("offers the scale to someone who never answered while it is required", async () => {
    vi.mocked(canSeeLikert).mockResolvedValue(true)
    vi.mocked(showsLikertEntryPoints).mockResolvedValue(true)
    vi.mocked(listLikertSubmissions).mockResolvedValue([])

    expect(await runLoader()).toMatchObject({
      likert: { submissions: [] },
    })
  })

  it("while the scale is reachable by link only, shows it only to who answered it", async () => {
    vi.mocked(canSeeLikert).mockResolvedValue(true)
    vi.mocked(showsLikertEntryPoints).mockResolvedValue(false)
    vi.mocked(listLikertSubmissions).mockResolvedValue([])

    expect(await runLoader()).toMatchObject({ likert: null })

    vi.mocked(listLikertSubmissions).mockResolvedValue([
      { id: "a", submittedAt: new Date("2026-11-18T17:00:00.000Z") },
    ])

    expect(await runLoader()).toMatchObject({
      likert: { submissions: [{ id: "a" }] },
    })
  })

  it("leaves the scale out while it is switched off", async () => {
    vi.mocked(canSeeLikert).mockResolvedValue(false)
    vi.mocked(showsLikertEntryPoints).mockResolvedValue(false)

    expect(await runLoader()).toMatchObject({ likert: null })
    expect(listLikertSubmissions).not.toHaveBeenCalled()
  })
})

describe("MyPartiesPage", () => {
  it("titles the page and lists the parties", () => {
    renderPage({ parties: [party] })

    expect(
      screen.getByRole("heading", { level: 1, name: "Minhas festas" }),
    ).toBeVisible()
    expect(screen.getByText("Festa da Colheita")).toBeVisible()
    expect(
      screen.getByRole("link", { name: /Voltar para os eventos/ }),
    ).toHaveAttribute("href", "/dashboard")
  })

  it("says so when the person never went to a party", () => {
    renderPage({ parties: [] })

    expect(
      screen.getByText(dashboardSystemCopyPage.fallback.myPartiesEmpty),
    ).toBeVisible()
    expect(screen.queryByRole("list", { name: "tabela" })).toBeNull()
  })

  it("shows the scale history while the scale is on", () => {
    renderPage(
      {
        likert: {
          submissions: [{ id: "a", submittedAt: "2026-12-01T17:15:00.000Z" }],
          systemCopy: likertCopy,
        },
      },
      { likertSent: true },
    )

    expect(
      screen.getByRole("heading", { level: 2, name: likertSystemCopy.title }),
    ).toBeVisible()
    expect(screen.getByRole("status")).toHaveTextContent(likertSystemCopy.sent)
  })

  it("has no scale section while the scale is off", () => {
    renderPage({ likert: null })

    expect(
      screen.queryByRole("heading", { name: likertSystemCopy.title }),
    ).toBeNull()
  })
})
