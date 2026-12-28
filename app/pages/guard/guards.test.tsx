import { createRoutesStub } from "react-router"
import { describe, expect, it } from "vitest"
import { render, screen } from "~/test/test-utils"
import AdminGuard from "./admin"
import PrivateGuard from "./private"

const renderBehind = async (Guard: () => React.ReactNode) => {
  const Stub = createRoutesStub([
    {
      Component: Guard,
      children: [{ path: "/", Component: () => <p>Behind the guard</p> }],
    },
  ])

  render(<Stub initialEntries={["/"]} />)

  return screen.findByText("Behind the guard")
}

// Umami's Block Selector is `[data-umami-block]`: a visitor who starts on the
// public site and signs in is still being recorded, and everything behind the
// admin guard must come out of the replay blank.
describe("the guard for the admin area", () => {
  it("keeps every page behind it out of session recordings", async () => {
    const page = await renderBehind(AdminGuard)

    expect(page.closest("[data-umami-block]")).not.toBeNull()
  })
})

// The platform is what the replays are for: its pages show in them, and only
// what a person answered or wrote about themselves is left out, field by field.
describe("the guard for the private area", () => {
  it("lets the pages behind it show in session recordings", async () => {
    const page = await renderBehind(PrivateGuard)

    expect(page.closest("[data-umami-block]")).toBeNull()
  })
})
