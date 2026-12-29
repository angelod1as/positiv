import { useRouteLoaderData } from "react-router"
import type { loader } from "~/root"

/**
 * Whether this visitor has the new design's key on (WEB-138), for the Public
 * Site's components that draw a different structure under it. Styling alone
 * needs no hook: the tokens already switch under `<html data-design="new">`.
 */
export function useNewDesign() {
  return Boolean(useRouteLoaderData<typeof loader>("root")?.newDesign)
}
