import { describe, expect, it, vi } from "vitest"

vi.mock("varlock/env", () => ({ ENV: {} }))

import { action } from "./age-gate"

function post(fields: Record<string, string>) {
  return new Request("http://localhost/api/maior-de-18", {
    method: "POST",
    body: new URLSearchParams(fields),
  })
}

async function answer(fields: Record<string, string>) {
  return (await action({ request: post(fields) } as never)) as Response
}

describe("age gate action", () => {
  it("remembers the answer for the session and goes back to the page", async () => {
    const response = await answer({ redirectTo: "/sobre?x=1" })

    expect(response.status).toBe(302)
    expect(response.headers.get("Location")).toBe("/sobre?x=1")
    expect(response.headers.get("Set-Cookie")).toMatch(/^maior-de-18=sim; /)
  })

  it("never sends anyone to another site", async () => {
    const response = await answer({ redirectTo: "https://evil.example" })

    expect(response.headers.get("Location")).toBe("/")
  })

  it("lands on the home page without a page to go back to", async () => {
    const response = await answer({})

    expect(response.headers.get("Location")).toBe("/")
  })
})
