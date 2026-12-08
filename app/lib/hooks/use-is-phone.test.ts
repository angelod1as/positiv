import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PHONE_QUERY, useIsPhone } from "./use-is-phone"

const originalMatchMedia = window.matchMedia

function stubMatchMedia(initial: boolean) {
  let matches = initial
  const listeners = new Set<() => void>()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return matches
    },
    media: query,
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  }))
  return {
    set(value: boolean) {
      matches = value
      listeners.forEach((listener) => listener())
    },
  }
}

describe("useIsPhone", () => {
  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it("is false on a wide screen", () => {
    stubMatchMedia(false)
    const { result } = renderHook(() => useIsPhone())
    expect(result.current).toBe(false)
  })

  it("is true on a phone-wide screen", () => {
    stubMatchMedia(true)
    const { result } = renderHook(() => useIsPhone())
    expect(result.current).toBe(true)
    expect(window.matchMedia).toHaveBeenCalledWith(PHONE_QUERY)
  })

  it("follows the screen when it changes width", () => {
    const media = stubMatchMedia(false)
    const { result } = renderHook(() => useIsPhone())

    act(() => media.set(true))

    expect(result.current).toBe(true)
  })
})
