import { describe, expect, it } from "vitest"
import { loader } from "./admin-participants-redirect-page"

const profileId = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f"
const submissionId = "aaaaaaaa-1111-4111-8111-111111111111"
const eventId = "3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c"

const redirectFrom = async (splat: string, search = "") => {
  const path = splat ? `/admin/participantes/${splat}` : "/admin/participantes"
  const response = await loader({
    request: new Request(`http://localhost${path}${search}`),
    params: { "*": splat },
    context: {},
  } as unknown as Parameters<typeof loader>[0])

  return {
    status: response.status,
    location: response.headers.get("Location"),
  }
}

describe("old /admin/participantes addresses", () => {
  it.each([
    ["the list", "", "", "/admin/perfis"],
    [
      "the list opening a profile",
      "",
      "?perfil=ana%40example.com",
      "/admin/perfis?perfil=ana%40example.com",
    ],
    ["a profile", profileId, "", `/admin/perfis/${profileId}`],
    [
      "a Likert submission opened from an event",
      `${profileId}/escala/${submissionId}`,
      `?evento=${eventId}`,
      `/admin/perfis/${profileId}/escala/${submissionId}?evento=${eventId}`,
    ],
  ])("permanently redirect %s", async (_, splat, search, location) => {
    expect(await redirectFrom(splat, search)).toEqual({
      status: 301,
      location,
    })
  })
})
