import { afterEach, describe, expect, it, vi } from "vitest"
import { renderHook } from "@testing-library/react"
import { UMAMI_UNMEASURED } from "~/lib/analytics/admin-pages"
import { umamiRecorderLoaderScript } from "~/lib/analytics/recorder"
import { useStopMeasuringTeam } from "./use-stop-measuring-team"

const flag = () => (window as unknown as Record<string, unknown>)[UMAMI_UNMEASURED]

// The real loader adds the recorder, so a change to its path fails here.
function addRecorder() {
  new Function(
    umamiRecorderLoaderScript("https://umami.example.com", "website-id"),
  )()
}

describe("useStopMeasuringTeam", () => {
  afterEach(() => {
    document.head
      .querySelectorAll("script[src$='/recorder.js']")
      .forEach((script) => script.remove())
    Reflect.deleteProperty(window, UMAMI_UNMEASURED)
    window.sessionStorage.clear()
  })

  it("silences the tracker for a team member", () => {
    renderHook(() => useStopMeasuringTeam(false, vi.fn()))

    expect(flag()).toBe(true)
  })

  // The recorder honours no hook and no stop call: only leaving the page ends
  // it, so a team member who signed in after it started gets a fresh load.
  it("reloads the page when the recorder already runs for a team member", () => {
    addRecorder()
    const reload = vi.fn()

    renderHook(() => useStopMeasuringTeam(false, reload))

    expect(reload).toHaveBeenCalledOnce()
  })

  // A recorder that comes back after the reload (a cached page, an extension)
  // must not send the page into a loop.
  it("reloads a tab only once", () => {
    addRecorder()
    const reload = vi.fn()

    renderHook(() => useStopMeasuringTeam(false, reload)).unmount()
    renderHook(() => useStopMeasuringTeam(false, reload))

    expect(reload).toHaveBeenCalledOnce()
  })

  it("reloads again for a later sign-in in the same tab", () => {
    addRecorder()
    const reload = vi.fn()

    renderHook(() => useStopMeasuringTeam(false, reload)).unmount()
    renderHook(() => useStopMeasuringTeam(true, reload)).unmount()
    renderHook(() => useStopMeasuringTeam(false, reload))

    expect(reload).toHaveBeenCalledTimes(2)
  })

  it("does not reload a team member's page without the recorder", () => {
    const reload = vi.fn()

    renderHook(() => useStopMeasuringTeam(false, reload))

    expect(reload).not.toHaveBeenCalled()
  })

  it("measures everyone else as before", () => {
    addRecorder()
    const reload = vi.fn()

    renderHook(() => useStopMeasuringTeam(true, reload))

    expect(flag()).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })

  it("stops refusing sends after a team member signs out", () => {
    const { rerender } = renderHook(
      ({ measured }) => useStopMeasuringTeam(measured, vi.fn()),
      { initialProps: { measured: false } },
    )

    rerender({ measured: true })

    expect(flag()).toBe(false)
  })
})
