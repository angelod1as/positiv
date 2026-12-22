import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("~/business/auth/auth.server", () => ({
  getUserContext: vi.fn(),
}))

vi.mock("~/business/profile/likert-answers.server", () => ({
  canSeeLikert: vi.fn(),
}))

import { getUserContext } from "~/business/auth/auth.server"
import { canSeeLikert } from "~/business/profile/likert-answers.server"
import { loader } from "./likert-page"

type LoaderArgs = Parameters<typeof loader>[0]

const runLoader = async () =>
  (await loader({
    request: new Request("http://localhost/conta/escala"),
    params: {},
  } as unknown as LoaderArgs)) as Response

describe("the old Likert history address", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getUserContext).mockResolvedValue({
      currentProfile: { id: "profile-1", permissions: [] },
    } as unknown as Awaited<ReturnType<typeof getUserContext>>)
  })

  it("opens Minhas festas, where the history now lives", async () => {
    vi.mocked(canSeeLikert).mockResolvedValue(true)

    expect((await runLoader()).headers.get("Location")).toBe(
      "/dashboard/minhas-festas",
    )
  })

  it("sends someone who may not see the scale back to the account", async () => {
    vi.mocked(canSeeLikert).mockResolvedValue(false)

    expect((await runLoader()).headers.get("Location")).toBe("/conta")
  })
})
