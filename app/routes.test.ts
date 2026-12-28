import { afterEach, describe, expect, it, vi } from "vitest"
import { umamiRecorderLoaderScript } from "~/lib/analytics/recorder"

async function routesFor(nodeEnv: string) {
  vi.stubEnv("NODE_ENV", nodeEnv)
  vi.resetModules()
  const routes = (await import("./routes")).default
  return JSON.stringify(routes)
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("route config", () => {
  it("leaves the form runtime demo out of a production build", async () => {
    expect(await routesFor("production")).not.toContain("form-runtime")
  })

  it("serves the form runtime demo in development", async () => {
    expect(await routesFor("development")).toContain("form-runtime")
  })

  it("centres the payment pages like the other participant pages", async () => {
    vi.resetModules()
    const routes = (await import("./routes")).default

    type Route = { file: string; children?: Route[] }
    const parentOf = (file: string, nodes: Route[], parent?: Route): Route | undefined => {
      for (const node of nodes) {
        if (node.file === file) return parent
        const found = parentOf(file, node.children ?? [], node)
        if (found) return found
      }
    }

    for (const page of [
      "pages/payment/payment-page.tsx",
      "pages/payment/payment-thanks-page.tsx",
    ]) {
      expect(parentOf(page, routes as Route[])?.file).toBe(
        "pages/payment/layout.tsx",
      )
    }
  })

  it.each(["production", "development"])(
    "serves Pages through a splat route registered after every other route in %s",
    async (nodeEnv) => {
      vi.stubEnv("NODE_ENV", nodeEnv)
      vi.resetModules()
      const routes = (await import("./routes")).default as {
        path?: string
        file: string
      }[]

      expect(routes.at(-1)).toMatchObject({
        path: "*",
        file: "pages/page/page.tsx",
      })
      expect(routes.filter((route) => route.path === "*")).toHaveLength(1)
    },
  )

  it("serves / through the Page route", async () => {
    vi.resetModules()
    const routes = (await import("./routes")).default as {
      index?: boolean
      id?: string
      file: string
    }[]

    expect(routes.find((route) => route.index)).toMatchObject({
      id: "homepage",
      file: "pages/page/page.tsx",
    })
  })

  it("keeps the real routes in both environments", async () => {
    expect(await routesFor("production")).toContain("homepage")
    expect(await routesFor("development")).toContain("homepage")
  })

  type Route = { file: string; path?: string; children?: Route[] }

  const pathsUnder = async (isMatch: (route: Route) => boolean) => {
    vi.resetModules()
    const routes = (await import("./routes")).default as Route[]

    const found: string[] = []
    const walk = (nodes: Route[], base: string, under: boolean) => {
      for (const node of nodes) {
        const path = node.path
          ? `${base}/${node.path}`.replace(/\/+/g, "/")
          : base
        const isUnder = under || isMatch(node)
        if (isUnder && !node.children) found.push(path)
        walk(node.children ?? [], path, isUnder)
      }
    }
    walk(routes, "", false)
    return found
  }

  const recordedOf = (paths: string[]) => {
    const recorded = paths.filter((path) => {
      window.history.replaceState(null, "", path.replace(/:\w+\??/g, "x"))
      new Function(umamiRecorderLoaderScript("https://umami.example.com", "id"))()
      const recorder = document.head.querySelector("script[src$='/recorder.js']")
      recorder?.remove()
      return recorder !== null
    })
    window.history.replaceState(null, "", "/")
    return recorded
  }

  // The loader's list of excluded paths is written by hand, so every route it
  // must cover is checked against it: the admin, and the pages whose address
  // carries a token the recorder would keep.
  it("never records a visit that starts on the admin or on a token address", async () => {
    const admin = await pathsUnder(
      (route) => route.file === "pages/guard/admin.tsx",
    )
    const tokens = await pathsUnder((route) =>
      Boolean(route.path?.includes(":token")),
    )

    expect(admin.length).toBeGreaterThan(5)
    expect(tokens.length).toBeGreaterThan(2)
    expect(recordedOf([...admin, ...tokens])).toEqual([])
  })

  // The platform is what the replays are for: a visit that starts inside it is
  // recorded, with what the person answered hidden by the Block Selector.
  it("records a visit that starts on a page behind the private guard", async () => {
    const platform = await pathsUnder(
      (route) => route.file === "pages/guard/private.tsx",
    )

    expect(platform.length).toBeGreaterThan(10)
    expect(recordedOf(platform)).toEqual(platform)
  })
})

