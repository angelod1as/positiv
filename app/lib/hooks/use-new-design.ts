import { useLocation, useRouteLoaderData } from "react-router"
import { isAdminPath } from "~/lib/analytics/admin-pages"
import type { loader } from "~/root"

/**
 * Whether this visitor has the new design's key on (WEB-138), for the Public
 * Site's components that draw a different structure under it. Styling alone
 * needs no hook: the tokens already switch under `<html data-design="new">`.
 * Off in the admin, as root.tsx leaves `data-design` off there, so structure
 * and tokens always agree.
 */
export function useNewDesign() {
  const newDesign = useRouteLoaderData<typeof loader>("root")?.newDesign
  return Boolean(newDesign) && !isAdminPath(useLocation().pathname)
}
