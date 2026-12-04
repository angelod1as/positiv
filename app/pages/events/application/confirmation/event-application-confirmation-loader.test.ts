import { redirect } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Route } from "./+types/event-application-confirmation-page"
import { loader } from "./event-application-confirmation-page"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/lib/supabase/db.server", () => ({
  db: {
    selectFrom: vi.fn(),
  },
}))

vi.mock("~/business/cms/system-copy.server", () => ({
  loadSystemCopy: vi.fn().mockResolvedValue({ copy: {}, live: null }),
}))

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>()
  return {
    ...actual,
    redirect: vi.fn(),
  }
})

import { getUserContext } from "~/business/auth/auth.server"
import { db } from "~/lib/supabase/db.server"

const mockGetUserContext = vi.mocked(getUserContext)
const mockKysely = vi.mocked(db)
const mockRedirect = vi.mocked(redirect)

const mockApplication = (row: { id: string } | undefined) => {
  const executeTakeFirst = vi.fn().mockResolvedValue(row)
  const where = vi.fn()
  where.mockReturnValue({ where, executeTakeFirst })
  mockKysely.selectFrom = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({ where }),
  })
  return { executeTakeFirst, where }
}

const runLoader = (
  params: { id?: string } = { id: "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c" },
) =>
  loader({
    request: new Request("http://localhost"),
    params: params as Route.LoaderArgs["params"],
  } as Route.LoaderArgs)

const withProfile = (profileId: string | null) => {
  mockGetUserContext.mockResolvedValue({
    currentProfile: profileId ? { id: profileId } : null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any)
}

describe("event application confirmation loader", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("redirects to the dashboard when there is no event id", async () => {
    withProfile("profile-id")
    mockApplication({ id: "application-id" })

    await runLoader({})

    expect(mockRedirect).toHaveBeenCalledWith("/dashboard")
  })

  it("redirects to the dashboard when there is no profile", async () => {
    withProfile(null)
    mockApplication({ id: "application-id" })

    await runLoader()

    expect(mockRedirect).toHaveBeenCalledWith("/dashboard")
  })

  it("redirects to the dashboard when the person has not applied", async () => {
    withProfile("profile-id")
    mockApplication(undefined)

    await runLoader()

    expect(mockRedirect).toHaveBeenCalledWith("/dashboard")
  })

  it("renders the page for someone who applied to this event", async () => {
    withProfile("profile-id")
    const { where } = mockApplication({ id: "application-id" })

    await expect(runLoader()).resolves.toEqual({
      systemCopy: { copy: {}, live: null },
    })

    expect(mockRedirect).not.toHaveBeenCalled()
    expect(where).toHaveBeenCalledWith(
      "event_id",
      "=",
      "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c",
    )
    expect(where).toHaveBeenCalledWith("profile_id", "=", "profile-id")
    expect(where).toHaveBeenCalledWith("is_user_applied", "=", true)
  })
})
