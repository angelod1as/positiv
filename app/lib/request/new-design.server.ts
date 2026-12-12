import { createCookie } from "react-router"

// The new design ships hidden: each piece merges behind this key, and only a
// browser that opened a link with ?new_design=true sees it until the launch.
// The cookie lets the server render the right design on the first paint.
export const NEW_DESIGN_PARAM = "new_design"

export const newDesignCookie = createCookie("new-design", {
  path: "/",
  httpOnly: true,
  sameSite: "lax",
  maxAge: 60 * 60 * 24 * 365,
})

export async function resolveNewDesign(
  request: Request,
): Promise<{ newDesign: boolean; setCookie: string | null }> {
  const param = new URL(request.url).searchParams.get(NEW_DESIGN_PARAM)

  if (param === "true") {
    return { newDesign: true, setCookie: await newDesignCookie.serialize(true) }
  }
  if (param === "false") {
    return {
      newDesign: false,
      setCookie: await newDesignCookie.serialize(false, { maxAge: 0 }),
    }
  }

  try {
    const value = await newDesignCookie.parse(request.headers.get("Cookie"))
    return { newDesign: value === true, setCookie: null }
  } catch {
    return { newDesign: false, setCookie: null }
  }
}
